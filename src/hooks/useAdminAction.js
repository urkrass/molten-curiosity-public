import { useState, useCallback } from 'react';
import { useToast } from '../context/ToastContext';
import { invokeAdminAction } from '../lib/adminActionClient';

export const useAdminAction = () => {
    const [loading, setLoading] = useState(false);
    const { error: showError } = useToast();

    const invoke = useCallback(async (action, payload = {}, options = {}) => {
        const { showErrorToast = true, retryOn401 = true } = options;
        setLoading(true);
        try {
            return await invokeAdminAction(action, payload, { retryOn401 });
        } catch (err) {
            if (showErrorToast) {
                showError(err.message || 'Action failed');
            }
            throw err;
        } finally {
            setLoading(false);
        }
    }, [showError]);

    return { runAction: invoke, invoke, loading };
};
