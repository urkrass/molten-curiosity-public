import React, { useEffect, useRef, useState } from 'react';
import { Canvas } from '@react-three/fiber';
import * as THREE from 'three';
import LabEditorScene from './LabEditorScene';
import InstructionsPanel from './InstructionsPanel';
import useLabStore from '../../stores/useLabStore';
import { useInventory } from '../../context/InventoryContext';
import { useAuth } from '../../context/AuthContext';
import { labLayoutsRepo } from '../../lib/repositories/labLayoutsRepo';
import clsx from 'clsx';
import { useQuery } from '@tanstack/react-query';
import { limsRepo } from '../../lib/repositories/limsRepo';

/**
 * Equipment Selection Sidebar - UI for selecting equipment to place
 */
function EquipmentSidebar({ isReadOnly }) {
    const { activePlacementType, setActivePlacementType, clearAll } = useLabStore();

    useEffect(() => {
        const handleKeyDown = (event) => {
            if (event.key === 'Escape') {
                setActivePlacementType(null);
            }
        };

        window.addEventListener('keydown', handleKeyDown);
        return () => window.removeEventListener('keydown', handleKeyDown);
    }, [setActivePlacementType]);

    useEffect(() => {
        if (isReadOnly && activePlacementType) {
            setActivePlacementType(null);
        }
    }, [isReadOnly, activePlacementType, setActivePlacementType]);

    const equipmentTypes = [
        { id: 'floorTile', name: 'Tile', color: '#94a3b8', icon: '⬜' },
        { id: 'bench', name: 'Bench', color: '#22c55e', icon: '🧪' },
        { id: 'fumeHood', name: 'Hood', color: '#ef4444', icon: '🏭' },
        { id: 'sink', name: 'Sink', color: '#38bdf8', icon: '🚰' },
        { id: 'cabinet', name: 'Cabinet', color: '#f59e0b', icon: '🗄️' },
        { id: 'shelf', name: 'Shelf', color: '#8b5cf6', icon: '🧺' },
        { id: 'wall', name: 'Wall', color: '#a8a29e', icon: '🧱' },
    ];

    return (
        <div className="absolute top-4 left-4 z-10 w-44">
            <div className="bg-white/90 backdrop-blur-md rounded-2xl shadow-2xl px-3 py-3">
                {/* Header */}
                <div className="flex items-center gap-2 mb-3">
                    <div className="h-9 w-9 rounded-2xl bg-gradient-to-br from-blue-100 via-white to-blue-50 shadow-inner flex items-center justify-center text-base">
                        🧬
                    </div>
                    <div>
                        <h2 className="text-base font-bold text-gray-800 leading-tight">Lab Editor</h2>
                        <p className="text-[9px] uppercase tracking-[0.3em] text-gray-500">Props</p>
                    </div>
                </div>

                {/* Equipment Selection */}
                <div className="grid grid-cols-1 gap-2">
                    {equipmentTypes.map((equipment) => {
                        const isActive = activePlacementType === equipment.id;

                        return (
                            <button
                                key={equipment.id}
                                onClick={() => setActivePlacementType(equipment.id)}
                                disabled={isReadOnly}
                                className={`relative overflow-hidden rounded-2xl border transition-all duration-200 text-left ${isActive
                                    ? 'border-blue-400 ring-2 ring-blue-200 shadow-lg'
                                    : 'border-white/70 hover:border-gray-200 shadow-md'
                                    }`}
                                style={{
                                    background: `linear-gradient(140deg, ${equipment.color}40, #ffffff 55%)`,
                                }}
                            >
                                <div className="flex items-center gap-2 px-2 py-2">
                                    <div
                                        className="h-8 w-8 rounded-xl flex items-center justify-center text-sm shadow-inner"
                                        style={{
                                            background: `linear-gradient(150deg, ${equipment.color}80, #ffffff)`
                                        }}
                                    >
                                        {equipment.icon}
                                    </div>
                                    <div className="text-[11px] font-semibold text-gray-800">
                                        {equipment.name}
                                    </div>
                                </div>
                                {isActive && (
                                    <div className="absolute inset-y-0 right-0 w-1 bg-gradient-to-b from-blue-400 via-sky-400 to-blue-500" />
                                )}
                            </button>
                        );
                    })}
                </div>

                {/* Action Buttons */}
                <div className="space-y-2 pt-3 border-t border-gray-200">
                    <button
                        onClick={() => setActivePlacementType(null)}
                        disabled={!activePlacementType}
                        className="w-full rounded-xl px-3 py-2 text-[11px] font-semibold bg-gray-200 text-gray-700 hover:bg-gray-300 disabled:opacity-50 disabled:cursor-not-allowed transition-all"
                    >
                        Clear Selection
                    </button>
                    <button
                        onClick={clearAll}
                        disabled={isReadOnly}
                        className="w-full rounded-xl px-3 py-2 text-[11px] font-semibold bg-red-100 text-red-700 hover:bg-red-200 transition-all"
                    >
                        Reset Lab
                    </button>
                </div>

                {/* Active Status Indicator */}
                {activePlacementType && (
                    <div className="mt-3 rounded-xl border border-blue-100 bg-blue-50/70 px-3 py-2 text-[10px] font-semibold text-blue-800">
                        {activePlacementType === 'floorTile'
                            ? 'Drag across tiles to paint a floor.'
                            : activePlacementType === 'wall'
                                ? 'Drag along floor tiles to build walls.'
                                : 'Click a tile to place the prop.'}
                    </div>
                )}
                {isReadOnly && (
                    <div className="mt-3 rounded-xl border border-amber-100 bg-amber-50 px-3 py-2 text-[10px] font-semibold text-amber-700">
                        Read-only mode: layout changes disabled.
                    </div>
                )}
            </div>
        </div>
    );
}

