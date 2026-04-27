import { supabase } from '../supabase';

export const HEALTH_CHECKS = {
    auth: 'auth',
    db: 'db',
    storage: 'storage',
    realtime: 'realtime'
};

const nowMs = () => (typeof performance !== 'undefined' && performance.now ? performance.now() : Date.now());

const buildResult = ({ checkName, status, latencyMs, errorMessage = null, details = {} }) => ({
    checkName,
    status,
    latencyMs,
    errorMessage,
    details
});


const withTimeout = (promise, ms = 5000, errorMsg = 'Operation timed out') => {
    return Promise.race([
        promise,
        new Promise((_, reject) => setTimeout(() => reject(new Error(errorMsg)), ms))
    ]);
};

const runAuthCheck = async () => {
    const start = nowMs();
    try {
        const { data, error } = await withTimeout(
            supabase.auth.getUser(),
            5000,
            'Auth check timed out'
        );
        if (error || !data?.user) {
            return buildResult({
                checkName: HEALTH_CHECKS.auth,
                status: 'fail',
                latencyMs: Math.round(nowMs() - start),
                errorMessage: error?.message || 'No authenticated user.'
            });
        }

        return buildResult({
            checkName: HEALTH_CHECKS.auth,
            status: 'ok',
            latencyMs: Math.round(nowMs() - start),
            details: { userId: data.user.id, email: data.user.email || null }
        });
    } catch (err) {
        return buildResult({
            checkName: HEALTH_CHECKS.auth,
            status: 'fail',
            latencyMs: Math.round(nowMs() - start),
            errorMessage: err?.message || 'Auth check failed.'
        });
    }
};

const runDbCheck = async (userId) => {
    const start = nowMs();
    if (!userId) {
        return buildResult({
            checkName: HEALTH_CHECKS.db,
            status: 'fail',
            latencyMs: Math.round(nowMs() - start),
            errorMessage: 'Missing user id for DB check.'
        });
    }

    try {
        const { data, error } = await withTimeout(
            supabase
                .from('profiles')
                .select('id')
                .eq('id', userId)
                .limit(1),
            5000,
            'DB check timed out'
        );

        if (error || !data?.length) {
            return buildResult({
                checkName: HEALTH_CHECKS.db,
                status: 'fail',
                latencyMs: Math.round(nowMs() - start),
                errorMessage: error?.message || 'Profile lookup returned no rows.'
            });
        }

        return buildResult({
            checkName: HEALTH_CHECKS.db,
            status: 'ok',
            latencyMs: Math.round(nowMs() - start)
        });
    } catch (err) {
        return buildResult({
            checkName: HEALTH_CHECKS.db,
            status: 'fail',
            latencyMs: Math.round(nowMs() - start),
            errorMessage: err?.message || 'DB check failed.'
        });
    }
};

const safeSerializeError = (error) => {
    if (!error) return '';
    if (typeof error === 'string') {
        const trimmed = error.trim();
        if (!trimmed || trimmed === '{}' || trimmed === '[]') return '';
        return trimmed;
    }
    if (typeof error?.message === 'string' && error.message.trim()) return error.message;
    if (typeof error?.error === 'string' && error.error.trim()) return error.error;
    try {
        const serialized = JSON.stringify(error);
        return serialized === '{}' ? '' : serialized;
    } catch (err) {
        return '';
    }
};

const probeStorageFetch = async (bucket, path) => {
    const supabaseUrl = import.meta.env.VITE_SUPABASE_URL;
    const anonKey = import.meta.env.VITE_SUPABASE_ANON_KEY;
    if (!supabaseUrl || !anonKey) return null;

    const { data } = await supabase.auth.getSession();
    const token = data?.session?.access_token;
    if (!token) return null;

    const url = `${supabaseUrl}/storage/v1/object/authenticated/${bucket}/${path}`;
    const response = await withTimeout(
        fetch(url, {
            method: 'GET',
            headers: {
                Authorization: `Bearer ${token}`,
                apikey: anonKey
            }
        }),
        5000,
        'Storage fetch timed out'
    );

    if (response.ok) {
        return { ok: true, status: response.status };
    }

    let bodyText = '';
    try {
        const contentType = response.headers.get('content-type') || '';
        if (contentType.includes('application/json')) {
            bodyText = JSON.stringify(await response.json());
        } else {
            bodyText = await response.text();
        }
    } catch (err) {
        bodyText = '';
    }

    return { ok: false, status: response.status, body: bodyText };
};

