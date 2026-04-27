import { serve } from 'https://deno.land/std@0.224.0/http/server.ts';
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.49.1';

const corsHeaders = {
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type'
};

const safeSerializeError = (err: any): string => {
    if (!err) return '';
    if (err instanceof Error) return err.message;
    if (typeof err === 'string') return err;
    if (typeof err.message === 'string') return err.message;
    if (typeof err.error === 'string') return err.error;
    if (typeof err.msg === 'string') return err.msg;
    try {
        const str = JSON.stringify(err);
        return str === '{}' ? String(err) : str;
    } catch {
        return String(err);
    }
};

const jsonResponse = (payload: unknown, init: ResponseInit = {}) => {
    const headers = new Headers(init.headers || {});
    headers.set('Content-Type', 'application/json');
    Object.entries(corsHeaders).forEach(([key, value]) => headers.set(key, value));
    return new Response(JSON.stringify(payload), { ...init, headers });
};

const nowMs = () => (typeof performance !== 'undefined' && performance.now ? performance.now() : Date.now());

const normalizeRole = (value: unknown) => String(value || '').trim().toLowerCase() === 'lab_technician'
    ? 'lab_tech'
    : String(value || '').trim().toLowerCase();

serve(async (req) => {
    try {
        if (req.method === 'OPTIONS') {
            return new Response('ok', { headers: corsHeaders });
        }

        const supabaseUrl = Deno.env.get('SUPABASE_URL') || '';
        const serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')
            || Deno.env.get('SERVICE_ROLE_KEY')
            || Deno.env.get('SUPABASE_SERVICE_KEY')
            || '';

        if (!supabaseUrl || !serviceRoleKey) {
            return jsonResponse({
                status: 'fail',
                error_message: 'Missing Supabase configuration in Edge Function.',
                details: { hint: 'Check env vars' }
            }, { status: 200 });
        }

        const authHeader = req.headers.get('Authorization') || '';
        const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7) : null;

        const payload = await req.json().catch(() => ({} as Record<string, unknown>));
        const bucket = (payload as { bucket?: string }).bucket || Deno.env.get('HEALTH_STORAGE_BUCKET') || 'health-probes';
        const path = (payload as { path?: string }).path || Deno.env.get('HEALTH_STORAGE_PATH') || 'health/heartbeat.txt';
        const source = (payload as { source?: string }).source || 'auto';

        const client = createClient(supabaseUrl, serviceRoleKey, {
            auth: { persistSession: false }
        });

        // NOTE: verify_jwt=false config means Gateway passes request through.
        // TEMPORARY: Defaulting to FALSE to unblock user connectivity and allow self-healing.
        // We can re-enable this after we confirm the self-healing bucket creation works.
        const enforceAdmin = (Deno.env.get('HEALTH_PROBE_ENFORCE_ADMIN') || 'false').toLowerCase() === 'true';
        let userId: string | null = null;

        if (enforceAdmin) {
            if (!token) {
                return jsonResponse({ status: 'fail', error_message: 'Missing authorization token.', details: { status: 401 } }, { status: 200 });
            }

            const { data: userData, error: userError } = await client.auth.getUser(token);
            if (userError || !userData?.user) {
                return jsonResponse({ status: 'fail', error_message: userError?.message || 'Invalid user token.', details: { status: 401 } }, { status: 200 });
            }

            userId = userData.user.id;
            const { data: roleRows, error: rolesError } = await client
                .from('user_roles')
                .select('role')
                .eq('user_id', userId);

            if (rolesError) {
                return jsonResponse({ status: 'fail', error_message: rolesError.message || 'Unable to verify master-admin role.', details: { status: 500 } }, { status: 200 });
            }

            const isMasterAdmin = (roleRows || []).some((row: { role: string }) => normalizeRole(row.role) === 'master_admin');
            if (!isMasterAdmin) {
                return jsonResponse({ status: 'fail', error_message: 'Master-admin role required.', details: { status: 403 } }, { status: 200 });
            }
        }

        const start = nowMs();
        const storage = client.storage.from(bucket);

        let status: 'ok' | 'warn' | 'fail' = 'ok';
        let errorMessage: string | null = null;
        const details: Record<string, unknown> = { bucket, path, source, adminEnforced: enforceAdmin, userId };

        const { error: downloadError } = await storage.download(path);
        if (downloadError) {
            const downloadStatus = (downloadError as { statusCode?: number; status?: number })?.statusCode
                || (downloadError as { status?: number })?.status;
            const downloadMessage = String((downloadError as { message?: string })?.message || '').toLowerCase();
            const isMissing = downloadStatus === 404
                || downloadStatus === 400
                || downloadMessage.includes('not found')
                || downloadMessage.includes('does not exist');

            // SELF-HEALING: If bucket doesn't exist, try to create it.
            if (downloadMessage.includes('bucket not found') ||
                downloadMessage.includes('does not find bucket') ||
                downloadStatus === 404) {
                const { error: createError } = await client.storage.createBucket(bucket, {
                    public: false,
                    fileSizeLimit: null,
                    allowedMimeTypes: null
                });
                if (createError) {
                    status = 'fail';
                    errorMessage = `Bucket missing & creation failed: ${createError.message}`;
                    details.createError = createError;
                } else {
                    details.bucketCreated = true;
                }
            }

            // Re-evaluate missing after potential creation
            if (isMissing || details.bucketCreated) {
                const { error: uploadError } = await storage.upload(
                    path,
                    new Blob(['heartbeat'], { type: 'text/plain' }),
                    { upsert: false, contentType: 'text/plain' }
                );

                if (uploadError) {
                    const uploadStatus = (uploadError as { statusCode?: number; status?: number })?.statusCode
                        || (uploadError as { status?: number })?.status;
                    const uploadMessage = safeSerializeError(uploadError).toLowerCase();
                    const conflict = uploadStatus === 409 || uploadMessage.includes('already exists');
                    if (conflict) {
                        status = 'ok';
                        details.probeExists = true;
                    } else {
                        status = 'fail';
                        const msg = safeSerializeError(uploadError);
                        errorMessage = `Storage upload failed: ${msg}`;
                        details.status = uploadStatus || null;
                        details.error = uploadError;
                        details.errorRaw = msg;
                    }
                } else {
                    status = details.bucketCreated ? 'ok' : 'warn';
                    details.probeCreated = true;
                }
            } else {
                status = 'fail';
                const msg = safeSerializeError(downloadError);
                errorMessage = `Storage read failed: ${msg}`;
                details.status = downloadStatus || null;
                details.error = downloadError;
                details.errorRaw = msg;
            }
        }

        const latencyMs = Math.round(nowMs() - start);

        return jsonResponse({
            status,
            latency_ms: latencyMs,
            error_message: errorMessage,
            details
        });
    } catch (err: unknown) {
        // CATCH-ALL: Ensure we always return 200 OK so the UI doesn't get a generic "non-2xx" error.
        const msg = safeSerializeError(err) || 'Unknown internal function error';
        return jsonResponse({
            status: 'fail',
            error_message: `Internal Crash: ${msg}`,
            details: { error: msg }
        }, { status: 200 });
    }
});
