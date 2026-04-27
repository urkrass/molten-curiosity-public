import React, { useState, useEffect } from 'react';
import { Mafs, Coordinates, Plot, MovablePoint, Text, useMovablePoint } from 'mafs';
import { Theme } from 'mafs';
import { Info } from 'lucide-react';

export const GasLawSimulation = () => {
    // State for Temperature (Kelvin-ish multiplier) form 0.5 to 8.0
    const [temp, setTemp] = useState(2.0);

    // Movable Point hook
    const temperaturePoint = useMovablePoint([8, temp], {
        constrain: ([x, y]) => [8, Math.max(0.5, Math.min(y, 8))]
    });

    // 2-Way Binding Sync
    // When Point moves -> Update State
    useEffect(() => {
        setTemp(temperaturePoint.y);
    }, [temperaturePoint.y]);

    // When Slider moves -> Update Point
    const handleSliderChange = (e) => {
        const newVal = parseFloat(e.target.value);
        setTemp(newVal);
        temperaturePoint.point.current = [8, newVal];
    };

    return (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            {/* Left: Simulation */}
            <div className="lg:col-span-2 card overflow-hidden flex flex-col">
                <div className="p-4 border-b border-gray-100 bg-gray-50/50 flex justify-between items-center">
                    <h3 className="text-lg font-bold text-gray-900">Boyle's Law (P ∝ T/V)</h3>
                    <div className="px-3 py-1 bg-orange-100 text-orange-700 rounded-full text-xs font-bold uppercase">
                        Temp: {Math.round(temp * 100)} K
                    </div>
                </div>

                <div className="h-[400px] w-full bg-white relative">
                    <Mafs
                        viewBox={{ x: [0, 10], y: [0, 10] }}
                        preserveAspectRatio="false"
                    >
                        <Coordinates.Cartesian subdivisions={2} />

                        {/* Curve: y = T / x */}
                        <Plot.OfX
                            y={(x) => x === 0 ? 0 : (temp * 2) / x}
                            color={Theme.blue}
                            weight={3}
                        />

                        {/* Temperature Control Point - Manually Controlled */}
                        <MovablePoint
                            point={[8, temp]}
                            onMove={([x, y]) => setTemp(Math.max(0.5, Math.min(y, 8)))}
                            color={Theme.orange}
                        />

                        <Text x={5} y={-0.5} attach="n">Volume (L)</Text>
                        <Text x={-0.5} y={5} attach="w" rotation={-90}>Pressure (atm)</Text>
                    </Mafs>
                </div>

                {/* Hybrid Control Slider */}
                <div className="p-6 bg-gray-50 border-t border-gray-100">
                    <label className="flex flex-col gap-2">
                        <div className="flex justify-between text-sm font-bold text-gray-700">
                            <span>Temperature Control</span>
                            <span>{Math.round(temp * 100)} K</span>
                        </div>
                        <input
                            type="range"
                            min="0.5"
                            max="8.0"
                            step="0.1"
                            value={temp}
                            onChange={(e) => setTemp(parseFloat(e.target.value))}
                            className="w-full h-2 bg-gray-200 rounded-lg appearance-none cursor-pointer accent-orange-500"
                        />
                        <span className="text-xs text-gray-400">Drag sliders for precise adjustments</span>
                    </label>
                </div>
            </div>

            {/* Right: Explanation */}
            <div className="card p-6 h-fit bg-indigo-50/50 border-indigo-100">
                <div className="flex items-start gap-3 mb-4">
                    <Info className="text-indigo-600 shrink-0 mt-1" size={20} />
                    <h4 className="font-bold text-indigo-900 text-lg">Understanding the Physics</h4>
                </div>
                <div className="prose prose-sm text-slate-600 space-y-3">
                    <p>
                        This simulation demonstrates the relationship between <strong>Pressure</strong>, <strong>Volume</strong>, and <strong>Temperature</strong> (Ideal Gas Law).
                    </p>
                    <ul className="list-disc pl-4 space-y-1">
                        <li>
                            As <strong>Temperature</strong> increases (slide up/right), gas particles move faster, hitting the walls harder, increasing Pressure for a given Volume.
                        </li>
                        <li>
                            The curve represents states of equilibrium. Notice how at high temperatures, the pressure is much higher for the same volume.
                        </li>
                    </ul>
                    <div className="mt-4 p-3 bg-white rounded-lg border border-indigo-100 text-xs font-mono text-indigo-600">
                        P × V = n × R × T
                    </div>
                </div>
            </div>
        </div>
    );
};
