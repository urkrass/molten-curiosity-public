import React, { useState } from 'react';
import { FileText, AlertTriangle, HeartPulse, Truck, Archive, Shield, Flame, Droplets, BookOpen, Info, Search } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import clsx from 'clsx';

export const SdsGuide = () => {
    const { t } = useTranslation();
    const [activeSection, setActiveSection] = useState(2); // Start with Hazards

    const SECTIONS = [
        { id: 1, icon: BookOpen, color: 'text-gray-500' }, // ID
        { id: 2, icon: AlertTriangle, color: 'text-red-600', highlight: true }, // Hazards
        { id: 3, icon: Info, color: 'text-gray-500' }, // Composition
        { id: 4, icon: HeartPulse, color: 'text-emerald-600', highlight: true }, // First Aid
        { id: 5, icon: Flame, color: 'text-orange-500' }, // Fire
        { id: 6, icon: Droplets, color: 'text-gray-600' }, // Spill
        { id: 7, icon: Archive, color: 'text-blue-600', highlight: true }, // Storage
        { id: 8, icon: Shield, color: 'text-indigo-600', highlight: true }, // PPE
        { id: 9, icon: Info, color: 'text-gray-400' },
        { id: 10, icon: AlertTriangle, color: 'text-amber-500' },
        { id: 11, icon: AlertTriangle, color: 'text-purple-600' },
        { id: 12, icon: Info, color: 'text-green-600' },
        { id: 13, icon: Info, color: 'text-gray-400' },
        { id: 14, icon: Truck, color: 'text-gray-500' },
        { id: 15, icon: Info, color: 'text-gray-400' },
        { id: 16, icon: Info, color: 'text-gray-400' }
    ];

    const CATEGORIES = [
        {
            title: t('learning_centre.sds.cat_prevention', 'Prevention & Safety (Read First)'),
            color: 'blue',
            sections: [1, 2, 7, 8]
        },
        {
            title: t('learning_centre.sds.cat_emergency', 'Emergency Response'),
            color: 'red',
            sections: [4, 5, 6]
        },
        {
            title: t('learning_centre.sds.cat_technical', 'Technical Data'),
            color: 'gray',
            sections: [3, 9, 10, 11, 12, 13, 14, 15, 16]
        }
    ];

    return (
        <div className="animate-in fade-in slide-in-from-bottom-2 duration-300">
            <div className="p-6 bg-gradient-to-r from-blue-600 to-cyan-700 rounded-2xl text-white shadow-lg mb-8">
                <h2 className="text-2xl font-bold mb-2 flex items-center gap-3">
                    <FileText />
                    {t('learning_centre.sds.title', 'SDS Decoder')}
                </h2>
                <p className="text-blue-100 max-w-3xl leading-relaxed">
                    {t('learning_centre.sds.subtitle', 'Safety Data Sheets can be overwhelming. Click on the sections below to understand what they mean and why they matter to your safety.')}
                </p>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">

                {/* Visual Document (Left Column) */}
                <div className="lg:col-span-5 bg-white rounded-xl border border-gray-200 shadow-sm select-none overflow-hidden flex flex-col h-[800px]">
                    <div className="bg-gray-100 p-4 border-b border-gray-200 flex items-center justify-between flex-shrink-0">
                        <div className="flex items-center gap-2">
                            <FileText size={20} className="text-gray-600" />
                            <span className="font-bold text-gray-700 text-sm">SAFETY DATA SHEET</span>
                        </div>
                        <div className="text-[10px] text-gray-400 font-mono">CHEM-2024-X</div>
                    </div>

                    <div className="overflow-y-auto flex-1 p-2 space-y-4 custom-scrollbar">
                        {CATEGORIES.map((cat, idx) => (
                            <div key={idx}>
                                <div className={clsx(
                                    "text-xs font-bold uppercase tracking-widest mb-2 px-2",
                                    cat.color === 'blue' && "text-blue-600",
                                    cat.color === 'red' && "text-red-500",
                                    cat.color === 'gray' && "text-gray-500"
                                )}>
                                    {cat.title}
                                </div>
                                <div className="space-y-1">
                                    {cat.sections.map(secId => {
                                        const section = SECTIONS.find(s => s.id === secId);
                                        const isActive = activeSection === secId;

                                        return (
                                            <button
                                                key={secId}
                                                onClick={() => setActiveSection(secId)}
                                                className={clsx(
                                                    "w-full text-left p-2.5 rounded-lg border transition-all duration-200 flex items-center gap-3 group relative overflow-hidden",
                                                    isActive
                                                        ? "bg-indigo-50 border-indigo-500 shadow-sm z-10"
                                                        : "bg-white border-gray-100 hover:border-indigo-200 hover:bg-gray-50"
                                                )}
                                            >
                                                <div className={clsx(
                                                    "w-6 h-6 rounded-md flex items-center justify-center flex-shrink-0 transition-colors text-[10px] font-bold font-mono",
                                                    isActive ? "bg-indigo-600 text-white" : "bg-gray-100 text-gray-500 group-hover:bg-indigo-100 group-hover:text-indigo-600"
                                                )}>
                                                    {secId}
                                                </div>

                                                <div className="flex-1 min-w-0">
                                                    <div className={clsx(
                                                        "text-xs font-bold truncate",
                                                        isActive ? "text-indigo-800" : "text-gray-600"
                                                    )}>
                                                        {t(`learning_centre.sds.sections.${secId}.title`, `Section ${secId}`)}
                                                    </div>
                                                </div>

                                                {section?.highlight && (
                                                    <div className="w-1.5 h-1.5 rounded-full bg-indigo-400 opacity-50"></div>
                                                )}
                                            </button>
                                        );
                                    })}
                                </div>
                            </div>
                        ))}

                        {/* Footer Spacer */}
                        <div className="h-4"></div>
                    </div>
                </div>

                {/* Decoder Panel (Right Column) */}
                <div className="lg:col-span-7 space-y-6 sticky top-6">
                    <div className="card p-8 border-t-4 border-blue-500 min-h-[400px]">
                        <div className="flex items-center gap-4 mb-6">
                            <div className="p-4 bg-blue-50 rounded-2xl text-blue-600 border border-blue-100 shadow-sm">
                                {React.createElement(SECTIONS.find(s => s.id === activeSection)?.icon || Info, { size: 32 })}
                            </div>
                            <div>
                                <div className="text-xs font-bold text-gray-400 uppercase tracking-widest mb-1">
                                    {t('learning_centre.sds.section_label', 'Section analysis')}
                                </div>
                                <h3 className="text-3xl font-bold text-gray-900">
                                    {t(`learning_centre.sds.sections.${activeSection}.title`)}
                                </h3>
                            </div>
                        </div>

                        <div className="space-y-6">
                            <div className="bg-blue-50/50 p-5 rounded-xl border border-blue-100">
                                <h4 className="flex items-center gap-2 text-blue-800 font-bold mb-2">
                                    <Info size={18} /> {t('learning_centre.sds.what_is_it', 'What is it?')}
                                </h4>
                                <p className="text-gray-700 leading-relaxed text-lg">
                                    {t(`learning_centre.sds.sections.${activeSection}.description`)}
                                </p>
                            </div>

                            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                                <div>
                                    <h4 className="flex items-center gap-2 text-gray-800 font-bold mb-3 uppercase text-sm tracking-wide">
                                        <Search size={16} /> {t('learning_centre.sds.look_for', 'Key Information to Look For')}
                                    </h4>
                                    <ul className="space-y-3">
                                        {(t(`learning_centre.sds.sections.${activeSection}.checklist`, { returnObjects: true }) || []).map((item, i) => (
                                            <li key={i} className="flex items-start gap-3 p-3 rounded-lg bg-gray-50 border border-gray-100 text-gray-700">
                                                <div className="mt-1 w-1.5 h-1.5 rounded-full bg-blue-500 flex-shrink-0"></div>
                                                <span className="text-sm">{item}</span>
                                            </li>
                                        ))}
                                    </ul>
                                </div>

                                <div className="space-y-4">
                                    {t(`learning_centre.sds.sections.${activeSection}.red_flag`) && (
                                        <div className="p-4 bg-red-50 border border-red-100 rounded-xl">
                                            <h4 className="flex items-center gap-2 text-red-700 font-bold mb-2 text-sm uppercase tracking-wide">
                                                <AlertTriangle size={16} /> Critical Warning
                                            </h4>
                                            <p className="text-red-800 text-sm leading-relaxed">
                                                {t(`learning_centre.sds.sections.${activeSection}.red_flag`)}
                                            </p>
                                        </div>
                                    )}

                                    {t(`learning_centre.sds.sections.${activeSection}.example`) && (
                                        <div className="p-4 bg-emerald-50 border border-emerald-100 rounded-xl">
                                            <h4 className="flex items-center gap-2 text-emerald-700 font-bold mb-2 text-sm uppercase tracking-wide">
                                                <BookOpen size={16} /> Real World Example
                                            </h4>
                                            <p className="text-emerald-800 text-sm leading-relaxed italic">
                                                "{t(`learning_centre.sds.sections.${activeSection}.example`)}"
                                            </p>
                                        </div>
                                    )}
                                </div>
                            </div>
                        </div>
                    </div>

                    <div className="card p-6 bg-amber-50 border-amber-100 flex items-start gap-4">
                        <Shield className="text-amber-500 flex-shrink-0" />
                        <div>
                            <h4 className="font-bold text-amber-800 mb-1">{t('learning_centre.sds.why_important', 'Why is this important?')}</h4>
                            <p className="text-amber-700 text-sm">
                                {t(`learning_centre.sds.sections.${activeSection}.importance`)}
                            </p>
                        </div>
                    </div>
                </div>
            </div>
        </div>
    );
};