const formatStorageError = (error, fallback) => {
    const status = error?.statusCode || error?.status;
    let message = error?.message || error?.error || fallback;
    if (typeof message !== 'string') {
        message = safeSerializeError(message);
    }
    if (!message || message === '{}' || !message.trim()) {
        message = safeSerializeError(error) || fallback;
    }
    return status ? `${message} (status ${status})` : message;
};

const runStorageCheckSingle = async (bucket, path) => {
    const start = nowMs();
    try {
        const storage = supabase.storage.from(bucket);
        const { error: downloadError } = await withTimeout(
            storage.download(path),
            5000,
            'Storage download timed out'
        );
        if (!downloadError) {
            return buildResult({
                checkName: HEALTH_CHECKS.storage,
                status: 'ok',
                latencyMs: Math.round(nowMs() - start),
                details: { bucket, path }
            });
        }

        const status = downloadError?.statusCode || downloadError?.status;
        const message = String(downloadError?.message || '').toLowerCase();
        const errorPayload = safeSerializeError(downloadError);
        const hasDownloadSignal = Boolean(status || message || (errorPayload && errorPayload !== '{}'));
        const isMissing = status === 404 || status === 400 || message.includes('not found');

        if (!hasDownloadSignal) {
            const { error: listError } = await storage.list('health', {
                limit: 1,
                search: 'heartbeat.txt'
            });

            if (listError) {
                const fetchProbe = await probeStorageFetch(bucket, path);
                return buildResult({
                    checkName: HEALTH_CHECKS.storage,
                    status: 'fail',
                    latencyMs: Math.round(nowMs() - start),
                    errorMessage: formatStorageError(listError, 'Storage list failed.'),
                    details: {
                        bucket,
                        path,
                        status: listError?.statusCode || listError?.status || fetchProbe?.status,
                        error: safeSerializeError(listError) || fetchProbe?.body || null
                    }
                });
            }

            const { error: uploadError } = await withTimeout(
                storage.upload(
                    path,
                    new Blob(['heartbeat'], { type: 'text/plain' }),
                    { upsert: false }
                ),
                5000,
                'Storage upload timed out'
            );

            if (uploadError) {
                const fetchProbe = await probeStorageFetch(bucket, path);
                return buildResult({
                    checkName: HEALTH_CHECKS.storage,
                    status: 'fail',
                    latencyMs: Math.round(nowMs() - start),
                    errorMessage: formatStorageError(uploadError, 'Storage upload failed.'),
                    details: {
                        bucket,
                        path,
                        status: uploadError?.statusCode || uploadError?.status || fetchProbe?.status,
                        error: safeSerializeError(uploadError) || fetchProbe?.body || null,
                        hint: 'download_error_empty'
                    }
                });
            }

            return buildResult({
                checkName: HEALTH_CHECKS.storage,
                status: 'warn',
                latencyMs: Math.round(nowMs() - start),
                details: { bucket, path, probeCreated: true, hint: 'download_error_empty' }
            });
        }

        if (isMissing) {
            const { error: uploadError } = await withTimeout(
                storage.upload(
                    path,
                    new Blob(['heartbeat'], { type: 'text/plain' }),
                    { upsert: false }
                ),
                5000,
                'Storage upload timed out'
            );

            if (uploadError) {
                const uploadStatus = uploadError?.statusCode || uploadError?.status;
                const uploadMessage = String(uploadError?.message || '').toLowerCase();
                const conflict = uploadStatus === 409 || uploadMessage.includes('already exists');
                if (conflict) {
                    return buildResult({
                        checkName: HEALTH_CHECKS.storage,
                        status: 'ok',
                        latencyMs: Math.round(nowMs() - start),
                        details: { bucket, path, probeExists: true }
                    });
                }
                return buildResult({
                    checkName: HEALTH_CHECKS.storage,
                    status: 'fail',
                    latencyMs: Math.round(nowMs() - start),
                    errorMessage: formatStorageError(uploadError, 'Storage upload failed.'),
                    details: {
                        bucket,
                        path,
                        status: uploadStatus,
                        error: safeSerializeError(uploadError)
                    }
                });
            }

            return buildResult({
                checkName: HEALTH_CHECKS.storage,
                status: 'warn',
                latencyMs: Math.round(nowMs() - start),
                details: { bucket, path, probeCreated: true }
            });
        }

        const fetchProbe = await probeStorageFetch(bucket, path);
        return buildResult({
            checkName: HEALTH_CHECKS.storage,
            status: 'fail',
            latencyMs: Math.round(nowMs() - start),
            errorMessage: formatStorageError(downloadError, 'Storage read failed.'),
            details: {
                bucket,
                path,
                status: status || fetchProbe?.status,
                error: errorPayload || fetchProbe?.body || null
            }
        });
    } catch (err) {
        return buildResult({
            checkName: HEALTH_CHECKS.storage,
            status: 'fail',
            latencyMs: Math.round(nowMs() - start),
            errorMessage: err?.message || 'Storage check failed.',
            details: { bucket, path, error: safeSerializeError(err) }
        });
    }
};

