import { serve } from 'https://deno.land/std@0.224.0/http/server.ts';
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.49.1';

const corsHeaders = {
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
    'Access-Control-Allow-Methods': 'POST, OPTIONS'
};

const jsonResponse = (payload: unknown, status = 200) => {
    return new Response(JSON.stringify(payload), {
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        status,
    });
};

const errorResponse = (error: string, status: number, hint?: string, details?: unknown) => jsonResponse({
    error,
    hint: hint || null,
    details: details ?? null
}, status);

const safeSerializeError = (err: any): string => {
    if (!err) return '';
    if (typeof err === 'string') return err;
    if (err instanceof Error) return err.message;
    try {
        return JSON.stringify(err);
    } catch {
        return String(err);
    }
};

const APP_ROLES = ['master_admin', 'admin', 'lab_tech', 'director', 'teacher', 'student'] as const;
const ADMIN_CONSOLE_ROLES = new Set(['master_admin']);
const ACCOUNT_MANAGER_ROLES = new Set(['master_admin']);

const normalizeRole = (value: unknown): string | null => {
    const normalized = String(value || '').trim().toLowerCase();
    if (!normalized) return null;
    if (normalized === 'lab_technician') return 'lab_tech';
    return APP_ROLES.includes(normalized as (typeof APP_ROLES)[number]) ? normalized : null;
};

const normalizeRoles = (values: unknown): string[] => {
    const list = Array.isArray(values) ? values : [values];
    const seen = new Set<string>();
    for (const value of list) {
        const normalized = normalizeRole(value);
        if (normalized) seen.add(normalized);
    }
    return Array.from(seen);
};

const legacyProfileRole = (roles: string[]): string => {
    if (roles.includes('master_admin') || roles.includes('admin')) return 'admin';
    if (roles.includes('lab_tech')) return 'lab_tech';
    if (roles.includes('teacher')) return 'teacher';
    if (roles.includes('director')) return 'director';
    return 'student';
};

const generateTemporaryPassword = (length = 16): string => {
    const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789!@#$%^&*';
    const bytes = crypto.getRandomValues(new Uint8Array(length));
    return Array.from(bytes, (byte) => alphabet[byte % alphabet.length]).join('');
};

const isLocalSupabaseUrl = (url: string) => {
    return url.includes('127.0.0.1') || url.includes('localhost') || url.includes('kong') || url.includes('host.docker.internal');
};

const buildProbeFailure = (action: string, err: any, extra: Record<string, unknown> = {}, hint = 'Inspect the control-plane logs for the failing action.') => {
    return {
        action,
        status: 'fail',
        success: false,
        error: safeSerializeError(err) || `${action} failed`,
        details: { hint },
        ...extra
    };
};

async function resolveActorContext(supabase: any, user: any) {
    const { data: profile, error: profileError } = await supabase
        .from('profiles')
        .select('role, account_status, full_name, display_name, email')
        .eq('id', user.id)
        .single();

    if (profileError && profileError.code !== 'PGRST116') {
        throw profileError;
    }

    const { data: userRoleRows, error: rolesError } = await supabase
        .from('user_roles')
        .select('role')
        .eq('user_id', user.id);

    if (rolesError) {
        throw rolesError;
    }

    const resolvedRoles = normalizeRoles([
        ...(userRoleRows || []).map((row: { role: string }) => row.role),
        ...(Array.isArray(user.app_metadata?.roles) ? user.app_metadata.roles : []),
        user.app_metadata?.role,
        profile?.role
    ]);

    const accountStatus = profile?.account_status || 'active';

    return {
        profile,
        resolvedRoles,
        accountStatus,
        canAccessAdminConsole: resolvedRoles.some((role) => ADMIN_CONSOLE_ROLES.has(role)),
        canManageAccounts: resolvedRoles.some((role) => ACCOUNT_MANAGER_ROLES.has(role)),
        isMasterAdmin: resolvedRoles.includes('master_admin')
    };
}

