import { supabase } from './supabase';

const NON_2XX_REGEX = /edge function returned a non-2xx status code/i;
const REQUEST_FAILED_REGEX = /failed to send a request to the edge function/i;

const parseErrorBody = async (responseLike) => {
    if (!responseLike || typeof responseLike !== 'object') {
        return null;
    }

    const response = responseLike.clone?.() || responseLike;
    const contentType = response.headers?.get?.('content-type') || '';

    if (contentType.includes('application/json') && response.json) {
        try {
            return await response.json();
        } catch {
            return null;
        }
    }

    if (response.text) {
        try {
            const text = await response.text();
            return text ? { error: text } : null;
        } catch {
            return null;
        }
    }

    return null;
};

export class AdminActionError extends Error {
    constructor(message, meta = {}) {
        super(message);
        this.name = 'AdminActionError';
        this.adminAction = meta;
    }
}

export const classifyAdminActionFailure = async (fnError) => {
    const response = fnError?.context?.response || fnError?.context || null;
    const status = typeof response?.status === 'number' ? response.status : null;
    const payload = await parseErrorBody(response);
    const rawMessage = String(fnError?.message || '');

    if (status === 401) {
        return {
            status,
            code: 'session_invalid',
            message: 'Your master-admin session is no longer valid. Please sign in again.',
            hint: payload?.hint || 'Sign in again to refresh the school-local session.',
            details: payload?.details || null,
            payload,
            rawMessage
        };
    }

    if (status === 403) {
        return {
            status,
            code: 'forbidden',
            message: payload?.error || 'This control-plane action is available only to the master administrator.',
            hint: payload?.hint || 'Use the master-admin account to access the Admin Console.',
            details: payload?.details || null,
            payload,
            rawMessage
        };
    }

    const looksRuntimeUnavailable = status === 502
        || status === 503
        || status === 504
        || (!status && (
            NON_2XX_REGEX.test(rawMessage)
            || REQUEST_FAILED_REGEX.test(rawMessage)
            || /network/i.test(rawMessage)
            || /fetch/i.test(rawMessage)
        ));

    if (looksRuntimeUnavailable) {
        return {
            status,
            code: 'runtime_unavailable',
            message: 'Control plane runtime is unavailable.',
            hint: 'Start the local Supabase edge functions and try again.',
            details: payload?.details || null,
            payload,
            rawMessage
        };
    }

    return {
        status,
        code: 'http_error',
        message: payload?.error || payload?.details || payload?.hint || rawMessage || 'Admin action failed.',
        hint: payload?.hint || null,
        details: payload?.details || null,
        payload,
        rawMessage
    };
};

export const invokeAdminAction = async (action, payload = {}, options = {}) => {
    const { retryOn401 = true } = options;

    const { data: sessionData } = await supabase.auth.getSession();
    let token = sessionData?.session?.access_token;

    if (!token) {
        throw new AdminActionError('You must be signed in as the master administrator.', {
            status: 401,
            code: 'session_invalid',
            hint: 'Sign in with the master-admin account to use the control plane.'
        });
    }

    const invokeWithToken = async (tokenValue) => supabase.functions.invoke('admin-action', {
        body: { action, payload },
        headers: {
            Authorization: `Bearer ${tokenValue}`
        }
    });

    let { data, error } = await invokeWithToken(token);

    if (error) {
        let classification = await classifyAdminActionFailure(error);

        if (classification.status === 401 && retryOn401) {
            const { data: refreshedSession } = await supabase.auth.refreshSession();
            const refreshedToken = refreshedSession?.session?.access_token;

            if (refreshedToken && refreshedToken !== token) {
                token = refreshedToken;
                const retry = await invokeWithToken(refreshedToken);
                data = retry.data;
                error = retry.error;
                if (!error) {
                    return data;
                }
                classification = await classifyAdminActionFailure(error);
            }
        }

        if (classification.code === 'session_invalid') {
            await supabase.auth.signOut({ scope: 'local' });
        }

        throw new AdminActionError(classification.message, classification);
    }

    if (data?.error && data?.status !== 'fail') {
        throw new AdminActionError(String(data.error), {
            status: 200,
            code: 'action_error',
            hint: data?.hint || null,
            details: data?.details || null,
            payload: data
        });
    }

    return data;
};