const runStorageCheckServerSingle = async (bucket, path, source, timeoutMs = 8000) => {
    const start = nowMs();
    const parseFunctionError = async (fnError) => {
        const response = fnError?.context?.response || null;
        const status = response?.status || fnError?.status || null;
        let body = null;
        if (response) {
            try {
                const clone = response.clone();
                const contentType = clone.headers.get('content-type') || '';
                if (contentType.includes('application/json')) {
                    body = await clone.json();
                } else {
                    body = await clone.text();
                }
            } catch (err) {
                body = null;
            }
        }
        const message = body?.error || body?.message || fnError?.message || 'Storage probe failed.';
        return { status, message, body };
    };
    const getAccessToken = async () => {
        try {
            const { data, error } = await withTimeout(
                supabase.auth.getSession(),
                3000,
                'Session read timed out'
            );
            if (error) {
                return { token: null, error: error.message || 'Failed to read session.' };
            }
            return { token: data?.session?.access_token || null, error: null };
        } catch (err) {
            return { token: null, error: err?.message || 'Session read timed out.' };
        }
    };

    const invokeProbe = async (token) => {
        // Direct FETCH to bypass invoke() hiding errors
        const projectRef = import.meta.env.VITE_SUPABASE_URL.match(/https:\/\/(.*?)\./)?.[1] || '';
        if (!projectRef) throw new Error('Could not parse project ref from URL');

        const functionUrl = `https://${projectRef}.supabase.co/functions/v1/health-storage-probe`;

        const response = await fetch(functionUrl, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                // Send anon key as Auth if no token, or Bearer if token
                'Authorization': token ? `Bearer ${token}` : `Bearer ${import.meta.env.VITE_SUPABASE_ANON_KEY}`
            },
            body: JSON.stringify({ bucket, path, source })
        });

        // Parse body regardless of status
        let data = null;
        let error = null;
        const text = await response.text();

        try {
            data = JSON.parse(text);
        } catch (e) {
            // If not JSON, it's a crash/error page
            error = { message: text || `HTTP ${response.status}` };
            if (!response.ok) {
                return { data: null, error };
            }
        }

        if (!response.ok) {
            return { data: null, error: data || error || { message: `HTTP ${response.status}` } };
        }

        return { data, error: null };
    };

    const invokeWithTimeout = async (fn) => {
        return Promise.race([
            fn(),
            new Promise((_, reject) =>
                setTimeout(() => reject(new Error('Storage probe timed out.')), timeoutMs)
            )
        ]);
    };

    try {
        await withTimeout(supabase.auth.refreshSession(), 5000, 'Session refresh timed out');
    } catch (err) {
        // Ignore refresh error here
        console.warn('Health probe: session refresh timed out');
    }

    const initialToken = await getAccessToken();
    // Proceed even if no token (Anonymous/Service Role check logic in function)
    const tokenToUse = initialToken.token;

    let result;
    try {
        result = await invokeWithTimeout(() => invokeProbe(tokenToUse));
    } catch (err) {
        return buildResult({
            checkName: HEALTH_CHECKS.storage,
            status: 'fail',
            latencyMs: Math.round(nowMs() - start),
            errorMessage: err?.message || 'Storage probe timed out.',
            details: { bucket, path, status: 504, error: safeSerializeError(err) }
        });
    }

    if (result?.error) {
        const errorInfo = await parseFunctionError({ context: { response: null }, message: result.error.message || JSON.stringify(result.error) });
        // Return the RAW error body from the function
        return buildResult({
            checkName: HEALTH_CHECKS.storage,
            status: 'fail',
            latencyMs: Math.round(nowMs() - start),
            errorMessage: `Function Error: ${errorInfo.message}`,
            details: {
                bucket,
                path,
                status: 500,
                error: result.error
            }
        });
    }

    const payload = result?.data || null;
    if (!payload || !payload.status) {
        return buildResult({
            checkName: HEALTH_CHECKS.storage,
            status: 'fail',
            latencyMs: Math.round(nowMs() - start),
            errorMessage: 'Storage probe returned invalid JSON.',
            details: { bucket, path, raw: payload }
        });
    }

    return buildResult({
        checkName: HEALTH_CHECKS.storage,
        status: payload.status,
        latencyMs: payload.latency_ms ?? Math.round(nowMs() - start),
        errorMessage: payload.error_message || null,
        details: payload.details || { bucket, path }
    });


};

