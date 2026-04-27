import React, { useState, useMemo, useEffect } from 'react';
import { jsPDF } from "jspdf";
import { BookOpen, Shield, AlertTriangle, Info, Beaker, Flame, Search, ClipboardList, ShieldCheck, Siren, CheckCircle2, FileText, Download, PenTool, Sparkles } from 'lucide-react';
import { Modal, ModalContent, ModalHeader, ModalBody, ModalFooter, Button, useDisclosure, Textarea, Input } from "@nextui-org/react";
import clsx from 'clsx';
import { GHS_LABELS } from '../data/ghsData';
import { COMPATIBILITY_MATRIX, getIncompatibleTypes } from '../data/compatibilityRules';
import { useTranslation } from 'react-i18next';
import { SdsGuide } from './learning/SdsGuide';
import { StorageGame } from './learning/StorageGame';

const RAMP_TONES = {
    indigo: {
        soft: 'bg-indigo-50 text-indigo-700 border-indigo-200',
        accent: 'text-indigo-600'
    },
    amber: {
        soft: 'bg-amber-50 text-amber-700 border-amber-200',
        accent: 'text-amber-600'
    },
    emerald: {
        soft: 'bg-emerald-50 text-emerald-700 border-emerald-200',
        accent: 'text-emerald-600'
    },
    rose: {
        soft: 'bg-rose-50 text-rose-700 border-rose-200',
        accent: 'text-rose-600'
    }
};

const createEmptyGuidedNote = () => ({ observation: '', risk: '', control: '' });

const hasGuidedContent = (note) => {
    if (!note) return false;
    return [note.observation, note.risk, note.control].some((value) => value && value.trim().length > 0);
};

const syncGuidedNotes = (steps, prevNotes = {}) => {
    let changed = false;
    const next = {};

    steps.forEach((step) => {
        const count = Array.isArray(step.checklist) ? step.checklist.length : 0;
        const existing = Array.isArray(prevNotes[step.id]) ? prevNotes[step.id] : [];
        const items = [];

        for (let i = 0; i < count; i += 1) {
            if (existing[i]) {
                items.push(existing[i]);
            } else {
                items.push(createEmptyGuidedNote());
                changed = true;
            }
        }

        if (existing.length !== count) changed = true;
        next[step.id] = items;
    });

    return { next, changed };
};

