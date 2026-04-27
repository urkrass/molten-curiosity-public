import React, { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Download, Plus, Eye } from 'lucide-react';
import { useInventory } from '../context/InventoryContext';
import { useIncidentsQuery } from '../hooks/queries/useIncidentsQuery';
import { downloadCsv, downloadPdf } from '../utils/exporters';
import { IncidentFormModal } from './IncidentFormModal';
import { IncidentDetailModal } from './IncidentDetailModal';
import { useSearchParams } from 'react-router-dom';

const PAGE_SIZE = 25;

const formatDate = (value) => {
    if (!value) return '-';
    return new Date(value).toLocaleString();
};

export const IncidentDashboard = () => {
    const { t } = useTranslation();
    const { locations } = useInventory();
    const [searchParams, setSearchParams] = useSearchParams();
    const [status, setStatus] = useState('all');
    const [caseType, setCaseType] = useState('all');
    const [incidentType, setIncidentType] = useState('all');
    const [severity, setSeverity] = useState('all');
    const [locationId, setLocationId] = useState('');
    const [startDate, setStartDate] = useState('');
    const [endDate, setEndDate] = useState('');
    const [page, setPage] = useState(1);
    const [showForm, setShowForm] = useState(false);
    const [selectedIncidentId, setSelectedIncidentId] = useState(null);

    const filters = useMemo(() => ({
        status,
        caseType,
        incidentType,
        severity,
        locationId: locationId || null,
        startDate: startDate ? new Date(startDate).toISOString() : null,
        endDate: endDate ? new Date(endDate).toISOString() : null,
        page,
        pageSize: PAGE_SIZE
    }), [status, caseType, incidentType, severity, locationId, startDate, endDate, page]);

    const { data: incidentsPage = { data: [], count: 0, page: 1, pageSize: PAGE_SIZE } } = useIncidentsQuery(filters);

    const totalPages = Math.max(1, Math.ceil((incidentsPage.count || 0) / PAGE_SIZE));
    const canPrev = page > 1;
    const canNext = page < totalPages;

    React.useEffect(() => {
        if (searchParams.get('create') === '1') {
            setShowForm(true);
            searchParams.delete('create');
            setSearchParams(searchParams, { replace: true });
        }
    }, [searchParams, setSearchParams]);

    const handleExportCsv = () => {
        const headers = [
            t('incidents.table.date'),
            t('incidents.table.type'),
            'Case',
            t('incidents.table.severity'),
            t('incidents.table.status'),
            t('incidents.table.location'),
            t('incidents.table.summary'),
            t('incidents.table.actions_taken')
        ];
        const rows = incidentsPage.data.map((incident) => ([
            formatDate(incident.occurredAt),
            t(`incidents.types.${incident.incidentType}`),
            incident.caseType === 'student_incident' ? 'Student' : incident.caseType === 'employee_incident' ? 'Employee' : 'Near miss',
            t(`incidents.severity.${incident.severity}`),
            t(`incidents.status.${incident.status}`),
            incident.location?.name || '-',
            incident.summary || '-',
            incident.actionsTaken || '-'
        ]));
        downloadCsv({ filename: `incidents-${Date.now()}.csv`, headers, rows });
    };

    const handleExportPdf = () => {
        const columns = [
            { label: t('incidents.table.date') },
            { label: t('incidents.table.type') },
            { label: 'Case' },
            { label: t('incidents.table.severity') },
            { label: t('incidents.table.status') },
            { label: t('incidents.table.location') },
            { label: t('incidents.table.summary') },
            { label: t('incidents.table.actions_taken') }
        ];
        const rows = incidentsPage.data.map((incident) => ([
            formatDate(incident.occurredAt),
            t(`incidents.types.${incident.incidentType}`),
            incident.caseType === 'student_incident' ? 'Student' : incident.caseType === 'employee_incident' ? 'Employee' : 'Near miss',
            t(`incidents.severity.${incident.severity}`),
            t(`incidents.status.${incident.status}`),
            incident.location?.name || '-',
            incident.summary || '-',
            incident.actionsTaken || '-'
        ]));
        downloadPdf({
            title: t('incidents.title'),
            filename: `incidents-${Date.now()}.pdf`,
            columns,
            rows,
            meta: [
                `${t('incidents.filters.status')}: ${status === 'all' ? t('incidents.filters.all') : t(`incidents.status.${status}`)}`,
                `${t('incidents.filters.type')}: ${incidentType === 'all' ? t('incidents.filters.all') : t(`incidents.types.${incidentType}`)}`
            ]
        });
    };

    return (
        <div className="animate-fade-in space-y-8">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                <div>
                    <h1 className="text-h1">Occurrences</h1>
                    <p className="text-sub mt-2">Manage student incidents, employee incidents, and near-miss records with case-specific evidence.</p>
                </div>
                <div className="flex items-center gap-2">
                    <button className="btn btn-secondary" onClick={handleExportCsv}>
                        <Download size={14} /> {t('incidents.actions.export_csv')}
                    </button>
                    <button className="btn btn-secondary" onClick={handleExportPdf}>
                        <Download size={14} /> {t('incidents.actions.export_pdf')}
                    </button>
                    <button className="btn btn-primary" onClick={() => setShowForm(true)}>
                        <Plus size={14} /> {t('incidents.actions.report')}
                    </button>
                </div>
            </div>

            <div className="card p-6">
                <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-7 gap-3">
                    <select className="input" value={status} onChange={(e) => { setStatus(e.target.value); setPage(1); }}>
                        <option value="all">{t('incidents.filters.status')}</option>
                        <option value="open">{t('incidents.status.open')}</option>
                        <option value="under_review">{t('incidents.status.under_review')}</option>
                        <option value="closed">{t('incidents.status.closed')}</option>
                    </select>
                    <select className="input" value={caseType} onChange={(e) => { setCaseType(e.target.value); setPage(1); }}>
                        <option value="all">Case type</option>
                        <option value="student_incident">Student incident</option>
                        <option value="employee_incident">Employee incident</option>
                        <option value="near_miss">Near miss</option>
                    </select>
                    <select className="input" value={incidentType} onChange={(e) => { setIncidentType(e.target.value); setPage(1); }}>
                        <option value="all">{t('incidents.filters.type')}</option>
                        <option value="chemical_spill">{t('incidents.types.chemical_spill')}</option>
                        <option value="chemical_exposure">{t('incidents.types.chemical_exposure')}</option>
                        <option value="fire">{t('incidents.types.fire')}</option>
                        <option value="injury">{t('incidents.types.injury')}</option>
                        <option value="electrical">{t('incidents.types.electrical')}</option>
                        <option value="near_miss">{t('incidents.types.near_miss')}</option>
                    </select>
                    <select className="input" value={severity} onChange={(e) => { setSeverity(e.target.value); setPage(1); }}>
                        <option value="all">{t('incidents.filters.severity')}</option>
                        <option value="low">{t('incidents.severity.low')}</option>
                        <option value="medium">{t('incidents.severity.medium')}</option>
                        <option value="high">{t('incidents.severity.high')}</option>
                        <option value="critical">{t('incidents.severity.critical')}</option>
                    </select>
                    <select className="input" value={locationId} onChange={(e) => { setLocationId(e.target.value); setPage(1); }}>
                        <option value="">{t('incidents.filters.all_locations')}</option>
                        {locations.map((loc) => (
                            <option key={loc.id} value={loc.id}>{loc.name}</option>
                        ))}
                    </select>
                    <input type="date" className="input" value={startDate} onChange={(e) => { setStartDate(e.target.value); setPage(1); }} />
                    <input type="date" className="input" value={endDate} onChange={(e) => { setEndDate(e.target.value); setPage(1); }} />
                </div>
            </div>

            <div className="card">
                <div className="table-container p-0">
                    <table className="w-full text-left border-collapse">
                        <thead>
                            <tr className="border-b border-gray-100 bg-gray-50/30">
                                <th className="p-4 pl-6 text-xs font-semibold text-gray-500 uppercase tracking-wider">{t('incidents.table.date')}</th>
                                <th className="p-4 text-xs font-semibold text-gray-500 uppercase tracking-wider">{t('incidents.table.type')}</th>
                                <th className="p-4 text-xs font-semibold text-gray-500 uppercase tracking-wider">Case</th>
                                <th className="p-4 text-xs font-semibold text-gray-500 uppercase tracking-wider">{t('incidents.table.severity')}</th>
                                <th className="p-4 text-xs font-semibold text-gray-500 uppercase tracking-wider">{t('incidents.table.location')}</th>
                                <th className="p-4 text-xs font-semibold text-gray-500 uppercase tracking-wider">{t('incidents.table.status')}</th>
                                <th className="p-4 text-xs font-semibold text-gray-500 uppercase tracking-wider">{t('incidents.table.summary')}</th>
                                <th className="p-4 pr-6 text-right text-xs font-semibold text-gray-500 uppercase tracking-wider">{t('incidents.table.actions')}</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-gray-50">
                            {incidentsPage.data.map((incident) => (
                                <tr key={incident.id} className="hover:bg-gray-50/80 transition-colors">
                                    <td className="p-4 pl-6 text-xs font-mono text-gray-600">{formatDate(incident.occurredAt)}</td>
                                    <td className="p-4 text-sm text-gray-700">{t(`incidents.types.${incident.incidentType}`)}</td>
                                    <td className="p-4 text-sm text-gray-700">
                                        {incident.caseType === 'student_incident'
                                            ? 'Student'
                                            : incident.caseType === 'employee_incident'
                                                ? 'Employee'
                                                : 'Near miss'}
                                    </td>
                                    <td className="p-4 text-sm text-gray-700">{t(`incidents.severity.${incident.severity}`)}</td>
                                    <td className="p-4 text-sm text-gray-700">{incident.location?.name || '-'}</td>
                                    <td className="p-4 text-sm text-gray-700">{t(`incidents.status.${incident.status}`)}</td>
                                    <td className="p-4 text-sm text-gray-700">{incident.summary || '-'}</td>
                                    <td className="p-4 pr-6 text-right">
                                        <button
                                            className="btn btn-secondary btn-sm"
                                            onClick={() => setSelectedIncidentId(incident.id)}
                                        >
                                            <Eye size={14} />
                                        </button>
                                    </td>
                                </tr>
                            ))}
                            {incidentsPage.data.length === 0 && (
                                <tr>
                                    <td colSpan={8} className="py-12 text-center text-gray-400">
                                        {t('incidents.empty')}
                                    </td>
                                </tr>
                            )}
                        </tbody>
                    </table>
                </div>

                <div className="px-6 py-4 border-t border-gray-100 flex items-center justify-between">
                    <div className="text-xs text-gray-500">
                        {t('incidents.pagination', {
                            from: incidentsPage.count === 0 ? 0 : (page - 1) * PAGE_SIZE + 1,
                            to: Math.min(page * PAGE_SIZE, incidentsPage.count || 0),
                            total: incidentsPage.count || 0
                        })}
                    </div>
                    <div className="flex gap-2">
                        <button className="btn btn-sm btn-secondary" disabled={!canPrev} onClick={() => setPage((prev) => Math.max(1, prev - 1))}>
                            {t('common.previous')}
                        </button>
                        <button className="btn btn-sm btn-secondary" disabled={!canNext} onClick={() => setPage((prev) => Math.min(totalPages, prev + 1))}>
                            {t('common.next')}
                        </button>
                    </div>
                </div>
            </div>

            <IncidentFormModal
                isOpen={showForm}
                onClose={() => setShowForm(false)}
                onCreated={(incident) => setSelectedIncidentId(incident.id)}
            />

            <IncidentDetailModal
                incidentId={selectedIncidentId}
                onClose={() => setSelectedIncidentId(null)}
            />
        </div>
    );
};
