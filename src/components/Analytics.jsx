import React, { useMemo, useState, useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { differenceInDays, endOfDay, format, parseISO, startOfDay, subDays } from 'date-fns';
import {
    BarChart,
    Bar,
    XAxis,
    YAxis,
    CartesianGrid,
    Tooltip,
    ResponsiveContainer,
    PieChart,
    Pie,
    Legend,
    Cell
} from 'recharts';
import { AlertTriangle, Clock, ShieldAlert, Download, Trash2 } from 'lucide-react';
import { useInventory } from '../context/InventoryContext';
import { useWaste } from '../context/WasteContext';
import { useLocationStateQuery } from '../hooks/queries/useLocationStateQuery';
import {
    useExpiringReportQuery,
    useHighHazardReportQuery,
    useLowStockReportQuery,
    useMovementReportQuery
} from '../hooks/queries/useReportsQuery';
import { downloadCsv, downloadPdf } from '../utils/exporters';
import { formatQuantity } from '../utils/formatQuantity';
import { deriveWasteAreaComplianceState } from '../lib/waste/wasteAreaState';

const WINDOW_OPTIONS = [30, 60, 90];
const HIGH_HAZARD_CODES = ['GHS01', 'GHS02', 'GHS03', 'GHS05', 'GHS06', 'GHS08', 'GHS09'];

const buildPagination = (page, pageSize, total) => {
    const totalPages = Math.max(1, Math.ceil(total / pageSize));
    const from = total === 0 ? 0 : (page - 1) * pageSize + 1;
    const to = Math.min(page * pageSize, total);
    return { totalPages, from, to, canPrev: page > 1, canNext: page < totalPages };
};

const ExportActions = ({ onCsv, onPdf, showPdf, t }) => (
    <div className="flex items-center gap-2">
        <button className="btn btn-sm btn-secondary" onClick={onCsv}>
            <Download size={14} /> {t('reports.export_csv')}
        </button>
        {showPdf && (
            <button className="btn btn-sm btn-primary" onClick={onPdf}>
                <Download size={14} /> {t('reports.export_pdf')}
            </button>
        )}
    </div>
);

const PaginationControls = ({ page, pageSize, total, onPrev, onNext, t }) => {
    const { totalPages, from, to, canPrev, canNext } = buildPagination(page, pageSize, total);
    return (
        <div className="px-6 py-4 border-t border-gray-100 flex flex-col md:flex-row md:items-center md:justify-between gap-3">
            <div className="text-xs text-gray-500">
                {t('reports.pagination', { from, to, total })}
            </div>
            <div className="flex items-center gap-2">
                <button className="btn btn-sm btn-secondary" onClick={onPrev} disabled={!canPrev}>
                    {t('common.previous')}
                </button>
                <button className="btn btn-sm btn-secondary" onClick={onNext} disabled={!canNext}>
                    {t('common.next')}
                </button>
            </div>
        </div>
    );
};

export const Analytics = () => {
    const { t } = useTranslation();
    const { items, locations } = useInventory();
    const { bins, wasteAreas } = useWaste();
    const { data: locationStates = [] } = useLocationStateQuery();

    const [expiringWindow, setExpiringWindow] = useState(30);
    const [expiringLocationId, setExpiringLocationId] = useState('');
    const [expiringPage, setExpiringPage] = useState(1);

    const [lowStockLocationId, setLowStockLocationId] = useState('');
    const [lowStockPage, setLowStockPage] = useState(1);

    const [highHazardLocationId, setHighHazardLocationId] = useState('');
    const [highHazardCodes, setHighHazardCodes] = useState(HIGH_HAZARD_CODES);
    const [highHazardPage, setHighHazardPage] = useState(1);

    const [movementLocationId, setMovementLocationId] = useState('');
    const [movementUser, setMovementUser] = useState('');
    const [movementStartDate, setMovementStartDate] = useState(() => format(subDays(new Date(), 30), 'yyyy-MM-dd'));
    const [movementEndDate, setMovementEndDate] = useState(() => format(new Date(), 'yyyy-MM-dd'));
    const [movementPage, setMovementPage] = useState(1);

    useEffect(() => {
        setExpiringPage(1);
    }, [expiringWindow, expiringLocationId]);

    useEffect(() => {
        setLowStockPage(1);
    }, [lowStockLocationId]);

    useEffect(() => {
        setHighHazardPage(1);
    }, [highHazardLocationId, highHazardCodes]);

    useEffect(() => {
        setMovementPage(1);
    }, [movementLocationId, movementUser, movementStartDate, movementEndDate]);

    const expiringParams = {
        days: expiringWindow,
        locationId: expiringLocationId || null,
        page: expiringPage,
        pageSize: 25
    };

    const lowStockParams = {
        locationId: lowStockLocationId || null,
        page: lowStockPage,
        pageSize: 25
    };

    const highHazardParams = {
        ghsCodes: highHazardCodes,
        locationId: highHazardLocationId || null,
        page: highHazardPage,
        pageSize: 25
    };

    const movementStartIso = movementStartDate
        ? startOfDay(parseISO(movementStartDate)).toISOString()
        : null;
    const movementEndIso = movementEndDate
        ? endOfDay(parseISO(movementEndDate)).toISOString()
        : null;

    const movementParams = {
        startDate: movementStartIso,
        endDate: movementEndIso,
        locationId: movementLocationId || null,
        userName: movementUser || null,
        page: movementPage,
        pageSize: 25
    };

    const { data: expiringReport = { data: [], count: 0, page: 1, pageSize: 25 } } = useExpiringReportQuery(expiringParams);
    const { data: lowStockReport = { data: [], count: 0, page: 1, pageSize: 25 } } = useLowStockReportQuery(lowStockParams);
    const { data: highHazardReport = { data: [], count: 0, page: 1, pageSize: 25 } } = useHighHazardReportQuery(highHazardParams);
    const { data: movementReport = { data: [], count: 0, page: 1, pageSize: 25 } } = useMovementReportQuery(movementParams);

    const locationMap = useMemo(() => {
        return new Map((locations || []).map((loc) => [loc.id, loc.name]));
    }, [locations]);

    const lowStockCount = items.filter(item => (
        typeof item.low_stock === 'boolean'
            ? item.low_stock
            : (Number(item.min_stock || 0) > 0 && Number(item.quantity || 0) < Number(item.min_stock || 0))
    )).length;

    const expiringCount = locationStates.reduce((sum, state) => sum + (state.expiringLotCount || 0), 0);
    const conflictLocations = locationStates.filter(state => state.conflictCount > 0).length;
const totalWasteOpen = bins.filter(bin => ['open', 'ready_for_pickup'].includes(bin.status)).length;

    const stockHealthData = [
        { name: t('reports.charts.stock_ok'), value: Math.max(0, items.length - lowStockCount), color: '#10B981' },
        { name: t('reports.charts.stock_low'), value: lowStockCount, color: '#F59E0B' }
    ];

    const wasteStatusCounts = bins.reduce((acc, bin) => {
        const status = bin.status || 'open';
        acc[status] = (acc[status] || 0) + 1;
        return acc;
    }, {});

    const wasteStatusData = Object.keys(wasteStatusCounts).map((status) => ({
        name: status,
        value: wasteStatusCounts[status]
    }));

    const conflictRows = locationStates
        .filter(state => state.conflictCount > 0)
        .map(state => ({
            locationName: state.locationName,
            conflictCount: state.conflictCount,
            hazardGroups: state.hazardGroups || [],
            conflicts: state.conflicts || []
        }));

    const today = startOfDay(new Date());

    const expiringRows = expiringReport.data.map((lot) => {
        const expiryDate = lot.expiry_at ? startOfDay(parseISO(lot.expiry_at)) : null;
        const daysLeft = expiryDate ? differenceInDays(expiryDate, today) : null;
        return {
            ...lot,
            expiryLabel: expiryDate ? format(expiryDate, 'MMM d, yyyy') : '-',
            daysLeft: daysLeft ?? '-'
        };
    });

const activeBins = bins.filter((bin) => ['open', 'ready_for_pickup'].includes(bin.status));
    const wasteAreaCompliance = useMemo(
        () => deriveWasteAreaComplianceState({ wasteAreas, bins }),
        [bins, wasteAreas]
    );
    const getWasteLedgerEntry = (bin) => {
        const area = wasteAreaCompliance.areas.find((entry) => entry.id === bin.waste_area_id) || null;
        const cell = area?.cells?.find((entry) =>
            (entry.containers || []).some((container) => container.id === bin.id)
        ) || null;
        const container = cell?.containers?.find((entry) => entry.id === bin.id) || bin;
        return { area, cell, container };
    };

    const highFillBins = activeBins.filter((bin) => {
        const capacity = Number(bin.capacity || 0);
        const currentLevel = Number(bin.currentLevel || 0);
        const fillPercent = capacity > 0 ? (currentLevel / capacity) * 100 : 0;
        return fillPercent >= 90;
    }).length;

    const overdueBins = activeBins.filter((bin) => {
        if (!bin.accumulationStartDate) return false;
        const days = differenceInDays(today, startOfDay(parseISO(bin.accumulationStartDate)));
        return days > 90;
    }).length;

    const handleExpiringCsv = () => {
        const headers = [
            t('reports.expiring.table.item'),
            t('reports.expiring.table.lot'),
            t('reports.expiring.table.location'),
            t('reports.expiring.table.expiry'),
            t('reports.expiring.table.days_left'),
            t('reports.expiring.table.qty'),
            t('reports.expiring.table.unit')
        ];
        const rows = expiringRows.map((row) => ([
            row.itemName,
            row.lotLabel,
            row.locationName,
            row.expiryLabel,
            row.daysLeft,
            formatQuantity(row.quantity, row.unit),
            row.unit || ''
        ]));
        downloadCsv({ filename: `expiring-${Date.now()}.csv`, headers, rows });
    };

    const handleExpiringPdf = () => {
        const columns = [
            { label: t('reports.expiring.table.item') },
            { label: t('reports.expiring.table.lot') },
            { label: t('reports.expiring.table.location') },
            { label: t('reports.expiring.table.expiry') },
            { label: t('reports.expiring.table.days_left') },
            { label: t('reports.expiring.table.qty') },
            { label: t('reports.expiring.table.unit') }
        ];
        const rows = expiringRows.map((row) => ([
            row.itemName,
            row.lotLabel,
            row.locationName,
            row.expiryLabel,
            row.daysLeft,
            formatQuantity(row.quantity, row.unit),
            row.unit || ''
        ]));
        const meta = [
            `${t('reports.filters.window')}: ${expiringWindow} ${t('reports.filters.days')}`,
            `${t('reports.filters.location')}: ${expiringLocationId ? locationMap.get(expiringLocationId) : t('reports.filters.all_locations')}`
        ];
        downloadPdf({
            title: t('reports.expiring.title'),
            filename: `expiring-${Date.now()}.pdf`,
            columns,
            rows,
            meta
        });
    };

    const handleLowStockCsv = () => {
        const headers = [
            t('reports.low_stock.table.item'),
            t('reports.low_stock.table.location'),
            t('reports.low_stock.table.qty'),
            t('reports.low_stock.table.min'),
            t('reports.low_stock.table.unit')
        ];
        const rows = lowStockReport.data.map((row) => ([
            row.name,
            row.locationName,
            formatQuantity(row.quantity, row.unit),
            formatQuantity(row.min_stock, row.unit),
            row.unit || ''
        ]));
        downloadCsv({ filename: `low-stock-${Date.now()}.csv`, headers, rows });
    };

    const handleLowStockPdf = () => {
        const columns = [
            { label: t('reports.low_stock.table.item') },
            { label: t('reports.low_stock.table.location') },
            { label: t('reports.low_stock.table.qty') },
            { label: t('reports.low_stock.table.min') },
            { label: t('reports.low_stock.table.unit') }
        ];
        const rows = lowStockReport.data.map((row) => ([
            row.name,
            row.locationName,
            formatQuantity(row.quantity, row.unit),
            formatQuantity(row.min_stock, row.unit),
            row.unit || ''
        ]));
        const meta = [
            `${t('reports.filters.location')}: ${lowStockLocationId ? locationMap.get(lowStockLocationId) : t('reports.filters.all_locations')}`
        ];
        downloadPdf({
            title: t('reports.low_stock.title'),
            filename: `low-stock-${Date.now()}.pdf`,
            columns,
            rows,
            meta
        });
    };

    const handleHighHazardCsv = () => {
        const headers = [
            t('reports.high_hazard.table.item'),
            t('reports.high_hazard.table.location'),
            t('reports.high_hazard.table.ghs'),
            t('reports.high_hazard.table.hazard_groups'),
            t('reports.high_hazard.table.qty'),
            t('reports.high_hazard.table.unit')
        ];
        const rows = highHazardReport.data.map((row) => ([
            row.name,
            row.locationName,
            (row.ghs || []).join(', '),
            (row.hazardGroups || []).join(', '),
            formatQuantity(row.quantity, row.unit),
            row.unit || ''
        ]));
        downloadCsv({ filename: `high-hazard-${Date.now()}.csv`, headers, rows });
    };

    const handleConflictsCsv = () => {
        const headers = [
            t('reports.conflicts.table.location'),
            t('reports.conflicts.table.count'),
            t('reports.conflicts.table.pairs'),
            t('reports.conflicts.table.hazard_groups')
        ];
        const rows = conflictRows.map((row) => ([
            row.locationName,
            row.conflictCount,
            row.conflicts.map((conflict) => {
                const sourceName = t(`ghs.${conflict.source}.name`, conflict.source);
                const conflictName = t(`ghs.${conflict.conflict}.name`, conflict.conflict);
                return `${sourceName} (${conflict.source}) ${t('reports.conflicts.vs')} ${conflictName} (${conflict.conflict})`;
            }).join('; '),
            row.hazardGroups.join(', ')
        ]));
        downloadCsv({ filename: `conflicts-${Date.now()}.csv`, headers, rows });
    };

    const handleMovementCsv = () => {
        const headers = [
            t('reports.movement.table.timestamp'),
            t('reports.movement.table.action'),
            t('reports.movement.table.user'),
            t('reports.movement.table.from'),
            t('reports.movement.table.to'),
            t('reports.movement.table.details')
        ];
        const rows = movementReport.data.map((row) => ([
            row.timestamp ? format(parseISO(row.timestamp), 'MMM d, yyyy HH:mm') : '-',
            row.action || '-',
            row.userName,
            locationMap.get(row.from_location_id) || '-',
            locationMap.get(row.to_location_id) || '-',
            row.details || '-'
        ]));
        downloadCsv({ filename: `movement-${Date.now()}.csv`, headers, rows });
    };

    const handleMovementPdf = () => {
        const columns = [
            { label: t('reports.movement.table.timestamp') },
            { label: t('reports.movement.table.action') },
            { label: t('reports.movement.table.user') },
            { label: t('reports.movement.table.from') },
            { label: t('reports.movement.table.to') },
            { label: t('reports.movement.table.details') }
        ];
        const rows = movementReport.data.map((row) => ([
            row.timestamp ? format(parseISO(row.timestamp), 'MMM d, yyyy HH:mm') : '-',
            row.action || '-',
            row.userName,
            locationMap.get(row.from_location_id) || '-',
            locationMap.get(row.to_location_id) || '-',
            row.details || '-'
        ]));
        const meta = [
            `${t('reports.filters.start_date')}: ${movementStartDate || '-'}`,
            `${t('reports.filters.end_date')}: ${movementEndDate || '-'}`,
            `${t('reports.filters.location')}: ${movementLocationId ? locationMap.get(movementLocationId) : t('reports.filters.all_locations')}`,
            `${t('reports.filters.user')}: ${movementUser || t('reports.filters.any_user')}`
        ];
        downloadPdf({
            title: t('reports.movement.title'),
            filename: `movement-${Date.now()}.pdf`,
            columns,
            rows,
            meta
        });
    };

    const handleWasteCsv = () => {
        const headers = [
            t('reports.waste.table.container'),
            t('reports.waste.table.status'),
            t('reports.waste.table.location'),
            t('reports.waste.table.fill'),
            t('reports.waste.table.current'),
            t('reports.waste.table.capacity'),
            t('reports.waste.table.accumulation'),
            t('reports.waste.table.days'),
            t('reports.waste.table.stream'),
            'Waste area',
            'Compatibility cell',
            'Compatibility evidence',
            'Next deadline'
        ];
        const rows = bins.map((bin) => {
            const ledger = getWasteLedgerEntry(bin);
            const capacity = Number(bin.capacity || 0);
            const currentLevel = Number(bin.currentLevel || 0);
            const fillPercent = capacity > 0 ? Math.round((currentLevel / capacity) * 100) : 0;
            const accumulationDate = bin.accumulationStartDate ? parseISO(bin.accumulationStartDate) : null;
            const days = accumulationDate ? differenceInDays(today, startOfDay(accumulationDate)) : '-';
            return [
                bin.label,
                bin.status,
                bin.locationName || '-',
                `${fillPercent}%`,
                Math.round(currentLevel),
                capacity || '-',
                accumulationDate ? format(accumulationDate, 'MMM d, yyyy') : '-',
                days,
                bin.waste_stream || '-',
                ledger.area?.name || '-',
                ledger.cell?.name || '-',
                ledger.container?.compatibility?.message || '-',
                ledger.container?.deadline?.deadline ? format(ledger.container.deadline.deadline, 'MMM d, yyyy') : '-'
            ];
        });
        downloadCsv({ filename: `waste-status-${Date.now()}.csv`, headers, rows });
    };

    const handleWastePdf = () => {
        const columns = [
            { label: t('reports.waste.table.container') },
            { label: t('reports.waste.table.status') },
            { label: t('reports.waste.table.location') },
            { label: t('reports.waste.table.fill') },
            { label: t('reports.waste.table.current') },
            { label: t('reports.waste.table.capacity') },
            { label: t('reports.waste.table.accumulation') },
            { label: t('reports.waste.table.days') },
            { label: t('reports.waste.table.stream') },
            { label: 'Waste area' },
            { label: 'Cell' },
            { label: 'Compatibility' },
            { label: 'Next deadline' }
        ];
        const rows = bins.map((bin) => {
            const ledger = getWasteLedgerEntry(bin);
            const capacity = Number(bin.capacity || 0);
            const currentLevel = Number(bin.currentLevel || 0);
            const fillPercent = capacity > 0 ? Math.round((currentLevel / capacity) * 100) : 0;
            const accumulationDate = bin.accumulationStartDate ? parseISO(bin.accumulationStartDate) : null;
            const days = accumulationDate ? differenceInDays(today, startOfDay(accumulationDate)) : '-';
            return [
                bin.label,
                bin.status,
                bin.locationName || '-',
                `${fillPercent}%`,
                Math.round(currentLevel),
                capacity || '-',
                accumulationDate ? format(accumulationDate, 'MMM d, yyyy') : '-',
                days,
                bin.waste_stream || '-',
                ledger.area?.name || '-',
                ledger.cell?.name || '-',
                ledger.container?.compatibility?.message || '-',
                ledger.container?.deadline?.deadline ? format(ledger.container.deadline.deadline, 'MMM d, yyyy') : '-'
            ];
        });
        const meta = [
            `${t('reports.waste.rollups.open_ready')}: ${totalWasteOpen}`,
            `${t('reports.waste.rollups.high_fill')}: ${highFillBins}`,
            `${t('reports.waste.rollups.overdue')}: ${overdueBins}`,
            `Compatibility conflicts: ${wasteAreaCompliance.summary.compatibilityConflicts}`
        ];
        downloadPdf({
            title: t('reports.waste.title'),
            filename: `waste-status-${Date.now()}.pdf`,
            columns,
            rows,
            meta
        });
    };

    const toggleGhsCode = (code) => {
        setHighHazardCodes((prev) => (
            prev.includes(code)
                ? prev.filter((item) => item !== code)
                : [...prev, code]
        ));
    };

    return (
        <div className="animate-fade-in space-y-8">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                <div>
                    <h1 className="text-h1">{t('reports.title')}</h1>
                    <p className="text-sub">{t('reports.subtitle')}</p>
                </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-4">
                <div className="card p-4 flex items-center gap-3">
                    <div className="p-2 rounded-lg bg-amber-50 text-amber-600">
                        <Clock size={20} />
                    </div>
                    <div>
                        <div className="text-sm text-gray-500">{t('reports.summary.expiring')}</div>
                        <div className="text-2xl font-bold text-gray-900">{expiringCount}</div>
                    </div>
                </div>
                <div className="card p-4 flex items-center gap-3">
                    <div className="p-2 rounded-lg bg-rose-50 text-rose-600">
                        <AlertTriangle size={20} />
                    </div>
                    <div>
                        <div className="text-sm text-gray-500">{t('reports.summary.low_stock')}</div>
                        <div className="text-2xl font-bold text-gray-900">{lowStockCount}</div>
                    </div>
                </div>
                <div className="card p-4 flex items-center gap-3">
                    <div className="p-2 rounded-lg bg-red-50 text-red-600">
                        <ShieldAlert size={20} />
                    </div>
                    <div>
                        <div className="text-sm text-gray-500">{t('reports.summary.conflicts')}</div>
                        <div className="text-2xl font-bold text-gray-900">{conflictLocations}</div>
                    </div>
                </div>
                <div className="card p-4 flex items-center gap-3">
                    <div className="p-2 rounded-lg bg-emerald-50 text-emerald-600">
                        <Trash2 size={20} />
                    </div>
                    <div>
                        <div className="text-sm text-gray-500">{t('reports.summary.waste_open')}</div>
                        <div className="text-2xl font-bold text-gray-900">{totalWasteOpen}</div>
                    </div>
                </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                <div className="card p-6 m-0" style={{ height: '320px' }}>
                    <h3 className="text-lg font-bold text-gray-900 mb-4">{t('reports.charts.stock_health')}</h3>
                    <ResponsiveContainer width="100%" height="100%">
                        <BarChart data={stockHealthData} margin={{ top: 10, right: 20, left: 0, bottom: 5 }}>
                            <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#E5E7EB" />
                            <XAxis dataKey="name" axisLine={false} tickLine={false} tick={{ fontSize: 12, fill: '#6B7280' }} />
                            <YAxis axisLine={false} tickLine={false} tick={{ fontSize: 12, fill: '#6B7280' }} />
                            <Tooltip cursor={{ fill: '#F3F4F6' }} contentStyle={{ borderRadius: '8px', border: 'none', boxShadow: '0 4px 6px -1px rgb(0 0 0 / 0.1)' }} />
                            <Bar dataKey="value" radius={[4, 4, 0, 0]} barSize={60}>
                                {stockHealthData.map((entry, index) => (
                                    <Cell key={`stock-${index}`} fill={entry.color} />
                                ))}
                            </Bar>
                        </BarChart>
                    </ResponsiveContainer>
                </div>
                <div className="card p-6 m-0" style={{ height: '320px' }}>
                    <h3 className="text-lg font-bold text-gray-900 mb-4">{t('reports.charts.waste_status')}</h3>
                    <ResponsiveContainer width="100%" height="100%">
                        <PieChart>
                            <Pie
                                data={wasteStatusData}
                                cx="50%"
                                cy="50%"
                                innerRadius={50}
                                outerRadius={80}
                                paddingAngle={4}
                                dataKey="value"
                            >
                                {wasteStatusData.map((entry, index) => (
                                    <Cell key={`waste-${index}`} fill={['#10B981', '#F59E0B', '#6366F1', '#EF4444'][index % 4]} />
                                ))}
                            </Pie>
                            <Tooltip contentStyle={{ borderRadius: '8px', border: 'none', boxShadow: '0 4px 6px -1px rgb(0 0 0 / 0.1)' }} />
                            <Legend verticalAlign="bottom" height={36} />
                        </PieChart>
                    </ResponsiveContainer>
                </div>
            </div>

            <section className="card p-6 m-0">
                <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4 mb-6">
                    <div>
                        <h3 className="text-lg font-bold text-gray-900">{t('reports.expiring.title')}</h3>
                        <p className="text-xs text-gray-500">{t('reports.expiring.description')}</p>
                    </div>
                    <div className="flex flex-wrap items-center gap-3">
                        <select
                            className="input !h-9"
                            value={expiringWindow}
                            onChange={(event) => setExpiringWindow(Number(event.target.value))}
                            title={t('reports.filters.window')}
                        >
                            {WINDOW_OPTIONS.map((option) => (
                                <option key={option} value={option}>
                                    {option} {t('reports.filters.days')}
                                </option>
                            ))}
                        </select>
                        <select
                            className="input !h-9"
                            value={expiringLocationId}
                            onChange={(event) => setExpiringLocationId(event.target.value)}
                            title={t('reports.filters.location')}
                        >
                            <option value="">{t('reports.filters.all_locations')}</option>
                            {locations.map((loc) => (
                                <option key={loc.id} value={loc.id}>{loc.name}</option>
                            ))}
                        </select>
                        <ExportActions onCsv={handleExpiringCsv} onPdf={handleExpiringPdf} showPdf t={t} />
                    </div>
                </div>

                <div className="table-container p-0 overflow-visible">
                    <table className="w-full text-left border-collapse">
                        <thead>
                            <tr className="border-b border-gray-100 bg-gray-50/30">
                                <th className="p-4 pl-6 text-xs font-semibold text-gray-500 uppercase tracking-wider">{t('reports.expiring.table.item')}</th>
                                <th className="p-4 text-xs font-semibold text-gray-500 uppercase tracking-wider">{t('reports.expiring.table.lot')}</th>
                                <th className="p-4 text-xs font-semibold text-gray-500 uppercase tracking-wider">{t('reports.expiring.table.location')}</th>
                                <th className="p-4 text-xs font-semibold text-gray-500 uppercase tracking-wider">{t('reports.expiring.table.expiry')}</th>
                                <th className="p-4 text-xs font-semibold text-gray-500 uppercase tracking-wider">{t('reports.expiring.table.days_left')}</th>
                                <th className="p-4 text-xs font-semibold text-gray-500 uppercase tracking-wider">{t('reports.expiring.table.qty')}</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-gray-50">
                            {expiringRows.map((row) => (
                                <tr key={row.id} className="hover:bg-gray-50/80">
                                    <td className="p-4 pl-6 font-semibold text-gray-900">{row.itemName}</td>
                                    <td className="p-4 text-gray-600 text-sm font-mono">{row.lotLabel}</td>
                                    <td className="p-4 text-gray-600 text-sm">{row.locationName}</td>
                                    <td className="p-4 text-gray-600 text-sm">{row.expiryLabel}</td>
                                    <td className="p-4 text-gray-600 text-sm">{row.daysLeft}</td>
                                    <td className="p-4 text-gray-600 text-sm">
                                        {formatQuantity(row.quantity, row.unit)} {row.unit || ''}
                                    </td>
                                </tr>
                            ))}
                            {expiringRows.length === 0 && (
                                <tr>
                                    <td colSpan={6} className="py-12 text-center text-gray-400">
                                        {t('reports.expiring.empty')}
                                    </td>
                                </tr>
                            )}
                        </tbody>
                    </table>
                </div>
                <PaginationControls
                    page={expiringReport.page}
                    pageSize={expiringReport.pageSize}
                    total={expiringReport.count}
                    onPrev={() => setExpiringPage((prev) => Math.max(1, prev - 1))}
                    onNext={() => setExpiringPage((prev) => prev + 1)}
                    t={t}
                />
            </section>

            <section className="card p-6 m-0">
                <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4 mb-6">
                    <div>
                        <h3 className="text-lg font-bold text-gray-900">{t('reports.low_stock.title')}</h3>
                        <p className="text-xs text-gray-500">{t('reports.low_stock.description')}</p>
                    </div>
                    <div className="flex flex-wrap items-center gap-3">
                        <select
                            className="input !h-9"
                            value={lowStockLocationId}
                            onChange={(event) => setLowStockLocationId(event.target.value)}
                            title={t('reports.filters.location')}
                        >
                            <option value="">{t('reports.filters.all_locations')}</option>
                            {locations.map((loc) => (
                                <option key={loc.id} value={loc.id}>{loc.name}</option>
                            ))}
                        </select>
                        <ExportActions onCsv={handleLowStockCsv} onPdf={handleLowStockPdf} showPdf t={t} />
                    </div>
                </div>

                <div className="table-container p-0 overflow-visible">
                    <table className="w-full text-left border-collapse">
                        <thead>
                            <tr className="border-b border-gray-100 bg-gray-50/30">
                                <th className="p-4 pl-6 text-xs font-semibold text-gray-500 uppercase tracking-wider">{t('reports.low_stock.table.item')}</th>
                                <th className="p-4 text-xs font-semibold text-gray-500 uppercase tracking-wider">{t('reports.low_stock.table.location')}</th>
                                <th className="p-4 text-xs font-semibold text-gray-500 uppercase tracking-wider">{t('reports.low_stock.table.qty')}</th>
                                <th className="p-4 text-xs font-semibold text-gray-500 uppercase tracking-wider">{t('reports.low_stock.table.min')}</th>
                                <th className="p-4 text-xs font-semibold text-gray-500 uppercase tracking-wider">{t('reports.low_stock.table.unit')}</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-gray-50">
                            {lowStockReport.data.map((row) => (
                                <tr key={row.id} className="hover:bg-gray-50/80">
                                    <td className="p-4 pl-6 font-semibold text-gray-900">{row.name}</td>
                                    <td className="p-4 text-gray-600 text-sm">{row.locationName}</td>
                                    <td className="p-4 text-gray-600 text-sm">{formatQuantity(row.quantity, row.unit)}</td>
                                    <td className="p-4 text-gray-600 text-sm">{formatQuantity(row.min_stock, row.unit)}</td>
                                    <td className="p-4 text-gray-600 text-sm">{row.unit || '-'}</td>
                                </tr>
                            ))}
                            {lowStockReport.data.length === 0 && (
                                <tr>
                                    <td colSpan={5} className="py-12 text-center text-gray-400">
                                        {t('reports.low_stock.empty')}
                                    </td>
                                </tr>
                            )}
                        </tbody>
                    </table>
                </div>
                <PaginationControls
                    page={lowStockReport.page}
                    pageSize={lowStockReport.pageSize}
                    total={lowStockReport.count}
                    onPrev={() => setLowStockPage((prev) => Math.max(1, prev - 1))}
                    onNext={() => setLowStockPage((prev) => prev + 1)}
                    t={t}
                />
            </section>

            <section className="card p-6 m-0">
                <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4 mb-6">
                    <div>
                        <h3 className="text-lg font-bold text-gray-900">{t('reports.high_hazard.title')}</h3>
                        <p className="text-xs text-gray-500">{t('reports.high_hazard.description')}</p>
                    </div>
                    <div className="flex flex-wrap items-center gap-3">
                        <select
                            className="input !h-9"
                            value={highHazardLocationId}
                            onChange={(event) => setHighHazardLocationId(event.target.value)}
                            title={t('reports.filters.location')}
                        >
                            <option value="">{t('reports.filters.all_locations')}</option>
                            {locations.map((loc) => (
                                <option key={loc.id} value={loc.id}>{loc.name}</option>
                            ))}
                        </select>
                        <ExportActions onCsv={handleHighHazardCsv} showPdf={false} t={t} />
                    </div>
                </div>

                <div className="flex flex-wrap gap-3 mb-4">
                    {HIGH_HAZARD_CODES.map((code) => (
                        <label key={code} className="flex items-center gap-2 text-xs text-gray-600">
                            <input
                                type="checkbox"
                                checked={highHazardCodes.includes(code)}
                                onChange={() => toggleGhsCode(code)}
                                className="accent-indigo-600"
                            />
                            <span className="font-semibold">{code}</span>
                            <span className="text-gray-400">{t(`ghs.${code}.name`)}</span>
                        </label>
                    ))}
                </div>

                <div className="table-container p-0 overflow-visible">
                    <table className="w-full text-left border-collapse">
                        <thead>
                            <tr className="border-b border-gray-100 bg-gray-50/30">
                                <th className="p-4 pl-6 text-xs font-semibold text-gray-500 uppercase tracking-wider">{t('reports.high_hazard.table.item')}</th>
                                <th className="p-4 text-xs font-semibold text-gray-500 uppercase tracking-wider">{t('reports.high_hazard.table.location')}</th>
                                <th className="p-4 text-xs font-semibold text-gray-500 uppercase tracking-wider">{t('reports.high_hazard.table.ghs')}</th>
                                <th className="p-4 text-xs font-semibold text-gray-500 uppercase tracking-wider">{t('reports.high_hazard.table.hazard_groups')}</th>
                                <th className="p-4 text-xs font-semibold text-gray-500 uppercase tracking-wider">{t('reports.high_hazard.table.qty')}</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-gray-50">
                            {highHazardReport.data.map((row) => (
                                <tr key={row.id} className="hover:bg-gray-50/80">
                                    <td className="p-4 pl-6 font-semibold text-gray-900">{row.name}</td>
                                    <td className="p-4 text-gray-600 text-sm">{row.locationName}</td>
                                    <td className="p-4 text-gray-600 text-sm">{(row.ghs || []).join(', ') || '-'}</td>
                                    <td className="p-4 text-gray-600 text-sm">{(row.hazardGroups || []).join(', ') || '-'}</td>
                                    <td className="p-4 text-gray-600 text-sm">{formatQuantity(row.quantity, row.unit)} {row.unit || ''}</td>
                                </tr>
                            ))}
                            {highHazardReport.data.length === 0 && (
                                <tr>
                                    <td colSpan={5} className="py-12 text-center text-gray-400">
                                        {t('reports.high_hazard.empty')}
                                    </td>
                                </tr>
                            )}
                        </tbody>
                    </table>
                </div>
                <PaginationControls
                    page={highHazardReport.page}
                    pageSize={highHazardReport.pageSize}
                    total={highHazardReport.count}
                    onPrev={() => setHighHazardPage((prev) => Math.max(1, prev - 1))}
                    onNext={() => setHighHazardPage((prev) => prev + 1)}
                    t={t}
                />
            </section>

            <section className="card p-6 m-0">
                <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4 mb-6">
                    <div>
                        <h3 className="text-lg font-bold text-gray-900">{t('reports.conflicts.title')}</h3>
                        <p className="text-xs text-gray-500">{t('reports.conflicts.description')}</p>
                    </div>
                    <ExportActions onCsv={handleConflictsCsv} showPdf={false} t={t} />
                </div>

                <div className="table-container p-0 overflow-visible">
                    <table className="w-full text-left border-collapse">
                        <thead>
                            <tr className="border-b border-gray-100 bg-gray-50/30">
                                <th className="p-4 pl-6 text-xs font-semibold text-gray-500 uppercase tracking-wider">{t('reports.conflicts.table.location')}</th>
                                <th className="p-4 text-xs font-semibold text-gray-500 uppercase tracking-wider">{t('reports.conflicts.table.count')}</th>
                                <th className="p-4 text-xs font-semibold text-gray-500 uppercase tracking-wider">{t('reports.conflicts.table.pairs')}</th>
                                <th className="p-4 text-xs font-semibold text-gray-500 uppercase tracking-wider">{t('reports.conflicts.table.hazard_groups')}</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-gray-50">
                            {conflictRows.map((row) => (
                                <tr key={row.locationName} className="hover:bg-gray-50/80">
                                    <td className="p-4 pl-6 font-semibold text-gray-900">{row.locationName}</td>
                                    <td className="p-4 text-gray-600 text-sm">{row.conflictCount}</td>
                                    <td className="p-4 text-gray-600 text-sm">
                                        {row.conflicts.map((conflict, idx) => (
                                            <span key={`${row.locationName}-${idx}`} className="badge badge-danger mr-2">
                                                {t(`ghs.${conflict.source}.name`, conflict.source)} {t('reports.conflicts.vs')} {t(`ghs.${conflict.conflict}.name`, conflict.conflict)}
                                            </span>
                                        ))}
                                    </td>
                                    <td className="p-4 text-gray-600 text-sm">{row.hazardGroups.join(', ') || '-'}</td>
                                </tr>
                            ))}
                            {conflictRows.length === 0 && (
                                <tr>
                                    <td colSpan={4} className="py-12 text-center text-gray-400">
                                        {t('reports.conflicts.empty')}
                                    </td>
                                </tr>
                            )}
                        </tbody>
                    </table>
                </div>
            </section>

            <section className="card p-6 m-0">
                <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4 mb-6">
                    <div>
                        <h3 className="text-lg font-bold text-gray-900">{t('reports.movement.title')}</h3>
                        <p className="text-xs text-gray-500">{t('reports.movement.description')}</p>
                    </div>
                    <ExportActions onCsv={handleMovementCsv} onPdf={handleMovementPdf} showPdf t={t} />
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-3 mb-4">
                    <div>
                        <label className="text-xs font-bold text-gray-500 uppercase tracking-wide mb-2 block">{t('reports.filters.start_date')}</label>
                        <input
                            type="date"
                            className="input"
                            value={movementStartDate}
                            onChange={(event) => setMovementStartDate(event.target.value)}
                        />
                    </div>
                    <div>
                        <label className="text-xs font-bold text-gray-500 uppercase tracking-wide mb-2 block">{t('reports.filters.end_date')}</label>
                        <input
                            type="date"
                            className="input"
                            value={movementEndDate}
                            onChange={(event) => setMovementEndDate(event.target.value)}
                        />
                    </div>
                    <div>
                        <label className="text-xs font-bold text-gray-500 uppercase tracking-wide mb-2 block">{t('reports.filters.location')}</label>
                        <select
                            className="input"
                            value={movementLocationId}
                            onChange={(event) => setMovementLocationId(event.target.value)}
                            title={t('reports.filters.location')}
                        >
                            <option value="">{t('reports.filters.all_locations')}</option>
                            {locations.map((loc) => (
                                <option key={loc.id} value={loc.id}>{loc.name}</option>
                            ))}
                        </select>
                    </div>
                    <div>
                        <label className="text-xs font-bold text-gray-500 uppercase tracking-wide mb-2 block">{t('reports.filters.user')}</label>
                        <input
                            type="text"
                            className="input"
                            value={movementUser}
                            placeholder={t('reports.filters.any_user')}
                            onChange={(event) => setMovementUser(event.target.value)}
                        />
                    </div>
                </div>

                <div className="table-container p-0 overflow-visible">
                    <table className="w-full text-left border-collapse">
                        <thead>
                            <tr className="border-b border-gray-100 bg-gray-50/30">
                                <th className="p-4 pl-6 text-xs font-semibold text-gray-500 uppercase tracking-wider">{t('reports.movement.table.timestamp')}</th>
                                <th className="p-4 text-xs font-semibold text-gray-500 uppercase tracking-wider">{t('reports.movement.table.action')}</th>
                                <th className="p-4 text-xs font-semibold text-gray-500 uppercase tracking-wider">{t('reports.movement.table.user')}</th>
                                <th className="p-4 text-xs font-semibold text-gray-500 uppercase tracking-wider">{t('reports.movement.table.from')}</th>
                                <th className="p-4 text-xs font-semibold text-gray-500 uppercase tracking-wider">{t('reports.movement.table.to')}</th>
                                <th className="p-4 text-xs font-semibold text-gray-500 uppercase tracking-wider">{t('reports.movement.table.details')}</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-gray-50">
                            {movementReport.data.map((row) => (
                                <tr key={row.id} className="hover:bg-gray-50/80">
                                    <td className="p-4 pl-6 text-gray-600 text-sm font-mono">
                                        {row.timestamp ? format(parseISO(row.timestamp), 'MMM d, yyyy HH:mm') : '-'}
                                    </td>
                                    <td className="p-4 text-gray-600 text-sm">{row.action || '-'}</td>
                                    <td className="p-4 text-gray-600 text-sm">{row.userName}</td>
                                    <td className="p-4 text-gray-600 text-sm">{locationMap.get(row.from_location_id) || '-'}</td>
                                    <td className="p-4 text-gray-600 text-sm">{locationMap.get(row.to_location_id) || '-'}</td>
                                    <td className="p-4 text-gray-600 text-sm">{row.details || '-'}</td>
                                </tr>
                            ))}
                            {movementReport.data.length === 0 && (
                                <tr>
                                    <td colSpan={6} className="py-12 text-center text-gray-400">
                                        {t('reports.movement.empty')}
                                    </td>
                                </tr>
                            )}
                        </tbody>
                    </table>
                </div>
                <PaginationControls
                    page={movementReport.page}
                    pageSize={movementReport.pageSize}
                    total={movementReport.count}
                    onPrev={() => setMovementPage((prev) => Math.max(1, prev - 1))}
                    onNext={() => setMovementPage((prev) => prev + 1)}
                    t={t}
                />
            </section>

            <section className="card p-6 m-0">
                <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4 mb-6">
                    <div>
                        <h3 className="text-lg font-bold text-gray-900">{t('reports.waste.title')}</h3>
                        <p className="text-xs text-gray-500">{t('reports.waste.description')}</p>
                    </div>
                    <ExportActions onCsv={handleWasteCsv} onPdf={handleWastePdf} showPdf t={t} />
                </div>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-6">
                    <div className="p-4 rounded-xl bg-gray-50 border border-gray-100">
                        <div className="text-xs font-bold uppercase text-gray-500">{t('reports.waste.rollups.open_ready')}</div>
                        <div className="text-2xl font-bold text-gray-900 mt-2">{totalWasteOpen}</div>
                    </div>
                    <div className="p-4 rounded-xl bg-gray-50 border border-gray-100">
                        <div className="text-xs font-bold uppercase text-gray-500">{t('reports.waste.rollups.high_fill')}</div>
                        <div className="text-2xl font-bold text-gray-900 mt-2">{highFillBins}</div>
                    </div>
                    <div className="p-4 rounded-xl bg-gray-50 border border-gray-100">
                        <div className="text-xs font-bold uppercase text-gray-500">{t('reports.waste.rollups.overdue')}</div>
                        <div className="text-2xl font-bold text-gray-900 mt-2">{overdueBins}</div>
                    </div>
                </div>

                <div className="table-container p-0 overflow-visible">
                    <table className="w-full text-left border-collapse">
                        <thead>
                            <tr className="border-b border-gray-100 bg-gray-50/30">
                                <th className="p-4 pl-6 text-xs font-semibold text-gray-500 uppercase tracking-wider">{t('reports.waste.table.container')}</th>
                                <th className="p-4 text-xs font-semibold text-gray-500 uppercase tracking-wider">{t('reports.waste.table.status')}</th>
                                <th className="p-4 text-xs font-semibold text-gray-500 uppercase tracking-wider">{t('reports.waste.table.location')}</th>
                                <th className="p-4 text-xs font-semibold text-gray-500 uppercase tracking-wider">{t('reports.waste.table.fill')}</th>
                                <th className="p-4 text-xs font-semibold text-gray-500 uppercase tracking-wider">{t('reports.waste.table.current')}</th>
                                <th className="p-4 text-xs font-semibold text-gray-500 uppercase tracking-wider">{t('reports.waste.table.accumulation')}</th>
                                <th className="p-4 text-xs font-semibold text-gray-500 uppercase tracking-wider">{t('reports.waste.table.days')}</th>
                                <th className="p-4 text-xs font-semibold text-gray-500 uppercase tracking-wider">{t('reports.waste.table.stream')}</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-gray-50">
                            {bins.map((bin) => {
                                const capacity = Number(bin.capacity || 0);
                                const currentLevel = Number(bin.currentLevel || 0);
                                const fillPercent = capacity > 0 ? Math.round((currentLevel / capacity) * 100) : 0;
                                const accumulationDate = bin.accumulationStartDate ? parseISO(bin.accumulationStartDate) : null;
                                const days = accumulationDate ? differenceInDays(today, startOfDay(accumulationDate)) : '-';

                                return (
                                    <tr key={bin.id} className="hover:bg-gray-50/80">
                                        <td className="p-4 pl-6 font-semibold text-gray-900">{bin.label}</td>
                                        <td className="p-4 text-gray-600 text-sm">{bin.status}</td>
                                        <td className="p-4 text-gray-600 text-sm">{bin.locationName || '-'}</td>
                                        <td className="p-4 text-gray-600 text-sm">{fillPercent}%</td>
                                        <td className="p-4 text-gray-600 text-sm">{Math.round(currentLevel)} mL</td>
                                        <td className="p-4 text-gray-600 text-sm">
                                            {accumulationDate ? format(accumulationDate, 'MMM d, yyyy') : '-'}
                                        </td>
                                        <td className="p-4 text-gray-600 text-sm">{days}</td>
                                        <td className="p-4 text-gray-600 text-sm">{bin.waste_stream || '-'}</td>
                                    </tr>
                                );
                            })}
                            {bins.length === 0 && (
                                <tr>
                                    <td colSpan={8} className="py-12 text-center text-gray-400">
                                        {t('reports.waste.empty')}
                                    </td>
                                </tr>
                            )}
                        </tbody>
                    </table>
                </div>
            </section>
        </div>
    );
};
