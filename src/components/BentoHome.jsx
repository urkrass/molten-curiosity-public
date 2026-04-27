import React, { useMemo } from 'react';
import { differenceInDays, parseISO } from 'date-fns';
import { ArrowRight, ArrowUpRight, ShieldCheck } from 'lucide-react';
import clsx from 'clsx';
import { Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useInventory } from '../context/InventoryContext';
import { useCurriculum } from '../context/CurriculumContext';
import { useWaste } from '../context/WasteContext';
import { useTraining } from '../context/TrainingContext';
import { useSafetyProgramQuery } from '../hooks/queries/usePracticalScience';
import { getVisibleWorkspaceCategories, getWorkspacePrimaryRoute } from '../lib/navigation/workspaceNavigation';

const formatRoleLabel = (role) => String(role || '').replace(/_/g, ' ');

const isPast = (value) => {
    if (!value) return false;
    const date = parseISO(String(value));
    if (Number.isNaN(date.getTime())) return false;
    return date < new Date();
};

const getCriticalWasteCount = (bins) => {
    const now = new Date();
    return (Array.isArray(bins) ? bins : []).filter((bin) => {
        if (!['open', 'ready_for_pickup'].includes(bin.status)) return false;
        const currentLevel = Number(bin.currentLevel || 0);
        const capacity = Number(bin.capacity || 0);
        const percentFull = capacity > 0 ? (currentLevel / capacity) * 100 : 0;
        const accumulationDate = bin.accumulationStartDate ? parseISO(String(bin.accumulationStartDate)) : null;
        const daysAccumulating = accumulationDate && !Number.isNaN(accumulationDate.getTime())
            ? differenceInDays(now, accumulationDate)
            : 0;
        return percentFull >= 95 || daysAccumulating >= 90;
    }).length;
};

const clamp = (value, min, max) => Math.min(max, Math.max(min, value));

const WorkspaceCard = ({ workspace, metric, quickLinks }) => {
    const Icon = workspace.icon;
    const primaryRoute = getWorkspacePrimaryRoute(workspace);

    return (
        <article
            className={clsx(
                'group relative isolate flex min-h-0 overflow-hidden rounded-[28px] border p-5',
                'shadow-[0_18px_48px_-40px_rgba(15,23,42,0.14)] transition-colors duration-300 hover:border-slate-300 hover:bg-white',
                workspace.theme.shell
            )}
        >
            <div className={clsx('pointer-events-none absolute inset-x-0 top-0 h-24 opacity-70 blur-3xl', workspace.theme.halo)} />
            <div className="pointer-events-none absolute inset-0 bg-[linear-gradient(180deg,rgba(255,255,255,0.74),rgba(255,255,255,0.22))]" />

            <div className="relative z-10 flex h-full min-h-0 flex-1 flex-col">
                <div className="flex min-h-[8.5rem] items-start justify-between gap-4">
                    <div className="min-w-0 max-w-[15rem]">
                        <h2 className="text-[1.45rem] font-black leading-tight tracking-[-0.04em] text-slate-950 sm:text-[1.65rem]">
                            {workspace.title}
                        </h2>
                    </div>
                    <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl border border-slate-200 bg-white/86 text-slate-700">
                        <Icon size={20} strokeWidth={2.1} />
                    </div>
                </div>

                <div className="mt-3 flex min-h-[4.75rem] items-end gap-3">
                    <span className={clsx('text-[2.2rem] font-black tracking-[-0.06em]', workspace.theme.stat)}>
                        {metric.value}
                    </span>
                    <div className="pb-1">
                        <div className="text-sm font-medium text-slate-600">
                            {metric.caption}
                        </div>
                        <div className="mt-1 text-[10px] font-bold uppercase tracking-[0.24em] text-slate-400">
                            {metric.label}
                        </div>
                    </div>
                </div>

                <p className={clsx('mt-3 line-clamp-2 max-w-[28rem] text-[15px] leading-6', workspace.theme.detail)}>
                    {workspace.description}
                </p>

                <div className="mt-auto pt-5">
                    <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white/82">
                        {quickLinks.map((item) => {
                            const ItemIcon = item.icon;
                            return (
                                <Link
                                    key={item.to}
                                    to={item.to}
                                    className="flex items-center justify-between gap-3 border-t border-slate-200 px-4 py-3 text-sm font-medium text-slate-700 transition-colors first:border-t-0 hover:bg-slate-50"
                                >
                                    <span className="flex min-w-0 items-center gap-3">
                                        <ItemIcon size={16} className="text-slate-400" />
                                        <span className="truncate">{item.label}</span>
                                    </span>
                                    <ArrowRight size={15} className="shrink-0 text-slate-400" />
                                </Link>
                            );
                        })}
                    </div>
                </div>

                <div className="mt-4 flex items-center justify-end">
                    <Link
                        to={primaryRoute}
                        className={clsx(
                            'inline-flex items-center gap-2 rounded-full px-3.5 py-2 text-sm font-semibold transition-colors',
                            workspace.theme.cta
                        )}
                    >
                        <span>Open workspace</span>
                        <ArrowUpRight size={16} />
                    </Link>
                </div>
            </div>
        </article>
    );
};

