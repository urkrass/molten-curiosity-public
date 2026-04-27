import React, { useMemo } from 'react';
import { X, Download, ShieldAlert } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import clsx from 'clsx';
import { useAuth } from '../context/AuthContext';
import { useIncidentAttachmentsQuery, useIncidentDetailQuery, useIncidentLinksQuery, useIncidentMutations } from '../hooks/queries/useIncidentsQuery';
import { supabase } from '../lib/supabase';

const formatDate = (value) => {
    if (!value) return '-';
    return new Date(value).toLocaleString();
};

export const IncidentDetailModal = ({ incidentId, onClose }) => {
    const { t } = useTranslation();
    const { hasRole } = useAuth();
    const { data: incident } = useIncidentDetailQuery(incidentId);
    const { data: links = [] } = useIncidentLinksQuery(incidentId);
    const { data: attachments = [] } = useIncidentAttachmentsQuery(incidentId);
    const { updateIncident } = useIncidentMutations();

    const canClose = hasRole(['master_admin', 'admin', 'lab_tech']);

    const linkSummary = useMemo(() => {
        return links.map((link) => ({
            id: link.id,
            itemName: link.item_name || link.itemName || t('incidents.table.unknown_item'),
            lotLabel: link.lot_label || link.lotLabel,
            hazardGroups: link.hazard_groups || link.hazardGroups || [],
            ghs: link.ghs || []
        }));
    }, [links, t]);

    const handleStatusChange = async (status) => {
        if (!incident) return;
        await updateIncident.mutateAsync({ id: incident.id, updates: { status } });
    };

    const handleDownload = async (attachment) => {
        const { data, error } = await supabase
            .storage
            .from('incident-attachments')
            .createSignedUrl(attachment.file_path || attachment.filePath, 60 * 60);
        if (error) {
            console.error(error);
            return;
        }
        window.open(data.signedUrl, '_blank');
    };

    if (!incidentId) return null;

    return (
        <div className="fixed inset-0 bg-gray-900/50 backdrop-blur-sm flex items-center justify-center p-4 z-50 animate-in fade-in">
            <div className="card w-full max-w-3xl shadow-2xl m-0 overflow-hidden">
                <div className="bg-gray-50 px-6 py-4 border-b border-gray-100 flex items-center justify-between">
                    <div>
                        <h3 className="text-lg font-semibold text-gray-900">{t('incidents.detail.title')}</h3>
                        <div className="text-xs text-gray-500">{incident?.summary}</div>
                    </div>
                    <button onClick={onClose} className="text-gray-400 hover:text-gray-600">
                        <X size={16} />
                    </button>
                </div>
                <div className="p-6 space-y-6 max-h-[70vh] overflow-y-auto">
                    {!incident && (
                        <div className="text-sm text-gray-400">{t('incidents.detail.loading')}</div>
                    )}
                    {incident && (
                        <>
                            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                                <div>
                                    <div className="text-xs text-gray-400 uppercase tracking-wide">Case type</div>
                                    <div className="font-semibold text-gray-900">
                                        {incident.caseType === 'student_incident'
                                            ? 'Student incident'
                                            : incident.caseType === 'employee_incident'
                                                ? 'Employee incident'
                                                : 'Near miss'}
                                    </div>
                                </div>
                                <div>
                                    <div className="text-xs text-gray-400 uppercase tracking-wide">{t('incidents.fields.type')}</div>
                                    <div className="font-semibold text-gray-900">{t(`incidents.types.${incident.incidentType}`)}</div>
                                </div>
                                <div>
                                    <div className="text-xs text-gray-400 uppercase tracking-wide">{t('incidents.fields.severity')}</div>
                                    <div className="font-semibold text-gray-900">{t(`incidents.severity.${incident.severity}`)}</div>
                                </div>
                                <div>
                                    <div className="text-xs text-gray-400 uppercase tracking-wide">{t('incidents.fields.status')}</div>
                                    <div className="font-semibold text-gray-900">{t(`incidents.status.${incident.status}`)}</div>
                                </div>
                            </div>

                            {incident.caseType === 'student_incident' && incident.caseDetails && (
                                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                                    <div>
                                        <div className="text-xs text-gray-400 uppercase tracking-wide">Student</div>
                                        <div className="text-sm text-gray-700">{incident.caseDetails.studentName || '-'}</div>
                                    </div>
                                    <div>
                                        <div className="text-xs text-gray-400 uppercase tracking-wide">Students affected</div>
                                        <div className="text-sm text-gray-700">{incident.caseDetails.studentCount || 1}</div>
                                    </div>
                                    <div>
                                        <div className="text-xs text-gray-400 uppercase tracking-wide">Sensitivity</div>
                                        <div className="text-sm text-gray-700">{incident.caseDetails.legalSensitivity || 'sealed'}</div>
                                    </div>
                                </div>
                            )}

                            {incident.caseType === 'employee_incident' && incident.caseDetails && (
                                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                    <div>
                                        <div className="text-xs text-gray-400 uppercase tracking-wide">Employee</div>
                                        <div className="text-sm text-gray-700">{incident.caseDetails.employeeName || '-'}</div>
                                    </div>
                                    <div>
                                        <div className="text-xs text-gray-400 uppercase tracking-wide">Medical follow-up</div>
                                        <div className="text-sm text-gray-700">{incident.caseDetails.medicalFollowUpRequired ? 'Required' : 'Not required'}</div>
                                    </div>
                                    <div className="md:col-span-2">
                                        <div className="text-xs text-gray-400 uppercase tracking-wide">Exposure follow-up</div>
                                        <div className="text-sm text-gray-700">{incident.caseDetails.exposureFollowUp || '-'}</div>
                                    </div>
                                </div>
                            )}

                            {incident.caseType === 'near_miss' && incident.caseDetails && (
                                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                    <div>
                                        <div className="text-xs text-gray-400 uppercase tracking-wide">Potential severity</div>
                                        <div className="text-sm text-gray-700">{incident.caseDetails.potentialSeverity || '-'}</div>
                                    </div>
                                    <div>
                                        <div className="text-xs text-gray-400 uppercase tracking-wide">Control gap</div>
                                        <div className="text-sm text-gray-700">{incident.caseDetails.controlGap || '-'}</div>
                                    </div>
                                </div>
                            )}

                            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                <div>
                                    <div className="text-xs text-gray-400 uppercase tracking-wide">{t('incidents.fields.occurred_at')}</div>
                                    <div className="text-sm text-gray-700">{formatDate(incident.occurredAt)}</div>
                                </div>
                                <div>
                                    <div className="text-xs text-gray-400 uppercase tracking-wide">{t('incidents.fields.reported_at')}</div>
                                    <div className="text-sm text-gray-700">{formatDate(incident.reportedAt)}</div>
                                </div>
                            </div>

                            <div>
                                <div className="text-xs text-gray-400 uppercase tracking-wide">{t('incidents.fields.substances')}</div>
                                <div className="text-sm text-gray-700">{incident.substancesInvolved || '-'}</div>
                            </div>

                            <div>
                                <div className="text-xs text-gray-400 uppercase tracking-wide">{t('incidents.fields.actions_taken')}</div>
                                <div className="text-sm text-gray-700">{incident.actionsTaken || '-'}</div>
                            </div>

                            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                <div>
                                    <div className="text-xs text-gray-400 uppercase tracking-wide">{t('incidents.fields.injuries')}</div>
                                    <div className="text-sm text-gray-700">{incident.injuries || '-'}</div>
                                </div>
                                <div>
                                    <div className="text-xs text-gray-400 uppercase tracking-wide">{t('incidents.fields.evacuation')}</div>
                                    <div className="text-sm text-gray-700">{incident.evacuation ? t('incidents.fields.evacuation_yes') : t('incidents.fields.evacuation_no')}</div>
                                </div>
                            </div>

                            <div>
                                <div className="text-xs text-gray-400 uppercase tracking-wide">{t('incidents.fields.notes')}</div>
                                <div className="text-sm text-gray-700">{incident.notes || '-'}</div>
                            </div>

                            {canClose && (
                                <div className="border-t border-gray-100 pt-4">
                                    <div className="text-xs text-gray-400 uppercase tracking-wide mb-2">{t('incidents.fields.update_status')}</div>
                                    <div className="flex gap-2 flex-wrap">
                                        {['open', 'under_review', 'closed'].map((status) => (
                                            <button
                                                key={status}
                                                onClick={() => handleStatusChange(status)}
                                                className={clsx(
                                                    'btn btn-sm',
                                                    incident.status === status ? 'btn-primary' : 'btn-secondary'
                                                )}
                                            >
                                                {t(`incidents.status.${status}`)}
                                            </button>
                                        ))}
                                    </div>
                                </div>
                            )}

                            <div className="border-t border-gray-100 pt-4">
                                <div className="text-xs font-bold text-gray-500 uppercase tracking-wide mb-2">{t('incidents.fields.linked')}</div>
                                {linkSummary.length === 0 ? (
                                    <div className="text-sm text-gray-400">{t('incidents.detail.no_links')}</div>
                                ) : (
                                    <div className="space-y-2">
                                        {linkSummary.map((link) => (
                                            <div key={link.id} className="p-3 rounded-lg border border-gray-100 bg-gray-50">
                                                <div className="text-sm font-semibold text-gray-900">{link.itemName}</div>
                                                {link.lotLabel && (
                                                    <div className="text-xs text-gray-500">{t('incidents.fields.lot_label')}: {link.lotLabel}</div>
                                                )}
                                                {link.hazardGroups.length > 0 && (
                                                    <div className="flex flex-wrap gap-1 mt-2">
                                                        {link.hazardGroups.map((tag) => (
                                                            <span key={tag} className="badge badge-neutral text-[9px] uppercase">{tag}</span>
                                                        ))}
                                                    </div>
                                                )}
                                            </div>
                                        ))}
                                    </div>
                                )}
                            </div>

                            <div className="border-t border-gray-100 pt-4">
                                <div className="text-xs font-bold text-gray-500 uppercase tracking-wide mb-2">{t('incidents.fields.attachments')}</div>
                                {attachments.length === 0 ? (
                                    <div className="text-sm text-gray-400">{t('incidents.detail.no_attachments')}</div>
                                ) : (
                                    <div className="space-y-2">
                                        {attachments.map((attachment) => (
                                            <button
                                                key={attachment.id}
                                                className="w-full flex items-center justify-between p-3 rounded-lg border border-gray-100 bg-gray-50 hover:bg-gray-100"
                                                onClick={() => handleDownload(attachment)}
                                            >
                                                <div className="text-sm font-semibold text-gray-900">
                                                    {attachment.file_name || attachment.fileName}
                                                </div>
                                                <Download size={16} className="text-gray-400" />
                                            </button>
                                        ))}
                                    </div>
                                )}
                            </div>
                        </>
                    )}
                </div>
                <div className="px-6 py-4 border-t border-gray-100 flex justify-end gap-2 bg-gray-50">
                    <button type="button" onClick={onClose} className="btn btn-secondary">{t('common.cancel')}</button>
                </div>
            </div>
        </div>
    );
};
