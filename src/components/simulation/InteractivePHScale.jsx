import React, { useState, useMemo } from 'react';
import { Mafs, Coordinates, MovablePoint, Text, useMovablePoint, Theme } from 'mafs';
import { Info } from 'lucide-react';

export const InteractivePHScale = () => {
    // State for pH Value (0 to 14)
    const [phValue, setPhValue] = useState(7.0);

    // Dynamic Styling
    const status = useMemo(() => {
        if (phValue < 6.5) return { label: 'ACIDIC', color: '#ef4444', desc: "High H+ concentration" };
        if (phValue > 7.5) return { label: 'ALKALINE', color: '#3b82f6', desc: "High OH- concentration" };
        return { label: 'NEUTRAL', color: '#22c55e', desc: "Balanced H+ and OH-" };
    }, [phValue]);

    return (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            <div className="lg:col-span-2 card overflow-hidden flex flex-col">
                <div className="p-4 border-b border-gray-100 bg-gray-50/50 flex justify-between items-center">
                    <div>
                        <h3 className="text-lg font-bold text-gray-900">Interactive pH Scale</h3>
                        <p className="text-sm text-gray-500">Measure acidity and alkalinity.</p>
                    </div>
                    <div
                        className="px-4 py-2 rounded-lg font-mono font-bold text-xl min-w-[120px] text-center transition-colors duration-300 border"
                        style={{ backgroundColor: `${status.color}10`, color: status.color, borderColor: `${status.color}30` }}
                    >
                        pH: {phValue.toFixed(1)}
                    </div>
                </div>

                <div className="h-[250px] w-full bg-white relative">
                    <Mafs
                        viewBox={{ x: [-1, 15], y: [-2, 2] }}
                        pan={false}
                        zoom={false}
                    >
                        <Coordinates.Cartesian
                            xAxis={{ labels: (n) => n % 2 === 0 ? n : '' }}
                            yAxis={{ visible: false }}
                        />

                        {/* Static Markers */}
                        <Text x={0} y={0.8} attach="s" color="#64748b" size={12}>Strong Acid</Text>
                        <Text x={7} y={0.8} attach="s" color="#64748b" size={12}>Neutral</Text>
                        <Text x={14} y={0.8} attach="s" color="#64748b" size={12}>Strong Base</Text>

                        {/* Movable Indicator */}
                        <MovablePoint
                            point={[phValue, 0]}
                            onMove={([x, y]) => setPhValue(Math.max(0, Math.min(x, 14)))}
                            color={status.color}
                        />

                    </Mafs>
                </div>

                {/* Control Slider */}
                <div className="p-6 bg-gray-50 border-t border-gray-100">
                    <label className="flex flex-col gap-2">
                        <div className="flex justify-between text-sm font-bold text-gray-700">
                            <span style={{ color: status.color }}>{status.label}</span>
                            <span>{phValue.toFixed(1)}</span>
                        </div>
                        <input
                            type="range"
                            min="0"
                            max="14"
                            step="0.1"
                            value={phValue}
                            onChange={(e) => setPhValue(parseFloat(e.target.value))}
                            className="w-full h-2 bg-gray-200 rounded-lg appearance-none cursor-pointer"
                            style={{ accentColor: status.color }}
                        />
                        <div className="flex justify-between text-xs text-gray-400 font-mono mt-1">
                            <span>0</span>
                            <span>7</span>
                            <span>14</span>
                        </div>
                    </label>
                </div>
            </div>

            {/* Explanation Panel */}
            <div className="card p-6 h-fit bg-indigo-50/50 border-indigo-100">
                <div className="flex items-start gap-3 mb-4">
                    <Info className="text-indigo-600 shrink-0 mt-1" size={20} />
                    <h4 className="font-bold text-indigo-900 text-lg">About pH Levels</h4>
                </div>
                <div className="prose prose-sm text-slate-600 space-y-3">
                    <p>
                        <strong>pH</strong> is a measure of how acidic/basic water is. The range goes from 0 to 14, with 7 being neutral.
                    </p>
                    <div className="space-y-2">
                        <div className="flex items-center gap-2 text-sm">
                            <span className="w-3 h-3 rounded-full bg-red-500"></span>
                            <strong>Acids (pH &lt; 7)</strong>: Have excess H+ ions. Examples: Lemon juice, Battery acid.
                        </div>
                        <div className="flex items-center gap-2 text-sm">
                            <span className="w-3 h-3 rounded-full bg-green-500"></span>
                            <strong>Neutral (pH = 7)</strong>: Pure water.
                        </div>
                        <div className="flex items-center gap-2 text-sm">
                            <span className="w-3 h-3 rounded-full bg-blue-500"></span>
                            <strong>Bases (pH &gt; 7)</strong>: Have excess OH- ions. Examples: Bleach, Soap.
                        </div>
                    </div>
                </div>
            </div>
        </div>
    );
};