export const BentoHome = () => {
    const { user, hasAnyRole } = useAuth();
    const { items } = useInventory();
    const { modules, modulePlans, calculateReadiness } = useCurriculum();
    const { bins } = useWaste();
    const { modules: trainingModules, getModuleStatus, getOnboardingStatus } = useTraining();
    const roles = Array.isArray(user?.roles) ? user.roles : [];
    const canReviewSafetyProgram = hasAnyRole(['master_admin', 'admin', 'lab_tech', 'director', 'teacher']);
    const { data: safetyProgram } = useSafetyProgramQuery({ enabled: canReviewSafetyProgram });

    const workspaces = useMemo(() => getVisibleWorkspaceCategories(roles), [roles]);

    const lowStockCount = useMemo(() => (
        Array.isArray(items)
            ? items.filter((item) => (
                typeof item.low_stock === 'boolean'
                    ? item.low_stock
                    : (Number(item.min_stock || 0) > 0 && Number(item.quantity || 0) < Number(item.min_stock || 0))
            )).length
            : 0
    ), [items]);

    const readySessionsCount = useMemo(() => {
        if (!Array.isArray(modules) || modules.length === 0) return 0;
        return modules.filter((module) => calculateReadiness(module.id).isReady).length;
    }, [modules, calculateReadiness]);

    const activePlanningCount = useMemo(() => (
        Array.isArray(modulePlans)
            ? modulePlans.filter((plan) => ['planned', 'ready', 'active'].includes(plan.readinessState || 'pending')).length
            : 0
    ), [modulePlans]);

    const wasteActionCount = useMemo(() => getCriticalWasteCount(bins), [bins]);

    const onboardingStatus = useMemo(() => getOnboardingStatus(), [getOnboardingStatus]);

    const incompleteCompetencies = useMemo(() => (
        Array.isArray(trainingModules)
            ? trainingModules
                .map((module) => getModuleStatus(module))
                .filter((status) => status.required && !status.completed).length
            : 0
    ), [trainingModules, getModuleStatus]);

    const safetyMetrics = useMemo(() => {
        if (!canReviewSafetyProgram || !safetyProgram) {
            return {
                openActions: 0,
                overdueChps: 0,
                dueInspections: 0
            };
        }

        const overdueChps = (safetyProgram.chemicalHygienePlans || []).filter((plan) => isPast(plan.annual_review_due_at)).length;
        const openActions = (safetyProgram.correctiveActions || []).filter((action) => action.status !== 'closed').length;
        const dueInspections = (safetyProgram.inspections || []).filter((inspection) => (
            inspection.status !== 'closed'
            && inspection.status !== 'completed'
            && isPast(inspection.scheduledFor)
        )).length;

        return { openActions, overdueChps, dueInspections };
    }, [canReviewSafetyProgram, safetyProgram]);

    const readinessIndex = useMemo(() => {
        const issueLoad = lowStockCount + wasteActionCount + safetyMetrics.overdueChps + safetyMetrics.openActions + incompleteCompetencies;
        return clamp(100 - (issueLoad * 3), 61, 99);
    }, [lowStockCount, wasteActionCount, safetyMetrics, incompleteCompetencies]);

    const workspaceMetrics = useMemo(() => ({
        sessions: {
            label: 'Prepared now',
            value: readySessionsCount,
            caption: readySessionsCount === 1 ? 'session ready' : 'sessions ready',
            detail: activePlanningCount > 0
                ? `${activePlanningCount} planning record${activePlanningCount === 1 ? '' : 's'} currently active across service specs and live prep.`
                : 'Build the next practical session from specs, simulations, and room setup.'
        },
        materials: {
            label: 'Operational pressure',
            value: lowStockCount,
            caption: lowStockCount === 1 ? 'low-stock item' : 'low-stock items',
            detail: wasteActionCount > 0
                ? `${wasteActionCount} waste route${wasteActionCount === 1 ? '' : 's'} need attention before closeout.`
                : 'Receiving, storage, and disposal are currently running without critical waste pressure.'
        },
        safety: canReviewSafetyProgram
            ? {
                label: 'Safety watch',
                value: safetyMetrics.openActions + safetyMetrics.overdueChps,
                caption: 'watchpoints open',
                detail: `${safetyMetrics.overdueChps} CHP review${safetyMetrics.overdueChps === 1 ? '' : 's'} due and ${safetyMetrics.dueInspections} inspection${safetyMetrics.dueInspections === 1 ? '' : 's'} queued.`
            }
            : {
                label: 'Response state',
                value: 'Live',
                caption: 'emergency guidance',
                detail: 'Use one workspace to report occurrences, review response steps, and keep student safety guidance close at hand.'
            },
        people: {
            label: 'Competence state',
            value: incompleteCompetencies > 0 ? incompleteCompetencies : `${onboardingStatus.progressPercent}%`,
            caption: incompleteCompetencies > 0 ? 'required modules incomplete' : 'onboarding complete',
            detail: onboardingStatus.totalRequired > 0
                ? `${onboardingStatus.completedRequired}/${onboardingStatus.totalRequired} required onboarding checkpoints are complete for your assigned roles.`
                : 'Learning, onboarding, and competence records are available from one workspace.'
        },
        oversight: {
            label: 'Service readiness',
            value: `${readinessIndex}%`,
            caption: 'control index',
            detail: `${safetyMetrics.openActions} action item${safetyMetrics.openActions === 1 ? '' : 's'}, ${lowStockCount} stock alert${lowStockCount === 1 ? '' : 's'}, and ${wasteActionCount} waste escalation${wasteActionCount === 1 ? '' : 's'} are shaping the current oversight picture.`
        }
    }), [
        activePlanningCount,
        canReviewSafetyProgram,
        incompleteCompetencies,
        lowStockCount,
        onboardingStatus,
        readySessionsCount,
        readinessIndex,
        safetyMetrics,
        wasteActionCount
    ]);

    const roleChips = roles.length > 0 ? roles : ['student'];

    return (
        <div className="mx-auto flex h-[calc(100vh-6.5rem)] w-full max-w-[1500px] flex-col gap-4 overflow-hidden">
            <section className="relative shrink-0 overflow-hidden rounded-[30px] border border-slate-200 bg-[radial-gradient(circle_at_top_left,rgba(148,163,184,0.16),transparent_24%),linear-gradient(135deg,#f8fafc_0%,#eef2f7_42%,#ffffff_100%)] p-5 shadow-[0_30px_90px_-72px_rgba(15,23,42,0.58)] sm:p-6 lg:p-7">
                <div className="absolute right-0 top-0 h-44 w-44 rounded-full bg-slate-200/30 blur-3xl" />
                <div className="absolute bottom-0 left-1/3 h-32 w-32 rounded-full bg-zinc-200/24 blur-3xl" />

                <div className="relative z-10 flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
                    <div className="max-w-3xl">
                        <span className="inline-flex items-center gap-2 rounded-full border border-slate-200 bg-white/82 px-3 py-1 text-[11px] font-bold uppercase tracking-[0.28em] text-slate-600">
                            <ShieldCheck size={14} className="text-slate-600" />
                            Practical Science Service
                        </span>
                        <h1 className="mt-4 max-w-3xl text-3xl font-black tracking-[-0.05em] text-slate-950 sm:text-[2.6rem]">
                            Choose a workspace.
                        </h1>
                        <p className="mt-2 max-w-2xl text-sm leading-6 text-slate-600 sm:text-base">
                            Pick the area you need and go straight in.
                        </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 lg:max-w-[38rem] lg:justify-end">
                        <span className="text-[10px] font-bold uppercase tracking-[0.26em] text-slate-400">
                            {user?.fullName || user?.email || 'User'}
                        </span>
                        {roleChips.map((role) => (
                            <span
                                key={role}
                                className="rounded-full border border-slate-200 bg-white/86 px-3 py-1 text-xs font-semibold text-slate-700"
                            >
                                {formatRoleLabel(role)}
                            </span>
                        ))}
                        <span className="rounded-full border border-slate-200 bg-white/86 px-3 py-1 text-xs font-semibold text-slate-700">
                            {workspaces.length} workspace{workspaces.length === 1 ? '' : 's'}
                        </span>
                    </div>
                </div>
            </section>

            <section className="grid min-h-0 flex-1 grid-cols-1 gap-4 overflow-hidden md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5">
                {workspaces.map((workspace) => (
                    <WorkspaceCard
                        key={workspace.id}
                        workspace={workspace}
                        metric={workspaceMetrics[workspace.id]}
                        quickLinks={workspace.items.slice(0, 3)}
                    />
                ))}
            </section>
        </div>
    );
};