function LayoutStatusPanel({ status, lastSavedAt, isReadOnly }) {
    const label = status === 'saving'
        ? 'Saving layout...'
        : status === 'error'
            ? 'Save failed'
            : status === 'loaded'
                ? 'Layout loaded'
                : status === 'saved'
                    ? 'Saved'
                    : 'Ready';

    return (
        <div className="absolute bottom-4 right-4 z-10 w-56">
            <div className="bg-white/90 backdrop-blur-md rounded-xl shadow-lg px-4 py-3 border border-gray-200 text-xs text-gray-600">
                <div className="flex items-center justify-between">
                    <span className={clsx('font-semibold', status === 'error' && 'text-red-600')}>{label}</span>
                    {isReadOnly && <span className="badge badge-warning text-[10px]">Read-only</span>}
                </div>
                {lastSavedAt && (
                    <div className="text-[10px] text-gray-400 mt-1">
                        Last saved {new Date(lastSavedAt).toLocaleTimeString()}
                    </div>
                )}
            </div>
        </div>
    );
}

function LimsStatusPanel({ snapshot }) {
    const lastSync = snapshot?.synced_at ? new Date(snapshot.synced_at).toLocaleString() : null;
    const source = snapshot?.source || 'LIMS';

    return (
        <div className="absolute bottom-4 right-64 z-10 w-56">
            <div className="bg-white/90 backdrop-blur-md rounded-xl shadow-lg px-4 py-3 border border-gray-200 text-xs text-gray-600">
                <div className="text-[10px] uppercase tracking-wide text-gray-400">LIMS</div>
                <div className="font-semibold text-gray-800 mt-1">{source}</div>
                <div className="text-[10px] text-gray-500 mt-1">
                    {lastSync ? `Last sync ${lastSync}` : 'No snapshot available'}
                </div>
            </div>
        </div>
    );
}

function MappingPanel({ isReadOnly }) {
    const { locations } = useInventory();
    const { selectedItemId, placedItems, updateItemLocation } = useLabStore();

    const selectedItem = placedItems.find((item) => item.id === selectedItemId);
    const mappableTypes = ['cabinet', 'shelf'];

    if (!selectedItem || !mappableTypes.includes(selectedItem.type)) {
        return null;
    }

    const selectedLocation = locations.find((loc) => loc.id === selectedItem.locationId);

    return (
        <div className="absolute bottom-4 left-4 z-10 w-64">
            <div className="bg-white/90 backdrop-blur-md rounded-xl shadow-lg px-4 py-4 border border-gray-200">
                <div className="text-xs font-bold text-gray-500 uppercase tracking-widest mb-2">Location Mapping</div>
                <div className="text-sm font-semibold text-gray-900 mb-2">{selectedItem.type === 'cabinet' ? 'Cabinet' : 'Shelf'} Mapping</div>
                <select
                    className="input"
                    value={selectedItem.locationId || ''}
                    onChange={(event) => updateItemLocation(selectedItem.id, event.target.value)}
                    disabled={isReadOnly}
                >
                    <option value="">Unmapped</option>
                    {locations.map((loc) => (
                        <option key={loc.id} value={loc.id}>{loc.name}</option>
                    ))}
                </select>
                {selectedLocation && (
                    <div className="mt-2 text-[11px] text-gray-500">Linked to {selectedLocation.name}</div>
                )}
            </div>
        </div>
    );
}