serve(async (req) => {
    // 1. Handle CORS Preflight
    if (req.method === 'OPTIONS') {
        return new Response('ok', { headers: corsHeaders });
    }

    try {
        // 2. Setup Supabase Client
        const supabaseUrl = Deno.env.get('SUPABASE_URL')!;
        const serviceRoleKey = Deno.env.get('SERVICE_ROLE_KEY') ?? Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
        const supabase = createClient(supabaseUrl, serviceRoleKey, {
            auth: { persistSession: false }
        });

        // 3. Verify Authentication & Admin Role
        const authHeader = req.headers.get('Authorization');
        if (!authHeader) {
            return errorResponse(
                'Missing Authorization header.',
                401,
                'Sign in with the master-admin account before calling admin-action.'
            );
        }

        const token = authHeader.replace('Bearer ', '');

        // Measure Auth Latency
        const tAuthStart = performance.now();
        const { data: { user }, error: userError } = await supabase.auth.getUser(token);
        const authLatency = performance.now() - tAuthStart;

        if (userError || !user) {
            return errorResponse(
                'Invalid or expired token.',
                401,
                'Sign in again to refresh the master-admin session.',
                safeSerializeError(userError)
            );
        }

        const actorContext = await resolveActorContext(supabase, user);

        if (actorContext.accountStatus !== 'active') {
            return errorResponse(
                'Forbidden: Account is disabled.',
                403,
                'Re-enable this account from the master-admin console before retrying.'
            );
        }

        if (!actorContext.canAccessAdminConsole) {
            return errorResponse(
                'Forbidden: master-admin role required.',
                403,
                'Assign the master_admin role in public.user_roles to access the control plane.'
            );
        }

        // 4. Parse Request Action
        const body = await req.json().catch(() => ({}));
        const { action, payload } = body;

        // 5. Action Dispatcher
        switch (action) {
            case 'ping':
                return jsonResponse({
                    ok: true,
                    runtime: 'ready',
                    actorRoles: actorContext.resolvedRoles
                });
            case 'run_health_check':
                try {
                    return await handleRunHealthCheck(supabase, user.id, payload, authLatency);
                } catch (err: any) {
                    return jsonResponse(buildProbeFailure('run_health_check', err, { results: [] }));
                }
            case 'log_audit_event':
                return await handleLogAuditEvent(supabase, user.id, payload);
            case 'synthetic_probe':
                try {
                    return await handleSyntheticProbe(supabase, user.id);
                } catch (err: any) {
                    return jsonResponse(buildProbeFailure('synthetic_probe', err, { steps: [] }));
                }
            case 'get_system_errors':
                return await handleGetSystemErrors(supabase, user.id, payload);
            case 'run_integrity_check':
                try {
                    return await handleRunIntegrityCheck(supabase, user.id);
                } catch (err: any) {
                    return jsonResponse(buildProbeFailure('run_integrity_check', err, {
                        run_id: null,
                        summary: { total: 0, passed: 0, failed: 0 }
                    }));
                }
            case 'list_users':
                if (!actorContext.canManageAccounts) {
                    return errorResponse(
                        'Forbidden: master-admin role required.',
                        403,
                        'Only the master administrator can view or manage school accounts.'
                    );
                }
                return await handleListUsers(supabase);
            case 'create_user':
                if (!actorContext.canManageAccounts) {
                    return errorResponse(
                        'Forbidden: master-admin role required.',
                        403,
                        'Only the master administrator can create school accounts.'
                    );
                }
                return await handleCreateUser(supabase, user.id, payload);
            case 'update_user_profile':
                if (!actorContext.canManageAccounts) {
                    return errorResponse(
                        'Forbidden: master-admin role required.',
                        403,
                        'Only the master administrator can update school accounts.'
                    );
                }
                return await handleUpdateUserProfile(supabase, user.id, payload);
            case 'set_user_roles':
                if (!actorContext.canManageAccounts) {
                    return errorResponse(
                        'Forbidden: master-admin role required.',
                        403,
                        'Only the master administrator can change role assignments.'
                    );
                }
                return await handleSetUserRoles(supabase, user.id, payload);
            case 'set_user_status':
                if (!actorContext.canManageAccounts) {
                    return errorResponse(
                        'Forbidden: master-admin role required.',
                        403,
                        'Only the master administrator can enable or disable accounts.'
                    );
                }
                return await handleSetUserStatus(supabase, user.id, payload);
            case 'reset_user_password':
                if (!actorContext.canManageAccounts) {
                    return errorResponse(
                        'Forbidden: master-admin role required.',
                        403,
                        'Only the master administrator can reset user passwords.'
                    );
                }
                return await handleResetUserPassword(supabase, user.id, payload);
            default:
                return errorResponse(
                    `Unknown action: ${action}`,
                    400,
                    'Use a supported admin-action control-plane command.'
                );
        }

    } catch (err: any) {
        return errorResponse(
            'Internal server error.',
            500,
            'Inspect the edge function logs for this control-plane request.',
            safeSerializeError(err)
        );
    }
});

// --- Action Handlers ---

