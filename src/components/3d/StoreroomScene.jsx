import React, { useState, Suspense, useRef } from 'react';
import { Canvas, useFrame } from '@react-three/fiber';
import { Grid, ContactShadows, Sparkles, Circle } from '@react-three/drei';
import { Cabinet3D } from './Cabinet3D';
import { useLocationStateQuery } from '../../hooks/queries/useLocationStateQuery';
import { useLocationsQuery } from '../../hooks/queries/useLocationsQuery';
import { CameraRig } from './CameraRig';
import { useNavigate, useParams } from 'react-router-dom';

const SelectionEffect = ({ position }) => {
    const ringRef = useRef();
    useFrame((state, delta) => {
        if (ringRef.current) {
            ringRef.current.rotation.z += delta * 0.5;
        }
    });

    return (
        <group position={position}>
            {/* Filled Gradient Circle on Floor */}
            {/* Outer circle - gradient fade */}
            <Circle ref={ringRef} args={[1.8, 64]} rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.01, 0]}>
                <meshBasicMaterial color="#6366f1" transparent opacity={0.3} toneMapped={false} />
            </Circle>

            {/* Middle circle */}
            <Circle args={[1.2, 64]} rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.011, 0]}>
                <meshBasicMaterial color="#6366f1" transparent opacity={0.6} toneMapped={false} />
            </Circle>

            {/* Inner circle - bright center */}
            <Circle args={[0.6, 64]} rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.012, 0]}>
                <meshBasicMaterial color="#818cf8" transparent opacity={0.9} toneMapped={false} />
            </Circle>

            {/* Rising Sparkles */}
            <Sparkles
                count={25}
                scale={[2.5, 3, 2.5]}
                size={3}
                speed={0.4}
                opacity={0.4}
                color="#a5b4fc"
                position={[0, 1.5, 0]}
            />
        </group>
    );
};