const runStorageCheck = async (bucket, path, fallbackBucket, fallbackPath) => {
    const primary = await runStorageCheckSingle(bucket, path);
    if (primary.status !== 'fail' || !fallbackBucket) return primary;

    const fallback = await runStorageCheckSingle(fallbackBucket, fallbackPath || path);
    if (fallback.status === 'ok' || fallback.status === 'warn') {
        return buildResult({
            checkName: HEALTH_CHECKS.storage,
            status: 'warn',
            latencyMs: (primary.latencyMs || 0) + (fallback.latencyMs || 0),
            errorMessage: primary.errorMessage
                ? `Primary bucket failed: ${primary.errorMessage}`
                : 'Primary bucket failed.',
            details: {
                ...fallback.details,
                fallbackUsed: true,
                primaryBucket: bucket,
                primaryPath: path,
                primaryStatus: primary.details?.status || null,
                primaryError: primary.errorMessage || primary.details?.error || null,
                fallbackBucket,
                fallbackPath: fallbackPath || path
            }
        });
    }

    return primary;
};

const runStorageCheckServer = async (bucket, path, fallbackBucket, fallbackPath, source, timeoutMs) => {
    const primary = await runStorageCheckServerSingle(bucket, path, source, timeoutMs);
    if (primary.status !== 'fail' || !fallbackBucket) return primary;

    const fallback = await runStorageCheckServerSingle(fallbackBucket, fallbackPath || path, source, timeoutMs);
    if (fallback.status === 'ok' || fallback.status === 'warn') {
        return buildResult({
            checkName: HEALTH_CHECKS.storage,
            status: 'warn',
            latencyMs: (primary.latencyMs || 0) + (fallback.latencyMs || 0),
            errorMessage: primary.errorMessage
                ? `Primary bucket failed: ${primary.errorMessage}`
                : 'Primary bucket failed.',
            details: {
                ...fallback.details,
                fallbackUsed: true,
                primaryBucket: bucket,
                primaryPath: path,
                primaryStatus: primary.details?.status || null,
                primaryError: primary.errorMessage || primary.details?.error || null,
                fallbackBucket,
                fallbackPath: fallbackPath || path
            }
        });
    }

    return primary;
};