async function handleRunHealthCheck(supabase: any, userId: string, payload: any, authLatency: number = 0) {
    const runId = crypto.randomUUID();
    const startTotal = performance.now();
    const results = [];

    // 1. Auth Check (Use measured latency)
    results.push({
        checkName: 'auth',
        status: 'ok',
        latencyMs: Math.round(authLatency),
        details: { userId }
    });

    // 2. DB Check
    const dbStart = performance.now();
    const { error: dbError } = await supabase.from('profiles').select('id').limit(1).single();
    results.push({
        checkName: 'db',
        status: dbError ? 'fail' : 'ok',
        latencyMs: Math.round(performance.now() - dbStart),
        errorMessage: dbError ? dbError.message : null
    });

    // 3. Storage Check
    const storageStart = performance.now();
    const bucket = Deno.env.get('HEALTH_STORAGE_BUCKET') || 'health-probes';
    const path = 'health/heartbeat_server.txt';
    let storageStatus = 'ok';
    let storageError = null;
    let storageDetails: any = { bucket, path };

    try {
        // Try Create/Upload
        const { error: uploadError } = await supabase.storage
            .from(bucket)
            .upload(path, 'heartbeat', { upsert: true, contentType: 'text/plain' });

        if (uploadError) {
            // Try to auto-create bucket if missing (Self-Healing)
            if (uploadError.message.includes('bucket not found')) {
                await supabase.storage.createBucket(bucket, { public: false });
                // Retry upload
                const { error: retryError } = await supabase.storage
                    .from(bucket)
                    .upload(path, 'heartbeat', { upsert: true });
                if (retryError) throw retryError;
                storageDetails.selfHealed = true;
            } else {
                throw uploadError;
            }
        }

        // Verify Read
        const { error: downloadError } = await supabase.storage.from(bucket).download(path);
        if (downloadError) throw downloadError;

    } catch (err: any) {
        storageStatus = 'fail';
        // Force full error visibility in the UI
        storageError = `ERR: ${safeSerializeError(err)} | P: ${path}`;
        storageDetails.error = safeSerializeError(err);
    }

    results.push({
        checkName: 'storage',
        status: storageStatus,
        latencyMs: Math.round(performance.now() - storageStart),
        errorMessage: storageError,
        details: storageDetails
    });

    // 4. Release Check
    results.push({
        checkName: 'release',
        status: 'ok',
        latencyMs: null,
        details: { version: '2026-02-01', environment: 'production' }
    });

    // 5. Realtime Check (Connectivity Probe)
    const realtimeStart = performance.now();
    let realtimeStatus = 'ok';
    let realtimeError = null;

    try {
        // Extract project ref from SUPABASE_URL
        let supabaseUrl = Deno.env.get('SUPABASE_URL') || '';

        // FIX: Local Docker containers cannot reach 127.0.0.1; use host.docker.internal
        // Also remap internal 'kong' network to be consistent
        if (supabaseUrl.includes('127.0.0.1') || supabaseUrl.includes('localhost') || supabaseUrl.includes('kong')) {
            supabaseUrl = 'http://host.docker.internal:54321';
        }

        const projectRef = supabaseUrl.match(/https:\/\/(.*?)\./)?.[1];

        let rtUrl = '';
        if (projectRef && !supabaseUrl.includes('host.docker.internal')) {
            rtUrl = `https://${projectRef}.supabase.co/realtime/v1/websocket`;
        } else {
            // Local / Self-Hosted fallback
            rtUrl = `${supabaseUrl}/realtime/v1/websocket`;
        }

        if (rtUrl) {
            // Ping the Realtime endpoint (Websocket handshake or just existence)
            const rtRes = await fetch(rtUrl, {
                headers: {
                    'apikey': Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? ''
                }
            });

            // 404 = Not found (Bad path)
            // 5xx = Server Error
            // 200, 101, 400, 403, 426 = Service is reachable
            // We treat 404 as Fail. Everything else (even 403/426) implies the service is listening
            if (rtRes.status === 404 || rtRes.status >= 500) {
                throw new Error(`Realtime unreachable (Status: ${rtRes.status})`);
            }
        } else {
            realtimeStatus = 'warn';
            realtimeError = 'Could not determine Realtime URL';
        }
    } catch (err: any) {
        realtimeStatus = 'fail';
        realtimeError = safeSerializeError(err);
    }

    results.push({
        checkName: 'realtime',
        status: realtimeStatus,
        latencyMs: Math.round(performance.now() - realtimeStart),
        errorMessage: realtimeError
    });

    // 6. Log Results to Health Snapshots
    const snapshotRows = results.map(r => ({
        run_id: runId,
        check_name: r.checkName,
        status: r.status,
        latency_ms: r.latencyMs,
        error_message: r.errorMessage,
        details: r.details,
        actor_user_id: userId
    }));

    await supabase.from('health_snapshots').insert(snapshotRows);

    // 5. Audit Log the Run
    const summaryStatus = results.some(r => r.status === 'fail') ? 'fail' : 'ok';
    await logAudit(supabase, userId, 'health_probe_manual_server', {
        runId,
        status: summaryStatus,
        summary: `Executed health probe. Status: ${summaryStatus}`
    });

    return jsonResponse({
        runId,
        status: summaryStatus,
        results
    });
}

