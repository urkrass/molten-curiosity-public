import { Printer } from 'lucide-react';
import { formatWorkflowLabel } from '../../lib/receiving/receivingPresentation';
import { ReceivingStepPanels } from './ReceivingStepPanels';

export const ReceivingActiveBay = ({
    successMessage,
    errorMessage,
    activeShipment,
    shipmentStatusTone,
    isCompletedShipment,
    isMutating,
    handleReprint,
    activeShipmentLoading,
    onExitSession,
    stepPanelProps
}) => {
    const subtitle = activeShipment?.supplier?.name || activeShipment?.shipmentReference || '';

    return (
        <div className="space-y-4">
            {successMessage ? (
                <div className="rounded-[20px] border border-emerald-200 bg-emerald-50 px-5 py-3 text-sm font-medium text-emerald-800" data-testid="receiving-success">
                    {successMessage}
                </div>
            ) : null}
            {errorMessage ? (
                <div className="whitespace-pre-line rounded-[20px] border border-rose-200 bg-rose-50 px-5 py-3 text-sm font-medium text-rose-700">
                    {errorMessage}
                </div>
            ) : null}

            <div className="bg-white">
                <header className="px-2 py-2 md:px-4" data-testid="receiving-active-header">
                    <div className="flex flex-col gap-4 border-b border-slate-100 pb-4 lg:flex-row lg:items-center lg:justify-between">
                        <div className="min-w-0">
                            <div className="flex min-w-0 flex-wrap items-center gap-3">
                                <div className="truncate text-left text-[1.25rem] font-black tracking-tight text-slate-950">
                                    Receiving
                                </div>
                                <span className={`rounded-full border px-3 py-1 text-[10px] font-semibold uppercase tracking-[0.16em] ${shipmentStatusTone}`}>
                                    {formatWorkflowLabel(activeShipment?.status || 'draft')}
                                </span>
                            </div>
                            {subtitle ? <p className="mt-2 text-sm text-slate-500">{subtitle}</p> : null}
                        </div>

                        <div className="flex shrink-0 flex-wrap gap-3">
                            <button
                                type="button"
                                className="inline-flex min-h-11 items-center justify-center rounded-[14px] border border-slate-200 bg-white px-4 py-2 text-sm font-semibold text-slate-700 transition-colors hover:border-slate-300 hover:bg-slate-50 hover:text-slate-950 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-slate-100"
                                onClick={onExitSession}
                            >
                                Back to shipments
                            </button>
                            {isCompletedShipment ? (
                                <button
                                    type="button"
                                    className="inline-flex min-h-11 items-center justify-center gap-2 rounded-[14px] border border-slate-200 bg-white px-4 py-2 text-sm font-semibold text-slate-700 transition-colors hover:border-slate-300 hover:bg-slate-50 hover:text-slate-950 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-slate-100 disabled:cursor-not-allowed disabled:text-slate-400"
                                    onClick={handleReprint}
                                    disabled={isMutating}
                                >
                                    <Printer size={14} /> Reprint labels
                                </button>
                            ) : null}
                        </div>
                    </div>
                </header>

                <main className="px-1 md:px-2">
                    <ReceivingStepPanels {...stepPanelProps} />
                </main>

                {activeShipmentLoading || isMutating ? (
                    <div className="px-4 pb-4 text-sm text-slate-500">
                        {activeShipmentLoading ? 'Loading shipment...' : 'Saving changes...'}
                    </div>
                ) : null}
            </div>
        </div>
    );
};