const runRealtimeCheck = async (runId, timeoutMs = 5000) => {
    const start = nowMs();
    return new Promise((resolve) => {
        const channel = supabase.channel('health_probe', {
            config: { broadcast: { self: true } }
        });
        let timeoutId;
        let completed = false;

        const finalize = (result) => {
            if (completed) return;
            completed = true;
            clearTimeout(timeoutId);
            supabase.removeChannel(channel);
            resolve(result);
        };

        channel.on('broadcast', { event: 'health_ping' }, (payload) => {
            if (payload?.payload?.runId !== runId) return;
            finalize(buildResult({
                checkName: HEALTH_CHECKS.realtime,
                status: 'ok',
                latencyMs: Math.round(nowMs() - start)
            }));
        });

        channel.subscribe(async (status) => {
            if (status === 'SUBSCRIBED') {
                await channel.send({
                    type: 'broadcast',
                    event: 'health_ping',
                    payload: { runId }
                });
            }

            if (status === 'CHANNEL_ERROR' || status === 'CLOSED') {
                finalize(buildResult({
                    checkName: HEALTH_CHECKS.realtime,
                    status: 'fail',
                    latencyMs: Math.round(nowMs() - start),
                    errorMessage: `Realtime channel ${status.toLowerCase()}.`
                }));
            }
        });

        timeoutId = setTimeout(() => {
            finalize(buildResult({
                checkName: HEALTH_CHECKS.realtime,
                status: 'fail',
                latencyMs: Math.round(nowMs() - start),
                errorMessage: 'Realtime timeout.'
            }));
        }, timeoutMs);
    });
};

export const runHealthChecks = async ({
    user,
    runId,
    // CRITICAL FIX: Force 'server' mode to ensure we hit the Edge Function
    // which contains the "Self-Healing" bucket creation logic.
    storageMode = 'server', // import.meta.env.VITE_HEALTH_STORAGE_MODE || 'client',
    storageBucket = import.meta.env.VITE_HEALTH_STORAGE_BUCKET || 'health-probes',
    storagePath = import.meta.env.VITE_HEALTH_STORAGE_PATH || 'health/heartbeat.txt',
    storageFallbackBucket = import.meta.env.VITE_HEALTH_STORAGE_FALLBACK_BUCKET || 'incident-attachments',
    storageFallbackPath = import.meta.env.VITE_HEALTH_STORAGE_FALLBACK_PATH || 'health/heartbeat.txt',
    storageTimeoutMs = Number(import.meta.env.VITE_HEALTH_STORAGE_TIMEOUT_MS) || 8000,
    timeoutMs = 5000,
    source = 'auto'
} = {}) => {
    const resolvedRunId = runId || (globalThis.crypto?.randomUUID ? globalThis.crypto.randomUUID() : null);
    if (!resolvedRunId) {
        throw new Error('Unable to generate run id for health checks.');
    }
    const masterTimeoutMs = 15000; // 15s Global Safety Valve
    const promise = (async () => {
        const authResult = await runAuthCheck();
        const resolvedUserId = authResult.details?.userId || user?.id || null;

        const [dbResult, storageResult, realtimeResult] = await Promise.all([
            runDbCheck(resolvedUserId),
            storageMode === 'server'
                ? runStorageCheckServer(storageBucket, storagePath, storageFallbackBucket, storageFallbackPath, source, storageTimeoutMs)
                : runStorageCheck(storageBucket, storagePath, storageFallbackBucket, storageFallbackPath),
            runRealtimeCheck(resolvedRunId, timeoutMs)
        ]);

        const results = [authResult, dbResult, storageResult, realtimeResult].map((result) => ({
            ...result,
            details: { ...result.details, source }
        }));

        return { runId: resolvedRunId, results };
    })();

    try {
        return await withTimeout(promise, masterTimeoutMs, 'Health probe execution timed out (global).');
    } catch (err) {
        // Return a partial failure result instead of throwing, so UI can show what happened
        return {
            runId: resolvedRunId,
            results: [
                buildResult({
                    checkName: HEALTH_CHECKS.auth,
                    status: 'fail',
                    latencyMs: masterTimeoutMs,
                    errorMessage: 'Global health probe timeout.'
                }),
                buildResult({
                    checkName: HEALTH_CHECKS.db,
                    status: 'fail',
                    latencyMs: masterTimeoutMs,
                    errorMessage: 'Global health probe timeout.'
                }),
                buildResult({
                    checkName: HEALTH_CHECKS.storage,
                    status: 'fail',
                    latencyMs: masterTimeoutMs,
                    errorMessage: 'Global health probe timeout.'
                }),
                buildResult({
                    checkName: HEALTH_CHECKS.realtime,
                    status: 'fail',
                    latencyMs: masterTimeoutMs,
                    errorMessage: 'Global health probe timeout.'
                })
            ]
        };
    }
};
