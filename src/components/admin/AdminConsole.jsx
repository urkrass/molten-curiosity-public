import React from 'react';
import { EnvironmentBadge } from '../ui/EnvironmentBadge';
import { HealthPanel } from './components/HealthPanel';
import { SecurityPanel } from './components/SecurityPanel';
import { ActionsPanel } from './components/ActionsPanel';

import { SyntheticPanel } from './components/SyntheticPanel';
import { ErrorLogPanel } from './components/ErrorLogPanel';
import { IntegrityPanel } from './components/IntegrityPanel';

import { OpsChecklistPanel } from './components/OpsChecklistPanel';
import { AutomationPanel } from './components/AutomationPanel';
import { DemoControls } from '../demo/DemoControls';
import { UserManagementPanel } from './components/UserManagementPanel';
import { useAuth } from '../../context/AuthContext';
import { useControlPlaneStatus } from '../../hooks/useControlPlaneStatus';
import { ControlPlaneStatusBanner } from './components/ControlPlaneStatusBanner';

import clsx from 'clsx';

export const AdminConsole = () => {
    const { canManageAccounts } = useAuth();
    const controlPlaneStatus = useControlPlaneStatus();
    const [activeTab, setActiveTab] = React.useState('automation');

    return (
        <div className="max-w-6xl mx-auto p-8 animate-fade-in space-y-6">
            <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                <div>
                    <h1 className="text-3xl font-bold text-gray-900">Admin Console</h1>
                    <p className="text-sm text-gray-500">
                        Server-Authoritative Control Plane
                    </p>
                </div>
                <div className="flex items-center gap-2">
                    <EnvironmentBadge />
                    <div className="badge badge-neutral">Master-admin only</div>
                </div>
            </div>

            <ControlPlaneStatusBanner status={controlPlaneStatus} />

            {/* Tab Navigation */}
            <div className="flex border-b border-gray-200 mb-6">
                <button
                    onClick={() => setActiveTab('users')}
                    className={clsx(
                        "px-6 py-3 text-sm font-medium border-b-2 transition-colors",
                        activeTab === 'users'
                            ? "border-fuchsia-500 text-fuchsia-600"
                            : "border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300",
                        !canManageAccounts() && "hidden"
                    )}
                >
                    Users
                </button>
                <button
                    onClick={() => setActiveTab('automation')}
                    className={clsx(
                        "px-6 py-3 text-sm font-medium border-b-2 transition-colors",
                        activeTab === 'automation'
                            ? "border-indigo-500 text-indigo-600"
                            : "border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300"
                    )}
                >
                    Automation
                </button>
                <button
                    onClick={() => setActiveTab('demo')}
                    className={clsx(
                        "px-6 py-3 text-sm font-medium border-b-2 transition-colors",
                        activeTab === 'demo'
                            ? "border-primary-500 text-primary-600"
                            : "border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300"
                    )}
                >
                    Demo
                </button>
                <button
                    onClick={() => setActiveTab('health')}
                    className={clsx(
                        "px-6 py-3 text-sm font-medium border-b-2 transition-colors",
                        activeTab === 'health'
                            ? "border-emerald-500 text-emerald-600"
                            : "border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300"
                    )}
                >
                    System Health
                </button>
                <button
                    onClick={() => setActiveTab('security')}
                    className={clsx(
                        "px-6 py-3 text-sm font-medium border-b-2 transition-colors",
                        activeTab === 'security'
                            ? "border-amber-500 text-amber-600"
                            : "border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300"
                    )}
                >
                    Security & Admin
                </button>
            </div>

            {/* Tab Content */}
            <div className="min-h-[500px]">
                {activeTab === 'users' && canManageAccounts() && (
                    <div className="animate-fade-in">
                        <UserManagementPanel controlPlaneStatus={controlPlaneStatus} />
                    </div>
                )}

                {activeTab === 'automation' && (
                    <div className="animate-fade-in">
                        <AutomationPanel controlPlaneStatus={controlPlaneStatus} />
                    </div>
                )}

                {activeTab === 'demo' && (
                    <div className="max-w-4xl mx-auto py-4 animate-fade-in">
                        <h2 className="text-xl font-bold mb-6">Demo Configuration</h2>
                        <DemoControls />
                    </div>
                )}

                {activeTab === 'health' && (
                    <div className="grid grid-cols-1 gap-6 animate-fade-in">
                        <HealthPanel controlPlaneStatus={controlPlaneStatus} />
                        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                            <IntegrityPanel controlPlaneStatus={controlPlaneStatus} />
                            <SyntheticPanel controlPlaneStatus={controlPlaneStatus} />
                        </div>
                    </div>
                )}

                {activeTab === 'security' && (
                    <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 animate-fade-in">
                        <div className="space-y-6">
                            <SecurityPanel controlPlaneStatus={controlPlaneStatus} />
                            <ActionsPanel controlPlaneStatus={controlPlaneStatus} />
                        </div>
                        <div className="space-y-6">
                            <ErrorLogPanel />
                            <OpsChecklistPanel />
                        </div>
                    </div>
                )}
            </div>
        </div>
    );
};
