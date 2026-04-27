import React, { useState } from 'react';
import { Mafs, Coordinates, MovablePoint, Text, Plot, Theme, Line } from 'mafs';
import { ArrowDown, ArrowUp, Info } from 'lucide-react';
import clsx from 'clsx';

export const ReactionEnergyViewer = () => {
    // State for Product Energy (1 to 12)
    const [productEnergy, setProductEnergy] = useState(2.0);

    const E_reactants = 5;
    const isExothermic = productEnergy < E_reactants;

    return (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            <div className="lg:col-span-2 card overflow-hidden flex flex-col">
                <div className={clsx("p-4 border-b flex items-center justify-between transition-colors duration-300",
                    isExothermic ? "bg-red-50" : "bg-blue-50"
                )}>
                    <div>
                        <h3 className="text-lg font-bold text-gray-900">Reaction Energy Profile</h3>
                        <p className="text-sm text-gray-500">Thermodynamics Visualizer</p>
                    </div>
                    <div className={clsx("font-bold text-xs px-3 py-1.5 rounded-full uppercase tracking-wider flex items-center gap-2 border",
                        isExothermic ? "text-red-700 bg-white border-red-200" : "text-blue-700 bg-white border-blue-200"
                    )}>
                        {isExothermic ? <ArrowDown size={14} /> : <ArrowUp size={14} />}
                        {isExothermic ? "Exothermic (Releases Heat)" : "Endothermic (Absorbs Heat)"}
                    </div>
                </div>

                <div className="h-[350px] w-full bg-white relative">
                    <Mafs
                        viewBox={{ x: [0, 6], y: [0, 13] }}
                        pan={false}
                        zoom={false}
                    >
                        <Coordinates.Cartesian
                            xAxis={{ labels: () => '' }}
                            yAxis={{ labels: () => '' }}
                        />

                        {/* Axis Labels */}
                        <Text x={3} y={-0.5} attach="n" size={12}>Reaction Progress</Text>
                        <Text x={0.2} y={6.5} attach="w" rotation={-90} size={12}>Potential Energy</Text>

                        {/* Reference Line (Reactants) */}
                        <Line.Segment point1={[0, 5]} point2={[6, 5]} style="dashed" color="#94a3b8" />

                        {/* Dynamic Path */}
                        <Plot.OfX
                            y={(x) => {
                                if (x < 1) return 5;
                                if (x > 5) return productEnergy;

                                // Rise 1->3 (to peak 10)
                                if (x <= 3) {
                                    const t = (x - 1) / 2;
                                    const smooth = t * t * (3 - 2 * t);
                                    return 5 + (5 * smooth);
                                }

                                // Fall/Rise 3->5
                                if (x <= 5) {
                                    const t = (x - 3) / 2;
                                    const smooth = t * t * (3 - 2 * t);
                                    return 10 + ((productEnergy - 10) * smooth);
                                }
                            }}
                            color={Theme.indigo}
                            weight={3}
                        />

                        {/* Points & Labels */}
                        <Text x={1} y={5.5} attach="s" weight={700}>Reactants</Text>
                        <Text x={3} y={10.5} attach="s" weight={700}>Transition State</Text>
                        <Text x={5} y={productEnergy > 10.5 ? productEnergy - 0.5 : productEnergy + 0.5} attach={productEnergy > 10.5 ? "n" : "s"} weight={700}>Products</Text>

                        {/* Movable Product Point */}
                        <MovablePoint
                            point={[5, productEnergy]}
                            onMove={([x, y]) => setProductEnergy(Math.max(1, Math.min(y, 12)))}
                            color={isExothermic ? Theme.red : Theme.blue}
                        />

                    </Mafs>
                </div>

                {/* Control Slider */}
                <div className="p-6 bg-gray-50 border-t border-gray-100">
                    <label className="flex flex-col gap-2">
                        <div className="flex justify-between text-sm font-bold text-gray-700">
                            <span>Final Product Energy Level</span>
                        </div>
                        <input
                            type="range"
                            min="1"
                            max="12"
                            step="0.1"
                            value={productEnergy}
                            onChange={(e) => setProductEnergy(parseFloat(e.target.value))}
                            className={clsx(
                                "w-full h-2 rounded-lg appearance-none cursor-pointer bg-gray-200",
                                isExothermic ? "accent-red-500" : "accent-blue-500"
                            )}
                        />
                    </label>
                </div>
            </div>

            {/* Explanation Panel */}
            <div className="card p-6 h-fit bg-indigo-50/50 border-indigo-100">
                <div className="flex items-start gap-3 mb-4">
                    <Info className="text-indigo-600 shrink-0 mt-1" size={20} />
                    <h4 className="font-bold text-indigo-900 text-lg">Energy Profiles</h4>
                </div>
                <div className="prose prose-sm text-slate-600 space-y-3">
                    <p>
                        This diagram shows energy changes during a chemical reaction.
                    </p>
                    <ul className="list-disc pl-4 space-y-1">
                        <li>
                            <strong>Reactants</strong> start at a fixed energy level.
                        </li>
                        <li>
                            The <strong>Activation Energy</strong> corresponds to the "hump" required to start the reaction (Transition State).
                        </li>
                        <li>
                            If <strong>Products end lower</strong> than reactants, energy was released (Exothermic, e.g., Fire).
                        </li>
                        <li>
                            If <strong>Products end higher</strong>, energy was absorbed (Endothermic, e.g., Cold Packs).
                        </li>
                    </ul>
                </div>
            </div>
        </div>
    );
};
