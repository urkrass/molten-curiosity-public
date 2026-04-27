import { useCallback, useEffect, useState } from 'react';
import { AdminActionError, invokeAdminAction } from '../lib/adminActionClient';

const createStatus = (overrides = {}) => ({
    state: 'checking',
    kind: 'checking',
    message: 'Checking control plane runtime...',
    hint: null,
    lastCheckedAt: null,
    canRunActions: false,
    ...overrides
});

export const useControlPlaneStatus = ({ enabled = true, pollIntervalMs = 30000 } = {}) => {
    const [status, setStatus] = useState(() => createStatus({
        state: enabled ? 'checking' : 'idle',
        kind: enabled ? 'checking' : 'idle',
        message: enabled ? 'Checking control plane runtime...' : 'Control plane status idle.'
    }));

    const refresh = useCallback(async () => {
        if (!enabled) {
            const idleStatus = createStatus({
                state: 'idle',
                kind: 'idle',
                message: 'Control plane status idle.',
                canRunActions: false,
                lastCheckedAt: new Date().toISOString()
            });
            setStatus(idleStatus);
            return idleStatus;
        }

        setStatus((current) => createStatus({
            ...current,
            state: current.state === 'ready' ? 'ready' : 'checking',
            kind: current.kind === 'ready' ? 'ready' : 'checking',
            message: current.state === 'ready' ? current.message : 'Checking control plane runtime...'
        }));

        try {
            const data = await invokeAdminAction('ping', {}, { retryOn401: false });

            if (data?.status === 'fail') {
                const failedStatus = createStatus({
                    state: 'degraded',
                    kind: 'action_failure',
                    message: data.error || 'The control plane reported a probe failure.',
                    hint: data?.details?.hint || 'Inspect the edge function logs for the failing action.',
                    lastCheckedAt: new Date().toISOString(),
                    canRunActions: false
                });
                setStatus(failedStatus);
                return failedStatus;
            }

            const readyStatus = createStatus({
                state: 'ready',
                kind: 'ready',
                message: 'Control plane runtime is ready.',
                hint: null,
                lastCheckedAt: new Date().toISOString(),
                canRunActions: true
            });
            setStatus(readyStatus);
            return readyStatus;
        } catch (error) {
            const meta = error instanceof AdminActionError ? error.adminAction : null;
            const failedStatus = createStatus({
                state: meta?.code === 'runtime_unavailable' ? 'unavailable' : 'blocked',
                kind: meta?.code || 'unknown',
                message: meta?.message || error?.message || 'Control plane status check failed.',
                hint: meta?.hint || null,
                lastCheckedAt: new Date().toISOString(),
                canRunActions: false
            });
            setStatus(failedStatus);
            return failedStatus;
        }
    }, [enabled]);

    useEffect(() => {
        if (!enabled) {
            setStatus(createStatus({
                state: 'idle',
                kind: 'idle',
                message: 'Control plane status idle.',
                canRunActions: false
            }));
            return undefined;
        }

        let cancelled = false;

        const refreshSafely = async () => {
            const nextStatus = await refresh();
            if (cancelled) return;
            setStatus(nextStatus);
        };

        refreshSafely();
        const intervalId = window.setInterval(refreshSafely, pollIntervalMs);

        return () => {
            cancelled = true;
            window.clearInterval(intervalId);
        };
    }, [enabled, pollIntervalMs, refresh]);

    return {
        ...status,
        isReady: status.state === 'ready',
        isChecking: status.state === 'checking',
        refresh
    };
};