async function handleLogAuditEvent(supabase: any, userId: string, payload: any) {
    // Client wants to log something (e.g. "Policy Acknowledged")
    // We strictly look at what actions are ALLOWED to be logged from client request
    const allowedActions = ['policy_acknowledged', 'seed_database'];

    if (!allowedActions.includes(payload.action)) {
        return jsonResponse({ error: 'Action not allow-listed for client logging' }, 403);
    }

    await logAudit(supabase, userId, payload.action, payload.details);
    return jsonResponse({ success: true });
}

// --- Internal Helpers ---

async function logAudit(
    supabase: any,
    userId: string,
    action: string,
    details: any,
    targetType = 'system',
    targetId: string | null = 'server'
) {
    await supabase.from('admin_audit_logs').insert({
        actor_user_id: userId,
        action: action,
        details: details,
        target_type: targetType,
        target_id: targetId
    });
}

async function getAuthUsersById(supabase: any) {
    const authUsers = new Map<string, any>();
    let page = 1;
    const perPage = 200;

    while (true) {
        const { data, error } = await supabase.auth.admin.listUsers({ page, perPage });
        if (error) throw error;
        const users = data?.users || [];
        for (const authUser of users) {
            authUsers.set(authUser.id, authUser);
        }
        if (users.length < perPage) break;
        page += 1;
    }

    return authUsers;
}

async function getExistingUserByEmail(supabase: any, email: string) {
    const normalizedEmail = String(email || '').trim().toLowerCase();
    const authUsers = await getAuthUsersById(supabase);
    return Array.from(authUsers.values()).find((authUser) => String(authUser.email || '').toLowerCase() === normalizedEmail) || null;
}

async function syncUserAuthorizationState(
    supabase: any,
    userId: string,
    {
        email,
        fullName,
        displayName,
        roles,
        mustChangePassword,
        accountStatus,
        createdBy
    }: {
        email?: string;
        fullName?: string;
        displayName?: string;
        roles: string[];
        mustChangePassword?: boolean;
        accountStatus?: 'active' | 'disabled';
        createdBy?: string;
    }
) {
    const normalizedRoles = normalizeRoles(roles);
    if (!normalizedRoles.length) {
        throw new Error('At least one valid role is required.');
    }

    const { data: currentRows, error: currentRolesError } = await supabase
        .from('user_roles')
        .select('role')
        .eq('user_id', userId);

    if (currentRolesError) throw currentRolesError;

    const currentRoles = normalizeRoles((currentRows || []).map((row: { role: string }) => row.role));
    const nextRoles = normalizedRoles;
    const rolesToDelete = currentRoles.filter((role) => !nextRoles.includes(role));
    const rolesToInsert = nextRoles.filter((role) => !currentRoles.includes(role));

    if (rolesToDelete.length) {
        const { error } = await supabase
            .from('user_roles')
            .delete()
            .eq('user_id', userId)
            .in('role', rolesToDelete);
        if (error) throw error;
    }

    if (rolesToInsert.length) {
        const { error } = await supabase
            .from('user_roles')
            .upsert(
                rolesToInsert.map((role) => ({
                    user_id: userId,
                    role,
                    assigned_by: createdBy || null
                })),
                { onConflict: 'user_id,role' }
            );
        if (error) throw error;
    }

    const profilePayload: Record<string, unknown> = {
        id: userId,
        role: legacyProfileRole(nextRoles),
        updated_at: new Date().toISOString()
    };

    if (email !== undefined) profilePayload.email = email;
    if (fullName !== undefined) profilePayload.full_name = fullName;
    if (displayName !== undefined) profilePayload.display_name = displayName;
    if (mustChangePassword !== undefined) profilePayload.must_change_password = mustChangePassword;
    if (accountStatus !== undefined) profilePayload.account_status = accountStatus;
    if (createdBy !== undefined) profilePayload.created_by = createdBy;

    const { error: profileError } = await supabase
        .from('profiles')
        .upsert(profilePayload, { onConflict: 'id' });

    if (profileError) throw profileError;

    return nextRoles;
}

