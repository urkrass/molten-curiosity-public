import React, { useState, useMemo, useEffect, useRef } from 'react';
import { AlertTriangle, Info, ArrowRight, Activity, Thermometer, ShieldAlert, Siren, Play, RotateCcw, Pause, BookOpen, X } from 'lucide-react';
import clsx from 'clsx';
import { SpillSimulation3D } from './SpillSimulation3D';
import { createInitialSimulationState, stepSimulation } from './flammabilityPhysics';

// Constants for Physics Calculation
const ROOM_SIZES = [
    { id: 'hood', label: 'Fume Hood', volume: 2 }, // m3
    { id: 'cabinet', label: 'Safety Cabinet', volume: 5 },
    { id: 'pantry', label: 'Storeroom', volume: 20 },
    { id: 'lab', label: 'Standard Lab', volume: 60 },
    { id: 'warehouse', label: 'Warehouse', volume: 500 },
];

const CHEMICALS = [
    { id: 'acetone', name: 'Acetone', lfl: 2.5, ufl: 12.8, mw: 58.08, density: 0.79, vaporDensity: 2.0, expansion: 300 }, // vaporDensity > 1 = Sinks
    { id: 'ethanol', name: 'Ethanol', lfl: 3.3, ufl: 19.0, mw: 46.07, density: 0.79, vaporDensity: 1.6, expansion: 400 },
    { id: 'toluene', name: 'Toluene', lfl: 1.1, ufl: 7.1, mw: 92.14, density: 0.87, vaporDensity: 3.1, expansion: 230 },
    { id: 'hydrogen', name: 'Hydrogen (Gas Leak)', lfl: 4.0, ufl: 75.0, type: 'gas', vaporDensity: 0.07, expansion: 1 },
];

// --- Reference Data ---
const SOLVENT_DATA = [
    { name: "Acetone", formula: "C3H6O", lel: "2.5%", uel: "12.8%", flash: "-20°C" },
    { name: "Benzene", formula: "C6H6", lel: "1.2%", uel: "7.8%", flash: "-11°C" },
    { name: "Diethyl Ether", formula: "(C2H5)2O", lel: "1.9%", uel: "36.0%", flash: "-45°C" },
    { name: "Ethanol", formula: "C2H5OH", lel: "3.3%", uel: "19.0%", flash: "13°C" },
    { name: "Hydrogen", formula: "H2", lel: "4.0%", uel: "75.0%", flash: "Gas" },
    { name: "Methanol", formula: "CH3OH", lel: "6.0%", uel: "36.0%", flash: "11°C" },
    { name: "Toluene", formula: "C7H8", lel: "1.1%", uel: "7.1%", flash: "4°C" },
    { name: "Xylene", formula: "C8H10", lel: "1.1%", uel: "7.0%", flash: "27°C" },
];

