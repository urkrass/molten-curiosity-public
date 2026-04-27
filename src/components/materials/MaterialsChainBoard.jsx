import React, { useMemo } from 'react';
import { useQuery } from '@tanstack/react-query';
import {
    Archive,
    ArrowRightLeft,
    CheckCircle2,
    PackagePlus,
    ShieldAlert,
    Trash2
} from 'lucide-react';
import clsx from 'clsx';
import { Link } from 'react-router-dom';
import { useInventory } from '../../context/InventoryContext';
import { useWaste } from '../../context/WasteContext';
import { useAuth } from '../../context/AuthContext';
import { MaterialsHealthDashboardCard } from '../ui/animated-dashboard-card';
import { materialsRepo } from '../../lib/repositories/materialsRepo';
import { deriveMaterialsBoards } from '../../lib/materials/chainOfCustody';
import { formatQuantity } from '../../utils/formatQuantity';

const normalizeStatus = (value) => String(value || '').trim().toLowerCase();

const formatDate = (value) => {
    if (!value) return 'No date';
    const date = new Date(value);
    if (Number.isNaN(date.getTime())) return String(value);
    return date.toLocaleDateString();
};

const formatFinding = (finding) => {
    if (!finding) return null;
    const type = String(finding.finding_type || 'finding').replace(/_/g, ' ');
    return finding.severity === 'high' ? `${type} / high` : type;
};

const summarizeIncomingRow = (row) => ({
    id: row.id,
    primary: row.lotNumber || row.itemName || 'Incoming receipt',
    context: [row.supplierName || 'Supplier pending', row.locationName || 'Location pending'].filter(Boolean).join(' · '),
    issue: normalizeStatus(row.acceptance_status) === 'quarantined' ? 'Quarantined' : 'Needs review'
});

const summarizeStorageRow = (row) => ({
    id: row.id,
    primary: row.internalId || row.itemName || 'Stock container',
    context: [
        row.itemName,
        `${formatQuantity(row.current_quantity, row.unit)} ${row.unit || ''}`.trim(),
        row.locationName || 'Location pending'
    ].filter(Boolean).join(' · '),
    issue: row.findings?.[0]
        ? formatFinding(row.findings[0])
        : normalizeStatus(row.label_state) !== 'verified'
            ? 'Label check'
            : 'Storage issue'
});

const summarizeInUseRow = (row) => ({
    id: row.id,
    primary: row.internalId || row.itemName || 'Issued container',
    context: [
        row.itemName,
        row.session_id ? 'Session-linked' : 'Issued to staff',
        `${formatQuantity(row.current_quantity, row.unit)} ${row.unit || ''}`.trim()
    ].filter(Boolean).join(' · '),
    issue: row.findings?.[0] ? formatFinding(row.findings[0]) : 'Needs return'
});

const summarizeWasteRow = (row) => {
    const startDate = row.accumulationStartDate || row.accumulation_start;
    const start = startDate ? new Date(startDate) : null;
    const isOverdue = !start || Number.isNaN(start.getTime()) || (Date.now() - start.getTime()) > 90 * 24 * 60 * 60 * 1000;

    return {
        id: row.id,
        primary: row.label || row.internalId || 'Waste container',
        context: [
            row.waste_stream || row.hazard_classification || 'Waste stream pending',
            row.locationName || 'Location pending',
            startDate ? `Since ${formatDate(startDate)}` : 'Start date missing'
        ].filter(Boolean).join(' · '),
        issue: isOverdue ? 'Overdue closeout' : normalizeStatus(row.status) === 'ready_for_pickup' ? 'Ready for pickup' : 'Open waste'
    };
};

const SignalPill = ({ icon: Icon, label, value, tone = 'slate' }) => {
    const tones = {
        slate: 'border-slate-200 bg-white text-slate-700',
        amber: 'border-amber-200 bg-amber-50 text-amber-800',
        rose: 'border-rose-200 bg-rose-50 text-rose-800',
        emerald: 'border-emerald-200 bg-emerald-50 text-emerald-800'
    };

    return (
        <div className={clsx('inline-flex items-center gap-3 rounded-full border px-4 py-2.5', tones[tone])}>
            <div className="flex h-8 w-8 items-center justify-center rounded-full bg-white/80">
                <Icon size={15} />
            </div>
            <div className="flex items-baseline gap-2">
                <span className="text-lg font-black tracking-[-0.04em]">{value}</span>
                <span className="text-[11px] font-bold uppercase tracking-[0.22em] text-slate-500">{label}</span>
            </div>
        </div>
    );
};