async function handleListUsers(supabase: any) {
    const [authUsers, profilesResult, userRolesResult] = await Promise.all([
        getAuthUsersById(supabase),
        supabase
            .from('profiles')
            .select('id, email, full_name, display_name, role, account_status, must_change_password, updated_at, created_at'),
        supabase
            .from('user_roles')
            .select('user_id, role, assigned_at, assigned_by')
    ]);

    if (profilesResult.error) throw profilesResult.error;
    if (userRolesResult.error) throw userRolesResult.error;

    const rolesByUser = new Map<string, string[]>();
    for (const row of userRolesResult.data || []) {
        const roles = rolesByUser.get(row.user_id) || [];
        const normalized = normalizeRole(row.role);
        if (normalized && !roles.includes(normalized)) {
            roles.push(normalized);
        }
        rolesByUser.set(row.user_id, roles);
    }

    const users = (profilesResult.data || []).map((profile: any) => {
        const authUser = authUsers.get(profile.id);
        const roles = normalizeRoles(rolesByUser.get(profile.id) || [profile.role]);
        return {
            id: profile.id,
            email: authUser?.email || profile.email || null,
            fullName: profile.full_name || null,
            displayName: profile.display_name || null,
            accountStatus: profile.account_status || 'active',
            mustChangePassword: Boolean(profile.must_change_password),
            roles,
            createdAt: authUser?.created_at || profile.created_at || null,
            updatedAt: profile.updated_at || null
        };
    });

    users.sort((a, b) => String(a.email || '').localeCompare(String(b.email || '')));
    return jsonResponse({ users });
}

async function handleCreateUser(supabase: any, actorUserId: string, payload: any) {
    const email = String(payload?.email || '').trim().toLowerCase();
    const fullName = String(payload?.fullName || '').trim();
    const displayName = String(payload?.displayName || fullName).trim();
    const roles = normalizeRoles(payload?.roles);

    if (!email || !fullName || !roles.length) {
        return jsonResponse({ error: 'email, fullName, and at least one role are required' }, 400);
    }

    const existing = await getExistingUserByEmail(supabase, email);
    if (existing) {
        return jsonResponse({ error: 'A user with this email already exists' }, 409);
    }

    const temporaryPassword = generateTemporaryPassword();
    const legacyRole = legacyProfileRole(roles);

    const { data, error } = await supabase.auth.admin.createUser({
        email,
        password: temporaryPassword,
        email_confirm: true,
        user_metadata: {
            full_name: fullName,
            display_name: displayName,
            role: legacyRole,
            roles,
            must_change_password: true,
            account_status: 'active',
            created_by: actorUserId
        },
        app_metadata: {
            role: legacyRole,
            roles,
            must_change_password: true
        }
    });

    if (error || !data?.user?.id) {
        throw error || new Error('Failed to create user');
    }

    await syncUserAuthorizationState(supabase, data.user.id, {
        email,
        fullName,
        displayName,
        roles,
        mustChangePassword: true,
        accountStatus: 'active',
        createdBy: actorUserId
    });

    await logAudit(
        supabase,
        actorUserId,
        'create_user',
        { email, roles, mustChangePassword: true },
        'user',
        data.user.id
    );

    return jsonResponse({
        user: {
            id: data.user.id,
            email,
            fullName,
            displayName,
            roles,
            accountStatus: 'active',
            mustChangePassword: true
        },
        temporaryPassword
    });
}

async function handleUpdateUserProfile(supabase: any, actorUserId: string, payload: any) {
    const userId = String(payload?.userId || '').trim();
    const fullName = String(payload?.fullName || '').trim();
    const displayName = String(payload?.displayName || fullName).trim();

    if (!userId || !fullName) {
        return jsonResponse({ error: 'userId and fullName are required' }, 400);
    }

    const { data: roleRows, error: rolesError } = await supabase
        .from('user_roles')
        .select('role')
        .eq('user_id', userId);
    if (rolesError) throw rolesError;

    const roles = normalizeRoles((roleRows || []).map((row: { role: string }) => row.role));
    if (!roles.length) {
        return jsonResponse({ error: 'User has no assigned roles' }, 400);
    }

    await syncUserAuthorizationState(supabase, userId, {
        fullName,
        displayName,
        roles
    });

    await supabase.auth.admin.updateUserById(userId, {
        user_metadata: {
            full_name: fullName,
            display_name: displayName,
            role: legacyProfileRole(roles),
            roles
        },
        app_metadata: {
            role: legacyProfileRole(roles),
            roles
        }
    });

    await logAudit(
        supabase,
        actorUserId,
        'update_user_profile',
        { fullName, displayName },
        'user',
        userId
    );

    return jsonResponse({ success: true });
}

