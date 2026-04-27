import React, { useEffect, useMemo, useState } from 'react';
import { useWaste } from '../context/WasteContext';
import { useAuth } from '../context/AuthContext';
import { Trash2, FileText, Truck, Plus, X, Calendar, Package } from 'lucide-react';
import clsx from 'clsx';
import { WasteLabelModal } from './WasteLabelModal';
import { WasteEntryDrawer } from './WasteEntryDrawer';
import { ContainerDetailDrawer } from './ContainerDetailDrawer';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { WasteCloseoutModal } from './waste/WasteCloseoutModal';
import { DEFAULT_POLICY, getDaysAccumulating } from '../lib/waste/dashboardState';
import { deriveWasteAreaDashboardState } from '../lib/waste/wasteAreaState';

export const WasteDashboard = () => {
    const navigate = useNavigate();
    const { hasAnyRole } = useAuth();
    const { bins, manifests, wasteStreams, wasteAreas, createManifest, createContainer, addWasteEntry, updateContainerStatus, closeContainer, transferWasteContainer, evaluateWasteEntryCompatibility } = useWaste();
    const [searchParams, setSearchParams] = useSearchParams();
    const [selectedBinForLabel, setSelectedBinForLabel] = useState(null);
    const [selectedBinForEntry, setSelectedBinForEntry] = useState(null);
    const [selectedBinForDetail, setSelectedBinForDetail] = useState(null);
    const [selectedBinForCloseout, setSelectedBinForCloseout] = useState(null);
    const [isEntrySubmitting, setIsEntrySubmitting] = useState(false);
    const [isCloseoutSubmitting, setIsCloseoutSubmitting] = useState(false);

    // Manifest Modal State
    const [showManifestModal, setShowManifestModal] = useState(false);
    const [selectedBinsForManifest, setSelectedBinsForManifest] = useState([]);
    const [transporter, setTransporter] = useState('CleanEarth Inc.');
    const [returnDate, setReturnDate] = useState('');
    const [showContainerModal, setShowContainerModal] = useState(false);
    const [containerForm, setContainerForm] = useState({
        label: '',
        containerType: 'drum',
        wasteStreamId: '',
        wasteAreaId: '',
        hazardGroups: '',
        capacity: 5000,
        responsibleDepartment: 'Science Department',
        notes: ''
    });

    useEffect(() => {
        const entryFlag = searchParams.get('entry');
        const labelFlag = searchParams.get('label');
        if (!entryFlag && !labelFlag) return;

        const containerId = searchParams.get('containerId');
        const target = containerId
            ? bins.find((bin) => bin.id === containerId)
            : bins[0];

        if (!target) return;

        if (entryFlag === '1') {
            setSelectedBinForEntry(target);
        }

        if (labelFlag === '1') {
            setSelectedBinForLabel(target);
        }

        const next = new URLSearchParams(searchParams);
        next.delete('entry');
        next.delete('label');
        next.delete('containerId');
        setSearchParams(next, { replace: true });
    }, [bins, searchParams, setSearchParams]);

    const canManageCentral = hasAnyRole(['master_admin', 'admin', 'lab_tech']);
    const canUseLocal = hasAnyRole(['master_admin', 'admin', 'lab_tech', 'teacher']);
    const dashboardAreaState = useMemo(
        () => deriveWasteAreaDashboardState({ bins, manifests, wasteAreas }),
        [bins, manifests, wasteAreas]
    );
    const selectableWasteAreas = (canManageCentral ? wasteAreas : wasteAreas.filter((area) => area.areaType === 'local_accumulation'))
        .filter((area) => area.status === 'active');
    const selectedArea = wasteAreas.find((area) => area.id === containerForm.wasteAreaId) || null;
    const attentionRows = useMemo(() => ([
        ...dashboardAreaState.queues.compatibility,
        ...dashboardAreaState.queues.transferToCentral,
        ...dashboardAreaState.queues.awaitingCloseout,
        ...dashboardAreaState.queues.inspectionDue,
        ...dashboardAreaState.queues.blockedAreas
    ]), [dashboardAreaState]);

    const handleDashboardAction = async (row) => {
        if (!row?.actionKind) return;
        const targetBin = row.containerId ? bins.find((bin) => bin.id === row.containerId) : null;

        switch (row.actionKind) {
            case 'prepare_manifest':
                openManifestModal(row.containerId || null);
                return;
            case 'transfer_to_central':
                if (row.containerId && row.targetAreaId) {
                    await transferWasteContainer({
                        containerId: row.containerId,
                        toAreaId: row.targetAreaId,
                        toCellId: row.targetCellId || null,
                        reason: 'Transfer to central hazardous waste storage'
                    });
                }
                return;
            case 'record_inspection':
            case 'view_area':
                if (row.areaId) {
                    navigate(`/waste/areas?area=${row.areaId}`);
                }
                return;
            case 'attach_evidence':
            case 'close_container':
                if (targetBin) {
                    setSelectedBinForCloseout(targetBin);
                }
                return;
            case 'mark_picked_up':
                if (row.containerId) {
                    await updateContainerStatus({ containerId: row.containerId, status: 'picked_up' });
                }
                return;
            case 'view_details':
            case 'review_accumulation':
            case 'review_location':
            case 'classify_container':
            default:
                if (targetBin) {
                    openContainerDetail(targetBin);
                }
        }
    };

    const handleCreateManifest = (e) => {
        e.preventDefault();
        const selectedContainers = bins.filter(bin => selectedBinsForManifest.includes(bin.id));
        createManifest(selectedBinsForManifest, {
            transporter,
            scheduledReturnDate: returnDate
        }).then(() => {
            downloadManifestCsv(selectedContainers);
            openManifestPrintWindow(selectedContainers, transporter, returnDate);
        });
        setShowManifestModal(false);
        setSelectedBinsForManifest([]);
        // Force reset form handled by unmount
    };

    const toggleBinSelection = (binId) => {
        if (selectedBinsForManifest.includes(binId)) {
            setSelectedBinsForManifest(selectedBinsForManifest.filter(id => id !== binId));
        } else {
            setSelectedBinsForManifest([...selectedBinsForManifest, binId]);
        }
    };

    // Auto-select critical bin if opening modal from alert
    const openManifestModal = (preselectedBinId = null) => {
        if (preselectedBinId) {
            setSelectedBinsForManifest([preselectedBinId]);
        }
        setShowManifestModal(true);
    };

    const openContainerDetail = (bin) => {
        setSelectedBinForDetail(bin);
    };

    const openEntryFromDetail = (bin) => {
        setSelectedBinForDetail(null);
        setSelectedBinForEntry(bin);
    };

    const openLabelFromDetail = (bin) => {
        setSelectedBinForDetail(null);
        setSelectedBinForLabel(bin);
    };

    const handleCreateContainer = async (event) => {
        event.preventDefault();
        await createContainer({
            label: containerForm.label,
            containerType: containerForm.containerType,
            wasteStreamId: containerForm.wasteStreamId,
            wasteAreaId: containerForm.wasteAreaId,
            hazardGroups: containerForm.hazardGroups.split(',').map(tag => tag.trim()).filter(Boolean),
            capacity: Number(containerForm.capacity || 5000),
            responsibleDepartment: containerForm.responsibleDepartment,
            notes: containerForm.notes
        });
        setShowContainerModal(false);
        setContainerForm({
            label: '',
            containerType: 'drum',
            wasteStreamId: '',
            wasteAreaId: '',
            hazardGroups: '',
            capacity: 5000,
            responsibleDepartment: 'Science Department',
            notes: ''
        });
    };

    const handleAddEntry = async ({ containerId, itemName, hazardGroups, quantity, unit, notes, acknowledged }) => {
        setIsEntrySubmitting(true);
        try {
            await addWasteEntry({
                containerId,
                itemName,
                hazardGroups,
                quantity,
                unit,
                entrySource: 'standalone',
                notes,
                acknowledged
            });
        } finally {
            setIsEntrySubmitting(false);
            setSelectedBinForEntry(null);
        }
    };

    const handleCloseoutConfirm = async (payload) => {
        if (!selectedBinForCloseout) return;
        setIsCloseoutSubmitting(true);
        try {
            await closeContainer({
                containerId: selectedBinForCloseout.id,
                ...payload
            });
            setSelectedBinForCloseout(null);
        } finally {
            setIsCloseoutSubmitting(false);
        }
    };

    const downloadManifestCsv = (selectedContainers) => {
        const header = ['Container', 'Waste Stream', 'Status', 'Location', 'Accumulation Start', 'Quantity', 'Unit', 'Contents'];
        const rows = selectedContainers.map(container => {
            const contents = (container.contents || []).map(entry => `${entry.item_name} (${entry.quantity} ${entry.unit || ''})`).join('; ');
            return [
                container.label,
                container.wasteStreamName || 'Unclassified',
                container.status,
                container.locationName || '',
                container.accumulationStartDate || '',
                container.currentLevel,
                'mL',
                contents
            ];
        });

        const csv = [header, ...rows]
            .map(row => row.map(value => `"${String(value ?? '').replace(/"/g, '""')}"`).join(','))
            .join('\n');

        const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
        const url = URL.createObjectURL(blob);
        const link = document.createElement('a');
        link.href = url;
        link.download = `waste-manifest-${Date.now()}.csv`;
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
        URL.revokeObjectURL(url);
    };

    const openManifestPrintWindow = (selectedContainers, manifestTransporter, returnBy) => {
        const windowUrl = 'about:blank';
        const windowName = `Manifest-${Date.now()}`;
        const printWindow = window.open(windowUrl, windowName, 'left=50000,top=50000,width=0,height=0');
        const rowsHtml = selectedContainers.map(container => {
            const contents = (container.contents || []).map(entry => `${entry.item_name} (${entry.quantity} ${entry.unit || ''})`).join(', ');
            return `<tr>
                <td>${container.label}</td>
                <td>${container.wasteStreamName || 'Unclassified'}</td>
                <td>${container.status}</td>
                <td>${container.locationName || ''}</td>
                <td>${container.accumulationStartDate || ''}</td>
                <td>${container.currentLevel} mL</td>
                <td>${contents}</td>
            </tr>`;
        }).join('');

        printWindow.document.write(`
            <!DOCTYPE html>
            <html>
                <head>
                    <title>Waste Manifest</title>
                    <style>
                        @page { margin: 10mm; }
                        body { font-family: Arial, sans-serif; color: #111827; }
                        h1 { font-size: 18pt; margin-bottom: 6px; }
                        .meta { font-size: 9pt; margin-bottom: 12px; }
                        table { width: 100%; border-collapse: collapse; font-size: 9pt; }
                        th, td { border: 1px solid #e5e7eb; padding: 6px; text-align: left; }
                        th { background: #f3f4f6; text-transform: uppercase; font-size: 8pt; letter-spacing: 0.04em; }
                    </style>
                </head>
                <body>
                    <h1>Waste Manifest</h1>
                    <div class="meta">
                        <div>Transporter: ${manifestTransporter || ''}</div>
                        <div>Scheduled Return: ${returnBy || ''}</div>
                        <div>Generated: ${new Date().toLocaleString()}</div>
                    </div>
                    <table>
                        <thead>
                            <tr>
                                <th>Container</th>
                                <th>Stream</th>
                                <th>Status</th>
                                <th>Location</th>
                                <th>Accumulation Start</th>
                                <th>Quantity</th>
                                <th>Contents</th>
                            </tr>
                        </thead>
                        <tbody>
                            ${rowsHtml}
                        </tbody>
                    </table>
                </body>
            </html>
        `);
        printWindow.document.close();
        printWindow.focus();
        setTimeout(() => {
            printWindow.print();
            printWindow.close();
        }, 400);
    };

    const sectionToneClasses = {
        danger: 'border-red-200 bg-red-50 text-red-700',
        warning: 'border-amber-200 bg-amber-50 text-amber-700',
        neutral: 'border-slate-200 bg-slate-50 text-slate-600'
    };

    const renderActionRow = (row) => (
        <div
            key={row.id}
            className="flex items-center justify-between gap-4 rounded-2xl border border-gray-100 bg-white px-4 py-3"
        >
            <div className="min-w-0">
                <div className="flex items-center gap-2">
                    <p className="truncate text-sm font-semibold text-gray-900">{row.title}</p>
                    {row.statusLabel ? (
                        <span
                            className={clsx(
                                'rounded-full border px-2 py-0.5 text-[10px] font-bold uppercase tracking-[0.18em]',
                                sectionToneClasses[row.tone] || sectionToneClasses.neutral
                            )}
                        >
                            {row.statusLabel}
                        </span>
                    ) : null}
                </div>
                <p className="mt-1 text-sm text-gray-500">{row.subtitle}</p>
            </div>
            {row.actionLabel ? (
                <button
                    type="button"
                    onClick={() => handleDashboardAction(row)}
                    className="shrink-0 rounded-full border border-gray-200 bg-white px-3 py-1.5 text-xs font-semibold text-gray-700 transition hover:border-gray-300 hover:bg-gray-50"
                >
                    {row.actionLabel}
                </button>
            ) : null}
        </div>
    );

    return (
        <div className="animate-fade-in space-y-8 pb-10">
            {/* LABEL MODAL */}
            {selectedBinForLabel && (
                <WasteLabelModal
                    bin={selectedBinForLabel}
                    onClose={() => setSelectedBinForLabel(null)}
                />
            )}

            <WasteEntryDrawer
                isOpen={!!selectedBinForEntry}
                containers={bins}
                defaultContainerId={selectedBinForEntry?.id}
                onCancel={() => setSelectedBinForEntry(null)}
                onConfirm={handleAddEntry}
                evaluateContainerCompatibility={evaluateWasteEntryCompatibility}
                isSubmitting={isEntrySubmitting}
            />

            <ContainerDetailDrawer
                isOpen={!!selectedBinForDetail}
                bin={selectedBinForDetail}
                onClose={() => setSelectedBinForDetail(null)}
                onAddEntry={openEntryFromDetail}
                onPrintLabel={openLabelFromDetail}
                onUpdateStatus={updateContainerStatus}
                onCloseout={(bin) => {
                    setSelectedBinForDetail(null);
                    setSelectedBinForCloseout(bin);
                }}
            />

            <WasteCloseoutModal
                isOpen={!!selectedBinForCloseout}
                container={selectedBinForCloseout}
                onClose={() => setSelectedBinForCloseout(null)}
                onConfirm={handleCloseoutConfirm}
                isSubmitting={isCloseoutSubmitting}
            />

            {/* MANIFEST MODAL */}
            {showManifestModal && (
                <div className="fixed inset-0 bg-gray-900/50 backdrop-blur-sm flex items-center justify-center p-4 z-[70] animate-in fade-in zoom-in duration-200">
                    <div className="card w-full max-w-2xl shadow-2xl m-0 overflow-hidden">
                        <div className="px-6 py-4 border-b border-gray-100 bg-gray-50 flex justify-between items-center">
                            <h3 className="text-lg font-bold text-gray-900">Create New Manifest</h3>
                            <button onClick={() => setShowManifestModal(false)} className="text-gray-500 hover:text-gray-900">
                                <X size={24} />
                            </button>
                        </div>
                        <form onSubmit={handleCreateManifest} className="p-6 space-y-6">

                            {/* Bin Selection */}
                            <div>
                                <label className="text-xs font-bold text-gray-500 uppercase tracking-wide mb-2 block">Select Containers to Ship</label>
                                <div className="border border-gray-200 rounded-lg overflow-hidden max-h-60 overflow-y-auto">
                                    <table className="w-full text-left">
                                        <thead className="bg-gray-50 border-b border-gray-100">
                                            <tr>
                                                <th className="p-3 w-10"></th>
                                                <th className="p-3 text-xs font-semibold text-gray-500">Container</th>
                                                <th className="p-3 text-xs font-semibold text-gray-500">Type</th>
                                                <th className="p-3 text-xs font-semibold text-gray-500">Status</th>
                                            </tr>
                                        </thead>
                                        <tbody className="divide-y divide-gray-50">
                                            {bins
                                                .filter((bin) => {
                                                    const area = wasteAreas.find((entry) => entry.id === bin.waste_area_id);
                                                    return area?.areaType === 'central_storage' && (bin.status === 'open' || bin.status === 'ready_for_pickup');
                                                })
                                                .map(bin => (
                                                <tr key={bin.id} className={clsx("hover:bg-gray-50 cursor-pointer", selectedBinsForManifest.includes(bin.id) ? "bg-indigo-50/50" : "")} onClick={() => toggleBinSelection(bin.id)}>
                                                    <td className="p-3 text-center">
                                                        <input
                                                            type="checkbox"
                                                            checked={selectedBinsForManifest.includes(bin.id)}
                                                            onChange={() => { }} // Handled by row click
                                                            className="rounded border-gray-300 text-indigo-600 focus:ring-indigo-500"
                                                        />
                                                    </td>
                                                    <td className="p-3 font-medium text-gray-900">{bin.label}</td>
                                                    <td className="p-3 text-sm text-gray-600">{bin.wasteStreamName || 'Unclassified'}</td>
                                                    <td className="p-3">
                                                        {getDaysAccumulating(bin.accumulationStartDate) > DEFAULT_POLICY.overdueDays ? (
                                                            <span className="badge badge-danger">Overdue</span>
                                                        ) : (
                                                            <span className="badge badge-neutral">{bin.status}</span>
                                                        )}
                                                    </td>
                                                </tr>
                                            ))}
                                            {bins.filter((bin) => {
                                                const area = wasteAreas.find((entry) => entry.id === bin.waste_area_id);
                                                return area?.areaType === 'central_storage' && (bin.status === 'open' || bin.status === 'ready_for_pickup');
                                            }).length === 0 && (
                                                <tr>
                                                    <td colSpan="4" className="p-8 text-center text-gray-400">No central-storage waste containers are ready for manifest work.</td>
                                                </tr>
                                            )}
                                        </tbody>
                                    </table>
                                </div>
                            </div>

                            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                                <div>
                                    <label className="text-xs font-bold text-gray-500 uppercase tracking-wide mb-2 block">Transporter</label>
                                    <div className="relative">
                                        <Truck size={18} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
                                        <input
                                            type="text"
                                            required
                                            value={transporter}
                                            onChange={(e) => setTransporter(e.target.value)}
                                            className="input !pl-10"
                                            placeholder="Carrier Name"
                                        />
                                    </div>
                                </div>
                                <div>
                                    <label className="text-xs font-bold text-gray-500 uppercase tracking-wide mb-2 block">Scheduled Return By</label>
                                    <div className="relative">
                                        <Calendar size={18} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
                                        <input
                                            type="date"
                                            required
                                            value={returnDate}
                                            onChange={(e) => setReturnDate(e.target.value)}
                                            className="input !pl-10"
                                        />
                                    </div>
                                </div>
                            </div>

                            <div className="pt-4 border-t border-gray-100 flex justify-end gap-3">
                                <button type="button" onClick={() => setShowManifestModal(false)} className="btn btn-secondary">Cancel</button>
                                <button
                                    type="submit"
                                    className="btn btn-primary"
                                    disabled={selectedBinsForManifest.length === 0}
                                >
                                    Generate Manifest ({selectedBinsForManifest.length})
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}

            {showContainerModal && (
                <div className="fixed inset-0 bg-gray-900/50 backdrop-blur-sm flex items-center justify-center p-4 z-50 animate-in fade-in zoom-in duration-200">
                    <div className="card w-full max-w-lg shadow-2xl m-0 overflow-hidden">
                        <div className="px-6 py-4 border-b border-gray-100 bg-gray-50 flex justify-between items-center">
                            <h3 className="text-lg font-bold text-gray-900">Create Waste Container</h3>
                            <button onClick={() => setShowContainerModal(false)} className="text-gray-500 hover:text-gray-900">
                                <X size={24} />
                            </button>
                        </div>
                        <form onSubmit={handleCreateContainer} className="p-6 space-y-4">
                            <div>
                                <label className="text-xs font-bold text-gray-500 uppercase tracking-wide mb-2 block">Label</label>
                                <input
                                    required
                                    className="input"
                                    value={containerForm.label}
                                    onChange={(e) => setContainerForm(prev => ({ ...prev, label: e.target.value }))}
                                />
                            </div>
                            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                <div>
                                    <label className="text-xs font-bold text-gray-500 uppercase tracking-wide mb-2 block">Container Type</label>
                                    <select
                                        className="input"
                                        value={containerForm.containerType}
                                        onChange={(e) => setContainerForm(prev => ({ ...prev, containerType: e.target.value }))}
                                    >
                                        <option value="drum">Drum</option>
                                        <option value="bottle">Bottle</option>
                                        <option value="carboy">Carboy</option>
                                        <option value="bag">Bag</option>
                                        <option value="box">Box</option>
                                    </select>
                                </div>
                                <div>
                                    <label className="text-xs font-bold text-gray-500 uppercase tracking-wide mb-2 block">Waste Area</label>
                                    <select
                                        className="input"
                                        value={containerForm.wasteAreaId}
                                        onChange={(e) => setContainerForm(prev => ({ ...prev, wasteAreaId: e.target.value }))}
                                    >
                                        <option value="">Select waste area</option>
                                        {selectableWasteAreas.map((area) => (
                                            <option key={area.id} value={area.id}>{area.name}</option>
                                        ))}
                                    </select>
                                </div>
                                <div>
                                    <label className="text-xs font-bold text-gray-500 uppercase tracking-wide mb-2 block">Waste Stream</label>
                                    <select
                                        className="input"
                                        value={containerForm.wasteStreamId}
                                        onChange={(e) => setContainerForm(prev => ({ ...prev, wasteStreamId: e.target.value }))}
                                    >
                                        <option value="">Select waste stream</option>
                                        {wasteStreams
                                            .filter((stream) => !selectedArea?.allowed_waste_stream_ids?.length || selectedArea.allowed_waste_stream_ids.includes(stream.id))
                                            .map((stream) => (
                                            <option key={stream.id} value={stream.id}>{stream.name}</option>
                                        ))}
                                    </select>
                                </div>
                            </div>
                            <div>
                                <label className="text-xs font-bold text-gray-500 uppercase tracking-wide mb-2 block">Hazard Groups</label>
                                <input
                                    className="input"
                                    value={containerForm.hazardGroups}
                                    onChange={(e) => setContainerForm(prev => ({ ...prev, hazardGroups: e.target.value }))}
                                    placeholder="flammable, corrosive"
                                />
                            </div>
                            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                <div>
                                    <label className="text-xs font-bold text-gray-500 uppercase tracking-wide mb-2 block">Mapped location</label>
                                    <div className="input flex items-center text-gray-600">
                                        {selectedArea?.locationName || 'Waste area location will be used'}
                                    </div>
                                </div>
                                <div>
                                    <label className="text-xs font-bold text-gray-500 uppercase tracking-wide mb-2 block">Capacity (mL)</label>
                                    <input
                                        type="number"
                                        className="input"
                                        value={containerForm.capacity}
                                        onChange={(e) => setContainerForm(prev => ({ ...prev, capacity: e.target.value }))}
                                    />
                                </div>
                            </div>
                            <div>
                                <label className="text-xs font-bold text-gray-500 uppercase tracking-wide mb-2 block">Responsible Department</label>
                                <input
                                    className="input"
                                    value={containerForm.responsibleDepartment}
                                    onChange={(e) => setContainerForm(prev => ({ ...prev, responsibleDepartment: e.target.value }))}
                                />
                            </div>
                            <div>
                                <label className="text-xs font-bold text-gray-500 uppercase tracking-wide mb-2 block">Notes</label>
                                <input
                                    className="input"
                                    value={containerForm.notes}
                                    onChange={(e) => setContainerForm(prev => ({ ...prev, notes: e.target.value }))}
                                />
                            </div>
                            <div className="pt-4 border-t border-gray-100 flex justify-end gap-3">
                                <button type="button" onClick={() => setShowContainerModal(false)} className="btn btn-secondary">Cancel</button>
                                <button type="submit" className="btn btn-primary">Create Container</button>
                            </div>
                        </form>
                    </div>
                </div>
            )}

            <div className="flex flex-col gap-5 rounded-[28px] border border-gray-100 bg-white px-6 py-6 shadow-[0_12px_40px_rgba(15,23,42,0.05)] md:flex-row md:items-start md:justify-between">
                <div>
                    <h1 className="text-h1 flex items-center gap-3">
                        <Trash2 className="text-indigo-600" size={32} />
                        Waste Management
                    </h1>
                    <p className="mt-2 text-sub">Track local accumulation, central storage, manifest readiness, and closeout evidence.</p>
                    <div className="mt-3 inline-flex rounded-full border border-indigo-100 bg-indigo-50 px-3 py-1 text-xs font-bold uppercase tracking-[0.18em] text-indigo-700">
                        {DEFAULT_POLICY.label}
                    </div>
                </div>
                <div className="flex flex-wrap gap-3">
                    {canUseLocal ? (
                        <button onClick={() => setShowContainerModal(true)} className="btn btn-secondary flex items-center gap-2">
                            <Plus size={16} /> New Container
                        </button>
                    ) : null}
                    {canManageCentral ? (
                        <button onClick={() => openManifestModal()} className="btn btn-primary flex items-center gap-2">
                            <FileText size={16} /> Prepare Manifest
                        </button>
                    ) : null}
                    <button onClick={() => navigate('/waste/areas')} className="btn btn-secondary flex items-center gap-2">
                        <Package size={16} /> Waste Areas
                    </button>
                </div>
            </div>

            <section className="rounded-[28px] border border-gray-100 bg-white p-6 shadow-[0_12px_36px_rgba(15,23,42,0.05)]">
                <div className="flex flex-col gap-2 md:flex-row md:items-end md:justify-between">
                    <div>
                        <h2 className="text-2xl font-bold text-gray-900">
                            {attentionRows.length > 0 ? 'Next waste work' : 'Waste routes are controlled'}
                        </h2>
                        <p className="mt-1 max-w-2xl text-sm text-gray-500">
                            {attentionRows.length > 0
                                ? 'Work from the top: transfer local accumulation, attach closeout evidence, then handle inspections.'
                                : 'No local transfer, central inspection, blocked-area, or closeout action is due right now.'}
                        </p>
                    </div>
                    <div className="text-sm text-gray-500">
                        {bins.length} container{bins.length !== 1 ? 's' : ''} tracked
                    </div>
                </div>

                {attentionRows.length > 0 ? (
                    <div className="mt-6 space-y-3">
                        {attentionRows.map(renderActionRow)}
                    </div>
                ) : (
                    <div className="mt-6 rounded-2xl border border-dashed border-gray-200 bg-gray-50 px-4 py-5 text-sm text-gray-500">
                        Create a container when waste starts accumulating, or open Waste Areas to review the storage map.
                    </div>
                )}
            </section>
        </div>
    );
};
