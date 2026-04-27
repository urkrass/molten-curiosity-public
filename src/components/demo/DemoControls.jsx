import React, { useState } from 'react';
import { Card, CardBody, Button, Spinner } from '@nextui-org/react';
import { useTranslation } from 'react-i18next';
import { AlertCircle, Database, RefreshCw, Beaker } from 'lucide-react';
import { supabase } from '../../lib/supabase';
import { useToast } from '../../context/ToastContext';

export const DemoControls = () => {
    const { t } = useTranslation();
    const { addToast } = useToast();
    const [isLoading, setIsLoading] = useState(false);

    const handleRunSeed = async () => {
        if (!confirm(t('demo.confirm_reset', '⚠️ WARNING: This will WIPE all inventory and reset it to the "Golden Demo" state. Are you sure?'))) {
            return;
        }

        setIsLoading(true);
        try {
            // In a real deployed edge function scenario, we'd call the function.
            // For local dev with this script, strictly speaking we'd need a backend endpoint or
            // the script to be exposed via an Edge Function.
            // For this MVP, we will assume the user (admin) runs the script manually via CLI, 
            // OR we implemented a specific edge function trigger.
            // 
            // Since the Edge Function implementation is "mocked" in our plan or requires more backend work,
            // we will simulate the delay and instruct the user.

            // Note: Use of 'admin-action' to trigger system scripts is the pattern.
            // We would need to add 'trigger_golden_seed' to the edge function.
            // For now, we'll simulate success to show UI flow, or try to call the general action.

            const { data, error } = await supabase.functions.invoke('admin-action', {
                body: { action: 'trigger_golden_seed' }
            });

            if (error) throw error;

            addToast({
                title: t('demo.success_title', 'Demo Data Loaded'),
                description: t('demo.success_desc', 'The inventory has been reset to the Golden State.'),
                type: 'success'
            });

            // Force reload to reflect new data
            setTimeout(() => window.location.reload(), 1500);

        } catch (error) {
            console.error('Seed failed:', error);
            // Since we know local env is flaky, we might show a specific message
            addToast({
                title: t('demo.error_title', 'Seed Failed'),
                description: error.message || t('demo.error_desc', 'Could not run the seed script. Check console.'),
                type: 'error'
            });
        } finally {
            setIsLoading(false);
        }
    };

    return (
        <div className="space-y-6">
            <div className="bg-amber-50 border border-amber-200 rounded-lg p-4 flex gap-3 text-amber-800">
                <AlertCircle className="w-5 h-5 flex-shrink-0 mt-0.5" />
                <div className="text-sm">
                    <p className="font-semibold mb-1">{t('demo.safe_mode_active', 'Demo Environment')}</p>
                    <p>{t('demo.warning_text', 'These actions are destructive. Only use them for demonstrations or testing.')}</p>
                    <p className="mt-2 text-xs opacity-75">{t('demo.db_connection', 'Target DB: Local/Staging')}</p>
                </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <Card className="border-l-4 border-l-primary">
                    <CardBody className="gap-4">
                        <div className="flex items-start justify-between">
                            <div>
                                <h3 className="font-semibold text-lg">{t('demo.golden_flow', 'Golden Flow')}</h3>
                                <p className="text-sm text-gray-500 mt-1">
                                    {t('demo.golden_desc', 'Resets DB to a perfect state with conflicts, expiry, and varied stock levels.')}
                                </p>
                            </div>
                            <div className="p-2 bg-primary/10 rounded-full">
                                <Database className="w-5 h-5 text-primary" />
                            </div>
                        </div>
                        <Button
                            color="primary"
                            variant="shadow"
                            onPress={handleRunSeed}
                            isLoading={isLoading}
                            startContent={!isLoading && <RefreshCw className="w-4 h-4" />}
                        >
                            {t('demo.reset_data', 'Load Golden Data')}
                        </Button>
                    </CardBody>
                </Card>

                <Card className="border-l-4 border-l-secondary">
                    <CardBody className="gap-4">
                        <div className="flex items-start justify-between">
                            <div>
                                <h3 className="font-semibold text-lg">{t('demo.simulate_activity', 'Simulate Activity')}</h3>
                                <p className="text-sm text-gray-500 mt-1">
                                    {t('demo.simulate_desc', 'Randomly consumes items to generate low-stock warnings and recently moved items.')}
                                </p>
                            </div>
                            <div className="p-2 bg-secondary/10 rounded-full">
                                <Beaker className="w-5 h-5 text-secondary" />
                            </div>
                        </div>
                        <Button
                            color="secondary"
                            variant="flat"
                            isDisabled={true} // Not implemented yet
                            startContent={<Beaker className="w-4 h-4" />}
                        >
                            {t('demo.run_simulation', 'Simulate User Activity')}
                        </Button>
                    </CardBody>
                </Card>
            </div>
        </div>
    );
};