async function handleSetUserRoles(supabase: any, actorUserId: string, payload: any) {
    const userId = String(payload?.userId || '').trim();
    const nextRoles = normalizeRoles(payload?.roles);

    if (!userId || !nextRoles.length) {
        return jsonResponse({ error: 'userId and at least one role are required' }, 400);
    }

    const { data: currentRows, error: currentRolesError } = await supabase
        .from('user_roles')
        .select('role')
        .eq('user_id', userId);
    if (currentRolesError) throw currentRolesError;

    const currentRoles = normalizeRoles((currentRows || []).map((row: { role: string }) => row.role));
    const removingMasterAdmin = currentRoles.includes('master_admin') && !nextRoles.includes('master_admin');

    if (removingMasterAdmin) {
        const { count, error } = await supabase
            .from('user_roles')
            .select('user_id', { count: 'exact', head: true })
            .eq('role', 'master_admin');
        if (error) throw error;
        if ((count || 0) <= 1) {
            return jsonResponse({ error: 'Cannot remove the final master-admin role' }, 400);
        }
    }

    const { data: profile, error: profileError } = await supabase
        .from('profiles')
        .select('email, full_name, display_name, must_change_password, account_status')
        .eq('id', userId)
        .single();
    if (profileError) throw profileError;

    const normalizedRoles = await syncUserAuthorizationState(supabase, userId, {
        email: profile.email,
        fullName: profile.full_name,
        displayName: profile.display_name,
        roles: nextRoles,
        mustChangePassword: Boolean(profile.must_change_password),
        accountStatus: profile.account_status || 'active',
        createdBy: actorUserId
    });

    await supabase.auth.admin.updateUserById(userId, {
        user_metadata: {
            full_name: profile.full_name,
            display_name: profile.display_name,
            role: legacyProfileRole(normalizedRoles),
            roles: normalizedRoles,
            must_change_password: Boolean(profile.must_change_password)
        },
        app_metadata: {
            role: legacyProfileRole(normalizedRoles),
            roles: normalizedRoles,
            must_change_password: Boolean(profile.must_change_password)
        }
    });

    await logAudit(
        supabase,
        actorUserId,
        'set_user_roles',
        { previousRoles: currentRoles, nextRoles: normalizedRoles },
        'user',
        userId
    );

    return jsonResponse({ success: true, roles: normalizedRoles });
}

async function handleSetUserStatus(supabase: any, actorUserId: string, payload: any) {
    const userId = String(payload?.userId || '').trim();
    const accountStatus = String(payload?.status || '').trim().toLowerCase();

    if (!userId || !['active', 'disabled'].includes(accountStatus)) {
        return jsonResponse({ error: 'userId and valid status are required' }, 400);
    }

    const { data: roleRows, error: rolesError } = await supabase
        .from('user_roles')
        .select('role')
        .eq('user_id', userId);
    if (rolesError) throw rolesError;

    const roles = normalizeRoles((roleRows || []).map((row: { role: string }) => row.role));
    const { data: profile, error: profileError } = await supabase
        .from('profiles')
        .select('email, full_name, display_name, must_change_password, account_status')
        .eq('id', userId)
        .single();
    if (profileError) throw profileError;

    await syncUserAuthorizationState(supabase, userId, {
        email: profile.email,
        fullName: profile.full_name,
        displayName: profile.display_name,
        roles,
        mustChangePassword: Boolean(profile.must_change_password),
        accountStatus: accountStatus as 'active' | 'disabled'
    });

    await supabase.auth.admin.updateUserById(userId, {
        user_metadata: {
            full_name: profile.full_name,
            display_name: profile.display_name,
            role: legacyProfileRole(roles),
            roles,
            account_status: accountStatus,
            must_change_password: Boolean(profile.must_change_password)
        },
        app_metadata: {
            role: legacyProfileRole(roles),
            roles,
            account_status: accountStatus,
            must_change_password: Boolean(profile.must_change_password)
        }
    });

    await logAudit(
        supabase,
        actorUserId,
        'set_user_status',
        { previousStatus: profile.account_status || 'active', nextStatus: accountStatus },
        'user',
        userId
    );

    return jsonResponse({ success: true, accountStatus });
}

async function handleResetUserPassword(supabase: any, actorUserId: string, payload: any) {
    const userId = String(payload?.userId || '').trim();
    if (!userId) {
        return jsonResponse({ error: 'userId is required' }, 400);
    }

    const { data: roleRows, error: rolesError } = await supabase
        .from('user_roles')
        .select('role')
        .eq('user_id', userId);
    if (rolesError) throw rolesError;

    const roles = normalizeRoles((roleRows || []).map((row: { role: string }) => row.role));
    const { data: profile, error: profileError } = await supabase
        .from('profiles')
        .select('email, full_name, display_name, account_status')
        .eq('id', userId)
        .single();
    if (profileError) throw profileError;

    const temporaryPassword = generateTemporaryPassword();

    const { error } = await supabase.auth.admin.updateUserById(userId, {
        password: temporaryPassword,
        user_metadata: {
            full_name: profile.full_name,
            display_name: profile.display_name,
            role: legacyProfileRole(roles),
            roles,
            account_status: profile.account_status || 'active',
            must_change_password: true
        },
        app_metadata: {
            role: legacyProfileRole(roles),
            roles,
            account_status: profile.account_status || 'active',
            must_change_password: true
        }
    });

    if (error) throw error;

    await syncUserAuthorizationState(supabase, userId, {
        email: profile.email,
        fullName: profile.full_name,
        displayName: profile.display_name,
        roles,
        mustChangePassword: true,
        accountStatus: profile.account_status || 'active'
    });

    await logAudit(
        supabase,
        actorUserId,
        'reset_user_password',
        { mustChangePassword: true },
        'user',
        userId
    );

    return jsonResponse({ success: true, temporaryPassword });
}