/**
 * Lab Editor - Main component with Diorama-style 3D rendering
 */
export default function LabEditor() {
    const { user, hasRole } = useAuth();
    const { setLayout, placedItems, walls } = useLabStore();
    const [layoutStatus, setLayoutStatus] = useState('idle');
    const [lastSavedAt, setLastSavedAt] = useState(null);
    const loadRef = useRef(false);
    const debounceRef = useRef(null);
    const canEdit = hasRole(['master_admin', 'admin', 'lab_tech']);
    const isReadOnly = !canEdit;
    const { data: limsSnapshot } = useQuery({
        queryKey: ['lims_snapshot_latest'],
        queryFn: limsRepo.getLatestSnapshot,
        staleTime: 1000 * 60 * 10
    });

    useEffect(() => {
        let mounted = true;
        const loadLayout = async () => {
            setLayoutStatus('loading');
            try {
                const layoutRow = await labLayoutsRepo.getLayout('default');
                if (layoutRow?.layout) {
                    setLayout(layoutRow.layout);
                }
                if (mounted) {
                    setLastSavedAt(layoutRow?.updated_at || null);
                    setLayoutStatus('loaded');
                    loadRef.current = true;
                }
            } catch (err) {
                console.error(err);
                if (mounted) setLayoutStatus('error');
            }
        };

        loadLayout();
        return () => { mounted = false; };
    }, [setLayout]);

    useEffect(() => {
        if (!loadRef.current || isReadOnly) return;
        if (debounceRef.current) {
            clearTimeout(debounceRef.current);
        }

        setLayoutStatus('saving');
        debounceRef.current = setTimeout(async () => {
            try {
                const layout = {
                    placedItems,
                    walls,
                    version: 1
                };
                const saved = await labLayoutsRepo.saveLayout({
                    name: 'default',
                    layout,
                    userId: user?.id
                });
                setLastSavedAt(saved?.updated_at || null);
                setLayoutStatus('saved');
            } catch (err) {
                console.error(err);
                setLayoutStatus('error');
            }
        }, 600);

        return () => {
            if (debounceRef.current) {
                clearTimeout(debounceRef.current);
            }
        };
    }, [placedItems, walls, user?.id, isReadOnly]);

    return (
        <div className="relative w-full h-screen bg-gradient-to-br from-gray-100 to-gray-200">
            {/* UI Overlays */}
            <EquipmentSidebar isReadOnly={isReadOnly} />
            <InstructionsPanel />
            <MappingPanel isReadOnly={isReadOnly} />
            <LayoutStatusPanel status={layoutStatus} lastSavedAt={lastSavedAt} isReadOnly={isReadOnly} />
            <LimsStatusPanel snapshot={limsSnapshot} />

            {/* 3D Canvas with Diorama Rendering */}
            <Canvas
                shadows
                gl={{
                    powerPreference: "high-performance",
                    antialias: true,
                    toneMapping: THREE.ACESFilmicToneMapping,
                    toneMappingExposure: 1.1,
                    outputColorSpace: THREE.SRGBColorSpace,
                }}
                camera={{
                    position: [15, 12, 15],
                    fov: 50,
                    near: 0.1,
                    far: 1000,
                }}
                style={{ width: '100%', height: '100%' }}
                onCreated={({ gl }) => {
                    gl.shadowMap.enabled = true;
                    gl.shadowMap.type = THREE.PCFSoftShadowMap;
                }}
            >
                <color attach="background" args={['#f8f9fa']} />
                <LabEditorScene isReadOnly={isReadOnly} />
            </Canvas>
        </div>
    );
}