export const StoreroomScene = ({ isEditMode, onLayoutUpdate }) => {
    const navigate = useNavigate();
    const { locationId } = useParams();
    const { data: locations = [] } = useLocationsQuery();
    const { data: locationStates = [] } = useLocationStateQuery();
    const [selectedId, setSelectedId] = useState(null);
    const [isNavCollapsed, setIsNavCollapsed] = useState(true);

    // Default to middle cabinet
    const [activeIndex, setActiveIndex] = useState(() => Math.floor((locations?.length || 0) / 2));

    // Calculate Layout Data
    const layoutData = React.useMemo(() => {
        if (!locations) return [];
        const spacing = 4.0;
        const totalWidth = locations.length * spacing;
        const startX = -((totalWidth - spacing) / 2);

        return locations.map((loc, i) => {
            // Deterministic shelf count
            const shelvesCount = loc.shelves || (3 + (loc.name.length % 3));
            const shelfHeight = 0.8;
            const cabinetHeight = (shelvesCount * shelfHeight) + 0.2;

            return {
                ...loc,
                x: startX + (i * spacing),
                index: i,
                cabinetHeight,
                dimensions: { width: 2.5, height: cabinetHeight, depth: 1.5 },
                shelvesCount
            };
        });
    }, [locations]);

    // Update active index if locations change heavily
    React.useEffect(() => {
        if (activeIndex >= layoutData.length && layoutData.length > 0) {
            setActiveIndex(layoutData.length - 1);
        }
    }, [layoutData.length]);

    React.useEffect(() => {
        if (!locationId || layoutData.length === 0) return;
        const targetIndex = layoutData.findIndex((loc) => String(loc.id) === String(locationId));
        if (targetIndex >= 0 && targetIndex !== activeIndex) {
            setActiveIndex(targetIndex);
            setSelectedId(layoutData[targetIndex].id);
        }
    }, [locationId, layoutData, activeIndex]);

    // Navigation Handler
    const handleNav = (direction) => {
        setActiveIndex(prev => {
            const next = prev + direction;
            if (next < 0) return 0;
            if (next >= layoutData.length) return layoutData.length - 1;
            return next;
        });
    };

    // Input Listeners
    React.useEffect(() => {
        const handleKeyDown = (e) => {
            if (e.key === 'ArrowLeft' || e.key === 'a') handleNav(-1);
            if (e.key === 'ArrowRight' || e.key === 'd') handleNav(1);
            if (e.key === 'Enter') {
                const activeLoc = layoutData[activeIndex];
                if (activeLoc) {
                    navigate(`/storeroom/${activeLoc.id}`);
                }
            }
        };

        const handleWheel = (e) => {
            // Simple threshold to prevent scroll momentum from skipping too many
            if (Math.abs(e.deltaY) > 20) {
                // e.preventDefault(); // Can't prevent default on passive listener unless non-passive
                if (e.deltaY > 0) handleNav(1);
                else handleNav(-1);
            }
        };

        window.addEventListener('keydown', handleKeyDown);
        // We attach wheel to window for now, but ideally it should be canvas only if we want to scroll page elsewhere
        // But since user asked for "scroll wheel to switch", we probably want it to feel global when hovering the component

        return () => {
            window.removeEventListener('keydown', handleKeyDown);
        };
    }, [layoutData, activeIndex, navigate]);

    const activeX = layoutData[activeIndex]?.x ?? 0;

    // Helper to check safety status
    const locationStateMap = React.useMemo(() => new Map(
        locationStates.map((state) => [state.locationId, state])
    ), [locationStates]);

    // Initial Z
    const initialZ = 12; // Closer default view

    return (
        <div className="w-full h-[600px] bg-gray-50 rounded-xl overflow-hidden border border-gray-200 shadow-inner relative group"
            onWheel={(e) => {
                // Capture wheel exclusively when hovering the component
                // e.stopPropagation(); // React synthetic event
                if (Math.abs(e.deltaY) > 30) {
                    handleNav(Math.sign(e.deltaY));
                }
            }}
        >
            <Canvas
                camera={{ position: [0, 2, initialZ], fov: 40 }}
                dpr={[1, 1.5]}
                gl={{ powerPreference: "high-performance", antialias: true, preserveDrawingBuffer: true }}
            >
                <ambientLight intensity={0.7} />
                <directionalLight position={[5, 10, 5]} intensity={1.2} />

                <Suspense fallback={null}>
                    <group position={[0, 0, 0]}>
                        {layoutData.map((data) => {
                            const state = locationStateMap.get(data.id);
                            const hasConflicts = state?.conflictCount > 0;
                            const color = hasConflicts ? '#fca5a5' : '#cbd5e1';
                            const isActive = activeIndex === data.index;

                            return (
                                <group key={data.id}>
                                    <Cabinet3D
                                        {...data}
                                        id={data.id}
                                        position={[data.x, data.cabinetHeight / 2, 0]}
                                        rotation={0}
                                        dimensions={data.dimensions}
                                        shelves={data.shelvesCount}
                                        color={color}
                                        safetyStatus={{ safe: !hasConflicts }}
                                        overlay={state}
                                        isEditMode={isEditMode}
                                        isSelected={isActive} // Highlight active
                                        onClick={() => {
                                            setActiveIndex(data.index);
                                            setSelectedId(data.id);
                                        }}
                                        onOpen={(id) => navigate(`/storeroom/${id}`)}
                                    />
                                    {/* Active Indicator on floor */}
                                    {/* Active Indicator on floor */}
                                    {isActive && <SelectionEffect position={[data.x, 0, 0]} />}
                                </group>
                            );
                        })}
                        <ContactShadows position={[0, 0, 0]} opacity={0.4} scale={40} blur={2} far={4.5} />
                    </group>

                    {/* Clean Finite Grid - Wide but limited depth */}
                    <Grid
                        args={[100, 10]}
                        cellSize={1}
                        cellThickness={0.5}
                        cellColor="#e2e8f0"
                        sectionSize={5}
                        sectionThickness={1}
                        sectionColor="#4f46e5"
                        fadeDistance={50}
                        fadeStrength={1}
                        position={[0, 0, 0]}
                    />
                </Suspense>

                {/* Camera Rig with Target X */}
                <CameraRig
                    targetX={activeX}
                    minZ={8}
                    maxZ={25}
                    cameraY={2.5}
                />
            </Canvas>

            {isEditMode && (
                <div className="absolute top-4 left-4 bg-white/90 p-3 rounded-lg shadow-sm border border-gray-200 text-xs max-w-xs backdrop-blur-sm z-10">
                    <p className="font-bold text-indigo-600 mb-1">Editor Mode Active</p>
                    <p>Click a cabinet to select. Drag arrows to move.</p>
                </div>
            )}

            {/* Navigation Instructions */}
            <div
                className={`absolute top-4 right-4 bg-white/90 rounded-xl shadow-lg border border-gray-100 backdrop-blur-sm z-10 select-none transition-all duration-500 ease-[cubic-bezier(0.4,0,0.2,1)] overflow-hidden ${isNavCollapsed ? 'w-40 p-3 h-12' : 'w-80 p-4 h-auto'}`}
            >
                <div
                    className="flex items-center justify-between gap-4 cursor-pointer"
                    onClick={() => setIsNavCollapsed(!isNavCollapsed)}
                >
                    <h4 className="font-bold text-gray-800 text-sm flex items-center gap-2 m-0 whitespace-nowrap">
                        <span className="text-base">🧭</span> Controls
                    </h4>
                    <button
                        className={`text-gray-400 hover:text-indigo-600 transition-transform duration-500 ${isNavCollapsed ? 'rotate-0' : 'rotate-180'}`}
                    >
                        {isNavCollapsed ? '+' : '−'}
                    </button>
                </div>

                <div className={`transition-all duration-700 ease-in-out overflow-hidden ${isNavCollapsed ? 'max-h-0 opacity-0' : 'max-h-96 opacity-100 delay-100'}`}>
                    <div className="mt-4 pt-1">
                        <div className="space-y-1.5 text-gray-600 text-xs">
                            <div className="flex items-center justify-between gap-4">
                                <span>Switch Cabinet</span>
                                <div className="flex gap-1">
                                    <kbd className="px-1.5 py-0.5 bg-white border border-gray-200 rounded font-mono shadow-sm text-[10px]">←</kbd>
                                    <kbd className="px-1.5 py-0.5 bg-white border border-gray-200 rounded font-mono shadow-sm text-[10px]">→</kbd>
                                </div>
                            </div>
                            <div className="flex items-center justify-between gap-4">
                                <span>Carousel</span>
                                <div className="flex items-center gap-1">
                                    <span className="text-sm">🖱️</span>
                                    <span>Scroll Wheel</span>
                                </div>
                            </div>
                            <div className="flex items-center justify-between gap-4">
                                <span>Open Cabinet</span>
                                <div className="flex gap-1">
                                    <kbd className="px-1.5 py-0.5 bg-white border border-gray-200 rounded font-mono shadow-sm text-[10px]">Enter</kbd>
                                </div>
                            </div>
                        </div>
                        <div className="mt-3 pt-2 border-t border-gray-100">
                            <div className="text-xs text-indigo-600 font-bold mb-1">
                                Active: {layoutData[activeIndex]?.label || 'Loading...'}
                            </div>
                            <p className="text-[10px] text-gray-500 leading-tight">
                                Use controls to cycle through storeroom cabinets.
                            </p>
                        </div>
                    </div>
                </div>
            </div>
        </div>
    );
};
