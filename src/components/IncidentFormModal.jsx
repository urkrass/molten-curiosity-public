import React, { useEffect, useMemo, useState } from 'react';
import { X, Paperclip } from 'lucide-react';
import clsx from 'clsx';
import { useTranslation } from 'react-i18next';
import { useInventory } from '../context/InventoryContext';
import { useLotsByLocationQuery } from '../hooks/queries/useLotsQuery';
import { useIncidentMutations } from '../hooks/queries/useIncidentsQuery';
import { incidentsRepo } from '../lib/repositories/incidentsRepo';
import { supabase } from '../lib/supabase';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';

const MAX_ATTACHMENT_SIZE = 10 * 1024 * 1024;

export const IncidentFormModal = ({
    isOpen,
    onClose,
    onCreated
}) => {
    const { t } = useTranslation();
    const { user } = useAuth();
    const { success, error } = useToast();
    const { locations, items } = useInventory();
    const { createIncident, createLinks } = useIncidentMutations();
    const [caseType, setCaseType] = useState('student_incident');
    const [incidentType, setIncidentType] = useState('chemical_spill');
    const [severity, setSeverity] = useState('medium');
    const [locationId, setLocationId] = useState('');
    const [occurredAt, setOccurredAt] = useState('');
    const [summary, setSummary] = useState('');
    const [substances, setSubstances] = useState('');
    const [actionsTaken, setActionsTaken] = useState('');
    const [injuries, setInjuries] = useState('');
    const [evacuation, setEvacuation] = useState(false);
    const [notes, setNotes] = useState('');
    const [selectedLotIds, setSelectedLotIds] = useState([]);
    const [selectedItemIds, setSelectedItemIds] = useState([]);
    const [attachments, setAttachments] = useState([]);
    const [isSubmitting, setIsSubmitting] = useState(false);
    const [studentName, setStudentName] = useState('');
    const [studentCount, setStudentCount] = useState(1);
    const [employeeName, setEmployeeName] = useState('');
    const [exposureFollowUp, setExposureFollowUp] = useState('');
    const [medicalFollowUpRequired, setMedicalFollowUpRequired] = useState(false);
    const [potentialSeverity, setPotentialSeverity] = useState('');
    const [controlGap, setControlGap] = useState('');

    const { data: lots = [] } = useLotsByLocationQuery(locationId, { lifecycleStatus: 'active' });

    useEffect(() => {
        if (!isOpen) return;
        setCaseType('student_incident');
        setIncidentType('chemical_spill');
        setSeverity('medium');
        setLocationId('');
        setOccurredAt('');
        setSummary('');
        setSubstances('');
        setActionsTaken('');
        setInjuries('');
        setEvacuation(false);
        setNotes('');
        setSelectedLotIds([]);
        setSelectedItemIds([]);
        setAttachments([]);
        setStudentName('');
        setStudentCount(1);
        setEmployeeName('');
        setExposureFollowUp('');
        setMedicalFollowUpRequired(false);
        setPotentialSeverity('');
        setControlGap('');
    }, [isOpen]);

    const canSubmit = summary.trim().length > 0 && incidentType && severity && !isSubmitting;

    const handleAttachmentChange = (event) => {
        const files = Array.from(event.target.files || []);
        const oversized = files.find((file) => file.size > MAX_ATTACHMENT_SIZE);
        if (oversized) {
            error(t('incidents.attachments.too_large'));
            return;
        }
        setAttachments(files);
    };

    const selectedLots = useMemo(() => {
        return lots.filter((lot) => selectedLotIds.includes(lot.id));
    }, [lots, selectedLotIds]);

    const selectedItems = useMemo(() => {
        return items.filter((item) => selectedItemIds.includes(item.id));
    }, [items, selectedItemIds]);

    const handleSubmit = async () => {
        if (!canSubmit) return;
        setIsSubmitting(true);
        try {
            const payload = {
                case_type: caseType,
                incident_type: incidentType,
                severity,
                status: 'open',
                location_id: locationId || null,
                occurred_at: occurredAt ? new Date(occurredAt).toISOString() : new Date().toISOString(),
                reported_at: new Date().toISOString(),
                reported_by: user?.id || null,
                summary: summary.trim(),
                substances_involved: substances.trim() || null,
                actions_taken: actionsTaken.trim() || null,
                injuries: injuries.trim() || null,
                evacuation,
                notes: notes.trim() || null,
                restricted_access: caseType === 'student_incident',
                caseDetails: caseType === 'student_incident'
                    ? {
                        studentName: studentName.trim() || null,
                        studentCount: Number(studentCount || 1),
                        legalSensitivity: 'sealed',
                    }
                    : caseType === 'employee_incident'
                        ? {
                            employeeName: employeeName.trim() || null,
                            exposureFollowUp: exposureFollowUp.trim() || null,
                            medicalFollowUpRequired,
                        }
                        : {
                            potentialSeverity: potentialSeverity.trim() || null,
                            controlGap: controlGap.trim() || null,
                        }
            };

            const incident = await createIncident.mutateAsync(payload);

            const linkPayload = [];
            const linkedItemIds = new Set();

            selectedLots.forEach((lot) => {
                linkPayload.push({
                    incident_id: incident.id,
                    lot_id: lot.id,
                    item_id: lot.item_id,
                    location_id: lot.location_id || locationId || null,
                    item_name: lot.itemName,
                    lot_label: lot.internal_id || lot.lot_number || lot.id,
                    hazard_groups: lot.item?.hazard_groups || lot.item?.hazardGroups || [],
                    ghs: lot.item?.ghs || []
                });
                if (lot.item_id) linkedItemIds.add(lot.item_id);
            });

            selectedItems.forEach((item) => {
                if (linkedItemIds.has(item.id)) return;
                linkPayload.push({
                    incident_id: incident.id,
                    item_id: item.id,
                    location_id: locationId || item.preferredStorage || null,
                    item_name: item.name,
                    hazard_groups: item.hazard_groups || item.hazardGroups || [],
                    ghs: item.ghs || []
                });
            });

            if (linkPayload.length > 0) {
                await createLinks.mutateAsync(linkPayload);
            }

            for (const file of attachments) {
                const filePath = `${incident.id}/${Date.now()}_${file.name}`;
                const { error: uploadError } = await supabase
                    .storage
                    .from('incident-attachments')
                    .upload(filePath, file, { upsert: false });
                if (uploadError) throw uploadError;
                await incidentsRepo.addIncidentAttachment({
                    incidentId: incident.id,
                    filePath,
                    fileName: file.name,
                    mimeType: file.type,
                    fileSize: file.size,
                    uploadedBy: user?.id || null
                });
            }

            success(t('incidents.actions.created'));
            if (onCreated) onCreated(incident);
            onClose();
        } catch (err) {
            console.error(err);
            error(t('common.error_occurred'));
        } finally {
            setIsSubmitting(false);
        }
    };

    if (!isOpen) return null;

    return (
        <div className="fixed inset-0 bg-gray-900/50 backdrop-blur-sm flex items-center justify-center p-4 z-50 animate-in fade-in">
            <div className="card w-full max-w-3xl shadow-2xl m-0 overflow-hidden">
                <div className="bg-gray-50 px-6 py-4 border-b border-gray-100 flex items-center justify-between">
                    <h3 className="text-lg font-semibold text-gray-900">{t('incidents.report.title')}</h3>
                    <button onClick={onClose} className="text-gray-400 hover:text-gray-600">
                        <X size={16} />
                    </button>
                </div>
                <div className="p-6 space-y-5 max-h-[70vh] overflow-y-auto">
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        <div>
                            <label className="text-xs font-bold text-gray-500 uppercase tracking-wide mb-2 block">Case type</label>
                            <select className="input" value={caseType} onChange={(e) => setCaseType(e.target.value)}>
                                <option value="student_incident">Student incident</option>
                                <option value="employee_incident">Employee incident</option>
                                <option value="near_miss">Near miss</option>
                            </select>
                        </div>
                        <div>
                            <label className="text-xs font-bold text-gray-500 uppercase tracking-wide mb-2 block">{t('incidents.fields.type')}</label>
                            <select className="input" value={incidentType} onChange={(e) => setIncidentType(e.target.value)}>
                                <option value="chemical_spill">{t('incidents.types.chemical_spill')}</option>
                                <option value="chemical_exposure">{t('incidents.types.chemical_exposure')}</option>
                                <option value="fire">{t('incidents.types.fire')}</option>
                                <option value="injury">{t('incidents.types.injury')}</option>
                                <option value="electrical">{t('incidents.types.electrical')}</option>
                                <option value="near_miss">{t('incidents.types.near_miss')}</option>
                            </select>
                        </div>
                        <div>
                            <label className="text-xs font-bold text-gray-500 uppercase tracking-wide mb-2 block">{t('incidents.fields.severity')}</label>
                            <select className="input" value={severity} onChange={(e) => setSeverity(e.target.value)}>
                                <option value="low">{t('incidents.severity.low')}</option>
                                <option value="medium">{t('incidents.severity.medium')}</option>
                                <option value="high">{t('incidents.severity.high')}</option>
                                <option value="critical">{t('incidents.severity.critical')}</option>
                            </select>
                        </div>
                        <div>
                            <label className="text-xs font-bold text-gray-500 uppercase tracking-wide mb-2 block">{t('incidents.fields.location')}</label>
                            <select className="input" value={locationId} onChange={(e) => setLocationId(e.target.value)}>
                                <option value="">{t('incidents.filters.all_locations')}</option>
                                {locations.map((loc) => (
                                    <option key={loc.id} value={loc.id}>{loc.name}</option>
                                ))}
                            </select>
                        </div>
                        <div>
                            <label className="text-xs font-bold text-gray-500 uppercase tracking-wide mb-2 block">{t('incidents.fields.occurred_at')}</label>
                            <input
                                type="datetime-local"
                                className="input"
                                value={occurredAt}
                                onChange={(e) => setOccurredAt(e.target.value)}
                            />
                        </div>
                    </div>

                    {caseType === 'student_incident' && (
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                            <div>
                                <label className="text-xs font-bold text-gray-500 uppercase tracking-wide mb-2 block">Student name</label>
                                <input className="input" value={studentName} onChange={(e) => setStudentName(e.target.value)} placeholder="Name or class reference" />
                            </div>
                            <div>
                                <label className="text-xs font-bold text-gray-500 uppercase tracking-wide mb-2 block">Students affected</label>
                                <input type="number" min="1" className="input" value={studentCount} onChange={(e) => setStudentCount(e.target.value)} />
                            </div>
                        </div>
                    )}

                    {caseType === 'employee_incident' && (
                        <div className="space-y-4">
                            <input className="input" value={employeeName} onChange={(e) => setEmployeeName(e.target.value)} placeholder="Employee / teacher name" />
                            <textarea className="input min-h-[72px]" value={exposureFollowUp} onChange={(e) => setExposureFollowUp(e.target.value)} placeholder="Exposure or medical follow-up required" />
                            <label className="flex items-center gap-2 text-sm text-gray-600">
                                <input type="checkbox" checked={medicalFollowUpRequired} onChange={(e) => setMedicalFollowUpRequired(e.target.checked)} />
                                Medical follow-up required
                            </label>
                        </div>
                    )}

                    {caseType === 'near_miss' && (
                        <div className="space-y-4">
                            <input className="input" value={potentialSeverity} onChange={(e) => setPotentialSeverity(e.target.value)} placeholder="Potential severity if the near miss had escalated" />
                            <textarea className="input min-h-[72px]" value={controlGap} onChange={(e) => setControlGap(e.target.value)} placeholder="What control gap or unsafe condition was observed?" />
                        </div>
                    )}

                    <div>
                        <label className="text-xs font-bold text-gray-500 uppercase tracking-wide mb-2 block">{t('incidents.fields.summary')}</label>
                        <input
                            type="text"
                            className="input"
                            value={summary}
                            onChange={(e) => setSummary(e.target.value)}
                            placeholder={t('incidents.fields.summary_placeholder')}
                        />
                    </div>

                    <div>
                        <label className="text-xs font-bold text-gray-500 uppercase tracking-wide mb-2 block">{t('incidents.fields.substances')}</label>
                        <textarea
                            className="input min-h-[72px]"
                            value={substances}
                            onChange={(e) => setSubstances(e.target.value)}
                            placeholder={t('incidents.fields.substances_placeholder')}
                        ></textarea>
                    </div>

                    <div>
                        <label className="text-xs font-bold text-gray-500 uppercase tracking-wide mb-2 block">{t('incidents.fields.actions_taken')}</label>
                        <textarea
                            className="input min-h-[72px]"
                            value={actionsTaken}
                            onChange={(e) => setActionsTaken(e.target.value)}
                            placeholder={t('incidents.fields.actions_placeholder')}
                        ></textarea>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        <div>
                            <label className="text-xs font-bold text-gray-500 uppercase tracking-wide mb-2 block">{t('incidents.fields.injuries')}</label>
                            <textarea
                                className="input min-h-[72px]"
                                value={injuries}
                                onChange={(e) => setInjuries(e.target.value)}
                                placeholder={t('incidents.fields.injuries_placeholder')}
                            ></textarea>
                        </div>
                        <div className="flex flex-col">
                            <label className="text-xs font-bold text-gray-500 uppercase tracking-wide mb-2 block">{t('incidents.fields.evacuation')}</label>
                            <label className="flex items-center gap-2 text-sm text-gray-600">
                                <input
                                    type="checkbox"
                                    checked={evacuation}
                                    onChange={(e) => setEvacuation(e.target.checked)}
                                />
                                {t('incidents.fields.evacuation_label')}
                            </label>
                            <div className="mt-4">
                                <label className="text-xs font-bold text-gray-500 uppercase tracking-wide mb-2 block">{t('incidents.fields.notes')}</label>
                                <textarea
                                    className="input min-h-[72px]"
                                    value={notes}
                                    onChange={(e) => setNotes(e.target.value)}
                                    placeholder={t('incidents.fields.notes_placeholder')}
                                ></textarea>
                            </div>
                        </div>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        <div>
                            <label className="text-xs font-bold text-gray-500 uppercase tracking-wide mb-2 block">{t('incidents.fields.link_lots')}</label>
                            <div className="border rounded-lg p-3 max-h-40 overflow-y-auto space-y-2">
                                {lots.length === 0 ? (
                                    <div className="text-xs text-gray-400">{t('incidents.fields.no_lots')}</div>
                                ) : lots.map((lot) => (
                                    <label key={lot.id} className="flex items-center gap-2 text-xs text-gray-600">
                                        <input
                                            type="checkbox"
                                            checked={selectedLotIds.includes(lot.id)}
                                            onChange={(e) => {
                                                setSelectedLotIds((prev) =>
                                                    e.target.checked
                                                        ? [...prev, lot.id]
                                                        : prev.filter((id) => id !== lot.id)
                                                );
                                            }}
                                        />
                                        <span className="font-semibold">{lot.itemName}</span>
                                        <span className="text-gray-400">{lot.internal_id || lot.lot_number || lot.id}</span>
                                    </label>
                                ))}
                            </div>
                        </div>
                        <div>
                            <label className="text-xs font-bold text-gray-500 uppercase tracking-wide mb-2 block">{t('incidents.fields.link_items')}</label>
                            <div className="border rounded-lg p-3 max-h-40 overflow-y-auto space-y-2">
                                {items.length === 0 ? (
                                    <div className="text-xs text-gray-400">{t('incidents.fields.no_items')}</div>
                                ) : items.slice(0, 50).map((item) => (
                                    <label key={item.id} className="flex items-center gap-2 text-xs text-gray-600">
                                        <input
                                            type="checkbox"
                                            checked={selectedItemIds.includes(item.id)}
                                            onChange={(e) => {
                                                setSelectedItemIds((prev) =>
                                                    e.target.checked
                                                        ? [...prev, item.id]
                                                        : prev.filter((id) => id !== item.id)
                                                );
                                            }}
                                        />
                                        <span className="font-semibold">{item.name}</span>
                                    </label>
                                ))}
                            </div>
                            <div className="text-[10px] text-gray-400 mt-2">{t('incidents.fields.item_limit')}</div>
                        </div>
                    </div>

                    <div>
                        <label className="text-xs font-bold text-gray-500 uppercase tracking-wide mb-2 block">{t('incidents.fields.attachments')}</label>
                        <label className="flex items-center gap-2 text-xs text-gray-600">
                            <input type="file" multiple onChange={handleAttachmentChange} />
                            <Paperclip size={14} />
                            {t('incidents.attachments.hint')}
                        </label>
                        {attachments.length > 0 && (
                            <div className="mt-2 text-xs text-gray-500">
                                {attachments.length} {t('incidents.attachments.selected')}
                            </div>
                        )}
                    </div>
                </div>
                <div className="px-6 py-4 border-t border-gray-100 flex justify-end gap-2 bg-gray-50">
                    <button type="button" onClick={onClose} className="btn btn-secondary">{t('common.cancel')}</button>
                    <button
                        type="button"
                        onClick={handleSubmit}
                        disabled={!canSubmit}
                        className={clsx('btn btn-primary', !canSubmit && 'opacity-50 cursor-not-allowed')}
                    >
                        {isSubmitting ? t('incidents.actions.saving') : t('incidents.actions.submit')}
                    </button>
                </div>
            </div>
        </div>
    );
};
