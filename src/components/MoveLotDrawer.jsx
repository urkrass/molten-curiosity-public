import { useMemo, useState, useEffect } from 'react';
import clsx from 'clsx';
import { AlertTriangle, ShieldAlert, ShieldCheck } from 'lucide-react';
import { useLotsByLocationQuery } from '../hooks/queries/useLotsQuery';
import { evaluateMoveSafety } from '../domain/safety/evaluateMove';
import { buildMoveSafetyItem, buildMoveSafetyTargetItems } from '../lib/inventory/moveSafety';
import { useTraining } from '../context/TrainingContext';
import { Link } from 'react-router-dom';
import { DetailDrawer } from './ui/DetailDrawer';
import { ActionBar } from './ui/ActionBar';

export const MoveLotDrawer = ({
    isOpen,
    lot,
    item,
    locations,
    onCancel,
    onConfirm,
    isSubmitting,
    t
}) => {
    const [targetLocationId, setTargetLocationId] = useState(lot?.location_id || '');
    const [acknowledged, setAcknowledged] = useState(false);
    const [trainingAcknowledged, setTrainingAcknowledged] = useState(false);
    const [reason, setReason] = useState('Relocated');
    const { getGateStatus } = useTraining();

    useEffect(() => {
        if (lot?.location_id) {
            setTargetLocationId(lot.location_id);
        }
        setAcknowledged(false);
        setTrainingAcknowledged(false);
        setReason('Relocated');
    }, [lot, isOpen]);

    const { data: targetLots = [], isLoading: isLoadingLots } = useLotsByLocationQuery(
        targetLocationId,
        { lifecycleStatus: 'active' }
    );

    const movingItem = useMemo(() => buildMoveSafetyItem(item || lot), [item, lot]);
    const targetItems = useMemo(() => buildMoveSafetyTargetItems(targetLots), [targetLots]);

    const safetyResult = useMemo(() => {
        if (!movingItem || !targetLocationId || targetLocationId === lot?.location_id) return null;
        return evaluateMoveSafety({
            targetItems,
            movingItem,
            t
        });
    }, [movingItem, targetLocationId, targetItems, lot, t]);

    if (!isOpen || !lot) return null;

    const currentLocation = locations.find((loc) => loc.id === lot.location_id);
    const targetLocation = locations.find((loc) => loc.id === targetLocationId);
    const hasConflicts = safetyResult && !safetyResult.ok;
    const severity = safetyResult?.severity || 'none';
    const isBlocked = severity === 'high';
    const requiresAck = hasConflicts && !isBlocked;
    const trainingGate = getGateStatus('move_lot');
    const missingTraining = trainingGate.missingModules || [];
    const requiresTrainingAck = Boolean(trainingGate.gate?.requireAck) && missingTraining.length > 0;
    const trainingTitles = missingTraining.map((module) => module.titleKey ? t(module.titleKey) : module.slug);

    const canSubmit = Boolean(targetLocationId)
        && targetLocationId !== lot.location_id
        && (!requiresAck || acknowledged)
        && (!requiresTrainingAck || trainingAcknowledged)
        && !isBlocked
        && !isSubmitting;

    const handleConfirm = () => {
        if (!canSubmit) return;
        onConfirm({
            targetLocationId,
            reason,
            acknowledged,
            trainingAcknowledged,
            safetyResult
        });
    };

    const actionBar = (
        <ActionBar
            primaryAction={(
                <button
                    className="btn btn-primary"
                    disabled={!canSubmit}
                    onClick={handleConfirm}
                    data-testid="move-lot-confirm"
                >
                    {isSubmitting ? 'Moving...' : 'Move container'}
                </button>
            )}
            secondaryActions={[
                <button
                    key="cancel"
                    className="btn btn-secondary"
                    onClick={onCancel}
                    data-testid="move-lot-cancel"
                >
                    Cancel
                </button>
            ]}
            sticky
        />
    );

    return (
        <DetailDrawer
            isOpen={isOpen}
            onClose={onCancel}
            title="Move Container"
            subtitle={`Container ${lot.internal_id || lot.lot_number || lot.id}`}
            size="xl"
            actions={actionBar}
            testId="move-lot-drawer"
        >
            <div className="space-y-6">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div>
                        <label className="text-xs font-bold text-gray-500 uppercase tracking-wide mb-2 block">Current location</label>
                        <div className="input bg-gray-50 text-gray-600">
                            {currentLocation?.name || 'Unknown'}
                        </div>
                    </div>
                    <div>
                        <label className="text-xs font-bold text-gray-500 uppercase tracking-wide mb-2 block">Move to</label>
                        <select
                            className="input"
                            value={targetLocationId}
                            onChange={(event) => setTargetLocationId(event.target.value)}
                            data-testid="move-lot-location"
                        >
                            <option value="">Select location</option>
                            {locations.map((loc) => (
                                <option key={loc.id} value={loc.id}>{loc.name}</option>
                            ))}
                        </select>
                    </div>
                </div>

                <div>
                    <label className="text-xs font-bold text-gray-500 uppercase tracking-wide mb-2 block">Reason</label>
                    <input
                        className="input"
                        value={reason}
                        onChange={(event) => setReason(event.target.value)}
                        placeholder="Relocated"
                        data-testid="move-lot-reason"
                    />
                </div>

                {isLoadingLots && (
                    <div className="text-sm text-gray-400">Checking safety...</div>
                )}

                {safetyResult && !isLoadingLots && (
                    <div className={clsx(
                        'rounded-xl border p-4',
                        isBlocked ? 'border-red-200 bg-red-50' : hasConflicts ? 'border-amber-200 bg-amber-50' : 'border-emerald-200 bg-emerald-50'
                    )}>
                        <div className="flex items-start gap-3">
                            <div className={clsx(
                                'p-2 rounded-full',
                                isBlocked ? 'bg-red-100 text-red-600' : hasConflicts ? 'bg-amber-100 text-amber-700' : 'bg-emerald-100 text-emerald-700'
                            )}>
                                {isBlocked ? <ShieldAlert size={20} /> : hasConflicts ? <AlertTriangle size={20} /> : <ShieldCheck size={20} />}
                            </div>
                            <div className="flex-1">
                                <div className="text-sm font-semibold text-gray-900">
                                    {safetyResult.ok ? 'Safety check passed' : isBlocked ? 'Move blocked by safety policy' : 'Safety warning - acknowledgement required'}
                                </div>
                                <div className="text-xs text-gray-600 mt-1">
                                    {safetyResult.ok
                                        ? 'No compatibility conflicts detected for this location.'
                                        : `Conflicts detected at ${targetLocation?.name || 'target location'}.`}
                                </div>
                            </div>
                            <div className="text-xs font-bold uppercase text-gray-500">{severity}</div>
                        </div>

                        {hasConflicts && (
                            <div className="mt-4 space-y-3">
                                {safetyResult.explanation.map((ex, idx) => (
                                    <div key={idx} className="rounded-lg bg-white border border-amber-100 p-3">
                                        <div className="text-sm font-semibold text-gray-900">{ex.title}</div>
                                        <div className="text-xs text-gray-600 mt-1">{ex.reason}</div>
                                        {ex.learnMore?.length > 0 && (
                                            <ul className="list-disc pl-4 text-xs text-gray-500 mt-2 space-y-1">
                                                {ex.learnMore.map((line, i) => (
                                                    <li key={i}>{line}</li>
                                                ))}
                                            </ul>
                                        )}
                                    </div>
                                ))}
                            </div>
                        )}

                        {requiresAck && (
                            <label className="mt-4 flex items-center gap-2 text-xs font-semibold text-amber-800">
                                <input
                                    type="checkbox"
                                    checked={acknowledged}
                                    onChange={(event) => setAcknowledged(event.target.checked)}
                                    className="w-4 h-4 rounded border-amber-300 text-amber-600"
                                    data-testid="move-lot-ack"
                                />
                                I acknowledge the compatibility warning and want to proceed.
                            </label>
                        )}
                    </div>
                )}

                {missingTraining.length > 0 && (
                    <div className="rounded-xl border border-indigo-200 bg-indigo-50 p-4">
                        <div className="text-sm font-semibold text-indigo-900">{t('training.gate.title')}</div>
                        <div className="text-xs text-indigo-700 mt-1">{t('training.gate.description')}</div>
                        <div className="text-[10px] text-indigo-500 mt-3 uppercase tracking-wide font-semibold">
                            {t('training.gate.missing')}
                        </div>
                        <div className="flex flex-wrap gap-2 mt-3">
                            {trainingTitles.map((title) => (
                                <span key={title} className="badge badge-warning text-[10px]">
                                    {title}
                                </span>
                            ))}
                        </div>
                        {requiresTrainingAck && (
                            <label className="mt-4 flex items-center gap-2 text-xs font-semibold text-indigo-800">
                                <input
                                    type="checkbox"
                                    checked={trainingAcknowledged}
                                    onChange={(event) => setTrainingAcknowledged(event.target.checked)}
                                    className="w-4 h-4 rounded border-indigo-300 text-indigo-600"
                                    data-testid="move-lot-training-ack"
                                />
                                {t('training.gate.ack_label')}
                            </label>
                        )}
                        <Link to="/training" className="text-xs text-indigo-700 font-semibold mt-3 inline-block">
                            {t('training.gate.view_training')}
                        </Link>
                    </div>
                )}
            </div>
        </DetailDrawer>
    );
};