export const FlammabilityLimitsDemo = () => {
    // Inputs
    const [chemId, setChemId] = useState('acetone');
    const [sliderVolume, setSliderVolume] = useState(50);
    const [spillAmount, setSpillAmount] = useState(0);
    const [sourceMode, setSourceMode] = useState('pulse');
    const [ach, setAch] = useState(0);
    const [roomId, setRoomId] = useState('pantry');
    const [showReference, setShowReference] = useState(false); // Modal State

    // Simulation State
    const [isSimulating, setIsSimulating] = useState(false);
    const [simState, setSimState] = useState(() => createInitialSimulationState({ chemical: CHEMICALS[0], sourceAmount: 0, sourceMode: 'pulse' }));
    const frameRef = useRef(null);
    const lastTimestampRef = useRef(0);

    // Derived Physics
    const chemical = CHEMICALS.find(c => c.id === chemId);
    const room = ROOM_SIZES.find(r => r.id === roomId);

    useEffect(() => {
        if (!isSimulating) {
            return () => { };
        }

        const tick = (timestamp) => {
            const previous = lastTimestampRef.current || timestamp;
            const dtSec = Math.min((timestamp - previous) / 1000, 0.1);
            lastTimestampRef.current = timestamp;

            setSimState(prev => stepSimulation({
                state: prev,
                dtSec,
                chemical,
                room,
                sourceAmount: spillAmount,
                sourceMode,
                ach,
            }));

            frameRef.current = requestAnimationFrame(tick);
        };

        frameRef.current = requestAnimationFrame(tick);
        return () => {
            if (frameRef.current) {
                cancelAnimationFrame(frameRef.current);
            }
            frameRef.current = null;
            lastTimestampRef.current = 0;
        };
    }, [isSimulating, chemical, room, spillAmount, sourceMode, ach]);

    const resetScenario = ({ nextChemical = chemical, nextAmount = spillAmount, nextSourceMode = sourceMode } = {}) => {
        setIsSimulating(false);
        setSimState(createInitialSimulationState({ chemical: nextChemical, sourceAmount: nextAmount, sourceMode: nextSourceMode }));
    };

    const handleReset = () => {
        resetScenario();
    };

    const startScenario = (amount) => {
        setSpillAmount(amount);
        setSimState(createInitialSimulationState({ chemical, sourceAmount: amount, sourceMode }));
        setIsSimulating(true);
    };

    const handleToggle = () => {
        if (!isSimulating && spillAmount <= 0) {
            startScenario(sliderVolume);
            return;
        }

        setIsSimulating(!isSimulating);
    };

    const calculations = useMemo(() => {
        const metrics = simState.metrics || {
            concPct: 0,
            rawConcPct: 0,
            lelPct: 0,
            measuredLelPct: 0,
            uelPct: 0,
            o2Pct: 20.9,
            ppm: 0,
        };

        const progress = sourceMode === 'continuous'
            ? Math.min(100, (metrics.concPct / Math.max(chemical.lfl, 0.1)) * 40)
            : simState.potentialVaporLiters > 0
                ? Math.min(100, (simState.emittedVaporLiters / simState.potentialVaporLiters) * 100)
                : 0;

        return {
            conc: metrics.concPct,
            rawConc: metrics.rawConcPct,
            lel: metrics.measuredLelPct,
            lelRaw: metrics.lelPct,
            uel: metrics.uelPct,
            o2: metrics.o2Pct,
            ppm: metrics.ppm,
            vaporVol: simState.potentialVaporLiters,
            emittedVol: simState.emittedVaporLiters,
            progress,
            elapsedSec: simState.elapsedSec,
        };
    }, [simState, sourceMode, chemical]);

    useEffect(() => {
        if (!isSimulating || sourceMode !== 'pulse') {
            return;
        }

        if (simState.sourceRemainingLiters <= 0.001 && simState.airborneVaporLiters <= 0.001) {
            setIsSimulating(false);
        }
    }, [isSimulating, sourceMode, simState]);

    const { lel, o2, uel, progress } = calculations;

    // Safety Status Logic
    const status = useMemo(() => {
        switch (simState.detectorZone) {
            case 'flammable':
                return { level: 'CRITICAL', color: 'bg-red-600', text: 'text-red-600', alert: 'FLAMMABLE RANGE', action: 'ELIMINATE IGNITION SOURCES. EVACUATE.' };
            case 'rich':
                return { level: 'RICH', color: 'bg-slate-700', text: 'text-slate-700', alert: 'ABOVE UEL (RICH MIX)', action: 'VENTILATE BEFORE RE-ENTRY OR IGNITION.' };
            case 'danger':
                return { level: 'DANGER', color: 'bg-red-500', text: 'text-red-500', alert: 'DANGER: >20% LEL', action: 'STOP WORK. EVACUATE.' };
            case 'warning':
                return { level: 'WARNING', color: 'bg-amber-500', text: 'text-amber-500', alert: 'WARNING: >10% LEL', action: 'VENTILATE. NO HOT WORK.' };
            default:
                return { level: 'SAFE', color: 'bg-emerald-500', text: 'text-emerald-500', alert: 'NORMAL', action: 'Continue Monitoring' };
        }
    }, [simState.detectorZone]);

    return (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 h-full relative">

            {/* REFERENCE MODAL */}
            {showReference && (
                <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm animate-in fade-in">
                    <div className="bg-white rounded-2xl shadow-2xl w-full max-w-2xl animate-in zoom-in-95">
                        <div className="p-4 border-b border-gray-100 flex justify-between items-center bg-gray-50 rounded-t-2xl">
                            <h3 className="text-xl font-bold text-gray-800 flex items-center gap-2">
                                <Thermometer size={20} className="text-indigo-600" />
                                Common Lab Solvents Data
                            </h3>
                            <button onClick={() => setShowReference(false)} className="p-2 hover:bg-gray-200 rounded-full transition-colors">
                                <span className="sr-only">Close</span>
                                <X size={20} />
                            </button>
                        </div>
                        <div className="p-0">
                            <table className="w-full text-sm text-left">
                                <thead className="text-xs text-gray-500 uppercase bg-gray-50 border-b border-gray-100">
                                    <tr>
                                        <th className="px-6 py-3">Chemical</th>
                                        <th className="px-6 py-3">Formula</th>

                                        <th className="px-6 py-3 group relative cursor-help">
                                            <span className="border-b border-dotted border-gray-400">LEL</span>
                                            <div className="absolute top-full left-1/2 -translate-x-1/2 mt-2 w-48 p-2 bg-gray-900 text-white text-xs rounded shadow-lg hidden group-hover:block z-[60] normal-case font-normal pointer-events-none">
                                                <strong>Lower Explosive Limit</strong><br />
                                                Below this concentration, the mixture is too lean to burn.
                                                <div className="absolute bottom-full left-1/2 -translate-x-1/2 border-8 border-transparent border-b-gray-900"></div>
                                            </div>
                                        </th>

                                        <th className="px-6 py-3 group relative cursor-help">
                                            <span className="border-b border-dotted border-gray-400">UEL</span>
                                            <div className="absolute top-full left-1/2 -translate-x-1/2 mt-2 w-48 p-2 bg-gray-900 text-white text-xs rounded shadow-lg hidden group-hover:block z-[60] normal-case font-normal pointer-events-none">
                                                <strong>Upper Explosive Limit</strong><br />
                                                Above this concentration, the mixture is too rich to burn.
                                                <div className="absolute bottom-full left-1/2 -translate-x-1/2 border-8 border-transparent border-b-gray-900"></div>
                                            </div>
                                        </th>

                                        <th className="px-6 py-3 group relative cursor-help">
                                            <span className="border-b border-dotted border-gray-400">Flash Point</span>
                                            <div className="absolute top-full left-1/2 -translate-x-1/2 mt-2 w-48 p-2 bg-gray-900 text-white text-xs rounded shadow-lg hidden group-hover:block z-[60] normal-case font-normal pointer-events-none">
                                                <strong>Flash Point</strong><br />
                                                Lowest temperature at which the chemical releases enough vapor to ignite.
                                                <div className="absolute bottom-full left-1/2 -translate-x-1/2 border-8 border-transparent border-b-gray-900"></div>
                                            </div>
                                        </th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-gray-100">
                                    {SOLVENT_DATA.map((s, i) => (
                                        <tr key={i} className="hover:bg-indigo-50/50 transition-colors">
                                            <td className="px-6 py-3 font-bold text-gray-900">{s.name}</td>
                                            <td className="px-6 py-3 font-mono text-gray-500">{s.formula}</td>
                                            <td className="px-6 py-3 font-bold text-indigo-600">{s.lel}</td>
                                            <td className="px-6 py-3 text-gray-600">{s.uel}</td>
                                            <td className="px-6 py-3 text-gray-600">{s.flash}</td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>
                        <div className="p-4 bg-gray-50 text-xs text-gray-400 text-center border-t border-gray-100 rounded-b-2xl">
                            * Values are approximate. Always verify with specific MSDS/SDS.
                        </div>
                    </div>
                </div>
            )}

            {/* LEFT: Scenario Configurator */}
            <div className="lg:col-span-4 flex flex-col gap-6">
                <div className="card p-6 bg-white border-t-4 border-indigo-500 shadow-sm z-10 relative">
                    <h3 className="text-gray-900 font-bold flex items-center gap-2 mb-4">
                        <Activity size={20} className="text-indigo-500" />
                        Hazard Scenario
                    </h3>

                    <div className="space-y-6">
                        {/* Chemical Select */}
                        <label className="block">
                            <span className="text-xs font-bold text-gray-500 uppercase tracking-wider">Compound</span>
                            <select
                                value={chemId}
                                onChange={(e) => {
                                    const nextChem = CHEMICALS.find(c => c.id === e.target.value) || chemical;
                                    setChemId(e.target.value);
                                    setSpillAmount(0);
                                    resetScenario({ nextChemical: nextChem, nextAmount: 0 });
                                }}
                                className="mt-1 w-full p-2 bg-gray-50 border border-gray-200 rounded-lg font-medium text-gray-900 focus:ring-2 focus:ring-indigo-500 outline-none"
                            >
                                {CHEMICALS.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
                            </select>
                        </label>

                        {/* Room Select */}
                        <label className="block">
                            <div className="flex justify-between items-baseline mb-1">
                                <span className="text-xs font-bold text-gray-500 uppercase tracking-wider">Environment</span>
                                <span className="text-xs text-indigo-600 font-mono">{room.volume} m³</span>
                            </div>
                            <div className="grid grid-cols-2 gap-2">
                                {ROOM_SIZES.map(r => (
                                    <button
                                        key={r.id}
                                        onClick={() => {
                                            setRoomId(r.id);
                                            resetScenario();
                                        }}
                                        className={clsx(
                                            "px-3 py-2 text-sm rounded-md border text-left transition-all",
                                            roomId === r.id
                                                ? "bg-indigo-50 border-indigo-500 text-indigo-700 shadow-sm ring-1 ring-indigo-500"
                                                : "bg-white border-gray-200 text-gray-600 hover:border-gray-300"
                                        )}
                                    >
                                        {r.label}
                                    </button>
                                ))}
                            </div>
                        </label>

                        <div className="space-y-3">
                            <div>
                                <span className="text-xs font-bold text-gray-500 uppercase tracking-wider block mb-1">Release Model</span>
                                <div className="grid grid-cols-2 gap-2">
                                    {[
                                        { id: 'pulse', label: chemical.type === 'gas' ? 'Burst Leak' : 'One-time Spill' },
                                        { id: 'continuous', label: 'Continuous Leak' },
                                    ].map(mode => (
                                        <button
                                            key={mode.id}
                                            onClick={() => {
                                                setSourceMode(mode.id);
                                                resetScenario({ nextSourceMode: mode.id });
                                            }}
                                            className={clsx(
                                                'px-3 py-2 text-sm rounded-md border text-left transition-all',
                                                sourceMode === mode.id
                                                    ? 'bg-indigo-50 border-indigo-500 text-indigo-700 shadow-sm ring-1 ring-indigo-500'
                                                    : 'bg-white border-gray-200 text-gray-600 hover:border-gray-300'
                                            )}
                                        >
                                            {mode.label}
                                        </button>
                                    ))}
                                </div>
                            </div>

                            <label className="block">
                                <div className="flex justify-between items-baseline mb-2">
                                    <span className="text-xs font-bold text-gray-500 uppercase tracking-wider">Ventilation</span>
                                    <span className="text-xs text-indigo-600 font-mono">{ach.toFixed(1)} ACH</span>
                                </div>
                                <input
                                    type="range"
                                    min="0"
                                    max="12"
                                    step="0.5"
                                    value={ach}
                                    onChange={(e) => setAch(Number(e.target.value))}
                                    className="w-full h-2 rounded-lg appearance-none cursor-pointer bg-gray-200 accent-indigo-600"
                                />
                                <div className="flex justify-between text-[10px] text-gray-400 font-mono mt-1 uppercase">
                                    <span>Static Air</span>
                                    <span>High Exhaust</span>
                                </div>
                            </label>
                        </div>

                        {/* Amount Slider */}
                        <label className="block">
                            <div className="flex justify-between items-end mb-2">
                                <div>
                                    <span className="text-xs font-bold text-gray-500 uppercase tracking-wider block mb-1">
                                        {chemical.type === 'gas' ? 'Release Volume' : 'Spill Volume'}
                                    </span>
                                    <span className="text-2xl font-black text-gray-900 font-mono">
                                        {sliderVolume} <span className="text-sm text-gray-400">{chemical.type === 'gas' ? 'L' : 'mL'}</span>
                                    </span>
                                </div>
                                <button
                                    onClick={() => {
                                        startScenario(sliderVolume);
                                    }}
                                    className="px-4 py-1.5 bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold uppercase tracking-wider rounded-md shadow-sm transition-all active:scale-95 flex items-center gap-2"
                                >
                                    {sourceMode === 'continuous' ? 'Start Leak' : chemical.type === 'gas' ? 'Release Gas' : 'Spill'}
                                    <ArrowRight size={12} />
                                </button>
                            </div>
                            <input
                                type="range"
                                min="10"
                                max="1000"
                                step="10"
                                value={sliderVolume}
                                onChange={(e) => setSliderVolume(Number(e.target.value))}
                                className={clsx("w-full h-2 rounded-lg appearance-none cursor-pointer bg-gray-200 accent-indigo-600")}
                            />
                            <div className="flex justify-between text-[10px] text-gray-400 font-mono mt-1 uppercase">
                                <span>Minor Leak</span>
                                <span>Rupture</span>
                            </div>
                        </label>

                        {/* Simulation Controls */}
                        <div className="pt-4 border-t border-gray-100 flex gap-2">
                            <button
                                onClick={handleToggle}
                                className={clsx(
                                    "flex-1 py-3 rounded-lg font-bold flex items-center justify-center gap-2 text-white transition-all shadow-md active:scale-95",
                                    isSimulating ? "bg-amber-500 hover:bg-amber-600" : "bg-indigo-600 hover:bg-indigo-700"
                                )}
                            >
                                {isSimulating ? 'Pause' : progress > 0 ? 'Resume' : 'Start Simulation'}
                                {isSimulating ? <Pause size={18} /> : <Play size={18} />}
                            </button>
                            <button
                                onClick={handleReset}
                                className="p-3 rounded-lg bg-gray-100 text-gray-600 hover:bg-gray-200 transition-colors"
                            >
                                <RotateCcw size={20} />
                            </button>
                        </div>
                    </div>
                </div>

                {/* Physics Stats (Debug/Edu) */}
                <div className="p-4 bg-slate-50 rounded-xl border border-slate-100 text-xs text-slate-500 space-y-1 font-mono">
                    <div className="flex justify-between">
                        <span>Potential Vapor:</span>
                        <span>{calculations.vaporVol.toFixed(1)} L</span>
                    </div>
                    <div className="flex justify-between">
                        <span>Emitted:</span>
                        <span>{calculations.emittedVol.toFixed(1)} L</span>
                    </div>
                    <div className="flex justify-between">
                        <span>Measured %LEL:</span>
                        <span>{calculations.lel.toFixed(1)}%</span>
                    </div>
                    <div className="flex justify-between">
                        <span>Raw %LEL:</span>
                        <span>{calculations.lelRaw.toFixed(1)}%</span>
                    </div>
                    <div className="flex justify-between">
                        <span>LFL Threshold:</span>
                        <span>{chemical.lfl}% ({(chemical.lfl * 10000).toFixed(0)} ppm)</span>
                    </div>
                    <div className="flex justify-between">
                        <span>UEL Threshold:</span>
                        <span>{chemical.ufl}% ({(chemical.ufl * 10000).toFixed(0)} ppm)</span>
                    </div>
                    <div className="flex justify-between">
                        <span>Ventilation:</span>
                        <span>{ach.toFixed(1)} ACH</span>
                    </div>
                </div>
            </div>

            {/* RIGHT: Virtual Detector & 3D Scene */}
            <div className="lg:col-span-8 flex flex-col items-center justify-center p-0 bg-slate-900 rounded-2xl border-2 border-slate-800 relative overflow-hidden h-[600px] lg:h-auto">

                {/* 3D Simulation Layer (Background) */}
                <div className="absolute inset-0 z-0 select-none pointer-events-auto">
                    <SpillSimulation3D
                        chemical={chemical}
                        spillAmount={spillAmount}
                        evaporationProgress={progress}
                        concentrationPct={calculations.conc}
                        ventilationAch={ach}
                        releaseActive={spillAmount > 0}
                        roomId={roomId}
                    />
                </div>

                {/* Overlay Gradient for readability of bottom card - reduced height */}
                <div className="absolute inset-x-0 bottom-0 h-1/3 bg-gradient-to-t from-slate-900/90 to-transparent pointer-events-none z-0"></div>

                {/* DETECTOR DEVICE (Corner HUD) */}
                <div className="absolute top-4 right-4 w-[260px] bg-zinc-800/90 rounded-2xl shadow-2xl p-4 border border-zinc-700 z-10 backdrop-blur-md transform transition-all hover:scale-105 hover:bg-zinc-800">

                    {/* Device Header */}
                    <div className="flex justify-between items-center mb-3">
                        <div className="flex items-center gap-2">
                            <div className={clsx("w-2 h-2 rounded-full animate-pulse", isSimulating ? "bg-green-500" : "bg-zinc-500")}></div>
                            <span className="text-zinc-400 font-bold text-[10px] tracking-widest">HAZGUARD</span>
                        </div>
                        <div className="text-zinc-500 text-[8px]">SER-8921</div>
                    </div>

                    {/* MAIN DISPLAY */}
                    <div className="bg-[#9ea792] p-3 rounded-lg shadow-inner font-mono relative mb-3 border-b-2 border-r-2 border-[#88917d]">
                        <div className="absolute inset-0 opacity-10 bg-[linear-gradient(45deg,transparent_25%,#000_25%,#000_50%,transparent_50%,transparent_75%,#000_75%,#000_100%)] bg-[length:4px_4px]"></div>

                        <div className="grid grid-cols-2 gap-y-2 relative z-10">
                            {/* % LEL */}
                            <div className="col-span-2 text-center border-b border-black/10 pb-2">
                                <div className="text-[9px] font-bold text-black/60 mb-0.5">LEL %</div>
                                <div className={clsx(
                                    "text-3xl font-black tracking-tighter transition-colors duration-200",
                                    lel > 100 ? "text-red-900" : "text-black/80"
                                )}>
                                    {lel > 100 ? 'OL' : lel.toFixed(0)} <span className="text-sm">%</span>
                                </div>
                            </div>

                            {/* Oxygen */}
                            <div className="text-center border-r border-black/10">
                                <div className="text-[8px] font-bold text-black/60 mb-0.5">O2 %</div>
                                <div className={clsx("text-sm font-bold", o2 < 19.5 ? "text-red-900" : "text-black/80")}>
                                    {o2.toFixed(1)}
                                </div>
                            </div>

                            {/* PPM */}
                            <div className="text-center">
                                <div className="text-[8px] font-bold text-black/60 mb-0.5">PPM</div>
                                <div className="text-sm font-bold text-black/80">
                                    {calculations.ppm.toFixed(0)}
                                </div>
                            </div>

                            <div className="col-span-2 text-center border-t border-black/10 pt-2">
                                <div className="text-[8px] font-bold text-black/60 mb-0.5">UEL %</div>
                                <div className="text-sm font-bold text-black/80">{uel.toFixed(0)}%</div>
                            </div>
                        </div>
                    </div>

                    {/* ALARM BAR */}
                    <div className={clsx(
                        "w-full h-8 rounded text-[10px] flex items-center justify-center gap-2 font-black text-white tracking-widest transition-all duration-300",
                        status.color,
                        status.level !== 'SAFE' ? "animate-pulse shadow-[0_0_15px_rgba(239,68,68,0.6)]" : "shadow-sm"
                    )}>
                        {status.level !== 'SAFE' && <AlertTriangle className="animate-bounce" size={12} />}
                        {status.alert}
                    </div>
                </div>

                {/* Action Card - Stays at bottom */}
                {status.level !== 'SAFE' && (
                    <div className={clsx(
                        'absolute bottom-6 left-6 right-6 p-4 max-w-md bg-white/95 backdrop-blur shadow-xl border-l-8 rounded-r-lg animate-in slide-in-from-bottom-4 z-10 transition-all',
                        status.level === 'RICH' ? 'border-l-slate-600' : 'border-l-red-500'
                    )}>
                        <div className="flex justify-between items-start">
                            <div>
                                <h4 className={clsx('font-bold text-lg mb-1', status.level === 'RICH' ? 'text-slate-700' : 'text-red-700')}>REQUIRED ACTION</h4>
                                <ul className="text-sm font-medium text-gray-800 space-y-1">
                                    <li className="flex items-center gap-2">
                                        <ArrowRight size={14} /> {status.action}
                                    </li>
                                    {(lel > 10 || status.level === 'RICH') && <li>• Open all windows and doors</li>}
                                    {status.level !== 'RICH' && lel > 20 && <li>• DO NOT flip light switches (Spark Hazard)</li>}
                                    {status.level === 'RICH' && <li>• Rich mix can re-enter flammable range as it dilutes</li>}
                                </ul>
                            </div>
                            <Siren className={clsx('animate-ping opacity-75', status.level === 'RICH' ? 'text-slate-600' : 'text-red-500')} />
                        </div>
                    </div>
                )}
            </div>

            {/* INFO & ASSUMPTIONS ROW */}
            <div className="lg:col-span-12 mt-6 p-6 bg-white rounded-xl border border-gray-200 shadow-sm">
                <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
                    <div>
                        <h4 className="flex items-center gap-2 font-bold text-gray-900 text-lg">
                            <Info size={20} className="text-indigo-500" />
                            Simulation Parameters & Assumptions (Physics V2.0)
                        </h4>
                        <p className="text-sm text-gray-600 mt-1 max-w-3xl">
                            This simulation models <strong>Vapor Density Stratification</strong> and <strong>Flash Evaporation</strong>.
                            Assumptions: Standard Temperature (20°C), Pressure (1 atm), and adjustable educational ventilation (ACH slider).
                            Expansion factors and detector lag are approximated for rapid educational visualization.
                        </p>
                    </div>

                    <div className="flex flex-col sm:flex-row gap-3">
                        <button
                            onClick={() => setShowReference(true)}
                            className="px-6 py-3 bg-indigo-50 hover:bg-indigo-100 text-indigo-700 border border-indigo-200 font-bold rounded-lg flex items-center gap-2 transition-colors whitespace-nowrap"
                        >
                            <BookOpen size={18} />
                            Chemical Data
                        </button>
                        <button
                            onClick={() => window.location.href = '/emergency'}
                            className="px-6 py-3 bg-red-50 hover:bg-red-100 text-red-700 border border-red-200 font-bold rounded-lg flex items-center gap-2 transition-colors whitespace-nowrap"
                        >
                            <ShieldAlert size={18} />
                            Open Emergency Hub
                        </button>
                    </div>
                </div>

                <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mt-6 pt-6 border-t border-gray-100">
                    <div className="text-xs">
                        <span className="font-bold text-gray-900 block mb-1">Heavy Vapors (Sink)</span>
                        <span className="text-gray-500">Acetone (2.0), Toluene (3.1)</span>
                    </div>
                    <div className="text-xs">
                        <span className="font-bold text-gray-900 block mb-1">Light Vapors (Rise)</span>
                        <span className="text-gray-500">Hydrogen (0.07)</span>
                    </div>
                    <div className="text-xs">
                        <span className="font-bold text-gray-900 block mb-1">Expansion Ratio</span>
                        <span className="text-gray-500">Liquid to Vapor (approx 1:300+)</span>
                    </div>
                    <div className="text-xs">
                        <span className="font-bold text-gray-900 block mb-1">Safety Margins</span>
                        <span className="text-gray-500">LEL alarms set at 10% / 20%</span>
                    </div>
                </div>
            </div>

        </div>
    );
};
