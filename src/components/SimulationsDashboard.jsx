import React, { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { FlaskConical, Gauge, Activity, Zap, Box } from 'lucide-react';
import clsx from 'clsx';
import { GasLawSimulation } from './simulation/GasLawSimulation';
import { InteractivePHScale } from './simulation/InteractivePHScale';
import { FlammabilityLimitsDemo } from './simulation/FlammabilityLimitsDemo';
import { ReactionEnergyViewer } from './simulation/ReactionEnergyViewer';
import { EthanolMolecule3D } from './simulation/EthanolMolecule3D';
import { BunsenBurnerViewer } from './simulation/BunsenBurnerViewer';

export const SimulationsDashboard = () => {
    const { t } = useTranslation();
    const [activeTab, setActiveTab] = useState('gas-law');

    const tabs = [
        { id: 'gas-law', label: "Gas Laws", icon: Gauge, component: GasLawSimulation },
        { id: 'ph-scale', label: "Acids & Bases", icon: FlaskConical, component: InteractivePHScale },
        { id: 'flammability', label: "Safety Limits", icon: Activity, component: FlammabilityLimitsDemo },
        { id: 'energy', label: "Energy Profile", icon: Zap, component: ReactionEnergyViewer },
        { id: 'molecule', label: "3D Molecule", icon: Box, component: EthanolMolecule3D },
        { id: 'equipment', label: "Lab Equipment", icon: FlaskConical, component: BunsenBurnerViewer },
    ];

    const ActiveComponent = tabs.find(t => t.id === activeTab)?.component || GasLawSimulation;

    return (
        <div className="animate-fade-in space-y-6">
            <div className="flex flex-col md:flex-row md:items-end justify-between gap-6">
                <div className="space-y-2">
                    <h1 className="text-h1 flex items-center gap-3">
                        <FlaskConical className="text-indigo-600" />
                        Interactive Simulations
                    </h1>
                    <p className="text-sub text-lg max-w-2xl">
                        Explore core chemical concepts through virtual experiments and 3D models.
                    </p>
                </div>
            </div>

            {/* Tabs Navigation */}
            <div className="border-b border-gray-200 overflow-x-auto [&::-webkit-scrollbar]:hidden [-ms-overflow-style:none] [scrollbar-width:none]">
                <nav className="-mb-px flex space-x-8" aria-label="Tabs">
                    {tabs.map((tab) => (
                        <button
                            key={tab.id}
                            onClick={() => setActiveTab(tab.id)}
                            className={clsx(
                                "whitespace-nowrap py-4 px-1 border-b-2 font-medium text-sm flex items-center gap-2 transition-colors",
                                activeTab === tab.id
                                    ? "border-indigo-500 text-indigo-600"
                                    : "border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300"
                            )}
                        >
                            <tab.icon size={18} />
                            {tab.label}
                        </button>
                    ))}
                </nav>
            </div>

            {/* Active Simulation View */}
            <div className="min-h-[500px]">
                <div key={activeTab} className="animate-fade-in">
                    <ActiveComponent />
                </div>
            </div>
        </div>
    );
};