export const LearningCentre = () => {
    const { t } = useTranslation();
    const [activeTab, setActiveTab] = useState('labels');
    const [activeRampStep, setActiveRampStep] = useState(0);
    const { isOpen, onOpen, onOpenChange } = useDisclosure();
    const [selectedLabel, setSelectedLabel] = useState(null);
    const [selectedStorageLabel, setSelectedStorageLabel] = useState(null);

    const [rampForm, setRampForm] = useState({
        title: ''
    });
    const [rampManualNotes, setRampManualNotes] = useState({
        recognize: '',
        assess: '',
        minimize: '',
        prepare: ''
    });
    const [rampGuidedNotes, setRampGuidedNotes] = useState({
        recognize: [],
        assess: [],
        minimize: [],
        prepare: []
    });
    const [rampOpenItems, setRampOpenItems] = useState({
        recognize: [],
        assess: [],
        minimize: [],
        prepare: []
    });
    const [rampPanels, setRampPanels] = useState({
        checklist: true,
        examples: false,
        generator: false
    });

    const RAMP_STEPS = useMemo(() => [
        {
            id: 'recognize',
            letter: 'R',
            title: t('learning_centre.ramp.steps.recognize.title'),
            color: 'indigo',
            icon: <Search size={32} />,
            short: t('learning_centre.ramp.steps.recognize.short'),
            description: t('learning_centre.ramp.steps.recognize.description'),
            nextAction: t('learning_centre.ramp.steps.recognize.next_action'),
            mistake: t('learning_centre.ramp.steps.recognize.mistake'),
            why: t('learning_centre.ramp.steps.recognize.why'),
            checklist: t('learning_centre.ramp.steps.recognize.checklist', { returnObjects: true }),
            examples: t('learning_centre.ramp.steps.recognize.examples', { returnObjects: true })
        },
        {
            id: 'assess',
            letter: 'A',
            title: t('learning_centre.ramp.steps.assess.title'),
            color: 'amber',
            icon: <ClipboardList size={32} />,
            short: t('learning_centre.ramp.steps.assess.short'),
            description: t('learning_centre.ramp.steps.assess.description'),
            nextAction: t('learning_centre.ramp.steps.assess.next_action'),
            mistake: t('learning_centre.ramp.steps.assess.mistake'),
            why: t('learning_centre.ramp.steps.assess.why'),
            checklist: t('learning_centre.ramp.steps.assess.checklist', { returnObjects: true }),
            examples: t('learning_centre.ramp.steps.assess.examples', { returnObjects: true })
        },
        {
            id: 'minimize',
            letter: 'M',
            title: t('learning_centre.ramp.steps.minimize.title'),
            color: 'emerald',
            icon: <ShieldCheck size={32} />,
            short: t('learning_centre.ramp.steps.minimize.short'),
            description: t('learning_centre.ramp.steps.minimize.description'),
            nextAction: t('learning_centre.ramp.steps.minimize.next_action'),
            mistake: t('learning_centre.ramp.steps.minimize.mistake'),
            why: t('learning_centre.ramp.steps.minimize.why'),
            checklist: t('learning_centre.ramp.steps.minimize.checklist', { returnObjects: true }),
            examples: t('learning_centre.ramp.steps.minimize.examples', { returnObjects: true })
        },
        {
            id: 'prepare',
            letter: 'P',
            title: t('learning_centre.ramp.steps.prepare.title'),
            color: 'rose',
            icon: <Siren size={32} />,
            short: t('learning_centre.ramp.steps.prepare.short'),
            description: t('learning_centre.ramp.steps.prepare.description'),
            nextAction: t('learning_centre.ramp.steps.prepare.next_action'),
            mistake: t('learning_centre.ramp.steps.prepare.mistake'),
            why: t('learning_centre.ramp.steps.prepare.why'),
            checklist: t('learning_centre.ramp.steps.prepare.checklist', { returnObjects: true }),
            examples: t('learning_centre.ramp.steps.prepare.examples', { returnObjects: true })
        }
    ], [t]);

    const rampSections = ['recognize', 'assess', 'minimize', 'prepare'];
    const activeStep = RAMP_STEPS[activeRampStep];
    const stepTone = RAMP_TONES[activeStep?.color] || RAMP_TONES.indigo;
    const activeChecklist = Array.isArray(activeStep?.checklist) ? activeStep.checklist : [];
    const activeGuidedNotes = rampGuidedNotes[activeStep?.id] || [];
    const activeChecklistCount = activeChecklist.length;
    const activeCheckedCount = activeGuidedNotes.filter(hasGuidedContent).length;
    const activeChecklistProgress = activeChecklistCount > 0
        ? Math.round((activeCheckedCount / activeChecklistCount) * 100)
        : 0;
    const observationLabel = t('learning_centre.ramp.checklist.observation_label', { defaultValue: 'Observation' });
    const riskLabel = t('learning_centre.ramp.checklist.risk_label', { defaultValue: 'Risk notes' });
    const controlLabel = t('learning_centre.ramp.checklist.control_label', { defaultValue: 'Controls' });

    useEffect(() => {
        setRampGuidedNotes((prev) => {
            const { next, changed } = syncGuidedNotes(RAMP_STEPS, prev);
            return changed ? next : prev;
        });
    }, [RAMP_STEPS]);

    const toggleRampItem = (stepId, index) => {
        setRampOpenItems((prev) => {
            const current = new Set(prev[stepId] || []);
            if (current.has(index)) {
                current.delete(index);
            } else {
                current.add(index);
            }
            return {
                ...prev,
                [stepId]: Array.from(current)
            };
        });
    };

    const updateGuidedNote = (stepId, index, field, value) => {
        setRampGuidedNotes((prev) => {
            const stepNotes = Array.isArray(prev[stepId]) ? [...prev[stepId]] : [];
            const current = stepNotes[index] || createEmptyGuidedNote();
            stepNotes[index] = { ...current, [field]: value };
            return {
                ...prev,
                [stepId]: stepNotes
            };
        });
    };

    const guidedTextByStep = useMemo(() => {
        const texts = {};
        RAMP_STEPS.forEach((step) => {
            const checklistItems = Array.isArray(step.checklist) ? step.checklist : [];
            const notes = Array.isArray(rampGuidedNotes[step.id]) ? rampGuidedNotes[step.id] : [];
            const lines = [];

            notes.forEach((note, index) => {
                if (!hasGuidedContent(note)) return;
                const title = checklistItems[index] || `${step.title} ${index + 1}`;
                const parts = [];

                if (note.observation && note.observation.trim().length > 0) {
                    parts.push(`${observationLabel}: ${note.observation.trim()}`);
                }
                if (note.risk && note.risk.trim().length > 0) {
                    parts.push(`${riskLabel}: ${note.risk.trim()}`);
                }
                if (note.control && note.control.trim().length > 0) {
                    parts.push(`${controlLabel}: ${note.control.trim()}`);
                }

                if (parts.length > 0) {
                    lines.push(`- ${title}: ${parts.join(' | ')}`);
                }
            });

            texts[step.id] = lines.join('\n');
        });
        return texts;
    }, [RAMP_STEPS, rampGuidedNotes, observationLabel, riskLabel, controlLabel]);

    const completedSections = rampSections.filter((key) => {
        const guided = (guidedTextByStep[key] || '').trim();
        const manual = (rampManualNotes[key] || '').trim();
        return guided.length > 0 || manual.length > 0;
    });
    const completionPercent = Math.round((completedSections.length / rampSections.length) * 100);
    const missingSections = rampSections.filter((key) => !completedSections.includes(key));
    const missingSectionTitles = missingSections.map((key) => t(`learning_centre.ramp.steps.${key}.title`));
    const hasMissingSections = missingSectionTitles.length > 0;

    const SAFETY_RULES = [
        {
            title: t('learning_centre.rules.attire.title'),
            description: t('learning_centre.rules.attire.description'),
            icon: '🥼'
        },
        {
            title: t('learning_centre.rules.food.title'),
            description: t('learning_centre.rules.food.description'),
            icon: '🚫'
        },
        {
            title: t('learning_centre.rules.ppe.title'),
            description: t('learning_centre.rules.ppe.description'),
            icon: '👓'
        },
        {
            title: t('learning_centre.rules.exits.title'),
            description: t('learning_centre.rules.exits.description'),
            icon: '🔥'
        }
    ];

    const EQUIPMENT_GUIDE = [
        {
            key: 'goggles',
            // name, use, tip will be fetched dynamically or we can pre-fetch
            name: t('learning_centre.equipment.goggles.name'),
            use: t('learning_centre.equipment.goggles.use'),
            tip: t('learning_centre.equipment.goggles.tip')
        },
        {
            key: 'coat',
            name: t('learning_centre.equipment.coat.name'),
            use: t('learning_centre.equipment.coat.use'),
            tip: t('learning_centre.equipment.coat.tip')
        },
        {
            key: 'gloves',
            name: t('learning_centre.equipment.gloves.name'),
            use: t('learning_centre.equipment.gloves.use'),
            tip: t('learning_centre.equipment.gloves.tip')
        },
        {
            key: 'hood',
            name: t('learning_centre.equipment.hood.name'),
            use: t('learning_centre.equipment.hood.use'),
            tip: t('learning_centre.equipment.hood.tip')
        }
    ];

    const handleTitleChange = (e) => {
        setRampForm({ ...rampForm, title: e.target.value });
    };

    const handleManualNotesChange = (e) => {
        const { name, value } = e.target;
        setRampManualNotes((prev) => ({
            ...prev,
            [name]: value
        }));
    };

    const generatePDF = () => {
        const doc = new jsPDF();

        doc.setFontSize(22);
        doc.setTextColor(79, 70, 229); // Indigo 600
        doc.text("RAMP Risk Assessment", 20, 20);

        doc.setFontSize(12);
        doc.setTextColor(0, 0, 0);
        doc.text(`Project Title: ${rampForm.title || t('learning_centre.ramp.generator.project_placeholder')}`, 20, 35);
        doc.text(`Date: ${new Date().toLocaleDateString()}`, 20, 42);

        let yPos = 55;
        const pageHeight = doc.internal.pageSize.height;

        const addSection = (title, content, color) => {
            if (yPos > pageHeight - 40) {
                doc.addPage();
                yPos = 20;
            }

            doc.setFontSize(14);
            doc.setTextColor(color[0], color[1], color[2]);
            doc.text(title, 20, yPos);
            yPos += 8;

            doc.setFontSize(11);
            doc.setTextColor(50, 50, 50);
            const lines = doc.splitTextToSize(content || 'No details provided.', 170);
            doc.text(lines, 20, yPos);
            yPos += (lines.length * 6) + 12;
        };

        const buildSectionContent = (stepId) => {
            const guided = (guidedTextByStep[stepId] || '').trim();
            const manual = (rampManualNotes[stepId] || '').trim();
            const additionalLabel = t('learning_centre.ramp.generator.additional_notes', { defaultValue: 'Additional notes' });

            if (guided && manual) {
                return `${guided}\n\n${additionalLabel}:\n${manual}`;
            }

            return guided || manual || '';
        };

        addSection(t('learning_centre.ramp.steps.recognize.title'), buildSectionContent('recognize'), [79, 70, 229]);
        addSection(t('learning_centre.ramp.steps.assess.title'), buildSectionContent('assess'), [217, 119, 6]);
        addSection(t('learning_centre.ramp.steps.minimize.title'), buildSectionContent('minimize'), [5, 150, 105]);
        addSection(t('learning_centre.ramp.steps.prepare.title'), buildSectionContent('prepare'), [225, 29, 72]);

        doc.save(`${(rampForm.title || 'assessment').replace(/\s+/g, '_')}_RAMP.pdf`);
    };

    const getCompatibilityStatus = (targetId) => {
        if (!selectedStorageLabel) return 'neutral';
        if (selectedStorageLabel.id === targetId) return 'selected';

        const incompatibles = COMPATIBILITY_MATRIX[selectedStorageLabel.id] || [];
        if (incompatibles.includes(targetId)) return 'incompatible';

        return 'compatible';
    };

    const handleCardClick = (label) => {
        setSelectedLabel(label);
        onOpen();
    };

    return (
        <div className="animate-fade-in space-y-8">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-4">
                <div>
                    <h1 className="text-h1 flex items-center gap-3">
                        <BookOpen className="text-indigo-600" size={32} />
                        {t('learning_centre.title')}
                    </h1>
                    <p className="text-sub mt-2">{t('learning_centre.subtitle')}</p>
                </div>
            </div>

            {/* Navigation Tabs */}
            <div className="flex border-b border-gray-200 overflow-x-auto">
                <button
                    onClick={() => setActiveTab('labels')}
                    className={clsx(
                        "px-6 py-3 text-sm font-medium transition-colors border-b-2 whitespace-nowrap",
                        activeTab === 'labels'
                            ? "border-indigo-600 text-indigo-600 bg-indigo-50/50"
                            : "border-transparent text-gray-500 hover:text-gray-700 hover:bg-gray-50"
                    )}
                >
                    {t('learning_centre.tabs.labels')}
                </button>
                <button
                    onClick={() => setActiveTab('ramp')}
                    className={clsx(
                        "px-6 py-3 text-sm font-medium transition-colors border-b-2 whitespace-nowrap",
                        activeTab === 'ramp'
                            ? "border-indigo-600 text-indigo-600 bg-indigo-50/50"
                            : "border-transparent text-gray-500 hover:text-gray-700 hover:bg-gray-50"
                    )}
                >
                    {t('learning_centre.tabs.ramp')}
                </button>
                <button
                    onClick={() => setActiveTab('rules')}
                    className={clsx(
                        "px-6 py-3 text-sm font-medium transition-colors border-b-2 whitespace-nowrap",
                        activeTab === 'rules'
                            ? "border-indigo-600 text-indigo-600 bg-indigo-50/50"
                            : "border-transparent text-gray-500 hover:text-gray-700 hover:bg-gray-50"
                    )}
                >
                    {t('learning_centre.tabs.rules')}
                </button>
                <button
                    onClick={() => setActiveTab('equipment')}
                    className={clsx(
                        "px-6 py-3 text-sm font-medium transition-colors border-b-2 whitespace-nowrap",
                        activeTab === 'equipment'
                            ? "border-indigo-600 text-indigo-600 bg-indigo-50/50"
                            : "border-transparent text-gray-500 hover:text-gray-700 hover:bg-gray-50"
                    )}
                >
                    {t('learning_centre.tabs.equipment')}
                </button>
                <button
                    onClick={() => setActiveTab('storage')}
                    className={clsx(
                        "px-6 py-3 text-sm font-medium transition-colors border-b-2 whitespace-nowrap",
                        activeTab === 'storage'
                            ? "border-indigo-600 text-indigo-600 bg-indigo-50/50"
                            : "border-transparent text-gray-500 hover:text-gray-700 hover:bg-gray-50"
                    )}
                >
                    {t('learning_centre.tabs.storage')}
                </button>
                <button
                    onClick={() => setActiveTab('sds')}
                    className={clsx(
                        "px-6 py-3 text-sm font-medium transition-colors border-b-2 whitespace-nowrap",
                        activeTab === 'sds'
                            ? "border-indigo-600 text-indigo-600 bg-indigo-50/50"
                            : "border-transparent text-gray-500 hover:text-gray-700 hover:bg-gray-50"
                    )}
                >
                    {t('learning_centre.tabs.sds')}
                </button>
                <button
                    onClick={() => setActiveTab('game')}
                    className={clsx(
                        "px-6 py-3 text-sm font-medium transition-colors border-b-2 whitespace-nowrap",
                        activeTab === 'game'
                            ? "border-indigo-600 text-indigo-600 bg-indigo-50/50"
                            : "border-transparent text-gray-500 hover:text-gray-700 hover:bg-gray-50"
                    )}
                >
                    <div className="flex items-center gap-2">
                        <Sparkles size={16} />
                        {t('learning_centre.tabs.game')}
                    </div>
                </button>
            </div>

            {/* Content Area */}
            <div className="mt-6">
                {activeTab === 'labels' && (
                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 animate-in fade-in slide-in-from-bottom-2 duration-300">
                        {GHS_LABELS.map(label => (
                            <button
                                key={label.id}
                                onClick={() => handleCardClick(label)}
                                className="card p-6 flex flex-col items-center text-center hover:shadow-xl hover:border-indigo-300 transition-all cursor-pointer bg-white group"
                            >
                                <div className="w-24 h-24 mb-6 relative flex items-center justify-center transform group-hover:scale-110 transition-transform duration-300">
                                    <img src={label.image} alt={t(`ghs.${label.id}.name`)} className="w-full h-full object-contain drop-shadow-sm" />
                                </div>
                                <h3 className="text-lg font-bold text-gray-900 mb-2 group-hover:text-indigo-600 transition-colors">{t(`ghs.${label.id}.name`)}</h3>
                                <p className="text-sm text-gray-600 mb-6 leading-relaxed">{t(`ghs.${label.id}.description`)}</p>
                                <div className="mt-auto w-full pt-4 border-t border-gray-100">
                                    <span className="text-xs font-bold text-gray-400 uppercase tracking-widest block mb-2">{t('learning_centre.ghs_modal.examples')}</span>
                                    <span className="text-sm text-indigo-600 font-medium bg-indigo-50 px-3 py-1 rounded-full border border-indigo-100 inline-block truncate max-w-full">
                                        {t(`ghs.${label.id}.examples`).split(',')[0]} + {t(`ghs.${label.id}.examples`).split(',').length - 1} more
                                    </span>
                                </div>
                            </button>
                        ))}
                    </div>
                )}

                {activeTab === 'sds' && <SdsGuide />}

                {activeTab === 'game' && <StorageGame />}

                {activeTab === 'ramp' && (
                    <div className="animate-in fade-in slide-in-from-bottom-2 duration-300 space-y-8">
                        <div className="p-6 bg-gradient-to-r from-indigo-600 to-indigo-800 rounded-2xl text-white shadow-lg">
                            <h2 className="text-2xl font-bold mb-2">{t('learning_centre.ramp.title')}</h2>
                            <p className="text-indigo-100 max-w-3xl leading-relaxed">
                                {t('learning_centre.ramp.description')}
                            </p>
                        </div>

                        <div className="grid grid-cols-1 lg:grid-cols-[260px_1fr] gap-6">
                            <div className="space-y-3">
                                <div className="text-xs font-bold text-gray-500 uppercase tracking-widest">
                                    {t('learning_centre.ramp.steps_title', { defaultValue: 'RAMP Steps' })}
                                </div>
                                {RAMP_STEPS.map((step, idx) => {
                                    const isActive = activeRampStep === idx;
                                    const checklistTotal = Array.isArray(step.checklist) ? step.checklist.length : 0;
                                    const checklistNotes = Array.isArray(rampGuidedNotes[step.id]) ? rampGuidedNotes[step.id] : [];
                                    const checklistDone = checklistNotes.filter(hasGuidedContent).length;

                                    return (
                                        <button
                                            key={step.id}
                                            onClick={() => setActiveRampStep(idx)}
                                            className={clsx(
                                                'w-full text-left border rounded-xl p-4 transition-all',
                                                isActive ? 'border-indigo-300 bg-indigo-50/60 shadow-sm' : 'border-gray-200 bg-white hover:border-gray-300'
                                            )}
                                        >
                                            <div className="flex items-start gap-3">
                                                <div className={clsx(
                                                    'h-10 w-10 rounded-xl flex items-center justify-center text-lg font-bold',
                                                    step.color === 'indigo' && (isActive ? 'bg-indigo-600 text-white' : 'bg-indigo-50 text-indigo-600'),
                                                    step.color === 'amber' && (isActive ? 'bg-amber-500 text-white' : 'bg-amber-50 text-amber-600'),
                                                    step.color === 'emerald' && (isActive ? 'bg-emerald-600 text-white' : 'bg-emerald-50 text-emerald-600'),
                                                    step.color === 'rose' && (isActive ? 'bg-rose-600 text-white' : 'bg-rose-50 text-rose-600')
                                                )}>
                                                    {step.letter}
                                                </div>
                                                <div className="flex-1">
                                                    <div className="text-sm font-bold text-gray-900">{step.title}</div>
                                                    <div className="text-xs text-gray-500 mt-1">{step.short}</div>
                                                </div>
                                                <div className="text-[10px] font-semibold text-gray-400">
                                                    {checklistDone}/{checklistTotal}
                                                </div>
                                            </div>
                                        </button>
                                    );
                                })}
                            </div>

                            <div className="space-y-4">
                                <div className="card p-6">
                                    <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                                        <div className="flex items-start gap-3">
                                            <div className={clsx(
                                                'h-12 w-12 rounded-2xl flex items-center justify-center text-xl font-bold',
                                                activeStep.color === 'indigo' && 'bg-indigo-600 text-white',
                                                activeStep.color === 'amber' && 'bg-amber-500 text-white',
                                                activeStep.color === 'emerald' && 'bg-emerald-600 text-white',
                                                activeStep.color === 'rose' && 'bg-rose-600 text-white'
                                            )}>
                                                {activeStep.letter}
                                            </div>
                                            <div>
                                                <div className="text-xs uppercase tracking-widest text-gray-400 font-semibold">
                                                    {t('learning_centre.ramp.step_label', { defaultValue: 'Step' })} {activeRampStep + 1} / {RAMP_STEPS.length}
                                                </div>
                                                <h3 className="text-2xl font-bold text-gray-900">{activeStep.title}</h3>
                                                <p className="text-sm text-gray-600">{activeStep.short}</p>
                                            </div>
                                        </div>
                                    </div>

                                    <div className="mt-4 bg-gray-50 p-4 rounded-lg border border-gray-200 text-gray-700 text-sm">
                                        {activeStep.description}
                                    </div>

                                    <div className="mt-5">
                                        <div className="text-xs font-bold uppercase tracking-widest text-gray-500">
                                            {t('learning_centre.ramp.quick_guidance', { defaultValue: 'Quick guidance' })}
                                        </div>
                                        <div className="mt-2 space-y-2 text-sm text-gray-600">
                                            <div>
                                                <span className="font-semibold text-gray-900">{t('learning_centre.ramp.next_action_label')}:</span> {activeStep.nextAction}
                                            </div>
                                            <div>
                                                <span className="font-semibold text-gray-900">{t('learning_centre.ramp.mistake_label')}:</span> {activeStep.mistake}
                                            </div>
                                            <div>
                                                <span className="font-semibold text-gray-900">{t('learning_centre.ramp.why_label')}:</span> {activeStep.why}
                                            </div>
                                        </div>
                                    </div>

                                    <div className="mt-6 border-t border-gray-100 pt-4 space-y-4">
                                        <div>
                                            <button
                                                type="button"
                                                onClick={() => setRampPanels((prev) => ({ ...prev, checklist: !prev.checklist }))}
                                                className="w-full flex items-center justify-between text-sm font-bold text-gray-800"
                                            >
                                                <span>{t('learning_centre.ramp.checklist_title')}</span>
                                                <span className="text-xs text-gray-400 font-semibold">
                                                    {activeCheckedCount}/{activeChecklistCount}
                                                </span>
                                            </button>

                                            {rampPanels.checklist && (
                                                <div className="mt-3 space-y-4">
                                                    {activeCheckedCount > 0 && (
                                                        <div className="h-2 w-full bg-gray-100 rounded-full overflow-hidden">
                                                            <div
                                                                className={clsx(
                                                                    'h-full rounded-full transition-all',
                                                                    activeStep.color === 'indigo' && 'bg-indigo-500',
                                                                    activeStep.color === 'amber' && 'bg-amber-500',
                                                                    activeStep.color === 'emerald' && 'bg-emerald-500',
                                                                    activeStep.color === 'rose' && 'bg-rose-500'
                                                                )}
                                                                style={{ width: `${activeChecklistProgress}%` }}
                                                            />
                                                        </div>
                                                    )}
                                                    <ul className="space-y-4">
                                                        {activeChecklist.map((item, i) => {
                                                            const notes = activeGuidedNotes[i] || createEmptyGuidedNote();
                                                            const isChecked = hasGuidedContent(notes);
                                                            const openItems = rampOpenItems[activeStep.id] || [];
                                                            const isOpen = openItems.includes(i);
                                                            const summaryParts = [];

                                                            if (notes.observation && notes.observation.trim().length > 0) {
                                                                summaryParts.push(`${observationLabel}: ${notes.observation.trim()}`);
                                                            }
                                                            if (notes.risk && notes.risk.trim().length > 0) {
                                                                summaryParts.push(`${riskLabel}: ${notes.risk.trim()}`);
                                                            }
                                                            if (notes.control && notes.control.trim().length > 0) {
                                                                summaryParts.push(`${controlLabel}: ${notes.control.trim()}`);
                                                            }

                                                            const summary = summaryParts.join(' | ');

                                                            return (
                                                                <li key={i} className="border border-gray-100 rounded-lg p-4 bg-white">
                                                                    <div className="flex items-start gap-3">
                                                                        <CheckCircle2 size={18} className={clsx(
                                                                            'mt-0.5 flex-shrink-0',
                                                                            isChecked ? stepTone.accent : 'text-gray-300'
                                                                        )} />
                                                                        <div className="flex-1">
                                                                            <div className="flex flex-wrap items-center justify-between gap-2">
                                                                                <span className="text-sm font-semibold text-gray-900">
                                                                                    {item}
                                                                                </span>
                                                                                <button
                                                                                    type="button"
                                                                                    onClick={() => toggleRampItem(activeStep.id, i)}
                                                                                    className="text-xs font-semibold text-indigo-600 hover:text-indigo-700"
                                                                                >
                                                                                    {isOpen
                                                                                        ? t('learning_centre.ramp.checklist.hide_notes', { defaultValue: 'Hide notes' })
                                                                                        : isChecked
                                                                                            ? t('learning_centre.ramp.checklist.edit_notes', { defaultValue: 'Edit notes' })
                                                                                            : t('learning_centre.ramp.checklist.add_notes', { defaultValue: 'Add notes' })}
                                                                                </button>
                                                                            </div>
                                                                            {summary && (
                                                                                <div className="text-xs text-gray-500 mt-2">
                                                                                    {summary}
                                                                                </div>
                                                                            )}
                                                                        </div>
                                                                    </div>

                                                                    {isOpen && (
                                                                        <div className="mt-4 grid grid-cols-1 md:grid-cols-3 gap-3">
                                                                            <div>
                                                                                <label className="text-[11px] font-semibold text-gray-500 block mb-1">
                                                                                    {t('learning_centre.ramp.checklist.observation_label')}
                                                                                </label>
                                                                                <Input
                                                                                    size="sm"
                                                                                    variant="bordered"
                                                                                    placeholder={t('learning_centre.ramp.checklist.observation_placeholder')}
                                                                                    value={notes.observation}
                                                                                    onChange={(e) => updateGuidedNote(activeStep.id, i, 'observation', e.target.value)}
                                                                                    classNames={{ inputWrapper: 'bg-white' }}
                                                                                />
                                                                            </div>
                                                                            <div>
                                                                                <label className="text-[11px] font-semibold text-gray-500 block mb-1">
                                                                                    {t('learning_centre.ramp.checklist.risk_label')}
                                                                                </label>
                                                                                <Textarea
                                                                                    minRows={2}
                                                                                    variant="bordered"
                                                                                    placeholder={t('learning_centre.ramp.checklist.risk_placeholder')}
                                                                                    value={notes.risk}
                                                                                    onChange={(e) => updateGuidedNote(activeStep.id, i, 'risk', e.target.value)}
                                                                                    classNames={{ inputWrapper: 'bg-white' }}
                                                                                />
                                                                            </div>
                                                                            <div>
                                                                                <label className="text-[11px] font-semibold text-gray-500 block mb-1">
                                                                                    {t('learning_centre.ramp.checklist.control_label')}
                                                                                </label>
                                                                                <Textarea
                                                                                    minRows={2}
                                                                                    variant="bordered"
                                                                                    placeholder={t('learning_centre.ramp.checklist.control_placeholder')}
                                                                                    value={notes.control}
                                                                                    onChange={(e) => updateGuidedNote(activeStep.id, i, 'control', e.target.value)}
                                                                                    classNames={{ inputWrapper: 'bg-white' }}
                                                                                />
                                                                            </div>
                                                                        </div>
                                                                    )}
                                                                </li>
                                                            );
                                                        })}
                                                    </ul>
                                                </div>
                                            )}
                                        </div>

                                        <div>
                                            <button
                                                type="button"
                                                onClick={() => setRampPanels((prev) => ({ ...prev, examples: !prev.examples }))}
                                                className="w-full flex items-center justify-between text-sm font-bold text-gray-800"
                                            >
                                                <span>{t('learning_centre.ramp.examples_title')}</span>
                                                <span className="text-xs text-gray-400 font-semibold">
                                                    {Array.isArray(activeStep.examples) ? activeStep.examples.length : 0}
                                                </span>
                                            </button>

                                            {rampPanels.examples && (
                                                <div className="mt-3">
                                                    <ul className="space-y-2">
                                                        {Array.isArray(activeStep.examples) && activeStep.examples.map((ex, i) => (
                                                            <li key={i} className="flex items-start gap-3 p-3 bg-white rounded-lg text-sm text-gray-600 border border-gray-100 shadow-sm">
                                                                <Info size={16} className={clsx(
                                                                    'mt-0.5 flex-shrink-0',
                                                                    activeStep.color === 'indigo' && 'text-indigo-400',
                                                                    activeStep.color === 'amber' && 'text-amber-500',
                                                                    activeStep.color === 'emerald' && 'text-emerald-500',
                                                                    activeStep.color === 'rose' && 'text-rose-400'
                                                                )} />
                                                                <span>{ex}</span>
                                                            </li>
                                                        ))}
                                                    </ul>
                                                    <div className="mt-3 text-xs text-gray-400">
                                                        <span className="font-semibold text-gray-500">{t('learning_centre.ramp.reference_label')}</span> {t('learning_centre.ramp.reference')}
                                                    </div>
                                                </div>
                                            )}
                                        </div>
                                    </div>
                                </div>
                            </div>
                        </div>

                        <div className="card p-0 border border-indigo-100">
                            <div className="p-6 flex flex-col md:flex-row md:items-center justify-between gap-4">
                                <div className="flex items-center gap-3">
                                    <div className="p-3 bg-indigo-50 rounded-lg text-indigo-600"><PenTool size={24} /></div>
                                    <div>
                                        <h3 className="text-xl font-bold text-gray-900">{t('learning_centre.ramp.generator.title')}</h3>
                                        <p className="text-gray-500 text-sm">{t('learning_centre.ramp.generator.subtitle')}</p>
                                    </div>
                                </div>
                                <Button
                                    color="primary"
                                    size="sm"
                                    onPress={() => setRampPanels((prev) => ({ ...prev, generator: !prev.generator }))}
                                    className="font-semibold"
                                >
                                    {rampPanels.generator
                                        ? t('learning_centre.ramp.generator.hide', { defaultValue: 'Hide Assessment' })
                                        : t('learning_centre.ramp.generator.start', { defaultValue: 'Start Assessment' })}
                                </Button>
                            </div>

                            {rampPanels.generator && (
                                <div className="border-t border-indigo-100 p-6 space-y-6">
                                    <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                                        <div className="bg-slate-50 border border-slate-200 rounded-lg p-4 flex-1">
                                            <div className="flex items-center justify-between text-xs font-semibold text-slate-600">
                                                <span>{t('learning_centre.ramp.generator.completeness')}</span>
                                                <span>{completedSections.length}/{rampSections.length}</span>
                                            </div>
                                            <div className="h-2 w-full bg-slate-200 rounded-full overflow-hidden mt-2">
                                                <div className="h-full bg-indigo-500 rounded-full transition-all" style={{ width: `${completionPercent}%` }} />
                                            </div>
                                            {hasMissingSections && (
                                                <div className="text-[11px] text-slate-500 mt-2">
                                                    {t('learning_centre.ramp.generator.missing')}: {missingSectionTitles.join(', ')}
                                                </div>
                                            )}
                                        </div>
                                        <div className="text-xs font-semibold text-slate-500">
                                            {t('learning_centre.ramp.generator.autofill_label', { defaultValue: 'Auto-filled from checklist' })}
                                        </div>
                                    </div>

                                    <div>
                                        <label className="text-sm font-bold text-gray-700 block mb-2">{t('learning_centre.ramp.generator.project_title')}</label>
                                    <Input
                                        name="title"
                                        placeholder={t('learning_centre.ramp.generator.project_placeholder')}
                                        value={rampForm.title}
                                        onChange={handleTitleChange}
                                        variant="bordered"
                                        classNames={{ inputWrapper: "bg-white" }}
                                    />
                                    </div>

                                    <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                                    <div>
                                        <label className="text-sm font-bold text-indigo-600 block mb-2">{t('learning_centre.ramp.steps.recognize.title')}</label>
                                        <div className="text-[11px] font-semibold text-gray-400">
                                            {t('learning_centre.ramp.generator.autofill_label', { defaultValue: 'Auto-filled from checklist' })}
                                        </div>
                                        <div className="mt-2 bg-slate-50 border border-slate-200 rounded-lg p-3 text-xs text-slate-600 whitespace-pre-line">
                                            {guidedTextByStep.recognize || t('learning_centre.ramp.generator.empty_guided', { defaultValue: 'No guided notes yet. Fill checklist items to generate this section.' })}
                                        </div>
                                        <label className="text-xs font-semibold text-gray-500 block mt-3 mb-1">
                                            {t('learning_centre.ramp.generator.additional_notes', { defaultValue: 'Additional notes' })}
                                        </label>
                                        <Textarea
                                            name="recognize"
                                            placeholder={t('learning_centre.ramp.generator.placeholders.recognize')}
                                            minRows={3}
                                            value={rampManualNotes.recognize}
                                            onChange={handleManualNotesChange}
                                            variant="bordered"
                                            classNames={{ inputWrapper: "bg-white" }}
                                        />
                                    </div>
                                    <div>
                                        <label className="text-sm font-bold text-amber-600 block mb-2">{t('learning_centre.ramp.steps.assess.title')}</label>
                                        <div className="text-[11px] font-semibold text-gray-400">
                                            {t('learning_centre.ramp.generator.autofill_label', { defaultValue: 'Auto-filled from checklist' })}
                                        </div>
                                        <div className="mt-2 bg-slate-50 border border-slate-200 rounded-lg p-3 text-xs text-slate-600 whitespace-pre-line">
                                            {guidedTextByStep.assess || t('learning_centre.ramp.generator.empty_guided', { defaultValue: 'No guided notes yet. Fill checklist items to generate this section.' })}
                                        </div>
                                        <label className="text-xs font-semibold text-gray-500 block mt-3 mb-1">
                                            {t('learning_centre.ramp.generator.additional_notes', { defaultValue: 'Additional notes' })}
                                        </label>
                                        <Textarea
                                            name="assess"
                                            placeholder={t('learning_centre.ramp.generator.placeholders.assess')}
                                            minRows={3}
                                            value={rampManualNotes.assess}
                                            onChange={handleManualNotesChange}
                                            variant="bordered"
                                            classNames={{ inputWrapper: "bg-white" }}
                                        />
                                    </div>
                                    <div>
                                        <label className="text-sm font-bold text-emerald-600 block mb-2">{t('learning_centre.ramp.steps.minimize.title')}</label>
                                        <div className="text-[11px] font-semibold text-gray-400">
                                            {t('learning_centre.ramp.generator.autofill_label', { defaultValue: 'Auto-filled from checklist' })}
                                        </div>
                                        <div className="mt-2 bg-slate-50 border border-slate-200 rounded-lg p-3 text-xs text-slate-600 whitespace-pre-line">
                                            {guidedTextByStep.minimize || t('learning_centre.ramp.generator.empty_guided', { defaultValue: 'No guided notes yet. Fill checklist items to generate this section.' })}
                                        </div>
                                        <label className="text-xs font-semibold text-gray-500 block mt-3 mb-1">
                                            {t('learning_centre.ramp.generator.additional_notes', { defaultValue: 'Additional notes' })}
                                        </label>
                                        <Textarea
                                            name="minimize"
                                            placeholder={t('learning_centre.ramp.generator.placeholders.minimize')}
                                            minRows={3}
                                            value={rampManualNotes.minimize}
                                            onChange={handleManualNotesChange}
                                            variant="bordered"
                                            classNames={{ inputWrapper: "bg-white" }}
                                        />
                                    </div>
                                    <div>
                                        <label className="text-sm font-bold text-rose-600 block mb-2">{t('learning_centre.ramp.steps.prepare.title')}</label>
                                        <div className="text-[11px] font-semibold text-gray-400">
                                            {t('learning_centre.ramp.generator.autofill_label', { defaultValue: 'Auto-filled from checklist' })}
                                        </div>
                                        <div className="mt-2 bg-slate-50 border border-slate-200 rounded-lg p-3 text-xs text-slate-600 whitespace-pre-line">
                                            {guidedTextByStep.prepare || t('learning_centre.ramp.generator.empty_guided', { defaultValue: 'No guided notes yet. Fill checklist items to generate this section.' })}
                                        </div>
                                        <label className="text-xs font-semibold text-gray-500 block mt-3 mb-1">
                                            {t('learning_centre.ramp.generator.additional_notes', { defaultValue: 'Additional notes' })}
                                        </label>
                                        <Textarea
                                            name="prepare"
                                            placeholder={t('learning_centre.ramp.generator.placeholders.prepare')}
                                            minRows={3}
                                            value={rampManualNotes.prepare}
                                            onChange={handleManualNotesChange}
                                            variant="bordered"
                                            classNames={{ inputWrapper: "bg-white" }}
                                        />
                                    </div>
                                    </div>

                                    <div className="flex justify-end pt-4">
                                        <Button color="primary" size="lg" startContent={<Download size={20} />} onPress={generatePDF} className="font-bold">
                                            {t('learning_centre.ramp.generator.download')}
                                        </Button>
                                    </div>
                                </div>
                            )}
                        </div>
                    </div>
                )}

                {activeTab === 'rules' && (
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-6 animate-in fade-in slide-in-from-bottom-2 duration-300">
                        {SAFETY_RULES.map((rule, idx) => (
                            <div key={idx} className="card p-6 flex items-start gap-4 hover:border-indigo-200 transition-colors">
                                <div className="w-12 h-12 rounded-xl bg-indigo-50 flex items-center justify-center text-2xl flex-shrink-0">
                                    {rule.icon}
                                </div>
                                <div>
                                    <h3 className="text-lg font-bold text-gray-900 mb-2">{rule.title}</h3>
                                    <p className="text-gray-600 leading-relaxed">{rule.description}</p>
                                </div>
                            </div>
                        ))}
                        <div className="card p-8 bg-amber-50 border-amber-100 col-span-full flex items-center gap-6">
                            <AlertTriangle size={48} className="text-amber-500 flex-shrink-0" />
                            <div>
                                <h3 className="text-xl font-bold text-amber-800 mb-1">{t('learning_centre.rules.emergency.title')}</h3>
                                <p className="text-amber-700">
                                    {t('learning_centre.rules.emergency.content')}
                                </p>
                            </div>
                        </div>
                    </div>
                )}

                {activeTab === 'storage' && (
                    <div className="animate-in fade-in slide-in-from-bottom-2 duration-300 space-y-8">
                        <div className="p-6 bg-gradient-to-r from-gray-800 to-gray-900 rounded-2xl text-white shadow-lg">
                            <h2 className="text-2xl font-bold mb-2">{t('learning_centre.storage.title')}</h2>
                            <p className="text-gray-300 max-w-3xl leading-relaxed">
                                {t('learning_centre.storage.subtitle')}
                            </p>

                            {/* Legend */}
                            <div className="flex flex-wrap gap-4 mt-6 text-sm font-medium">
                                <div className="flex items-center gap-2">
                                    <div className="w-3 h-3 rounded-full bg-emerald-500 border border-emerald-400 shadow-[0_0_8px_rgba(16,185,129,0.5)]"></div>
                                    <span className="text-emerald-300">{t('learning_centre.storage.legend.safe')}</span>
                                </div>
                                <div className="flex items-center gap-2">
                                    <div className="w-3 h-3 rounded-full bg-red-500 border border-red-400 shadow-[0_0_8px_rgba(239,68,68,0.5)]"></div>
                                    <span className="text-red-300">{t('learning_centre.storage.legend.unsafe')}</span>
                                </div>
                            </div>
                        </div>

                        <div className="grid grid-cols-1 lg:grid-cols-2 gap-8 items-start">
                            {/* Interactive Grid */}
                            <div className="card p-6">
                                <h3 className="text-sm font-bold text-gray-900 uppercase tracking-widest mb-6">{t('learning_centre.storage.compatibility_matrix')}</h3>
                                <div className="grid grid-cols-3 gap-4">
                                    {GHS_LABELS.map(label => {
                                        const status = getCompatibilityStatus(label.id);
                                        return (
                                            <button
                                                key={label.id}
                                                onClick={() => setSelectedStorageLabel(label)}
                                                className={clsx(
                                                    "p-4 rounded-xl border-2 transition-all duration-300 flex flex-col items-center gap-3 relative overflow-hidden group",
                                                    status === 'neutral' && "border-gray-100 hover:border-gray-300 hover:shadow-md bg-white",
                                                    status === 'selected' && "border-indigo-600 bg-indigo-50 ring-2 ring-indigo-200 ring-offset-2 scale-105 z-10 shadow-lg",
                                                    status === 'incompatible' && "border-red-200 bg-red-50/50 opacity-60 grayscale-[0.5]",
                                                    status === 'compatible' && selectedStorageLabel && "border-emerald-400 bg-emerald-50 shadow-[0_0_15px_rgba(16,185,129,0.15)] scale-[1.02]"
                                                )}
                                            >
                                                <div className="w-16 h-16 relative">
                                                    <img src={label.image} alt={t(`ghs.${label.id}.name`)} className="w-full h-full object-contain" />
                                                    {status === 'incompatible' && (
                                                        <div className="absolute inset-0 flex items-center justify-center bg-white/20 backdrop-blur-[1px] rounded-full">
                                                            <div className="w-12 h-0.5 bg-red-500 rotate-45 absolute"></div>
                                                            <div className="w-12 h-0.5 bg-red-500 -rotate-45 absolute"></div>
                                                        </div>
                                                    )}
                                                    {status === 'compatible' && (
                                                        <div className="absolute -top-1 -right-1 bg-emerald-500 text-white rounded-full p-0.5 shadow-sm animate-in zoom-in">
                                                            <CheckCircle2 size={12} strokeWidth={4} />
                                                        </div>
                                                    )}
                                                </div>
                                                <span className={clsx(
                                                    "text-xs font-bold text-center leading-tight",
                                                    status === 'selected' ? "text-indigo-700" : "text-gray-600",
                                                    status === 'incompatible' && "text-red-400 decoration-red-400 line-through"
                                                )}>
                                                    {t(`ghs.${label.id}.name`)}
                                                </span>
                                            </button>
                                        );
                                    })}
                                </div>
                            </div>

                            {/* Info Panel */}
                            <div className="space-y-6">
                                <div className={clsx(
                                    "card p-8 h-full transition-all duration-500 border-t-4",
                                    selectedStorageLabel ? "border-indigo-500 opacity-100 translate-x-0" : "border-gray-200 opacity-50 translate-x-4 grayscale"
                                )}>
                                    {!selectedStorageLabel ? (
                                        <div className="h-full flex flex-col items-center justify-center text-center text-gray-400 py-12">
                                            <div className="w-20 h-20 bg-gray-50 rounded-full flex items-center justify-center mb-4">
                                                <Search size={32} />
                                            </div>
                                            <p className="text-lg font-medium">Select a hazard class to view details</p>
                                        </div>
                                    ) : (
                                        <div className="animate-in fade-in zoom-in duration-300">
                                            <div className="flex items-center gap-4 mb-6">
                                                <div className="w-20 h-20 bg-white p-2 rounded-xl border border-gray-100 shadow-sm flex-shrink-0">
                                                    <img src={selectedStorageLabel.image} alt="" className="w-full h-full object-contain" />
                                                </div>
                                                <div>
                                                    <div className="text-xs font-bold text-indigo-600 uppercase tracking-widest mb-1">{t('learning_centre.storage.selected_class')}</div>
                                                    <h3 className="text-3xl font-bold text-gray-900">{t(`ghs.${selectedStorageLabel.id}.name`)}</h3>
                                                    <div className="text-gray-500 font-mono text-sm mt-1">{selectedStorageLabel.id}</div>
                                                </div>
                                            </div>

                                            <div className="bg-indigo-50/50 rounded-xl p-5 border border-indigo-100 mb-8">
                                                <h4 className="flex items-center gap-2 text-indigo-800 font-bold mb-3">
                                                    <Info size={18} /> Storage Recommendation
                                                </h4>
                                                <p className="text-gray-700 leading-relaxed text-lg">
                                                    {t(`learning_centre.storage.tips.${selectedStorageLabel.id}`)}
                                                </p>
                                            </div>

                                            <div>
                                                <h4 className="text-sm font-bold text-gray-400 uppercase tracking-widest mb-4">At a Glance</h4>
                                                <div className="grid grid-cols-2 gap-4">
                                                    <div className="p-4 rounded-lg bg-emerald-50 border border-emerald-100">
                                                        <div className="text-emerald-700 font-bold text-2xl mb-1">
                                                            {GHS_LABELS.filter(l => l.id !== selectedStorageLabel.id && !getIncompatibleTypes(selectedStorageLabel.id).includes(l.id)).length}
                                                        </div>
                                                        <div className="text-emerald-600 text-sm font-medium">{t('learning_centre.storage.compatible')} Types</div>
                                                    </div>
                                                    <div className="p-4 rounded-lg bg-red-50 border border-red-100">
                                                        <div className="text-red-700 font-bold text-2xl mb-1">
                                                            {getIncompatibleTypes(selectedStorageLabel.id).length}
                                                        </div>
                                                        <div className="text-red-600 text-sm font-medium">{t('learning_centre.storage.incompatible')} Types</div>
                                                    </div>
                                                </div>
                                            </div>
                                        </div>
                                    )}
                                </div>
                            </div>
                        </div>
                    </div>
                )}

                {activeTab === 'equipment' && (
                    <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 animate-in fade-in slide-in-from-bottom-2 duration-300">
                        {EQUIPMENT_GUIDE.map((item, idx) => (
                            <div key={idx} className="card overflow-hidden">
                                <div className="bg-gray-50 px-6 py-4 border-b border-gray-100 flex items-center justify-between">
                                    <h3 className="font-bold text-lg text-gray-900">{item.name}</h3>
                                    <Shield size={20} className="text-gray-400" />
                                </div>
                                <div className="p-6">
                                    <div className="mb-4">
                                        <div className="text-xs font-bold text-indigo-600 uppercase tracking-wide mb-1">{t('learning_centre.equipment.function')}</div>
                                        <p className="text-gray-700">{item.use}</p>
                                    </div>
                                    <div>
                                        <div className="text-xs font-bold text-emerald-600 uppercase tracking-wide mb-1">{t('learning_centre.equipment.tip')}</div>
                                        <p className="text-gray-600 italic">"{item.tip}"</p>
                                    </div>
                                </div>
                            </div>
                        ))}
                    </div>
                )}
            </div>

            {/* Detail Modal */}
            <Modal isOpen={isOpen} onOpenChange={onOpenChange} size="2xl" backdrop="blur" classNames={{
                base: "bg-white",
                backdrop: "bg-black/30 backdrop-blur-md"
            }}>
                <ModalContent>
                    {(onClose) => (
                        <>
                            <ModalHeader className="flex flex-col gap-1 border-b border-gray-100 bg-gray-50/50 p-6">
                                <div className="flex items-center gap-4">
                                    <div className="w-16 h-16 bg-white p-2 rounded-xl border border-gray-200 shadow-sm flex items-center justify-center">
                                        <img src={selectedLabel?.image} alt={selectedLabel?.name} className="w-full h-full object-contain" />
                                    </div>
                                    <div>
                                        <h2 className="text-2xl font-bold text-gray-900">{t(`ghs.${selectedLabel?.id}.name`)}</h2>
                                        <p className="text-sm text-gray-500 font-normal mt-0.5">{selectedLabel?.id}</p>
                                    </div>
                                </div>
                            </ModalHeader>
                            <ModalBody className="p-6 gap-6">
                                <div>
                                    <h3 className="text-sm font-bold text-indigo-600 uppercase tracking-wide mb-2 flex items-center gap-2">
                                        <Info size={16} /> {t('learning_centre.ghs_modal.meaning')}
                                    </h3>
                                    <p className="text-gray-700 leading-relaxed bg-indigo-50/50 p-4 rounded-lg border border-indigo-100 text-sm">
                                        {t(`ghs.${selectedLabel?.id}.details`)}
                                    </p>
                                </div>

                                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                                    <div>
                                        <h3 className="text-sm font-bold text-emerald-600 uppercase tracking-wide mb-2 flex items-center gap-2">
                                            <Shield size={16} /> {t('learning_centre.ghs_modal.precautions')}
                                        </h3>
                                        <p className="text-sm text-gray-600 leading-relaxed">
                                            {t(`ghs.${selectedLabel?.id}.precautions`)}
                                        </p>
                                    </div>
                                    <div>
                                        <h3 className="text-sm font-bold text-amber-600 uppercase tracking-wide mb-2 flex items-center gap-2">
                                            <Beaker size={16} /> {t('learning_centre.ghs_modal.examples')}
                                        </h3>
                                        <div className="flex flex-wrap gap-2">
                                            {selectedLabel && t(`ghs.${selectedLabel.id}.examples`).split(',').map((ex, i) => (
                                                <span key={i} className="px-2.5 py-1 bg-amber-50 text-amber-700 border border-amber-200 rounded-md text-xs font-semibold">
                                                    {ex.trim()}
                                                </span>
                                            ))}
                                        </div>
                                    </div>
                                </div>
                            </ModalBody>
                            <ModalFooter className="border-t border-gray-100 p-4 bg-gray-50/30">
                                <Button color="primary" variant="light" onPress={onClose}>
                                    {t('learning_centre.ghs_modal.close')}
                                </Button>
                            </ModalFooter>
                        </>
                    )}
                </ModalContent>
            </Modal>
        </div>
    );
};
