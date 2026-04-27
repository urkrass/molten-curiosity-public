import React, { useState } from 'react';
import { useCurriculum } from '../context/CurriculumContext';
import { Link, useNavigate } from 'react-router-dom';
import { Beaker, Users, ChevronRight, CheckCircle2, AlertTriangle, XCircle, Plus, X, Package, FlaskConical } from 'lucide-react';
import clsx from 'clsx';
import { useTranslation } from 'react-i18next';
import { format, parseISO } from 'date-fns';
import { useToast } from '../context/ToastContext';

export const CurriculumDashboard = () => {
    const { t } = useTranslation();
    const navigate = useNavigate();
    const { modules, calculateReadiness, defaultClassSize, setDefaultClassSize, getModuleExperiments, getModulePlan, createModule } = useCurriculum();
    const { success, error } = useToast();

    const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);
    const [newModule, setNewModule] = useState({ name: '', description: '', gradeLevel: '' });
    const [isSubmitting, setIsSubmitting] = useState(false);

    const handleCreateModule = async (e) => {
        e.preventDefault();
        if (!newModule.name || !newModule.gradeLevel) return;

        setIsSubmitting(true);
        try {
            const created = await createModule({
                name: newModule.name,
                description: newModule.description,
                grade_level: newModule.gradeLevel
            });
            success(t('curriculum.create_success', { defaultValue: 'Module created successfully' }));
            setIsCreateModalOpen(false);
            setNewModule({ name: '', description: '', gradeLevel: '' });
            navigate(`/curriculum/${created.id}`);
        } catch (err) {
            console.error(err);
            error(t('common.error_occurred'));
        } finally {
            setIsSubmitting(false);
        }
    };

    return (
        <div className="animate-fade-in relative">
            <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 mb-10">
                <div className="space-y-2">
                    <h1 className="text-h1">Practical Science Service Specification</h1>
                    <p className="text-sub text-lg max-w-2xl">Define curriculum-aligned activities, required materials, and readiness inputs for auditable lab sessions.</p>
                </div>
                <div className="flex items-center gap-4 self-start md:self-auto">
                    <div className="card m-0 py-3 px-5 flex items-center bg-white shadow-sm border border-gray-200 gap-5">
                        <div className="flex items-center gap-3 pr-5 border-r border-gray-100">
                            <Users size={18} className="text-gray-400" />
                            <span className="text-xs font-bold text-gray-500 uppercase tracking-widest">{t('curriculum.class_size')}</span>
                        </div>
                        <input
                            type="number"
                            value={defaultClassSize}
                            onChange={(e) => setDefaultClassSize(Number(e.target.value))}
                            className="w-16 text-center font-mono text-lg font-medium text-gray-900 focus:outline-none"
                        />
                    </div>
                    <button
                        onClick={() => navigate('/curriculum/builder')}
                        className="btn btn-secondary flex items-center gap-2"
                    >
                        <Plus size={20} />
                        {t('curriculum.create_experiment', { defaultValue: 'Create Experiment' })}
                    </button>
                    <button
                        onClick={() => setIsCreateModalOpen(true)}
                        className="btn btn-primary flex items-center gap-2"
                    >
                        <Plus size={20} />
                        {t('curriculum.create_module', { defaultValue: 'Create Module' })}
                    </button>
                </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
                {modules.map((module, i) => {
                    const plan = getModulePlan(module.id);
                    const { isReady, readinessScore, shortageCount } = calculateReadiness(module.id, {
                        classSize: plan?.classSize,
                        plannedFor: plan?.plannedFor
                    });
                    const experiments = getModuleExperiments(module.id);
                    const experimentCount = experiments.length;

                    // Bento Logic: First item and every 7th item is wide
                    const isWide = (i === 0 || i % 7 === 0) && modules.length > 4;

                    return (
                        <Link
                            key={module.id}
                            to={`/curriculum/${module.id}`}
                            className={clsx(
                                "group relative text-left bg-white rounded-2xl p-6 shadow-sm border border-gray-100 hover:shadow-xl hover:border-indigo-200 transition-all duration-300 flex flex-col justify-between overflow-hidden text-decoration-none",
                                isWide ? "md:col-span-2 md:aspect-[2/1]" : "aspect-square"
                            )}
                        >
                            {/* Background Decorative Icon */}
                            <div className="absolute top-0 right-0 p-3 opacity-[0.03] group-hover:opacity-10 transition-opacity">
                                <Package size={180} className="text-indigo-900 rotate-12" />
                            </div>

                            <div className="relative z-10 space-y-3">
                                <div className="flex flex-wrap items-center gap-2">
                                    <span className="inline-block px-3 py-1 rounded-full bg-indigo-50 text-indigo-700 text-xs font-bold">
                                        {t('curriculum.grade')} {module.gradeLevel}
                                    </span>
                                    {isReady ? (
                                        <span className="inline-flex items-center px-2.5 py-1 rounded-full bg-green-50 text-green-700 text-xs font-bold gap-1">
                                            <CheckCircle2 size={12} /> {t('curriculum.ready')}
                                        </span>
                                    ) : shortageCount > 0 ? (
                                        <span className="inline-flex items-center px-2.5 py-1 rounded-full bg-red-50 text-red-700 text-xs font-bold gap-1">
                                            <XCircle size={12} /> {shortageCount} {t('curriculum.missing')}
                                        </span>
                                    ) : (
                                        <span className="inline-flex items-center px-2.5 py-1 rounded-full bg-gray-100 text-gray-600 text-xs font-bold gap-1">
                                            <div className="w-2 h-2 rounded-full bg-gray-400" /> 0%
                                        </span>
                                    )}
                                </div>

                                <h3 className="text-2xl font-bold text-gray-900 group-hover:text-indigo-700 transition-colors line-clamp-2 leading-tight">
                                    {module.name}
                                </h3>
                                <p className="text-sm text-gray-500 line-clamp-2 group-hover:text-gray-600">
                                    {module.description}
                                </p>
                            </div>

                            <div className="relative z-10 pt-6 mt-auto flex items-end justify-between border-t border-gray-50 group-hover:border-gray-100 transition-colors">
                                <div>
                                    <div className="flex items-center gap-2 text-sm text-gray-600 font-medium mb-1">
                                        <FlaskConical size={16} className="text-indigo-500" />
                                        {experimentCount} {t('curriculum.experiments_count', { defaultValue: 'Experiments' })}
                                    </div>
                                    <div className="text-xs text-gray-400">
                                        {plan?.plannedFor ? format(parseISO(plan.plannedFor), 'MMM d, yyyy') : t('curriculum.plan.not_scheduled')}
                                    </div>
                                </div>

                                <div className="w-10 h-10 rounded-full bg-indigo-50 flex items-center justify-center text-indigo-600 group-hover:bg-indigo-600 group-hover:text-white transition-all shadow-sm group-hover:shadow-md">
                                    <ChevronRight size={20} />
                                </div>
                            </div>
                        </Link>
                    )
                })}
            </div>

            {isCreateModalOpen && (
                <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4 animate-fade-in">
                    <div className="bg-white rounded-xl shadow-2xl w-full max-w-md overflow-hidden">
                        <div className="p-4 border-b border-gray-100 flex justify-between items-center bg-gray-50">
                            <h3 className="font-semibold text-lg text-gray-900">{t('curriculum.create_module', { defaultValue: 'Create New Module' })}</h3>
                            <button onClick={() => setIsCreateModalOpen(false)} className="text-gray-400 hover:text-gray-600 transition-colors">
                                <X size={20} />
                            </button>
                        </div>
                        <form onSubmit={handleCreateModule} className="p-6 space-y-4">
                            <div>
                                <label className="block text-sm font-medium text-gray-700 mb-1">
                                    {t('curriculum.module_name', { defaultValue: 'Module Name' })} <span className="text-red-500">*</span>
                                </label>
                                <input
                                    type="text"
                                    required
                                    className="input w-full"
                                    placeholder="e.g. Chemical Bonding"
                                    value={newModule.name}
                                    onChange={e => setNewModule({ ...newModule, name: e.target.value })}
                                />
                            </div>

                            <div>
                                <label className="block text-sm font-medium text-gray-700 mb-1">
                                    {t('curriculum.grade_level', { defaultValue: 'Grade Level' })} <span className="text-red-500">*</span>
                                </label>
                                <select
                                    required
                                    className="input w-full"
                                    value={newModule.gradeLevel}
                                    onChange={e => setNewModule({ ...newModule, gradeLevel: e.target.value })}
                                >
                                    <option value="">Select Grade</option>
                                    <option value="Grade 9">Grade 9</option>
                                    <option value="Grade 10">Grade 10</option>
                                    <option value="Grade 11">Grade 11</option>
                                    <option value="Grade 12">Grade 12</option>
                                    <option value="University">University</option>
                                    <option value="Other">Other</option>
                                </select>
                            </div>

                            <div>
                                <label className="block text-sm font-medium text-gray-700 mb-1">
                                    {t('curriculum.description', { defaultValue: 'Description' })}
                                </label>
                                <textarea
                                    className="input w-full min-h-[100px]"
                                    placeholder="Brief description of the learning objectives..."
                                    value={newModule.description}
                                    onChange={e => setNewModule({ ...newModule, description: e.target.value })}
                                />
                            </div>

                            <div className="pt-4 flex gap-3 justify-end">
                                <button
                                    type="button"
                                    onClick={() => setIsCreateModalOpen(false)}
                                    className="btn btn-secondary"
                                >
                                    {t('common.cancel', { defaultValue: 'Cancel' })}
                                </button>
                                <button
                                    type="submit"
                                    disabled={isSubmitting}
                                    className="btn btn-primary"
                                >
                                    {isSubmitting ? t('common.creating', { defaultValue: 'Creating...' }) : t('common.create', { defaultValue: 'Create Module' })}
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}
        </div>
    );
};
