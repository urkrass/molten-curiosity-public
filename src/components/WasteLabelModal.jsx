import React, { useRef } from 'react';
import { X, Printer } from 'lucide-react';
import { GHS_LABELS } from '../data/ghsData';
import { formatQuantity } from '../utils/formatQuantity';
import { labelsRepo } from '../lib/repositories/labelsRepo';
import { logsRepo } from '../lib/repositories/logsRepo';
import { useAuth } from '../context/AuthContext';

export const WasteLabelModal = ({ bin, onClose }) => {
    const printRef = useRef(null);
    const { user } = useAuth();

    const handlePrint = async () => {
        const printContent = printRef.current;
        const windowUrl = 'about:blank';
        const uniqueName = new Date().getTime();
        const windowName = 'Print' + uniqueName;
        const printWindow = window.open(windowUrl, windowName, 'left=50000,top=50000,width=0,height=0');

        const actorUserId = user?.id || null;
        const userName = user?.display_name || user?.full_name || user?.email || 'System';
        const payload = {
            containerId: bin.id,
            label: bin.label,
            wasteStream: bin.waste_stream,
            containerType: bin.container_type,
            status: bin.status,
            accumulationStart: bin.accumulationStartDate,
            locationName: bin.locationName,
            responsibleName: bin.responsible_name,
            hazards: bin.hazard_groups || [],
            contents: (bin.contents || []).map(entry => ({
                item: entry.item_name,
                quantity: entry.quantity,
                unit: entry.unit
            }))
        };

        await labelsRepo.create({
            label_type: 'waste',
            label_payload: payload,
            template_version: 'v1',
            printer_name: null,
            printed_by: actorUserId,
            user_name: userName
        });

        await logsRepo.logActivity({
            action: 'Label Printed',
            entity_type: 'waste',
            entity_id: bin.id,
            item_name: bin.label,
            details: 'Waste label printed',
            reason: 'Waste label',
            user_name: userName,
            actor_user_id: actorUserId
        });

        printWindow.document.write(`
        <!DOCTYPE html>
        <html>
            <head>
                <title>Print Label</title>
                <style>
                    @page { size: auto; margin: 0mm; }
                    body { 
                        font-family: Arial, sans-serif; 
                        margin: 0; 
                        padding: 0; 
                        display: flex; 
                        justify-content: center; 
                        align-items: center;
                        min-height: 100vh;
                    }
                    
                    /* Utility Resets */
                    * { box-sizing: border-box; -webkit-print-color-adjust: exact !important; print-color-adjust: exact !important; }
                    
                    /* Main Container - Ink Friendly */
                    .print-container { 
                        border: 5px solid #000; 
                        width: 100mm; 
                        height: 140mm; 
                        position: relative;
                        display: flex;
                        flex-direction: column;
                        background: white;
                        margin: auto; /* Center on page */
                    }

                    /* Header - Ink Friendly */
                    .print-header { 
                        background: black; 
                        color: white; 
                        text-align: center; 
                        font-weight: 900; 
                        font-size: 20pt; 
                        padding: 15px 10px; 
                        text-transform: uppercase;
                        letter-spacing: 1px;
                        border-bottom: 5px solid #000;
                        width: 100%;
                    }

                    /* Body Wrapper */
                    .print-body {
                        padding: 15px 20px;
                        flex: 1;
                        display: flex;
                        flex-direction: column;
                        min-height: 0;
                    }

                    /* Section Utility */
                    .print-section { 
                        border-bottom: 2px solid #000; 
                        padding-bottom: 10px; 
                        margin-bottom: 10px;
                    }
                    .print-section:last-of-type { border-bottom: none; }
                    .print-mb-0 { margin-bottom: 0 !important; }

                    /* Typography */
                    .print-label { 
                        font-size: 9pt; 
                        font-weight: 800; 
                        text-transform: uppercase; 
                        color: #000;
                        margin-bottom: 3px;
                    }
                    .print-value { 
                        font-size: 12pt; 
                        font-weight: 500; 
                        line-height: 1.3;
                        color: #000;
                    }
                    .print-value-lg { font-size: 16pt; font-weight: bold; font-family: monospace; }
                    .print-text-sm { font-size: 10pt; }

                    /* Flex Utilities */
                    .print-flex { display: flex; justify-content: space-between; align-items: flex-end; }
                    
                    /* List Styles */
                    .print-list { margin: 0; padding-left: 20px; font-size: 10pt; }

                    /* GHS Image Control - Properly Sized */
                    .print-ghs-container { 
                        flex: 1; 
                        display: flex; 
                        justify-content: center; 
                        align-items: center; 
                        padding: 5px 0;
                        min-height: 0;
                    }
                    .print-ghs-img { 
                        max-width: 70px; 
                        max-height: 70px; 
                        width: auto;
                        height: auto;
                        object-fit: contain; 
                        border: 3px solid #dc2626; 
                    }

                    /* Footer */
                    .print-footer { 
                        font-size: 8pt; 
                        font-weight: bold; 
                        text-align: center; 
                        border-top: 2px solid #000; 
                        padding-top: 10px;
                        /* margin-top: auto; REMOVED to let main container flex spacing work */
                    }
                </style>
            </head>
            <body>
                ${printContent.innerHTML}
            </body>
        </html>
        `);
        printWindow.document.close();
        printWindow.focus();
        setTimeout(() => {
            printWindow.print();
            printWindow.close();
        }, 500);
    };

    if (!bin) return null;

    const hazardToGhs = {
        flammable: 'GHS02',
        corrosive: 'GHS05',
        toxic: 'GHS06',
        oxidizer: 'GHS03',
        explosive: 'GHS01',
        gas: 'GHS04',
        environment: 'GHS09'
    };

    const hazardGroups = (bin.hazard_groups || []).map(h => String(h).toLowerCase());
    const ghsImages = hazardGroups
        .map(h => hazardToGhs[h])
        .filter(Boolean)
        .map(id => GHS_LABELS.find(l => l.id === id)?.image)
        .filter(Boolean);

    return (
        <div className="fixed inset-0 bg-gray-900/50 backdrop-blur-sm flex items-center justify-center p-4 z-50 animate-in fade-in zoom-in duration-200">
            <div className="card w-full max-w-lg shadow-2xl m-0 overflow-hidden relative">
                <div className="p-6 border-b border-gray-100 bg-gray-50 flex justify-between items-center relative">
                    <h3 className="text-lg font-bold text-gray-900">Print Waste Label</h3>
                    <div className="flex items-center gap-2">
                        <button onClick={handlePrint} className="btn btn-primary flex items-center gap-2">
                            <Printer size={16} /> Print
                        </button>
                        <button onClick={onClose} className="text-gray-500 hover:text-gray-900 ml-2">
                            <X size={24} />
                        </button>
                    </div>
                </div>

                <div className="p-8 bg-white flex justify-center overflow-y-auto max-h-[80vh]">
                    {/* PRINT PREVIEW AREA - Ink Friendly Design */}
                    <div ref={printRef} className="print-container border-[5px] border-black w-[400px] h-[580px] bg-white relative flex flex-col shadow-xl shrink-0">
                        {/* Header: White bg, Black text */}
                        <div className="print-header bg-black text-white text-center font-black text-2xl py-4 border-b-[5px] border-black uppercase tracking-wider shrink-0 w-full">
                            Hazardous Waste
                        </div>

                        <div className="print-body p-5 flex-1 flex flex-col min-h-0">
                            <div className="print-section border-b-2 border-black pb-2 mb-2 shrink-0">
                                <div className="print-label text-[10px] uppercase font-bold text-black">Container Information</div>
                                <div className="print-value font-bold text-lg text-black">{bin.label}</div>
                                <div className="print-value text-sm text-black">Stream: {bin.waste_stream || 'General'}</div>
                                <div className="print-value text-sm text-black">Type: {bin.container_type || 'Container'}</div>
                                <div className="print-value text-sm text-black">Location: {bin.locationName || 'Unknown'}</div>
                                <div className="print-value text-sm text-black">Responsible: {bin.responsible_name || 'N/A'}</div>
                            </div>

                            <div className="print-section print-flex border-b-2 border-black pb-2 mb-2 flex justify-between shrink-0">
                                <div>
                                    <div className="print-label text-[10px] uppercase font-bold text-black">Accumulation Start</div>
                                    <div className="print-value-lg font-mono text-xl font-bold text-black">{bin.accumulationStartDate || 'N/A'}</div>
                                </div>
                                <div className="text-right">
                                    <div className="print-label text-[10px] uppercase font-bold text-black">Status</div>
                                    <div className="print-value font-bold uppercase text-black">{bin.status}</div>
                                </div>
                            </div>

                            <div className="print-section border-b-2 border-black pb-2 mb-2 shrink-0">
                                <div className="print-label text-[10px] uppercase font-bold text-black">Contents / Chemical Composition</div>
                                <div className="print-value text-sm mt-1 h-20 overflow-hidden text-black">
                                    {bin.contents && bin.contents.length > 0 ? (
                                        <ul className="print-list list-disc pl-4 space-y-0.5">
                                            {bin.contents.slice(0, 6).map(entry => (
                                                <li key={entry.id}>
                                                    {entry.item_name} ({formatQuantity(entry.quantity, entry.unit)} {entry.unit})
                                                </li>
                                            ))}
                                            {bin.contents.length > 6 && <li>...and {bin.contents.length - 6} more</li>}
                                        </ul>
                                    ) : (
                                        <div className="italic text-gray-500">Empty Container</div>
                                    )}
                                </div>
                            </div>

                            <div className="print-section border-b-2 border-black pb-2 mb-0 print-mb-0 shrink-0">
                                <div className="print-label text-[10px] uppercase font-bold text-black">Hazard Properties</div>
                                <div className="print-value text-xl font-bold uppercase flex items-center gap-2 text-black">
                                    {hazardGroups.length > 0 ? hazardGroups.join(', ') : 'None'}
                                </div>
                            </div>

                            {/* GHS Image */}
                            {ghsImages.length > 0 && (
                                <div className="print-ghs-container flex justify-center flex-1 items-center min-h-0 py-2 gap-2">
                                    {ghsImages.map((img, idx) => (
                                        <img key={idx} src={img} alt="GHS" className="print-ghs-img w-[70px] h-[70px] object-contain border-[3px] border-red-600" />
                                    ))}
                                </div>
                            )}

                            <div className="print-footer text-center text-[9px] font-bold leading-tight border-t-2 border-black pt-2 shrink-0 text-black">
                                FEDERAL LAW PROHIBITS IMPROPER DISPOSAL. IF FOUND, CONTACT THE NEAREST POLICE OR PUBLIC SAFETY AUTHORITY OR THE U.S. ENVIRONMENTAL PROTECTION AGENCY.
                            </div>
                        </div>
                    </div>
                </div>
            </div>
        </div>
    );
};