async function logError(supabase: any, service: string, errorType: string, message: string, details: any) {
    console.log(`[logError] Logging error: ${errorType} - ${message}`);
    const { error } = await supabase.from('system_errors').insert({
        service,
        error_type: errorType,
        message: message.substring(0, 1000), // Safety clip
        metadata: details,
        stack_trace: details.stack || null,
        severity: 'error'
    });

    if (error) {
        console.error('Failed to log error to DB:', error);
        return error;
    }
    return null;
}

async function handleSyntheticProbe(adminClient: any, userId: string) {
    const runId = crypto.randomUUID();
    const flowName = 'e2e_user_journey';
    const startTime = performance.now();

    // 0. Start Run Record
    const { error: startErr } = await adminClient
        .from('synthetic_runs')
        .insert({
            id: runId, // Pre-generate ID
            flow_name: flowName,
            status: 'running',
            environment: 'production',
            actor_user_id: userId
        });

    if (startErr) throw new Error('Failed to start synthetic run: ' + startErr.message);

    const steps: any[] = [];
    let overallStatus = 'ok';
    let overallError = null;

    // 1. Setup User Simulator Client
    let supabaseUrl = Deno.env.get('SUPABASE_URL')!;
    const supabaseAnonKey = Deno.env.get('SUPABASE_ANON_KEY')!;

    // FIX: Local Docker containers cannot reach 127.0.0.1; use host.docker.internal
    if (supabaseUrl.includes('127.0.0.1') || supabaseUrl.includes('localhost')) {
        supabaseUrl = 'http://host.docker.internal:54321';
    }

    const userClient = createClient(supabaseUrl, supabaseAnonKey);

    const email = Deno.env.get('E2E_USER_EMAIL') || 'admin@example.com';
    const password = Deno.env.get('E2E_USER_PASSWORD');

    if (!email || !password) {
        overallStatus = 'fail';
        overallError = 'Missing E2E_USER_PASSWORD in Server Env';
        // Log "Config Error" step?
    }

    try {
        if (overallStatus === 'ok') {
            // 2. Step 1: Login
            const stepLoginStart = performance.now();
            const { data: authData, error: authError } = await userClient.auth.signInWithPassword({
                email,
                password
            });
            const stepLoginDur = Math.round(performance.now() - stepLoginStart);

            steps.push({
                run_id: runId,
                step_name: 'login',
                status: authError ? 'fail' : 'ok',
                latency_ms: stepLoginDur,
                error_message: authError?.message || null,
                step_order: 1,
                details: { email }
            });

            if (authError || !authData.session) {
                throw new Error('Login failed: ' + (authError?.message || 'No session'));
            }

            // 3. Step 2: Fetch Inventory
            const stepInvStart = performance.now();
            const { error: invError } = await userClient
                .from('inventory')
                .select('id')
                .limit(1);
            const stepInvDur = Math.round(performance.now() - stepInvStart);

            steps.push({
                run_id: runId,
                step_name: 'inventory_read',
                status: invError ? 'fail' : 'ok',
                latency_ms: stepInvDur,
                error_message: invError?.message || null,
                step_order: 2
            });

            // 4. Step 3: Realtime Subscribe
            const stepRtStart = performance.now();
            let rtStatus = 'ok';
            let rtError = null;
            try {
                const channel = userClient.channel('synthetic-probe-' + Date.now());
                const subPromise = new Promise((resolve, reject) => {
                    const to = setTimeout(() => reject(new Error('Timeout')), 5000);
                    channel.subscribe((status: string) => { // Type check fix? status is string
                        if (status === 'SUBSCRIBED') { clearTimeout(to); resolve(status); }
                        else if (status === 'CHANNEL_ERROR' || status === 'TIMED_OUT') { clearTimeout(to); reject(new Error(status)); }
                    });
                });
                await subPromise;
                await userClient.removeChannel(channel);
            } catch (err: any) {
                rtStatus = 'fail';
                rtError = err.message || 'Realtime failed';
            }
            const stepRtDur = Math.round(performance.now() - stepRtStart);

            steps.push({
                run_id: runId,
                step_name: 'realtime_connect',
                status: rtStatus,
                latency_ms: stepRtDur,
                error_message: rtError,
                step_order: 3
            });

            if (rtStatus === 'fail') throw new Error('Realtime failed');
        }

    } catch (err: any) {
        overallStatus = 'fail';
        overallError = err.message || String(err);

        // Ensure we log a "crash" step if something blew up unpredictably
        if (steps.length === 0 || steps[steps.length - 1].status === 'ok') {
            const crashMsg = `${overallError} (URL: ${supabaseUrl})`;
            steps.push({
                run_id: runId,
                step_name: 'crash',
                status: 'fail',
                latency_ms: 0,
                error_message: crashMsg,
                step_order: 99
            });
        }
    }

    // 4. Log Steps
    if (steps.length > 0) {
        await adminClient.from('synthetic_steps').insert(steps);
    }

    // Check if any step failed
    if (steps.some(s => s.status !== 'ok')) {
        overallStatus = 'fail';
    }

    const duration = Math.round(performance.now() - startTime);

    // 5. Complete Run
    await adminClient
        .from('synthetic_runs')
        .update({
            status: overallStatus,
            duration_ms: duration,
            error_message: overallError
        })
        .eq('id', runId);

    // Audit Log
    await logAudit(adminClient, userId, 'synthetic_probe_manual', {
        runId,
        status: overallStatus
    });

    return jsonResponse({
        runId,
        status: overallStatus,
        steps,
        debug: { supabaseUrl }
    });
}