export const MaterialsChainBoard = () => {
    const { items, locations } = useInventory();
    const { bins } = useWaste();
    const { hasAnyRole } = useAuth();

    const canReceive = hasAnyRole(['master_admin', 'admin', 'lab_tech']);
    const canHandleWaste = hasAnyRole(['master_admin', 'admin', 'lab_tech']);

    const { data: chainData, isLoading } = useQuery({
        queryKey: ['materials_chain_board'],
        queryFn: async () => {
            const [lots, materialContainers, storageFindings, wasteDisposalRecords] = await Promise.all([
                materialsRepo.listLotsForCustody(),
                materialsRepo.listMaterialContainers(),
                materialsRepo.listStorageFindings(),
                materialsRepo.listWasteDisposalRecords()
            ]);

            const locationNameById = new Map((locations || []).map((location) => [location.id, location.name]));
            const wasteContainers = (bins || []).map((bin) => ({
                ...bin,
                locationName: bin.locationName || locationNameById.get(bin.location_id) || 'Unknown'
            }));

            return deriveMaterialsBoards({
                items,
                lots,
                materialContainers,
                wasteContainers,
                storageFindings,
                wasteDisposalRecords
            });
        },
        enabled: Array.isArray(items),
        staleTime: 30 * 1000
    });

    const boards = chainData?.boards || {};
    const metrics = chainData?.metrics || {
        totalMaterials: 0,
        activeContainers: 0,
        currentSdsRate: 0,
        unlabeledCount: 0,
        openFindings: 0,
        highSeverityFindings: 0,
        overdueWasteCount: 0,
        wastePendingCount: 0
    };

    const incomingRows = useMemo(() => (boards.incoming || []).map(summarizeIncomingRow), [boards.incoming]);
    const storageRows = useMemo(
        () => (boards.inStorage || [])
            .filter((row) => row.findings?.length > 0 || normalizeStatus(row.label_state) !== 'verified' || !row.locationName)
            .map(summarizeStorageRow),
        [boards.inStorage]
    );
    const inUseRows = useMemo(() => (boards.inUse || []).map(summarizeInUseRow), [boards.inUse]);
    const wasteRows = useMemo(() => (boards.wastePending || []).map(summarizeWasteRow), [boards.wastePending]);
    const totalAttention = incomingRows.length + storageRows.length + inUseRows.length + wasteRows.length;
    const stockAttention = incomingRows.length + storageRows.length;
    const closeoutAttention = inUseRows.length + wasteRows.length;
    const stockHealth = Math.max(0, 100 - Math.min(100, stockAttention * 18));
    const closeoutHealth = Math.max(0, 100 - Math.min(100, closeoutAttention * 18));
    const benchHealth = Math.round((stockHealth + closeoutHealth) / 2);

    const signals = useMemo(() => ([
        {
            icon: ShieldAlert,
            label: 'Findings',
            value: metrics.openFindings,
            tone: metrics.highSeverityFindings > 0 ? 'rose' : metrics.openFindings > 0 ? 'amber' : 'emerald'
        },
        {
            icon: PackagePlus,
            label: 'Incoming',
            value: incomingRows.length,
            tone: incomingRows.some((row) => row.issue === 'Quarantined') ? 'amber' : incomingRows.length > 0 ? 'slate' : 'emerald'
        },
        {
            icon: Archive,
            label: 'Stock',
            value: storageRows.length,
            tone: storageRows.length > 0 ? 'rose' : 'emerald'
        },
        {
            icon: Trash2,
            label: 'Waste',
            value: wasteRows.length,
            tone: metrics.overdueWasteCount > 0 ? 'rose' : wasteRows.length > 0 ? 'amber' : 'emerald'
        }
    ]), [incomingRows, metrics.highSeverityFindings, metrics.openFindings, metrics.overdueWasteCount, storageRows.length, wasteRows.length]);

    return (
        <div className="animate-fade-in flex h-[calc(100vh-6.5rem)] min-h-0 flex-col gap-4 overflow-hidden">
            <section className="shrink-0 rounded-[32px] border border-slate-200 bg-[radial-gradient(circle_at_top_left,rgba(254,249,195,0.16),transparent_24%),radial-gradient(circle_at_top_right,rgba(191,219,254,0.14),transparent_22%),linear-gradient(180deg,#fbfcfe_0%,#f7f8fb_100%)] px-6 py-5 shadow-[0_22px_64px_-52px_rgba(15,23,42,0.2)]">
                <div className="flex flex-col gap-4 xl:flex-row xl:items-end xl:justify-between">
                    <div>
                        <div className="inline-flex items-center gap-2 rounded-full border border-slate-200 bg-white/88 px-3 py-1 text-[10px] font-bold uppercase tracking-[0.24em] text-slate-500">
                            <ArrowRightLeft size={12} />
                            Materials chain of custody
                        </div>
                        <h1 className="mt-3 text-3xl font-black tracking-[-0.05em] text-slate-950">Materials &amp; Waste</h1>
                        <p className="mt-2 text-sm leading-6 text-slate-600">
                            {totalAttention > 0 ? 'Find the pressure point and route into the fix.' : 'Everything looks calm. Choose the next move.'}
                        </p>
                    </div>

                    <div className="flex flex-wrap gap-2">
                        {[
                            canReceive ? { to: '/receiving', title: 'Receiving', primary: true } : null,
                            { to: '/inventory/catalog?mode=workbench', title: 'Inventory' },
                            { to: '/storeroom', title: 'Storeroom' }
                        ].filter(Boolean).map((route) => (
                            <Link
                                key={route.to}
                                to={route.to}
                                className={clsx(
                                    'rounded-full px-4 py-2 text-sm font-semibold transition-colors',
                                    route.primary
                                        ? 'bg-indigo-600 text-white hover:bg-indigo-700'
                                        : 'border border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                                )}
                            >
                                {route.title}
                            </Link>
                        ))}
                    </div>
                </div>

                <div className="mt-4 flex flex-wrap gap-2">
                    {signals.map((signal) => (
                        <SignalPill
                            key={signal.label}
                            icon={signal.icon}
                            label={signal.label}
                            value={signal.value}
                            tone={signal.tone}
                        />
                    ))}
                </div>
            </section>

            <section className="grid min-h-0 flex-1 grid-cols-1 gap-4">
                <div className="min-h-0 flex flex-col gap-4">
                    <section className={clsx(
                        'rounded-[32px] border px-6 py-5 shadow-[0_18px_48px_-40px_rgba(15,23,42,0.16)]',
                        totalAttention > 0
                            ? 'border-amber-200 bg-[linear-gradient(135deg,#fffaf0_0%,#fffdf8_55%,#ffffff_100%)]'
                            : 'border-emerald-200 bg-[linear-gradient(135deg,#f7fff8_0%,#fbfdfb_58%,#ffffff_100%)]'
                    )}>
                        <div className="flex items-start gap-4">
                            <div className={clsx(
                                'flex h-14 w-14 shrink-0 items-center justify-center rounded-[22px] border',
                                totalAttention > 0
                                    ? 'border-amber-200 bg-amber-50 text-amber-700'
                                    : 'border-emerald-200 bg-emerald-50 text-emerald-700'
                            )}>
                                {totalAttention > 0 ? <ShieldAlert size={24} /> : <CheckCircle2 size={24} />}
                            </div>
                            <div>
                                <div className="text-[2rem] font-black tracking-[-0.05em] text-slate-950">
                                    {totalAttention > 0 ? `${totalAttention} things need attention` : 'Bench is calm'}
                                </div>
                                <p className="mt-2 max-w-xl text-sm leading-6 text-slate-600">
                                        {totalAttention > 0
                                            ? 'There are active custody issues competing for attention right now.'
                                            : 'No urgent custody failures are competing for attention right now.'}
                                    </p>
                                </div>
                            </div>

                        <div className="mt-6 flex justify-center">
                            <MaterialsHealthDashboardCard
                                title="Total"
                                value={`${benchHealth}%`}
                                sublabel={totalAttention > 0 ? `${totalAttention} active issues` : 'Stable right now'}
                                left={{
                                    label: 'Stock flow',
                                    value: `${stockHealth}%`,
                                    detail: `${incomingRows.length} incoming · ${storageRows.length} storage`,
                                    health: stockHealth
                                }}
                                right={{
                                    label: 'Closeout',
                                    value: `${closeoutHealth}%`,
                                    detail: `${inUseRows.length} in use · ${wasteRows.length} waste`,
                                    health: closeoutHealth
                                }}
                            />
                        </div>
                    </section>

                </div>
            </section>

            {isLoading && (
                <div className="shrink-0 rounded-2xl border border-slate-200 bg-white px-4 py-3 text-sm text-slate-500 shadow-sm">
                    Loading materials triage...
                </div>
            )}
        </div>
    );
};
