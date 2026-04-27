import React, { useState } from 'react';
import { Database, AlertTriangle } from 'lucide-react';
import { useAdminAction } from '../../../hooks/useAdminAction';
import { isDestructiveAllowed } from '../../../lib/appEnv';
import { useToast } from '../../../context/ToastContext';
import { ControlPlaneStatusBanner } from './ControlPlaneStatusBanner';

export const ActionsPanel = ({ controlPlaneStatus }) => {
    const { invoke: logAction } = useAdminAction();
    const { success, error: showError } = useToast();
    const [seeding, setSeeding] = useState(false);
    const canRunControlPlaneActions = controlPlaneStatus?.canRunActions ?? true;

    const handleSeed = async () => {
        if (!canRunControlPlaneActions) return;
        if (!confirm('Are you sure? This will wipe and re-seed data.')) return;

        setSeeding(true);
        try {
            await logAction('log_audit_event', { action: 'seed_database', details: { status: 'started' } });

            // Dynamic import to keep bundle small
            const { seedDatabase } = await import('../../../lib/seed');
            await seedDatabase();

            await logAction('log_audit_event', { action: 'seed_database', details: { status: 'completed' } });
            success('Database seeded successfully.');
        } catch (err) {
            showError('Seeding failed: ' + err.message);
        } finally {
            setSeeding(false);
        }
    };

    if (!isDestructiveAllowed) {
        return (
            <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-6 space-y-4 opacity-75">
                <div className="flex items-center gap-2 text-lg font-semibold text-gray-500">
                    <Database size={20} />
                    <h3>Database Actions</h3>
                </div>
                <div className="p-4 bg-gray-50 border border-gray-100 rounded-lg text-center text-sm text-gray-500">
                    <p>Destructive actions are disabled in this environment.</p>
                </div>
            </div>
        );
    }

    return (
        <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-6 space-y-4">
            <div className="flex items-center gap-2 text-lg font-semibold text-gray-900">
                <Database size={20} />
                <h3>Database Actions</h3>
            </div>

            <ControlPlaneStatusBanner status={controlPlaneStatus} compact />

            <div className="p-4 bg-amber-50 border border-amber-100 rounded-lg">
                <div className="flex items-start gap-3">
                    <AlertTriangle className="text-amber-600 mt-1" size={18} />
                    <div>
                        <h4 className="text-sm font-bold text-amber-900">Reset & Seed Database</h4>
                        <p className="text-xs text-amber-700 mt-1 mb-3">
                            This will delete existing data and populate the database with test records.
                            Only available in development environments.
                        </p>
                        <button
                            onClick={handleSeed}
                            disabled={seeding || !canRunControlPlaneActions}
                            className="btn btn-sm bg-white border-amber-200 text-amber-800 hover:bg-amber-100"
                        >
                            {seeding ? 'Seeding...' : 'Seed Database'}
                        </button>
                    </div>
                </div>
            </div>
        </div>
    );
};