async function handleGetSystemErrors(adminClient: any, userId: string, payload: any = {}) {
    const { limit = 100, severity = null } = payload;

    let query = adminClient
        .from('system_errors')
        .select('*')
        .order('created_at', { ascending: false })
        .limit(limit);

    if (severity) {
        query = query.eq('severity', severity);
    }

    const { data, error } = await query;

    if (error) {
        console.error('Failed to fetch system_errors:', error);
        return jsonResponse({ error: 'DB Fetch Failed', details: error.message }, 500);
    }

    return jsonResponse(data);
}

// Fixed function definition
async function handleRunIntegrityCheck(adminClient: any, userId: string) {
    // 1. Start Run Record
    const { data: run, error: runErr } = await adminClient
        .from('integrity_runs')
        .insert({ status: 'running', actor_user_id: userId })
        .select()
        .single();

    if (runErr || !run) {
        throw new Error('Failed to start integrity run: ' + (runErr?.message || 'Unknown DB error'));
    }

    // 2. Fetch Enabled Checks
    const { data: checks } = await adminClient
        .from('integrity_checks')
        .select('*')
        .eq('is_enabled', true);

    if (!checks || checks.length === 0) {
        await adminClient.from('integrity_runs').update({ status: 'completed', summary: { total: 0 } }).eq('id', run.id);
        return jsonResponse({ run_id: run.id, summary: { total: 0, message: 'No checks enabled' } });
    }

    const summary = { total: checks.length, passed: 0, failed: 0, checks: {} as Record<string, any> };
    let hasGlobalFailures = false;

    // 3. Execute Checks
    for (const check of checks) {
        try {
            // Execute the raw SQL using our protected RPC
            const { data: violations, error: sqlErr } = await adminClient.rpc('exec_sql', { query: check.query });

            if (sqlErr) {
                summary.checks[check.code] = { status: 'error', error: sqlErr.message };
                continue; // Don't fail the whole run, just this check
            }

            if (violations && Array.isArray(violations) && violations.length > 0) {
                hasGlobalFailures = true;
                summary.failed++;
                summary.checks[check.code] = { status: 'failed', count: violations.length };

                // Batch insert violations
                const violationRows = violations.map((v: any) => ({
                    run_id: run.id,
                    check_name: check.check_name,
                    violating_record_id: String(v.id || 'unknown'),
                    details: v.details || v
                }));

                await adminClient.from('integrity_violations').insert(violationRows);
            } else {
                summary.passed++;
                summary.checks[check.code] = { status: 'pass' };
            }

        } catch (err: any) {
            summary.checks[check.code] = { status: 'crash', error: err.message || String(err) };
        }
    }

    // 4. Complete Run
    await adminClient
        .from('integrity_runs')
        .update({
            status: hasGlobalFailures ? 'failed' : 'completed',
            completed_at: new Date().toISOString(),
            summary: summary
        })
        .eq('id', run.id);

    return jsonResponse({ run_id: run.id, summary });
}
