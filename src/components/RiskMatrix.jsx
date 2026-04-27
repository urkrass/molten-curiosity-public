import React from 'react';
import { useTranslation } from 'react-i18next';
import clsx from 'clsx';

export const RiskMatrix = ({ likelihood = 1, severity = 1, onChange }) => {
    const { t } = useTranslation();

    // Score Calculation
    const score = likelihood * severity;

    // Get Risk Level Properties
    const getRiskLevel = (s) => {
        if (s >= 17) return { label: 'EXTREME RISK', color: 'bg-red-600', text: 'text-red-700', border: 'border-red-200', bg: 'bg-red-50' };
        if (s >= 10) return { label: 'HIGH RISK', color: 'bg-orange-500', text: 'text-orange-700', border: 'border-orange-200', bg: 'bg-orange-50' };
        if (s >= 5) return { label: 'MEDIUM RISK', color: 'bg-yellow-400', text: 'text-yellow-700', border: 'border-yellow-200', bg: 'bg-yellow-50' };
        return { label: 'LOW RISK', color: 'bg-green-500', text: 'text-green-700', border: 'border-green-200', bg: 'bg-green-50' };
    };

    const currentRisk = getRiskLevel(score);

    // Grid Generation (5x5)
    // Rows (Y): Severity (5 down to 1? Usually standard matrix has 0,0 at bottom left)
    // Let's do Standard: Y-Axis is Severity (increasing upwards), X-Axis is Likelihood (increasing rightwards).
    // So Row 1 (top) is Severity 5. Row 5 (bottom) is Severity 1.

    return (
        <div className={clsx("rounded-xl border-2 p-4 transition-colors duration-300", currentRisk.border, currentRisk.bg)}>
            {/* Header / Score Display */}
            <div className="flex justify-between items-center mb-4">
                <div>
                    <h3 className={clsx("font-black text-lg tracking-wider", currentRisk.text)}>
                        {currentRisk.label}
                    </h3>
                    <p className="text-xs font-medium text-gray-500 uppercase tracking-wide">
                        Score: {score} / 25
                    </p>
                </div>
                <div className={clsx("w-12 h-12 rounded-full flex items-center justify-center text-white font-bold text-xl shadow-lg transform transition-transform duration-500", currentRisk.color)}>
                    {score}
                </div>
            </div>

            {/* Matrix Container */}
            <div className="relative">
                {/* Y-Axis Label */}
                <div className="absolute -left-6 top-0 bottom-8 flex items-center justify-center -rotate-90">
                    <span className="text-[10px] font-bold text-gray-400 uppercase tracking-widest">Severity</span>
                </div>

                <div className="grid grid-cols-6 gap-1">
                    {/* Top Row: Likelihood Labels (Empty first) */}
                    <div className="col-span-1"></div>
                    {[1, 2, 3, 4, 5].map(l => (
                        <div key={l} className="text-center text-[10px] text-gray-400 font-bold h-6 flex items-center justify-center">
                            {l}
                        </div>
                    ))}

                    {/* Matrix Rows (Severity 5 down to 1) */}
                    {[5, 4, 3, 2, 1].map(s => (
                        <React.Fragment key={s}>
                            {/* Row Label (Severity) */}
                            <div className="h-10 flex items-center justify-end pr-2 text-[10px] text-gray-400 font-bold">
                                {s}
                            </div>

                            {/* Cells */}
                            {[1, 2, 3, 4, 5].map(l => {
                                const cellScore = s * l;
                                const cellRisk = getRiskLevel(cellScore);
                                const isSelected = likelihood === l && severity === s;

                                return (
                                    <button
                                        key={`${s}-${l}`}
                                        onClick={() => onChange({ likelihood: l, severity: s })}
                                        className={clsx(
                                            "h-10 w-full rounded transition-all duration-200 relative group",
                                            cellRisk.color, // Background color based on risk
                                            isSelected ? "ring-4 ring-offset-2 ring-indigo-500 z-10 scale-105 shadow-xl" : "opacity-40 hover:opacity-100 hover:scale-110 hover:z-10"
                                        )}
                                        title={`Likelihood: ${l}, Severity: ${s} (Risk: ${cellScore})`}
                                    >
                                        {isSelected && (
                                            <div className="absolute inset-0 flex items-center justify-center text-white font-bold drop-shadow-md">
                                                {cellScore}
                                            </div>
                                        )}
                                    </button>
                                );
                            })}
                        </React.Fragment>
                    ))}
                </div>
                {/* X-Axis Label */}
                <div className="text-center mt-2">
                    <span className="text-[10px] font-bold text-gray-400 uppercase tracking-widest">Likelihood</span>
                </div>
            </div>

            {/* Legend / Context */}
            <div className="mt-4 pt-3 border-t border-gray-200/50 grid grid-cols-2 gap-2 text-[10px] text-gray-500">
                <div className="flex justify-between">
                    <span>Likelihood:</span>
                    <span className="font-bold text-gray-700">{['Rare', 'Unlikely', 'Possible', 'Likely', 'Almost Certain'][likelihood - 1]}</span>
                </div>
                <div className="flex justify-between">
                    <span>Severity:</span>
                    <span className="font-bold text-gray-700">{['Negligible', 'Minor', 'Moderate', 'Major', 'Catastrophic'][severity - 1]}</span>
                </div>
            </div>
        </div>
    );
};
