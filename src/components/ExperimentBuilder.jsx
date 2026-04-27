import React, { useState, useEffect } from 'react';
import { useCurriculum } from '../context/CurriculumContext';
import { useInventory } from '../context/InventoryContext';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { ChevronDown, ChevronRight, Save, Plus, X, ArrowLeft, FlaskConical, AlertTriangle, List, Package, CheckCircle2, BookOpen, Clock, Tag, MonitorPlay, Image as ImageIcon, Timer, Upload, Loader, Loader2, Shield, Trash2 } from 'lucide-react';
import clsx from 'clsx';
import { supabase } from '../lib/supabase';
import { useTranslation, Trans } from 'react-i18next';
import { useToast } from '../context/ToastContext';
import { formatQuantity } from '../utils/formatQuantity';
import { useInventoryCheck } from '../hooks/useInventoryCheck';
import { RestockButton } from './RestockButton';
import { AvatarViewer3D } from './AvatarViewer3D';
import { RiskMatrix } from './RiskMatrix';

const GHS_ICONS = {
    'GHS01': { url: 'https://upload.wikimedia.org/wikipedia/commons/thumb/1/1b/GHS-pictogram-explos.svg/200px-GHS-pictogram-explos.svg.png', label: 'Explosive' },
    'GHS02': { url: 'https://upload.wikimedia.org/wikipedia/commons/thumb/6/6d/GHS-pictogram-flamme.svg/200px-GHS-pictogram-flamme.svg.png', label: 'Flammable' },
    'GHS03': { url: 'https://upload.wikimedia.org/wikipedia/commons/thumb/7/77/GHS-pictogram-rondflam.svg/200px-GHS-pictogram-rondflam.svg.png', label: 'Oxidizing' },
    'GHS04': { url: 'https://upload.wikimedia.org/wikipedia/commons/thumb/2/29/GHS-pictogram-bottle.svg/200px-GHS-pictogram-bottle.svg.png', label: 'Compressed Gas' },
    'GHS05': { url: 'https://upload.wikimedia.org/wikipedia/commons/thumb/3/38/GHS-pictogram-acid.svg/200px-GHS-pictogram-acid.svg.png', label: 'Corrosive' },
    'GHS06': { url: 'https://upload.wikimedia.org/wikipedia/commons/thumb/c/c5/GHS-pictogram-skull.svg/200px-GHS-pictogram-skull.svg.png', label: 'Toxic' },
    'GHS07': { url: 'https://upload.wikimedia.org/wikipedia/commons/thumb/d/d3/GHS-pictogram-exclam.svg/200px-GHS-pictogram-exclam.svg.png', label: 'Irritant' },
    'GHS08': { url: 'https://upload.wikimedia.org/wikipedia/commons/thumb/2/25/GHS-pictogram-silhouette.svg/200px-GHS-pictogram-silhouette.svg.png', label: 'Health Hazard' },
    'GHS09': { url: 'https://upload.wikimedia.org/wikipedia/commons/thumb/4/47/GHS-pictogram-pollu.svg/200px-GHS-pictogram-pollu.svg.png', label: 'Environmental' },
};

const TabButton = ({ active, onClick, icon: Icon, label }) => (
    <button
        type="button"
        onClick={onClick}
        className={clsx(
            "flex items-center gap-2 px-4 py-3 border-b-2 transition-colors font-medium text-sm",
            active
                ? "border-indigo-600 text-indigo-600 bg-indigo-50/50"
                : "border-transparent text-gray-500 hover:text-gray-700 hover:bg-gray-50"
        )}
    >
        <Icon size={18} />
        {label}
    </button>
);

export const ExperimentBuilder = () => {
    const { t } = useTranslation();
    const navigate = useNavigate();
    const [searchParams] = useSearchParams();
    const moduleIdParam = searchParams.get('moduleId');

    const {
        modules,
        getModuleExperiments,
        createExperiment,
        createModule,
        addRequirement
    } = useCurriculum();
    const { items } = useInventory();
    const { success, error } = useToast();

    // UI State
    const [expandedModules, setExpandedModules] = useState(new Set());
    const [activeTab, setActiveTab] = useState('general');
    const [isSubmitting, setIsSubmitting] = useState(false);

    // State for Group Count (default 8)
    const [groupCount, setGroupCount] = useState(8);

    // Form State
    const [uploadingStep, setUploadingStep] = useState(null);
    const [formData, setFormData] = useState({
        moduleId: moduleIdParam || '',
        name: '',
        description: '',
        duration: '',
        difficulty: 'Medium',
        tags: '', // Comma separated string for editing
        variables: { independent: '', dependent: '', control: '' },
        learning_outcomes: [],
        protocol: [],
        requirements: [],
        safety: {
            recognize: [],
            assess: [],
            minimize: [],
            prepare: []
        },
        risk_assessment: { likelihood: 1, severity: 1, score: 1 },
        media: {
            video: '',
            image: ''
        }
    });

    // Temp state for new requirement input
    const [newReq, setNewReq] = useState({ itemId: '', quantity: '', unit: '', type: 'Fixed', groupSize: 3 });

    // Expand module if passed in params
    useEffect(() => {
        if (moduleIdParam) {
            setExpandedModules(prev => new Set([...prev, moduleIdParam]));
            setFormData(prev => ({ ...prev, moduleId: moduleIdParam }));
        }
    }, [moduleIdParam]);

    // Load experiment data if editing
    const experimentId = searchParams.get('experimentId');
    const { experiments, updateExperiment, updateRequirement, deleteRequirement } = useCurriculum();

    useEffect(() => {
        if (experimentId && experiments.length > 0) {
            const exp = experiments.find(e => e.id === experimentId);
            if (exp) {
                setFormData({
                    id: exp.id,
                    moduleId: exp.moduleId,
                    name: exp.name,
                    description: exp.description || '',
                    duration: exp.duration || '',
                    difficulty: exp.difficulty || 'Medium',
                    tags: Array.isArray(exp.tags) ? exp.tags.join(', ') : '',
                    variables: exp.variables || { independent: '', dependent: '', control: '' },
                    learning_outcomes: exp.learning_outcomes || [],
                    protocol: Array.isArray(exp.protocol)
                        ? exp.protocol.map(p => typeof p === 'string' ? { step: p, type: 'instruction', duration: '', safetyNote: '', media: '' } : p)
                        : [],
                    requirements: exp.requirements || [],
                    safety: {
                        recognize: exp.safety?.recognize || [],
                        assess: exp.safety?.assess || [],
                        minimize: exp.safety?.minimize || [],
                        prepare: exp.safety?.prepare || []
                    },
                    risk_assessment: exp.risk_assessment || { likelihood: 1, severity: 1, score: 1 },
                    media: exp.media || { video: '', image: '' }
                });

                // If the experiment has per-group requirements, try to infer or set a default group count?
                // For now, keep default 8 as requested.
                setExpandedModules(prev => new Set([...prev, exp.moduleId]));
            }
        }
    }, [experimentId, experiments]);

    const toggleModule = (id) => {
        setExpandedModules(prev => {
            const next = new Set(prev);
            if (next.has(id)) {
                next.delete(id);
            } else {
                next.add(id);
            }
            return next;
        });
    };

    const handleProtocolChange = (index, field, value) => {
        const newProtocol = [...formData.protocol];
        newProtocol[index] = { ...newProtocol[index], [field]: value };
        setFormData({ ...formData, protocol: newProtocol });
    };

    const handleProtocolMediaUpload = async (index, file) => {
        if (!file) return;

        // Validate file type and size
        if (!file.type.startsWith('image/') && !file.type.startsWith('video/')) {
            error(t('curriculum.builder.invalid_file_type', { defaultValue: 'Please upload an image or video.' }));
            return;
        }

        if (file.size > 10 * 1024 * 1024) { // 10MB limit
            error(t('curriculum.builder.file_too_large', { defaultValue: 'File size must be under 10MB.' }));
            return;
        }

        setUploadingStep(index);
        try {
            const fileExt = file.name.split('.').pop();
            const fileName = `${Date.now()}_${Math.random().toString(36).substring(2)}.${fileExt} `;
            const filePath = `${formData.moduleId}/${fileName}`;

            const { data, error: uploadError } = await supabase.storage
                .from('protocol-media')
                .upload(filePath, file);

            if (uploadError) throw uploadError;

            const { data: { publicUrl } } = supabase.storage
                .from('protocol-media')
                .getPublicUrl(filePath);

            handleProtocolChange(index, 'media', publicUrl);
            success(t('curriculum.builder.upload_success', { defaultValue: 'Media uploaded successfully.' }));
        } catch (err) {
            console.error('Upload error:', err);
            error(t('curriculum.builder.upload_error', { defaultValue: 'Failed to upload media.' }));
        } finally {
            setUploadingStep(null);
        }
    };

    const addProtocolStep = () => {
        setFormData({
            ...formData,
            protocol: [...formData.protocol, { step: '', type: 'instruction', duration: '', safetyNote: '', media: '' }]
        });
    };

    const removeProtocolStep = (index) => {
        const newProtocol = formData.protocol.filter((_, i) => i !== index);
        setFormData({ ...formData, protocol: newProtocol });
    };

    const handleSafetyChange = (category, index, value) => {
        const newCategoryList = [...(formData.safety[category] || [])];
        newCategoryList[index] = value;
        setFormData({
            ...formData,
            safety: {
                ...formData.safety,
                [category]: newCategoryList
            }
        });
    };

    const addSafetyItem = (category) => {
        setFormData({
            ...formData,
            safety: {
                ...formData.safety,
                [category]: [...(formData.safety[category] || []), '']
            }
        });
    };

    const removeSafetyItem = (category, index) => {
        const newCategoryList = (formData.safety[category] || []).filter((_, i) => i !== index);
        setFormData({
            ...formData,
            safety: {
                ...formData.safety,
                [category]: newCategoryList
            }
        });
    };

    // Outcome handlers
    const addOutcome = () => {
        setFormData({ ...formData, learning_outcomes: [...formData.learning_outcomes, ''] });
    };

    const updateOutcome = (index, value) => {
        const newOutcomes = [...formData.learning_outcomes];
        newOutcomes[index] = value;
        setFormData({ ...formData, learning_outcomes: newOutcomes });
    };

    const removeOutcome = (index) => {
        setFormData({ ...formData, learning_outcomes: formData.learning_outcomes.filter((_, i) => i !== index) });
    };

    const handleAddRequirement = () => {
        if (!newReq.itemId || !newReq.quantity || !newReq.unit) return;

        const item = items.find(i => i.id === newReq.itemId);
        const req = {
            item_id: newReq.itemId,
            item_name: item ? item.name : 'Unknown Item',
            quantity: parseFloat(newReq.quantity),
            unit: newReq.unit,
            type: newReq.type,
            groupSize: parseInt(newReq.groupSize) || 3
        };

        setFormData({
            ...formData,
            requirements: [...formData.requirements, req]
        });
        setNewReq({ itemId: '', quantity: '', unit: '', type: 'Fixed', groupSize: 3 });
    };

    // Inventory Check Hook
    const inventoryStatus = useInventoryCheck(formData.requirements, groupCount);

    const removeRequirement = (index) => {
        const newReqs = formData.requirements.filter((_, i) => i !== index);
        setFormData({ ...formData, requirements: newReqs });
    };

    const handleSubmit = async (e) => {
        e.preventDefault();
        if (!formData.name || !formData.moduleId) {
            error(t('curriculum.builder.missing_fields', { defaultValue: 'Please fill in all required fields' }));
            return;
        }

        setIsSubmitting(true);
        try {
            const payload = {
                module_id: formData.moduleId,
                name: formData.name,
                description: formData.description,
                duration: parseInt(formData.duration) || 0,
                difficulty: formData.difficulty,
                tags: formData.tags.split(',').map(t => t.trim()).filter(Boolean),
                variables: formData.variables,
                learning_outcomes: formData.learning_outcomes.filter(o => o.trim() !== ''),
                protocol: formData.protocol.filter(s => s.trim() !== ''),
                safety: {
                    recognize: formData.safety.recognize.filter(s => s.trim() !== ''),
                    assess: formData.safety.assess.filter(s => s.trim() !== ''),
                    minimize: formData.safety.minimize.filter(s => s.trim() !== ''),
                    prepare: formData.safety.prepare.filter(s => s.trim() !== ''),
                },
                risk_assessment: formData.risk_assessment,
                media: formData.media
            };

            let experimentId = formData.id;

            if (experimentId) {
                // UPDATE
                await updateExperiment(experimentId, payload);
            } else {
                // CREATE
                const created = await createExperiment(payload);
                experimentId = created.id;
            }

            // Sync Requirements
            // 1. Handle removals (if we are editing, we know the original requirements from the fetched data, 
            //    but here we might rely on what's in formData vs what's in DB. 
            //    For simplicity in this MVP, we can assume formData.requirements is the source of truth.)

            // Actually, simpler logic:
            // - If it has an ID, it's an update (or no-op if unchanged).
            // - If it has no ID, it's an insert.
            // - If it was in the original but not in formData, it's a delete.

            // To detect deletions, we need the original list.
            const originalExp = experiments.find(e => e.id === experimentId);
            const originalReqIds = new Set(originalExp?.requirements?.map(r => r.id) || []);
            const currentReqIds = new Set(formData.requirements.map(r => r.id).filter(Boolean));

            const toDelete = [...originalReqIds].filter(id => !currentReqIds.has(id));

            // Execute Deletes
            await Promise.all(toDelete.map(id => deleteRequirement(id)));

            // Execute Upserts
            await Promise.all(formData.requirements.map(req => {
                if (req.id) {
                    // Update existing (just qty/unit usually)
                    return updateRequirement(req.id, {
                        quantity: req.quantity,
                        unit: req.unit
                    });
                } else {
                    // Create new
                    return addRequirement({
                        experiment_id: experimentId,
                        item_id: req.item_id,
                        item_name: req.item_name,
                        quantity: req.quantity,
                        unit: req.unit,
                        requirement_type: req.type || 'Fixed', // Default to Fixed if missing
                        group_size: req.groupSize || 3,
                        is_consumable: true // Default
                    });
                }
            }));

            success(experimentId && formData.id ? t('curriculum.update_exp_success', { defaultValue: 'Experiment updated' }) : t('curriculum.create_exp_success'));

            // If we just created it, maybe stay here or go back? User said "Navigate to this separate window... to create or edit".
            // Let's go back to the module view as expected.
            navigate('/curriculum/' + formData.moduleId);
        } catch (err) {
            console.error(err);
            error(t('common.error_occurred'));
        } finally {
            setIsSubmitting(false);
        }
    };

    return (
        <div className="flex h-[calc(100vh-64px)] overflow-hidden bg-gray-50/50 -m-6 md:-m-8">
            {/* Sidebar - Units/Modules */}
            <div className="w-80 bg-white border-r border-gray-200 flex flex-col h-full overflow-hidden">
                <div className="p-4 border-b border-gray-100 bg-gray-50/50">
                    <h2 className="font-semibold text-gray-900 flex items-center gap-2">
                        <Package size={20} className="text-indigo-600" />
                        {t('curriculum.builder.units', { defaultValue: 'Curriculum Units' })}
                    </h2>
                </div>

                <div className="flex-1 overflow-y-auto p-2 space-y-1">
                    {modules
                        .filter(module => !formData.moduleId || module.id === formData.moduleId)
                        .map(module => {
                            const isExpanded = expandedModules.has(module.id);
                            const experiments = getModuleExperiments(module.id);

                            // Force expand if it's the only one
                            if (formData.moduleId && !isExpanded) {
                                // This side-effect inside render is risky, but for now let's just render the expanded content directly
                                // or rely on the useEffect that sets expandedModules.
                            }

                            return (
                                <div key={module.id} className="rounded-lg overflow-hidden">
                                    <button
                                        onClick={() => toggleModule(module.id)}
                                        className={clsx(
                                            "w-full flex items-center justify-between p-3 text-base font-semibold transition-colors rounded-md", // Increased padding/size
                                            formData.moduleId === module.id
                                                ? "bg-indigo-50 text-indigo-700"
                                                : "text-gray-700 hover:bg-gray-100"
                                        )}
                                    >
                                        <span className="truncate">{module.name}</span>
                                        {/* Hide chevron if filtered to single unit, maybe? User said "remove list of other units", so maybe no collapsible needed if only one shown? */}
                                    </button>

                                    {(isExpanded || formData.moduleId === module.id) && (
                                        <div className="pl-2 pr-2 pb-2 mt-2 space-y-2 animate-fade-in">
                                            {experiments.length === 0 ? (
                                                <div className="text-sm text-gray-400 p-3 italic">
                                                    {t('curriculum.no_experiments')}
                                                </div>
                                            ) : (
                                                experiments.map(exp => (
                                                    <button
                                                        key={exp.id}
                                                        onClick={() => {
                                                            navigate(`/curriculum/builder?experimentId=${exp.id}`);
                                                        }}
                                                        className={clsx(
                                                            "w-full flex items-center gap-3 p-3 text-sm text-left transition-colors rounded-lg border", // Increased padding/size, added border
                                                            experimentId === exp.id
                                                                ? "bg-indigo-50 border-indigo-200 text-indigo-700 font-medium shadow-sm"
                                                                : "bg-white border-transparent text-gray-600 hover:bg-gray-50 hover:border-gray-200"
                                                        )}
                                                    >
                                                        <div className={clsx(
                                                            "w-8 h-8 rounded-full flex items-center justify-center shrink-0",
                                                            experimentId === exp.id ? "bg-indigo-100 text-indigo-600" : "bg-gray-100 text-gray-500"
                                                        )}>
                                                            <FlaskConical size={16} />
                                                        </div>
                                                        <div className="flex-1 min-w-0">
                                                            <span className="truncate block font-medium">{exp.name}</span>
                                                            {/* Optional subtitle if we add description later */}
                                                        </div>
                                                    </button>
                                                ))
                                            )}
                                            <button
                                                onClick={() => setFormData({ ...formData, moduleId: module.id })}
                                                className="w-full mt-3 text-sm flex items-center justify-center gap-2 py-3 border border-dashed border-gray-300 rounded-lg text-gray-500 hover:text-indigo-600 hover:border-indigo-300 hover:bg-indigo-50/30 transition-all font-medium"
                                            >
                                                <Plus size={16} /> {t('curriculum.builder.add_to_unit', { defaultValue: 'New Experiment' })}
                                            </button>
                                        </div>
                                    )}
                                </div>
                            );
                        })}
                </div>
            </div>

            {/* Main Editor Area */}
            <div className="flex-1 flex flex-col h-full overflow-hidden bg-white">
                {/* Header */}
                <div className="h-16 border-b border-gray-200 flex items-center justify-between px-6 bg-white shrink-0">
                    <div className="flex items-center gap-4">
                        <button
                            onClick={() => {
                                setFormData(prev => ({ ...prev, moduleId: '' }));
                                navigate('/curriculum/builder');
                            }}
                            className="text-gray-400 hover:text-gray-600 transition-colors"
                        >
                            <ArrowLeft size={20} />
                        </button>
                        <div>
                            <h1 className="text-lg font-bold text-gray-900">
                                {formData.name || t('curriculum.builder.new_experiment', { defaultValue: 'New Experiment' })}
                            </h1>
                            <p className="text-xs text-gray-500 flex items-center gap-1">
                                {t('curriculum.builder.unit_label', { defaultValue: 'Unit:' })}
                                <span className="font-medium text-indigo-600">
                                    {modules.find(m => m.id === formData.moduleId)?.name || t('curriculum.builder.select_unit', { defaultValue: 'Select a Unit' })}
                                </span>
                            </p>
                        </div>
                    </div>
                    <div className="flex items-center gap-3">
                        <button
                            onClick={() => {
                                setFormData(prev => ({ ...prev, moduleId: '' }));
                                navigate('/curriculum/builder');
                            }}
                            className="btn btn-secondary"
                        >
                            {t('common.cancel')}
                        </button>
                        <button
                            onClick={handleSubmit}
                            disabled={isSubmitting || !formData.name || !formData.moduleId}
                            className="btn btn-primary flex items-center gap-2"
                        >
                            {isSubmitting ? (
                                <span>{t('common.saving')}</span>
                            ) : (
                                <>
                                    <Save size={18} />
                                    <span>{t('common.save_experiment', { defaultValue: 'Save Experiment' })}</span>
                                </>
                            )}
                        </button>
                    </div>
                </div>

                {/* Tabs */}
                <div className="flex border-b border-gray-200 bg-white px-6 shrink-0">
                    <TabButton
                        active={activeTab === 'general'}
                        onClick={() => setActiveTab('general')}
                        icon={FlaskConical}
                        label={t('curriculum.builder.tabs.general', { defaultValue: 'General Info' })}
                    />
                    <TabButton
                        active={activeTab === 'requirements'}
                        onClick={() => setActiveTab('requirements')}
                        icon={Package}
                        label={t('curriculum.builder.tabs.requirements', { defaultValue: 'Requirements' })}
                    />
                    <TabButton
                        active={activeTab === 'protocol'}
                        onClick={() => setActiveTab('protocol')}
                        icon={List}
                        label={t('curriculum.builder.tabs.protocol', { defaultValue: 'Protocol' })}
                    />
                    <TabButton
                        active={activeTab === 'pedagogy'}
                        onClick={() => setActiveTab('pedagogy')}
                        icon={BookOpen}
                        label={t('curriculum.builder.tabs.pedagogy', { defaultValue: 'Pedagogy' })}
                    />
                    <TabButton
                        active={activeTab === 'safety'}
                        onClick={() => setActiveTab('safety')}
                        icon={AlertTriangle}
                        label={t('curriculum.builder.tabs.safety', { defaultValue: 'Safety (RAMP)' })}
                    />
                    <TabButton
                        active={activeTab === 'ppe'}
                        onClick={() => setActiveTab('ppe')}
                        icon={Shield}
                        label={t('curriculum.builder.tabs.ppe', { defaultValue: 'PPE & Gear' })}
                    />
                </div>

                {/* Tab Content */}
                <div className="flex-1 overflow-y-auto p-8 bg-gray-50">
                    <div className="max-w-4xl mx-auto space-y-6">

                        {/* GENERAL TAB */}
                        {activeTab === 'general' && (
                            <div className="card p-6 animate-fade-in">
                                <h3 className="text-lg font-semibold text-gray-900 mb-6 border-b pb-4">
                                    {t('curriculum.builder.general_info', { defaultValue: 'General Information' })}
                                </h3>

                                <div className="space-y-6">
                                    <div>
                                        <label className="block text-sm font-medium text-gray-700 mb-1">
                                            {t('curriculum.experiment_title')} <span className="text-red-500">*</span>
                                        </label>
                                        <input
                                            type="text"
                                            className="input w-full"
                                            value={formData.name}
                                            onChange={e => setFormData({ ...formData, name: e.target.value })}
                                            placeholder="e.g. Rate of Reaction: Temperature"
                                        />
                                    </div>

                                    <div>
                                        <label className="block text-sm font-medium text-gray-700 mb-1">
                                            {t('curriculum.module_select', { defaultValue: 'Assigned Unit (Module)' })} <span className="text-red-500">*</span>
                                        </label>
                                        <select
                                            className="input w-full"
                                            value={formData.moduleId}
                                            onChange={e => setFormData({ ...formData, moduleId: e.target.value })}
                                        >
                                            <option value="" disabled>{t('curriculum.select_module_placeholder', { defaultValue: 'Select a Unit...' })}</option>
                                            {modules.map(m => (
                                                <option key={m.id} value={m.id}>{m.name} ({m.gradeLevel})</option>
                                            ))}
                                        </select>
                                    </div>

                                    <div className="grid grid-cols-1 md:grid-cols-2 gap-6 pt-4 border-t border-gray-100">
                                        <div>
                                            <label className="block text-sm font-medium text-gray-700 mb-1">
                                                {t('curriculum.description')}
                                            </label>
                                            <textarea
                                                className="input w-full min-h-[80px]"
                                                value={formData.description}
                                                onChange={e => setFormData({ ...formData, description: e.target.value })}
                                                placeholder={t('curriculum.description_placeholder', { defaultValue: 'Brief abstract of the experiment...' })}
                                            />
                                        </div>
                                        <div className="space-y-4">
                                            <div className="grid grid-cols-2 gap-4">
                                                <div>
                                                    <label className="block text-sm font-medium text-gray-700 mb-1">
                                                        {t('curriculum.duration', { defaultValue: 'Duration (mins)' })}
                                                    </label>
                                                    <div className="relative">
                                                        <Clock size={16} className="absolute left-3 top-2.5 text-gray-400" />
                                                        <input
                                                            type="number"
                                                            className="input w-full pl-10"
                                                            value={formData.duration}
                                                            onChange={e => setFormData({ ...formData, duration: e.target.value })}
                                                            placeholder="60"
                                                        />
                                                    </div>
                                                </div>
                                                <div>
                                                    <label className="block text-sm font-medium text-gray-700 mb-1">
                                                        {t('curriculum.difficulty', { defaultValue: 'Difficulty' })}
                                                    </label>
                                                    <select
                                                        className="input w-full"
                                                        value={formData.difficulty}
                                                        onChange={e => setFormData({ ...formData, difficulty: e.target.value })}
                                                    >
                                                        <option value="Easy">Easy</option>
                                                        <option value="Medium">Medium</option>
                                                        <option value="Hard">Hard</option>
                                                    </select>
                                                </div>
                                            </div>
                                            <div>
                                                <label className="block text-sm font-medium text-gray-700 mb-1">
                                                    {t('curriculum.tags', { defaultValue: 'Tags (comma separated)' })}
                                                </label>
                                                <div className="relative">
                                                    <Tag size={16} className="absolute left-3 top-2.5 text-gray-400" />
                                                    <input
                                                        type="text"
                                                        className="input w-full pl-10"
                                                        value={formData.tags}
                                                        onChange={e => setFormData({ ...formData, tags: e.target.value })}
                                                        placeholder="e.g. Kinetics, Stoichiometry, IB-Core"
                                                    />
                                                </div>
                                            </div>
                                        </div>
                                    </div>

                                    <div className="grid grid-cols-1 md:grid-cols-2 gap-6 pt-4 border-t border-gray-100">
                                        <div>
                                            <label className="block text-sm font-medium text-gray-700 mb-1">
                                                {t('curriculum.builder.video_url', { defaultValue: 'Video URL (Embed)' })}
                                            </label>
                                            <input
                                                type="url"
                                                className="input w-full"
                                                value={formData.media.video || ''}
                                                onChange={e => setFormData({ ...formData, media: { ...formData.media, video: e.target.value } })}
                                                placeholder="https://www.youtube.com/embed/..."
                                            />
                                            {formData.media.video && (
                                                <div className="mt-2 aspect-video bg-black rounded-lg overflow-hidden">
                                                    <iframe src={formData.media.video} className="w-full h-full" title="Preview" frameBorder="0" allowFullScreen />
                                                </div>
                                            )}
                                        </div>
                                        <div>
                                            <label className="block text-sm font-medium text-gray-700 mb-1">
                                                {t('curriculum.builder.image_url', { defaultValue: 'Diagram Image URL' })}
                                            </label>
                                            <input
                                                type="url"
                                                className="input w-full"
                                                value={formData.media.image || ''}
                                                onChange={e => setFormData({ ...formData, media: { ...formData.media, image: e.target.value } })}
                                                placeholder="https://example.com/diagram.png"
                                            />
                                            {formData.media.image && (
                                                <div className="mt-2 aspect-video bg-gray-100 rounded-lg overflow-hidden flex items-center justify-center border">
                                                    <img src={formData.media.image} alt="Preview" className="max-w-full max-h-full object-contain" onError={(e) => e.target.style.display = 'none'} />
                                                </div>
                                            )}
                                        </div>
                                    </div>
                                </div>
                            </div>
                        )}

                        {/* REQUIREMENTS TAB */}
                        {activeTab === 'requirements' && (
                            <div className="card p-6 animate-fade-in">
                                <h3 className="text-lg font-semibold text-gray-900 mb-6 border-b pb-4">
                                    {t('curriculum.material_requirements', { defaultValue: 'Material Requirements' })}
                                </h3>

                                {/* Control Bar: Procurement Dashboard */}
                                <div className="mb-6 p-4 bg-slate-800 rounded-xl shadow-lg flex items-center justify-between text-white">
                                    <div>
                                        <h4 className="font-bold text-white text-sm flex items-center gap-2">
                                            <div className="w-2 h-2 rounded-full bg-green-400 animate-pulse"></div>
                                            Class Context
                                        </h4>
                                        <p className="text-xs text-slate-400 mt-0.5">Adjust group count to verify availability.</p>
                                    </div>
                                    <div className="flex items-center gap-4">
                                        <label className="text-xs font-bold uppercase tracking-wider text-slate-400">Number of Groups</label>
                                        <div className="flex items-center bg-slate-700 rounded-lg p-1">
                                            <button
                                                onClick={() => setGroupCount(Math.max(1, groupCount - 1))}
                                                className="w-8 h-8 flex items-center justify-center text-slate-300 hover:text-white hover:bg-slate-600 rounded transition-colors"
                                            >
                                                <span className="text-lg font-bold">-</span>
                                            </button>
                                            <div className="w-12 text-center font-mono font-bold text-xl text-white">
                                                {groupCount}
                                            </div>
                                            <button
                                                onClick={() => setGroupCount(Math.min(50, groupCount + 1))}
                                                className="w-8 h-8 flex items-center justify-center text-slate-300 hover:text-white hover:bg-slate-600 rounded transition-colors"
                                            >
                                                <span className="text-lg font-bold">+</span>
                                            </button>
                                        </div>
                                    </div>
                                </div>

                                <div className="bg-gray-50 p-4 rounded-lg border border-gray-200 mb-6">
                                    <h4 className="text-sm font-bold text-gray-700 mb-3">{t('curriculum.builder.add_requirement', { defaultValue: 'Add Item' })}</h4>
                                    <div className="flex flex-col md:flex-row gap-3 items-end">
                                        <div className="flex-1 w-full">
                                            <label className="text-xs text-gray-500 mb-1 block">{t('curriculum.table.item_required')}</label>
                                            <select
                                                className="input w-full"
                                                value={newReq.itemId}
                                                onChange={e => {
                                                    const item = items.find(i => i.id === e.target.value);
                                                    setNewReq({ ...newReq, itemId: e.target.value, unit: item?.unit || '' });
                                                }}
                                            >
                                                <option value="">{t('common.select')}</option>
                                                {items.sort((a, b) => a.name.localeCompare(b.name)).map(item => (
                                                    <option key={item.id} value={item.id}>
                                                        {item.name} {item.available_quantity !== undefined ? `[Stock: ${formatQuantity(item.available_quantity, item.unit)} ${item.unit}]` : ''}
                                                    </option>
                                                ))}
                                            </select>
                                        </div>
                                        <div className="w-24">
                                            <label className="text-xs text-gray-500 mb-1 block">{t('curriculum.table.required')}</label>
                                            <input
                                                type="number"
                                                step="0.01"
                                                className="input w-full"
                                                value={newReq.quantity}
                                                onChange={e => setNewReq({ ...newReq, quantity: e.target.value })}
                                            />
                                        </div>
                                        <div className="w-24">
                                            <label className="text-xs text-gray-500 mb-1 block">{t('curriculum.table.unit')}</label>
                                            <input
                                                type="text"
                                                className="input w-full"
                                                value={newReq.unit}
                                                onChange={e => setNewReq({ ...newReq, unit: e.target.value })}
                                            />
                                        </div>
                                        <button
                                            onClick={handleAddRequirement}
                                            disabled={!newReq.itemId || !newReq.quantity}
                                            className="btn btn-primary"
                                        >
                                            {t('common.add')}
                                        </button>
                                    </div>
                                    <div className="flex gap-3 mt-3 items-end">
                                        <div className="w-1/3">
                                            <label className="text-xs text-gray-500 mb-1 block">Measurement Type</label>
                                            <select
                                                className="input w-full text-sm"
                                                value={newReq.type}
                                                onChange={e => setNewReq({ ...newReq, type: e.target.value })}
                                            >
                                                <option value="Fixed">Fixed Amount (Total)</option>
                                                <option value="Per-Student">Per Student</option>
                                                <option value="Per-Group">Per Group</option>
                                            </select>
                                        </div>
                                        {newReq.type === 'Per-Group' && (
                                            <div className="w-24">
                                                <label className="text-xs text-gray-500 mb-1 block">Group Size</label>
                                                <input
                                                    type="number"
                                                    min="1"
                                                    className="input w-full"
                                                    value={newReq.groupSize}
                                                    onChange={e => setNewReq({ ...newReq, groupSize: e.target.value })}
                                                />
                                            </div>
                                        )}
                                    </div>
                                </div>

                                <div className="space-y-4">
                                    {formData.requirements.length === 0 ? (
                                        <div className="text-center py-8 text-gray-400 text-sm italic">
                                            {t('curriculum.builder.no_requirements', { defaultValue: 'No requirements added explicitly.' })}
                                        </div>
                                    ) : (
                                        <>
                                            {Object.entries(
                                                formData.requirements.reduce((acc, req) => {
                                                    const item = items.find(i => i.id === req.item_id);
                                                    const category = item?.category || 'Uncategorized';
                                                    if (!acc[category]) acc[category] = [];
                                                    acc[category].push({ ...req, _item: item });
                                                    return acc;
                                                }, {})
                                            ).map(([category, reqs]) => (
                                                <div key={category} className="border border-gray-100 rounded-lg overflow-hidden">
                                                    <div className="bg-gray-50 px-4 py-2 text-xs font-bold text-gray-500 uppercase tracking-wide border-b border-gray-100">
                                                        {category}
                                                    </div>
                                                    <div className="divide-y divide-gray-50 bg-white">
                                                        {reqs.map((req, idx) => {
                                                            const itemStatus = inventoryStatus[req.item_id]?.status || 'OK';
                                                            const isCritical = itemStatus === 'LOW' || itemStatus === 'CRITICAL';
                                                            const isWarning = itemStatus === 'WARNING';

                                                            return (
                                                                <div key={idx} className={clsx(
                                                                    "flex items-center justify-between p-4 bg-white hover:bg-gray-50 transition-colors group relative border-l-4",
                                                                    isCritical ? "border-l-red-500" :
                                                                        isWarning ? "border-l-yellow-400" :
                                                                            "border-l-green-500"
                                                                )}>
                                                                    <div className="flex items-center gap-4">
                                                                        <div className={clsx("w-10 h-10 rounded-xl flex items-center justify-center text-white text-xs font-bold shadow-sm",
                                                                            req._item?.ghs_pictograms?.length > 0 ? "bg-red-500" : "bg-indigo-500"
                                                                        )}>
                                                                            {req._item?.ghs_pictograms?.length > 0
                                                                                ? <AlertTriangle size={18} />
                                                                                : <Package size={18} />
                                                                            }
                                                                        </div>
                                                                        <div>
                                                                            <div className="font-bold text-gray-900 text-sm flex items-center gap-2">
                                                                                {req.item_name}
                                                                            </div>
                                                                            <div className="text-xs text-gray-500 mt-0.5 flex items-center gap-2">
                                                                                <span className="font-mono bg-indigo-50 text-indigo-700 px-1.5 rounded">{formatQuantity(req.quantity, req.unit)} {req.unit}</span>
                                                                                <span className="uppercase text-[10px] tracking-wide text-gray-400">
                                                                                    {req.type === 'Per-Student' ? 'Per Student' :
                                                                                        req.type === 'Per-Group' ? `Per Group` : 'Total Fixed'}
                                                                                </span>
                                                                            </div>
                                                                        </div>
                                                                    </div>

                                                                    <div className="flex items-center gap-6">
                                                                        {/* Total Needed & Stock Context */}
                                                                        <div className="text-right flex flex-col items-end">
                                                                            <div className="flex items-center gap-2">
                                                                                <span className="text-xs text-gray-400 font-medium uppercase tracking-wider">Total Needed</span>
                                                                                <span className="text-sm font-bold text-gray-900">
                                                                                    {formatQuantity(req.quantity * (req.type === 'Per-Group' ? groupCount : 1), req.unit)} {req.unit}
                                                                                </span>
                                                                            </div>
                                                                            {req._item?.available_quantity !== undefined && (
                                                                                <div className={clsx("text-xs font-medium flex items-center gap-1.5",
                                                                                    isCritical ? "text-red-600" : "text-gray-400"
                                                                                )}>
                                                                                    <span>In Stock:</span>
                                                                                    <span className={clsx(isCritical && "font-bold underlineDecoration")}>
                                                                                        {formatQuantity(req._item.available_quantity, req._item.unit)} {req._item.unit}
                                                                                    </span>
                                                                                </div>
                                                                            )}
                                                                        </div>

                                                                        {/* Action Area */}
                                                                        <div className="w-8 flex justify-end">
                                                                            {isCritical ? (
                                                                                <RestockButton
                                                                                    item={req._item}
                                                                                    requiredAmount={inventoryStatus[req.item_id]?.totalNeeded || 0}
                                                                                    unit={req.unit}
                                                                                    normalizedStock={inventoryStatus[req.item_id]?.currentStock || 0}
                                                                                />
                                                                            ) : (
                                                                                <div className="w-8 h-8 flex items-center justify-center rounded-full bg-green-50 text-green-500">
                                                                                    <CheckCircle2 size={16} />
                                                                                </div>
                                                                            )}
                                                                        </div>

                                                                        <button onClick={() => {
                                                                            const realIdx = formData.requirements.findIndex(r => r === req);
                                                                            removeRequirement(realIdx);
                                                                        }} className="text-gray-300 hover:text-red-500 transition-colors">
                                                                            <X size={16} />
                                                                        </button>
                                                                    </div>
                                                                </div>
                                                            );
                                                        })}
                                                    </div>
                                                </div>
                                            ))}
                                        </>
                                    )}
                                </div>
                            </div>
                        )}

                        {/* PROTOCOL TAB */}
                        {activeTab === 'protocol' && (
                            <div className="card p-6 animate-fade-in">
                                <div className="flex items-center justify-between mb-6 border-b pb-4">
                                    <h3 className="text-lg font-semibold text-gray-900">
                                        {t('curriculum.builder.protocol_steps', { defaultValue: 'Protocol Steps' })}
                                    </h3>
                                    <button onClick={addProtocolStep} className="btn btn-sm btn-secondary flex items-center gap-1">
                                        <Plus size={16} /> {t('common.add_step', { defaultValue: 'Add Step' })}
                                    </button>
                                </div>

                                <div className="space-y-6">
                                    {formData.protocol.map((step, idx) => (
                                        <div key={idx} className="relative pl-8 group">
                                            {/* Step Number connector */}
                                            <div className="absolute left-0 top-0 bottom-0 w-8 flex flex-col items-center">
                                                <div className="w-8 h-8 rounded-full bg-slate-800 text-white flex items-center justify-center font-bold text-sm shadow-md z-10 border-2 border-white">
                                                    {idx + 1}
                                                </div>
                                                {idx !== formData.protocol.length - 1 && (
                                                    <div className="flex-1 w-0.5 bg-slate-200 my-1"></div>
                                                )}
                                            </div>

                                            <div className="card p-4 border border-gray-200 group-hover:border-indigo-200 transition-colors ml-4 bg-white shadow-sm hover:shadow-md">
                                                <div className="flex gap-4">
                                                    <div className="flex-1">
                                                        <textarea
                                                            className="w-full min-h-[80px] p-2 text-sm border-none focus:ring-0 resize-none bg-transparent placeholder-gray-300"
                                                            placeholder={`Describe step ${idx + 1}...`}
                                                            value={typeof step === 'string' ? step : (step.step || '')}
                                                            onChange={e => handleProtocolChange(idx, 'step', e.target.value)}
                                                        />

                                                        {/* Step Metadata Footer */}
                                                        <div className="flex items-center gap-4 mt-2 pt-2 border-t border-gray-50">
                                                            <div className="flex items-center gap-1.5 text-xs text-gray-400 font-medium bg-gray-50 px-2 py-1 rounded">
                                                                <Clock size={12} />
                                                                <input
                                                                    type="text"
                                                                    placeholder="Duration"
                                                                    className="bg-transparent w-16 focus:outline-none focus:text-indigo-600 placeholder-gray-300"
                                                                    value={typeof step === 'string' ? '' : (step.duration || '')}
                                                                    onChange={e => handleProtocolChange(idx, 'duration', e.target.value)}
                                                                />
                                                            </div>
                                                            <div className="flex items-center gap-1.5 text-xs text-gray-400 font-medium text-orange-400 bg-orange-50 px-2 py-1 rounded">
                                                                <AlertTriangle size={12} />
                                                                <input
                                                                    type="text"
                                                                    placeholder="Hazards?"
                                                                    className="bg-transparent w-32 focus:outline-none focus:text-orange-600 placeholder-orange-200"
                                                                    value={typeof step === 'string' ? '' : (step.safetyNote || '')}
                                                                    onChange={e => handleProtocolChange(idx, 'safetyNote', e.target.value)}
                                                                />
                                                            </div>
                                                        </div>
                                                    </div>

                                                    {/* Media Dropzone */}
                                                    <div className="w-24 shrink-0 flex flex-col gap-2">
                                                        <input
                                                            id={`media-upload-${idx}`}
                                                            type="file"
                                                            className="hidden"
                                                            accept="image/*,video/*"
                                                            onChange={(e) => handleProtocolMediaUpload(idx, e.target.files[0])}
                                                            disabled={uploadingStep === idx}
                                                        />
                                                        <div
                                                            onClick={() => document.getElementById(`media-upload-${idx}`).click()}
                                                            className={clsx(
                                                                "h-24 rounded-lg border-2 border-dashed flex flex-col items-center justify-center gap-1 cursor-pointer transition-colors overflow-hidden relative",
                                                                step.media ? "border-indigo-200 bg-indigo-50" : "border-gray-200 hover:border-indigo-300 hover:bg-gray-50"
                                                            )}
                                                        >
                                                            {step.media ? (
                                                                <>
                                                                    <img src={step.media} alt="Step Media" className="w-full h-full object-cover" />
                                                                    <div className="absolute inset-0 bg-black/40 flex items-center justify-center opacity-0 hover:opacity-100 transition-opacity">
                                                                        <span className="text-white text-[10px] font-bold">Change</span>
                                                                    </div>
                                                                </>
                                                            ) : (
                                                                <>
                                                                    <div className="p-1.5 bg-white rounded-full shadow-sm">
                                                                        {uploadingStep === idx ? <Loader2 size={12} className="animate-spin text-indigo-500" /> : <ImageIcon size={12} className="text-gray-400" />}
                                                                    </div>
                                                                    <span className="text-[9px] text-gray-400 uppercase font-bold tracking-wide">Media</span>
                                                                </>
                                                            )}
                                                        </div>

                                                        <div className="flex justify-end">
                                                            {step.media && (
                                                                <button onClick={() => handleProtocolChange(idx, 'media', '')} className="text-[10px] text-red-400 hover:text-red-600 hover:underline">
                                                                    Remove
                                                                </button>
                                                            )}
                                                        </div>
                                                    </div>

                                                    <button
                                                        onClick={() => removeProtocolStep(idx)}
                                                        className="self-start text-gray-300 hover:text-red-500 p-1 opacity-0 group-hover:opacity-100 transition-opacity"
                                                    >
                                                        <Trash2 size={16} />
                                                    </button>
                                                </div>
                                            </div>
                                        </div>
                                    ))}

                                    {formData.protocol.length === 0 && (
                                        <div className="text-center py-12 bg-gray-50 rounded-xl border-2 border-dashed border-gray-200 hover:border-indigo-200 transition-colors">
                                            <div className="flex justify-center mb-3">
                                                <div className="w-12 h-12 bg-white rounded-full flex items-center justify-center shadow-sm text-gray-300">
                                                    <Plus size={24} />
                                                </div>
                                            </div>
                                            <p className="text-gray-500 text-sm font-medium">
                                                {t('curriculum.builder.no_steps', { defaultValue: 'No steps added yet.' })}
                                            </p>
                                            <p className="text-xs text-gray-400 mt-1 mb-4">Start documenting your experiment procedure.</p>
                                            <button onClick={addProtocolStep} className="btn btn-sm btn-primary">
                                                {t('curriculum.builder.add_first_step', { defaultValue: 'Add First Step' })}
                                            </button>
                                        </div>
                                    )}
                                </div>
                            </div>
                        )}

                        {/* PEDAGOGY TAB */}
                        {activeTab === 'pedagogy' && (
                            <div className="space-y-6 animate-fade-in">
                                <div className="card p-6">
                                    <h3 className="text-lg font-semibold text-gray-900 mb-6 border-b pb-4">
                                        {t('curriculum.variables', { defaultValue: 'Experimental Variables' })}
                                    </h3>
                                    <div className="space-y-4">
                                        <div>
                                            <label className="block text-sm font-medium text-indigo-700 mb-1">
                                                {t('curriculum.independent_var', { defaultValue: 'Independent Variable' })}
                                            </label>
                                            <input
                                                type="text"
                                                className="input w-full"
                                                value={formData.variables.independent}
                                                onChange={e => setFormData({ ...formData, variables: { ...formData.variables, independent: e.target.value } })}
                                                placeholder="What you change (e.g., Temperature)"
                                            />
                                        </div>
                                        <div>
                                            <label className="block text-sm font-medium text-indigo-700 mb-1">
                                                {t('curriculum.dependent_var', { defaultValue: 'Dependent Variable' })}
                                            </label>
                                            <input
                                                type="text"
                                                className="input w-full"
                                                value={formData.variables.dependent}
                                                onChange={e => setFormData({ ...formData, variables: { ...formData.variables, dependent: e.target.value } })}
                                                placeholder="What you measure (e.g., Time for color change)"
                                            />
                                        </div>
                                        <div>
                                            <label className="block text-sm font-medium text-gray-700 mb-1">
                                                {t('curriculum.control_var', { defaultValue: 'Control Variables' })}
                                            </label>
                                            <input
                                                type="text"
                                                className="input w-full"
                                                value={formData.variables.control}
                                                onChange={e => setFormData({ ...formData, variables: { ...formData.variables, control: e.target.value } })}
                                                placeholder="What you keep constant (e.g., Concentration, Volume)"
                                            />
                                        </div>
                                    </div>
                                </div>

                                <div className="card p-6">
                                    <div className="flex justify-between items-center mb-4 border-b pb-4">
                                        <h3 className="text-lg font-semibold text-gray-900">
                                            {t('curriculum.learning_outcomes', { defaultValue: 'Learning Objectives' })}
                                        </h3>
                                        <button onClick={addOutcome} className="btn btn-sm btn-secondary flex items-center gap-1">
                                            <Plus size={16} /> {t('common.add')}
                                        </button>
                                    </div>
                                    <div className="space-y-3">
                                        {formData.learning_outcomes.map((outcome, idx) => (
                                            <div key={idx} className="flex gap-3 items-center">
                                                <div className="w-2 h-2 rounded-full bg-indigo-400 shrink-0" />
                                                <input
                                                    className="input w-full"
                                                    value={outcome}
                                                    onChange={e => updateOutcome(idx, e.target.value)}
                                                    placeholder="e.g. 16.1 Rate Expression"
                                                />
                                                <button onClick={() => removeOutcome(idx)} className="text-gray-300 hover:text-red-500">
                                                    <X size={18} />
                                                </button>
                                            </div>
                                        ))}
                                        {formData.learning_outcomes.length === 0 && (
                                            <p className="text-sm text-gray-400 italic text-center py-4">
                                                {t('curriculum.no_outcomes', { defaultValue: 'No learning objectives defined.' })}
                                            </p>
                                        )}
                                    </div>
                                </div>
                            </div>
                        )}

                        {/* SAFETY TAB */}
                        {/* SAFETY TAB: LABORATORY COMMAND CENTER */}
                        {activeTab === 'safety' && (
                            <div className="space-y-8 animate-fade-in pb-12">

                                {/* --- TOP DASHBOARD: VISUAL COMMAND CENTER --- */}
                                <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">

                                    {/* 1. ASSESS: RISK MATRIX */}
                                    <div className="card p-6 border-l-4 border-l-orange-500 bg-white shadow-sm hover:shadow-md transition-shadow">
                                        <h3 className="font-bold text-orange-700 flex items-center gap-2 mb-4 uppercase tracking-wider text-sm border-b border-orange-100 pb-2">
                                            <AlertTriangle size={18} /> {t('curriculum.manual.assess', { defaultValue: 'Assess Risks' })}
                                        </h3>
                                        <div className="flex justify-center">
                                            <RiskMatrix
                                                likelihood={formData.risk_assessment?.likelihood || 1}
                                                severity={formData.risk_assessment?.severity || 1}
                                                onChange={(val) => setFormData({
                                                    ...formData,
                                                    risk_assessment: { ...val, score: val.likelihood * val.severity }
                                                })}
                                            />
                                        </div>
                                    </div>

                                    {/* 2. RECOGNIZE: GHS GRID */}
                                    <div className="card p-6 border-l-4 border-l-red-500 bg-white shadow-sm hover:shadow-md transition-shadow">
                                        <h3 className="font-bold text-red-700 flex items-center gap-2 mb-4 uppercase tracking-wider text-sm border-b border-red-100 pb-2">
                                            <AlertTriangle size={18} /> {t('curriculum.manual.recognize', { defaultValue: 'Recognize Hazards' })}
                                        </h3>
                                        <div className="grid grid-cols-3 gap-3 justify-center">
                                            {Object.entries(GHS_ICONS).map(([code, { url, label }]) => {
                                                const isSelected = formData.safety.recognize.some(r => r.includes(code));
                                                return (
                                                    <button
                                                        key={code}
                                                        onClick={() => {
                                                            const hazardStr = `[${code}] ${label}`;
                                                            const exists = formData.safety.recognize.some(r => r.includes(code));

                                                            // Toggle Recognize List
                                                            let newRecognize = exists
                                                                ? formData.safety.recognize.filter(r => !r.includes(code))
                                                                : [...formData.safety.recognize, hazardStr];

                                                            // Smart Automation: Add PPE to Minimize
                                                            let newMinimize = [...formData.safety.minimize];
                                                            if (!exists) {
                                                                const autoRules = {
                                                                    'GHS01': 'Use Blast Shield',
                                                                    'GHS02': 'No Open Flames',
                                                                    'GHS03': 'Keep away from combustibles',
                                                                    'GHS04': 'Secure Gas Cylinder',
                                                                    'GHS05': 'Wear Nitrile Gloves', // Also could imply Goggles
                                                                    'GHS06': 'Use Fume Hood',
                                                                    'GHS07': 'Wear Safety Glasses', // Irritant
                                                                    'GHS08': 'Consult SDS',
                                                                    'GHS09': 'Dispose as Hazardous Waste'
                                                                };
                                                                if (autoRules[code] && !newMinimize.includes(autoRules[code])) {
                                                                    newMinimize.push(autoRules[code]);
                                                                    // Special case for corrosive
                                                                    if (code === 'GHS05' && !newMinimize.includes('Wear Splash Goggles')) {
                                                                        newMinimize.push('Wear Splash Goggles');
                                                                    }
                                                                }
                                                            }

                                                            setFormData({
                                                                ...formData,
                                                                safety: {
                                                                    ...formData.safety,
                                                                    recognize: newRecognize,
                                                                    minimize: newMinimize
                                                                }
                                                            });
                                                        }}
                                                        className={clsx(
                                                            "relative group flex flex-col items-center justify-center p-2 rounded-xl transition-all duration-300",
                                                            isSelected
                                                                ? "bg-white border-2 border-red-500 shadow-lg scale-105 z-10"
                                                                : "bg-gray-50 border-2 border-transparent hover:border-gray-200 hover:bg-white opacity-60 hover:opacity-100 grayscale hover:grayscale-0"
                                                        )}
                                                        title={`${code}: ${label}`}
                                                    >
                                                        <div className="w-12 h-12 relative flex items-center justify-center">
                                                            <img src={url} alt={label} className="w-full h-full object-contain drop-shadow" />
                                                        </div>
                                                        {isSelected && (
                                                            <div className="absolute -top-2 -right-2 bg-red-500 text-white rounded-full p-0.5 shadow-md animate-bounce-in">
                                                                <CheckCircle2 size={12} strokeWidth={3} />
                                                            </div>
                                                        )}
                                                        <span className="text-[10px] font-bold mt-1 text-center leading-tight text-gray-600 group-hover:text-gray-900">
                                                            {label}
                                                        </span>
                                                    </button>
                                                );
                                            })}
                                        </div>
                                    </div>

                                    {/* 3. MINIMIZE: PPE AVATAR */}
                                    <div className="card p-6 border-l-4 border-l-blue-500 bg-white shadow-sm hover:shadow-md transition-shadow">
                                        <h3 className="font-bold text-blue-700 flex items-center gap-2 mb-4 uppercase tracking-wider text-sm border-b border-blue-100 pb-2">
                                            <CheckCircle2 size={18} /> {t('curriculum.manual.minimize', { defaultValue: 'Minimize Risks (PPE)' })}
                                        </h3>
                                        <div className="flex justify-center -mt-4 py-8">
                                            <div className="text-center text-gray-400 text-sm">
                                                <Shield size={48} className="mx-auto mb-2 opacity-20" />
                                                <p>Configure PPE in the <strong>PPE & Gear</strong> tab</p>
                                            </div>
                                        </div>
                                    </div>

                                </div>

                                {/* --- BOTTOM DETAIL: TEXT LISTS --- */}
                                <div className="grid grid-cols-1 md:grid-cols-2 gap-6 pt-4 border-t-2 border-gray-100 border-dashed">

                                    {/* LEFT COL: Notes & Hazards */}
                                    <div className="space-y-6">
                                        {/* Recognize Extra Notes */}
                                        <div className="bg-gray-50/50 p-4 rounded-lg border border-gray-200">
                                            <div className="flex justify-between items-center mb-2">
                                                <h4 className="text-xs font-bold text-gray-400 uppercase tracking-wider">Additional Hazards</h4>
                                                <button onClick={() => addSafetyItem('recognize', '')} className="text-xs text-indigo-600 font-bold hover:underline">
                                                    + Add Note
                                                </button>
                                            </div>
                                            <div className="space-y-2">
                                                {(formData.safety.recognize || [])
                                                    .filter(item => !item.match(/^\[(GHS\d+)\]/)) // Filter out GHS codes which are handled by grid
                                                    .map((item, idx) => {
                                                        const realIdx = formData.safety.recognize.findIndex(r => r === item);
                                                        return (
                                                            <div key={idx} className="flex gap-2 group">
                                                                <input
                                                                    className="input w-full py-1.5 px-3 text-sm bg-white"
                                                                    value={item}
                                                                    onChange={e => handleSafetyChange('recognize', realIdx, e.target.value)}
                                                                    placeholder="e.g. Sharp objects, Hot surfaces..."
                                                                />
                                                                <button onClick={() => removeSafetyItem('recognize', realIdx)} className="text-gray-300 hover:text-red-500">
                                                                    <X size={16} />
                                                                </button>
                                                            </div>
                                                        );
                                                    })}
                                                {/* If GHS only, show empty text */}
                                                {!formData.safety.recognize.some(item => !item.match(/^\[(GHS\d+)\]/)) && (
                                                    <p className="text-xs text-gray-400 italic">No custom hazards noted.</p>
                                                )}
                                            </div>
                                        </div>

                                        {/* Assess Risks */}
                                        <div className="bg-orange-50/50 p-4 rounded-lg border border-orange-100">
                                            <div className="flex justify-between items-center mb-2">
                                                <h4 className="text-xs font-bold text-orange-400 uppercase tracking-wider">Risk Assessment Notes</h4>
                                                <button onClick={() => addSafetyItem('assess')} className="text-xs text-orange-600 font-bold hover:underline">
                                                    + Add Detail
                                                </button>
                                            </div>
                                            <div className="space-y-2">
                                                {(formData.safety.assess || []).map((item, idx) => (
                                                    <div key={idx} className="flex gap-2">
                                                        <input
                                                            className="input w-full py-1.5 px-3 text-sm bg-white border-orange-200 focus:border-orange-400"
                                                            value={item}
                                                            onChange={e => handleSafetyChange('assess', idx, e.target.value)}
                                                            placeholder="Describe the risks (e.g. Acid burns)"
                                                        />
                                                        <button onClick={() => removeSafetyItem('assess', idx)} className="text-gray-300 hover:text-red-500"><X size={16} /></button>
                                                    </div>
                                                ))}
                                                {(!formData.safety.assess?.length) && <div className="text-xs text-gray-400 italic">Add specific risk details here.</div>}
                                            </div>
                                        </div>
                                    </div>

                                    {/* RIGHT COL: Minimize & Prepare */}
                                    <div className="space-y-6">
                                        {/* Minimize List (Syncs with Avatar) */}
                                        <div className="bg-blue-50/50 p-4 rounded-lg border border-blue-100">
                                            <div className="flex justify-between items-center mb-2">
                                                <h4 className="text-xs font-bold text-blue-400 uppercase tracking-wider">Safety Protocols (Minimization)</h4>
                                                <button onClick={() => addSafetyItem('minimize')} className="text-xs text-blue-600 font-bold hover:underline">
                                                    + Add Point
                                                </button>
                                            </div>
                                            <div className="space-y-2">
                                                {(formData.safety.minimize || []).map((item, idx) => (
                                                    <div key={idx} className="flex gap-2">
                                                        <input
                                                            className="input w-full py-1.5 px-3 text-sm bg-white border-blue-200 focus:border-blue-400"
                                                            value={item}
                                                            onChange={e => handleSafetyChange('minimize', idx, e.target.value)}
                                                            placeholder="Safety protocol..."
                                                        />
                                                        <button onClick={() => removeSafetyItem('minimize', idx)} className="text-gray-300 hover:text-red-500"><X size={16} /></button>
                                                    </div>
                                                ))}
                                                {(!formData.safety.minimize?.length) && <div className="text-xs text-gray-400 italic">No safety protocols defined.</div>}
                                            </div>
                                        </div>

                                        {/* Prepare List */}
                                        <div className="bg-green-50/50 p-4 rounded-lg border border-green-100">
                                            <div className="flex justify-between items-center mb-2">
                                                <h4 className="text-xs font-bold text-green-400 uppercase tracking-wider">Emergency Procedures (Prepare)</h4>
                                                <button onClick={() => addSafetyItem('prepare')} className="text-xs text-green-600 font-bold hover:underline">
                                                    + Add Procedure
                                                </button>
                                            </div>
                                            <div className="space-y-2">
                                                {(formData.safety.prepare || []).map((item, idx) => (
                                                    <div key={idx} className="flex gap-2">
                                                        <input
                                                            className="input w-full py-1.5 px-3 text-sm bg-white border-green-200 focus:border-green-400"
                                                            value={item}
                                                            onChange={e => handleSafetyChange('prepare', idx, e.target.value)}
                                                            placeholder="e.g. In case of spill..."
                                                        />
                                                        <button onClick={() => removeSafetyItem('prepare', idx)} className="text-gray-300 hover:text-red-500"><X size={16} /></button>
                                                    </div>
                                                ))}
                                                {(!formData.safety.prepare?.length) && <div className="text-xs text-gray-400 italic">No emergency procedures defined.</div>}
                                            </div>
                                        </div>
                                    </div>
                                </div>
                            </div>
                        )}

                        {/* PPE TAB */}
                        {activeTab === 'ppe' && (
                            <div className="card p-0 overflow-hidden animate-fade-in flex flex-col h-[calc(100vh-250px)]">
                                <div className="p-4 border-b flex justify-between items-center bg-gray-50">
                                    <h3 className="font-bold text-gray-700">Scientist Configuration</h3>
                                    <div className="text-xs text-gray-500">
                                        Selected: {formData.safety.minimize.length} items
                                    </div>
                                </div>
                                <div className="flex-1 relative bg-gray-100/50">
                                    <AvatarViewer3D
                                        height="100%"
                                        className="rounded-none border-none"
                                        equipment={formData.safety.minimize}
                                        onChange={(newEquip) => setFormData({
                                            ...formData,
                                            safety: { ...formData.safety, minimize: newEquip }
                                        })}
                                    />
                                </div>
                            </div>
                        )}
                    </div>
                </div>
            </div>
        </div>
    );
};
