import { useEffect, useMemo, useRef, useState } from 'react';
import clsx from 'clsx';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { ContactShadows, Html, RoundedBox, Sparkles, useCursor } from '@react-three/drei';
import { motion, useReducedMotion } from 'framer-motion';
import {
    ArrowRight,
    Barcode,
    CheckCircle2,
    PackagePlus,
    Printer,
    RotateCcw,
    RotateCw,
    Search,
    ShieldAlert
} from 'lucide-react';
import * as THREE from 'three';
import {
    RECEIVING_BAY_STATION_ORDER
} from '../../lib/receiving/receivingPresentation';

const STAGE_ICON_BY_STATION = {
    'manifest-desk': PackagePlus,
    'intake-pallet': PackagePlus,
    'scan-gate': Search,
    'label-forge': Barcode,
    'dispatch-gate': Printer,
    'quarantine-tray': ShieldAlert
};

const ACTION_ICON_BY_KEY = {
    'save-header': PackagePlus,
    'add-line': PackagePlus,
    'save-line-verify': Search,
    'save-line-units': ShieldAlert,
    'generate-units': Barcode,
    'save-units-review': Barcode,
    'receive-print': Printer,
    'reprint-labels': Printer
};

const STATION_STATUS_STYLES = {
    active: {
        glow: '#0ea5e9',
        plate: '#eff6ff',
        edge: '#38bdf8',
        label: 'text-sky-700',
        badge: 'Active'
    },
    complete: {
        glow: '#10b981',
        plate: '#ecfdf5',
        edge: '#34d399',
        label: 'text-emerald-700',
        badge: 'Complete'
    },
    ready: {
        glow: '#14b8a6',
        plate: '#f0fdfa',
        edge: '#2dd4bf',
        label: 'text-teal-700',
        badge: 'Ready'
    },
    blocked: {
        glow: '#ef4444',
        plate: '#fff1f2',
        edge: '#fb7185',
        label: 'text-rose-700',
        badge: 'Blocked'
    },
    warning: {
        glow: '#f59e0b',
        plate: '#fffbeb',
        edge: '#fbbf24',
        label: 'text-amber-700',
        badge: 'Attention'
    },
    idle: {
        glow: '#94a3b8',
        plate: '#f8fafc',
        edge: '#cbd5e1',
        label: 'text-slate-600',
        badge: 'Idle'
    }
};

const ACTION_TONES = {
    primary: 'border-sky-500 bg-sky-600 text-white shadow-[0_20px_40px_rgba(14,116,144,0.26)] hover:bg-sky-500',
    secondary: 'border-slate-200 bg-white text-slate-900 hover:border-slate-300 hover:bg-slate-50'
};

const SURFACE_BY_TONE = {
    chemical: 'from-teal-400 via-emerald-300 to-cyan-300',
    equipment: 'from-slate-300 via-sky-200 to-cyan-200',
    glassware: 'from-amber-200 via-slate-100 to-cyan-100',
    disposable: 'from-orange-200 via-amber-100 to-lime-100'
};

const TURN_STEP = (Math.PI * 2) / RECEIVING_BAY_STATION_ORDER.length;
const FRONT_ANGLE = Math.PI / 2;
const RING_RADIUS = 4.9;
const RING_DEPTH_SCALE = 0.74;

let webglSupport;

const supportsWebGL = () => {
    if (typeof window === 'undefined' || typeof document === 'undefined') return false;
    if (typeof webglSupport === 'boolean') return webglSupport;

    try {
        const canvas = document.createElement('canvas');
        webglSupport = Boolean(
            canvas.getContext('webgl')
            || canvas.getContext('experimental-webgl')
            || canvas.getContext('webgl2')
        );
    } catch (error) {
        webglSupport = false;
    }

    return webglSupport;
};

const normalizeIndex = (value) => ((value % RECEIVING_BAY_STATION_ORDER.length) + RECEIVING_BAY_STATION_ORDER.length) % RECEIVING_BAY_STATION_ORDER.length;
const getIndexForStation = (stationId) => Math.max(0, RECEIVING_BAY_STATION_ORDER.indexOf(stationId));
const getRotationForStation = (stationId) => normalizeIndex(getIndexForStation(stationId)) * TURN_STEP;

const buildStationLayout = (station) => {
    const index = getIndexForStation(station.id);
    const angle = FRONT_ANGLE - (index * TURN_STEP);

    return {
        ...station,
        index,
        angle,
        position: [Math.cos(angle) * RING_RADIUS, 0, Math.sin(angle) * RING_RADIUS * RING_DEPTH_SCALE]
    };
};

const getNearestStationId = (rotation) => {
    const normalized = ((rotation % (Math.PI * 2)) + (Math.PI * 2)) % (Math.PI * 2);
    const nearestIndex = normalizeIndex(Math.round(normalized / TURN_STEP));
    return RECEIVING_BAY_STATION_ORDER[nearestIndex];
};

const CargoBottle = ({ position = [0, 0, 0], scale = 1, color = '#14b8a6' }) => (
    <group position={position} scale={scale}>
        <mesh position={[0, 0.62, 0]}>
            <cylinderGeometry args={[0.24, 0.28, 1.08, 24]} />
            <meshStandardMaterial color={color} metalness={0.12} roughness={0.34} />
        </mesh>
        <mesh position={[0, 1.26, 0]}>
            <cylinderGeometry args={[0.09, 0.09, 0.2, 14]} />
            <meshStandardMaterial color="#e2e8f0" metalness={0.18} roughness={0.3} />
        </mesh>
        <mesh position={[0, 0.7, 0.28]}>
            <planeGeometry args={[0.3, 0.24]} />
            <meshStandardMaterial color="#ffffff" roughness={0.92} />
        </mesh>
    </group>
);

const ManifestDesk = ({ color }) => (
    <group position={[0, 0.48, 0]}>
        <RoundedBox args={[2.3, 0.16, 1.18]} radius={0.08} smoothness={4}>
            <meshStandardMaterial color="#f8fafc" roughness={0.5} metalness={0.08} />
        </RoundedBox>
        {[-0.94, 0.94].flatMap((x) => [-0.42, 0.42].map((z) => (
            <mesh key={`${x}-${z}`} position={[x, -0.48, z]}>
                <cylinderGeometry args={[0.06, 0.06, 0.96, 12]} />
                <meshStandardMaterial color="#cbd5e1" metalness={0.2} roughness={0.44} />
            </mesh>
        )))}
        <RoundedBox args={[0.94, 0.06, 0.64]} radius={0.04} smoothness={4} position={[-0.32, 0.11, 0.08]} rotation={[-0.24, 0, 0.18]}>
            <meshStandardMaterial color="#ffffff" roughness={0.9} metalness={0.02} />
        </RoundedBox>
        <RoundedBox args={[0.54, 0.08, 0.18]} radius={0.05} smoothness={4} position={[0.66, 0.12, -0.1]}>
            <meshStandardMaterial color={color} roughness={0.4} metalness={0.16} />
        </RoundedBox>
    </group>
);

const IntakePallet = ({ color }) => (
    <group position={[0, 0.34, 0]}>
        <RoundedBox args={[2.1, 0.22, 1.52]} radius={0.06} smoothness={4}>
            <meshStandardMaterial color="#d97706" roughness={0.72} metalness={0.04} />
        </RoundedBox>
        <RoundedBox args={[0.88, 0.84, 0.92]} radius={0.08} smoothness={4} position={[-0.42, 0.52, 0]}>
            <meshStandardMaterial color="#f8fafc" roughness={0.6} metalness={0.08} />
        </RoundedBox>
        <RoundedBox args={[0.82, 0.72, 0.72]} radius={0.08} smoothness={4} position={[0.56, 0.46, 0.1]}>
            <meshStandardMaterial color={color} roughness={0.42} metalness={0.1} />
        </RoundedBox>
        <CargoBottle position={[0.64, 0.28, -0.34]} scale={0.64} color="#0f766e" />
    </group>
);

const ScanGate = ({ color, active }) => (
    <group position={[0, 0.52, 0]}>
        <RoundedBox args={[0.28, 1.84, 0.34]} radius={0.08} smoothness={4} position={[-0.74, 0, 0]}>
            <meshStandardMaterial color="#dbeafe" roughness={0.42} metalness={0.22} />
        </RoundedBox>
        <RoundedBox args={[0.28, 1.84, 0.34]} radius={0.08} smoothness={4} position={[0.74, 0, 0]}>
            <meshStandardMaterial color="#dbeafe" roughness={0.42} metalness={0.22} />
        </RoundedBox>
        <RoundedBox args={[1.76, 0.24, 0.34]} radius={0.08} smoothness={4} position={[0, 0.8, 0]}>
            <meshStandardMaterial color="#bfdbfe" roughness={0.36} metalness={0.24} />
        </RoundedBox>
        <mesh position={[0, -0.04, 0]}>
            <boxGeometry args={[1.38, 0.1, 1.22]} />
            <meshStandardMaterial color="#dbeafe" roughness={0.88} metalness={0.06} />
        </mesh>
        <mesh position={[0, 0.16, 0]}>
            <boxGeometry args={[1.18, 1.3, 0.04]} />
            <meshStandardMaterial color={color} transparent opacity={active ? 0.3 : 0.14} roughness={0.18} metalness={0.12} />
        </mesh>
        {active && (
            <Sparkles count={18} scale={[1.2, 1.6, 1]} size={3} speed={0.5} opacity={0.7} color="#7dd3fc" position={[0, 0.24, 0]} />
        )}
    </group>
);

const LabelForge = ({ color, active }) => (
    <group position={[0, 0.36, 0]}>
        <RoundedBox args={[1.84, 0.72, 1.12]} radius={0.12} smoothness={4}>
            <meshStandardMaterial color="#eef2ff" roughness={0.36} metalness={0.14} />
        </RoundedBox>
        <RoundedBox args={[0.92, 0.18, 0.52]} radius={0.08} smoothness={4} position={[0, 0.24, 0.24]}>
            <meshStandardMaterial color={color} roughness={0.32} metalness={0.18} />
        </RoundedBox>
        <RoundedBox args={[0.84, 0.04, 0.5]} radius={0.04} smoothness={4} position={[0.16, 0.46, -0.18]} rotation={[0.08, 0, -0.08]}>
            <meshStandardMaterial color="#ffffff" roughness={0.92} metalness={0.02} />
        </RoundedBox>
        {active && (
            <mesh position={[-0.44, 0.36, -0.18]}>
                <boxGeometry args={[0.12, 0.36, 0.5]} />
                <meshStandardMaterial color="#e9d5ff" transparent opacity={0.5} roughness={0.18} metalness={0.1} />
            </mesh>
        )}
    </group>
);

const DispatchGate = ({ color }) => (
    <group position={[0, 0.3, 0]}>
        <RoundedBox args={[2.2, 0.2, 0.92]} radius={0.08} smoothness={4}>
            <meshStandardMaterial color="#cbd5e1" roughness={0.44} metalness={0.16} />
        </RoundedBox>
        <RoundedBox args={[0.68, 0.46, 0.54]} radius={0.08} smoothness={4} position={[-0.48, 0.34, 0]}>
            <meshStandardMaterial color={color} roughness={0.34} metalness={0.12} />
        </RoundedBox>
        <RoundedBox args={[0.52, 0.34, 0.42]} radius={0.08} smoothness={4} position={[0.38, 0.28, 0]}>
            <meshStandardMaterial color="#ffffff" roughness={0.86} metalness={0.04} />
        </RoundedBox>
        <mesh position={[0.96, 0.66, 0]}>
            <cylinderGeometry args={[0.12, 0.12, 0.56, 16]} />
            <meshStandardMaterial color="#e0e7ff" roughness={0.42} metalness={0.2} />
        </mesh>
        <mesh position={[0.96, 0.96, 0]}>
            <boxGeometry args={[0.3, 0.18, 0.3]} />
            <meshStandardMaterial color="#c7d2fe" roughness={0.34} metalness={0.18} />
        </mesh>
    </group>
);

const QuarantineTray = ({ color }) => (
    <group position={[0, 0.2, 0]}>
        <RoundedBox args={[2.0, 0.18, 1.22]} radius={0.08} smoothness={4}>
            <meshStandardMaterial color="#fef3c7" roughness={0.64} metalness={0.08} />
        </RoundedBox>
        <RoundedBox args={[1.64, 0.22, 0.88]} radius={0.08} smoothness={4} position={[0, 0.14, 0]}>
            <meshStandardMaterial color="#fff7ed" roughness={0.68} metalness={0.04} />
        </RoundedBox>
        <CargoBottle position={[-0.38, 0.1, 0.04]} scale={0.7} color="#f97316" />
        <CargoBottle position={[0.38, 0.1, -0.04]} scale={0.62} color={color} />
    </group>
);

const StationShape = ({ station, tone }) => {
    switch (station.id) {
        case 'manifest-desk':
            return <ManifestDesk color={tone.edge} />;
        case 'intake-pallet':
            return <IntakePallet color={tone.edge} />;
        case 'scan-gate':
            return <ScanGate color={tone.glow} active={station.status === 'active'} />;
        case 'label-forge':
            return <LabelForge color={tone.edge} active={station.status === 'active'} />;
        case 'dispatch-gate':
            return <DispatchGate color={tone.edge} />;
        case 'quarantine-tray':
        default:
            return <QuarantineTray color={tone.edge} />;
    }
};

const BayStationNode = ({ station, isFocused, onSelect }) => {
    const [hovered, setHovered] = useState(false);
    useCursor(hovered);
    const tone = STATION_STATUS_STYLES[station.status] || STATION_STATUS_STYLES.idle;
    const Icon = STAGE_ICON_BY_STATION[station.id] || PackagePlus;

    return (
        <group
            position={station.position}
            rotation={[0, -(station.angle - Math.PI / 2), 0]}
            scale={isFocused ? 1.06 : hovered ? 1.03 : 1}
        >
            <mesh
                position={[0, 1.02, 0]}
                onClick={(event) => {
                    event.stopPropagation();
                    onSelect(station);
                }}
                onPointerOver={(event) => {
                    event.stopPropagation();
                    setHovered(true);
                }}
                onPointerOut={() => setHovered(false)}
            >
                <boxGeometry args={[2.6, 2.5, 2.2]} />
                <meshBasicMaterial transparent opacity={0} />
            </mesh>

            <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.04, 0]}>
                <circleGeometry args={[1.48, 48]} />
                <meshStandardMaterial color={tone.plate} roughness={0.92} metalness={0.02} />
            </mesh>
            <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.06, 0]}>
                <ringGeometry args={[1.06, 1.42, 64]} />
                <meshBasicMaterial color={tone.glow} transparent opacity={isFocused ? 0.48 : 0.24} toneMapped={false} />
            </mesh>

            <StationShape station={station} tone={tone} />

            {isFocused && (
                <Sparkles
                    count={24}
                    scale={[1.7, 1.8, 1.6]}
                    size={4}
                    speed={0.35}
                    opacity={0.45}
                    color={tone.glow}
                    position={[0, 1.2, 0]}
                />
            )}

            <Html position={[0, 2.15, 0]} center distanceFactor={10} style={{ pointerEvents: 'none' }}>
                <div className={clsx(
                    'min-w-[168px] rounded-[22px] border px-3 py-3 shadow-[0_18px_38px_rgba(15,23,42,0.12)] backdrop-blur-md',
                    isFocused ? 'border-white/90 bg-white/94' : 'border-white/80 bg-white/86'
                )}>
                    <div className="flex items-start justify-between gap-3">
                        <div>
                            <div className="text-[10px] font-bold uppercase tracking-[0.2em] text-slate-400">
                                {station.shortLabel}
                            </div>
                            <div className="mt-1 text-sm font-black text-slate-950">
                                {station.title}
                            </div>
                        </div>
                        <div className={clsx(
                            'flex h-9 w-9 shrink-0 items-center justify-center rounded-2xl border',
                            isFocused ? 'border-slate-200 bg-slate-950 text-white' : 'border-slate-200 bg-slate-50 text-slate-600'
                        )}>
                            <Icon size={16} />
                        </div>
                    </div>
                    <div className={clsx('mt-3 text-[10px] font-bold uppercase tracking-[0.18em]', tone.label)}>
                        {tone.badge}
                    </div>
                    <div className="mt-2 text-sm font-semibold text-slate-900">
                        {station.detail}
                    </div>
                    <div className="mt-1 text-xs leading-5 text-slate-500">
                        {station.metric}
                    </div>
                </div>
            </Html>
        </group>
    );
};

const BayCameraRig = ({ cameraPreset }) => {
    const { camera } = useThree();
    const lookAtRef = useRef(new THREE.Vector3(0, cameraPreset.targetY || 0.9, 0));

    useFrame(() => {
        const targetPosition = new THREE.Vector3(0, cameraPreset.height, cameraPreset.distance);
        lookAtRef.current.lerp(new THREE.Vector3(0, cameraPreset.targetY || 0.9, 0), 0.08);
        camera.position.lerp(targetPosition, 0.08);
        camera.fov = THREE.MathUtils.lerp(camera.fov, cameraPreset.fov, 0.08);
        camera.lookAt(lookAtRef.current);
        camera.updateProjectionMatrix();
    });

    return null;
};

const ReceivingBayCanvas = ({ sceneState, focusedStationId, targetRotation, onSelectStation }) => {
    const stageRef = useRef(null);

    useFrame(() => {
        if (!stageRef.current) return;
        stageRef.current.rotation.y = THREE.MathUtils.lerp(stageRef.current.rotation.y, targetRotation, 0.08);
    });

    const stations = useMemo(() => sceneState.stations.map(buildStationLayout), [sceneState.stations]);

    return (
        <>
            <ambientLight intensity={0.9} />
            <directionalLight position={[6, 9, 6]} intensity={1.15} color="#f8fafc" />
            <spotLight position={[-8, 10, 8]} intensity={0.7} angle={0.4} penumbra={0.7} color="#e0f2fe" />
            <BayCameraRig cameraPreset={sceneState.cameraPreset} />

            <group ref={stageRef}>
                <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.04, 0]}>
                    <circleGeometry args={[7.3, 72]} />
                    <meshStandardMaterial color="#f0fdfa" roughness={0.98} metalness={0.02} />
                </mesh>
                <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.02, 0]}>
                    <ringGeometry args={[4.8, 6.6, 72]} />
                    <meshStandardMaterial color="#d1fae5" roughness={0.96} metalness={0.03} />
                </mesh>

                {stations.map((station) => (
                    <BayStationNode
                        key={station.id}
                        station={station}
                        isFocused={station.id === focusedStationId}
                        onSelect={onSelectStation}
                    />
                ))}
            </group>

            <ContactShadows position={[0, -0.1, 0]} opacity={0.22} scale={20} blur={2.6} far={7.2} />
        </>
    );
};

const StaticSceneFallback = ({ stations, focusedStationId, onSelectStation, sceneState }) => (
    <div className="grid h-full grid-cols-2 gap-3 p-4 sm:grid-cols-3">
        {stations.map((station) => {
            const tone = STATION_STATUS_STYLES[station.status] || STATION_STATUS_STYLES.idle;
            const Icon = STAGE_ICON_BY_STATION[station.id] || PackagePlus;

            return (
                <button
                    key={station.id}
                    type="button"
                    onClick={() => onSelectStation(station)}
                    className={clsx(
                        'rounded-[26px] border px-4 py-4 text-left transition-colors',
                        focusedStationId === station.id
                            ? 'border-sky-400 bg-sky-50 shadow-[0_18px_32px_rgba(14,116,144,0.15)]'
                            : 'border-white/80 bg-white/92 hover:border-slate-300'
                    )}
                >
                    <div className="flex items-start justify-between gap-3">
                        <div>
                            <div className="text-[10px] font-bold uppercase tracking-[0.2em] text-slate-400">
                                {station.shortLabel}
                            </div>
                            <div className="mt-1 text-sm font-black text-slate-950">{station.title}</div>
                        </div>
                        <div className="flex h-10 w-10 items-center justify-center rounded-2xl border border-slate-200 bg-slate-50 text-slate-600">
                            <Icon size={16} />
                        </div>
                    </div>
                    <div className={clsx('mt-3 text-[10px] font-bold uppercase tracking-[0.18em]', tone.label)}>
                        {tone.badge}
                    </div>
                    <div className="mt-2 text-sm font-semibold text-slate-900">{station.detail}</div>
                    <div className="mt-1 text-xs leading-5 text-slate-500">{station.metric}</div>
                </button>
            );
        })}

        <div className={clsx(
            'col-span-full rounded-[24px] border border-white/80 bg-gradient-to-r px-4 py-3 text-sm text-slate-600 shadow-sm',
            SURFACE_BY_TONE[sceneState.selectedPayload?.tone] || SURFACE_BY_TONE.chemical
        )}>
            <div className="text-[11px] font-bold uppercase tracking-[0.2em] text-slate-700">
                Stage payload
            </div>
            <div className="mt-2 text-base font-black text-slate-950">
                {sceneState.selectedPayload?.title}
            </div>
            <div className="mt-1 text-sm text-slate-700">
                {sceneState.selectedPayload?.subtitle}
            </div>
        </div>
    </div>
);

export const ReceivingWorkbenchScene = ({
    sceneState,
    className,
    forceStatic = false,
    onWorkflowAction,
    onSelectStationStep
}) => {
    const prefersReducedMotion = useReducedMotion();
    const isStatic = forceStatic || prefersReducedMotion || !supportsWebGL();
    const stations = useMemo(() => sceneState.stations.map(buildStationLayout), [sceneState.stations]);
    const [focusedStationId, setFocusedStationId] = useState(sceneState.activeStationId);
    const [targetRotation, setTargetRotation] = useState(() => getRotationForStation(sceneState.activeStationId));
    const [isDragging, setIsDragging] = useState(false);
    const dragStateRef = useRef(null);
    const targetRotationRef = useRef(targetRotation);

    useEffect(() => {
        targetRotationRef.current = targetRotation;
    }, [targetRotation]);

    useEffect(() => {
        setFocusedStationId(sceneState.activeStationId);
        setTargetRotation(getRotationForStation(sceneState.activeStationId));
    }, [sceneState.activeStationId]);

    useEffect(() => {
        if (!isDragging) return undefined;

        const handlePointerMove = (event) => {
            if (!dragStateRef.current) return;
            const delta = (event.clientX - dragStateRef.current.startX) / 180;
            setTargetRotation(dragStateRef.current.startRotation + delta);
        };

        const handlePointerUp = () => {
            if (!dragStateRef.current) return;
            const nextStationId = getNearestStationId(targetRotationRef.current);
            setFocusedStationId(nextStationId);
            setTargetRotation(getRotationForStation(nextStationId));
            dragStateRef.current = null;
            setIsDragging(false);
        };

        window.addEventListener('pointermove', handlePointerMove);
        window.addEventListener('pointerup', handlePointerUp);

        return () => {
            window.removeEventListener('pointermove', handlePointerMove);
            window.removeEventListener('pointerup', handlePointerUp);
        };
    }, [isDragging]);

    const focusedStation = stations.find((station) => station.id === focusedStationId) || stations[0];
    const payloadTone = SURFACE_BY_TONE[sceneState.selectedPayload?.tone] || SURFACE_BY_TONE.chemical;

    const rotateBy = (direction) => {
        const currentIndex = getIndexForStation(focusedStationId);
        const nextStationId = RECEIVING_BAY_STATION_ORDER[normalizeIndex(currentIndex + direction)];
        setFocusedStationId(nextStationId);
        setTargetRotation(getRotationForStation(nextStationId));
    };

    const resetView = () => {
        setFocusedStationId(sceneState.activeStationId);
        setTargetRotation(getRotationForStation(sceneState.activeStationId));
    };

    const handleViewportPointerDown = (event) => {
        if (isStatic) return;
        dragStateRef.current = {
            startX: event.clientX,
            startRotation: targetRotation
        };
        setIsDragging(true);
    };

    const handleSelectStation = (station) => {
        setFocusedStationId(station.id);
        setTargetRotation(getRotationForStation(station.id));
        if (station.step && station.step !== sceneState.currentStep) {
            onSelectStationStep?.(station.step);
        }
    };

    return (
        <section
            className={clsx(
                'shrink-0 overflow-hidden rounded-[32px] border border-emerald-100 bg-[linear-gradient(180deg,rgba(236,253,245,0.92),rgba(255,255,255,0.98))] shadow-[0_28px_70px_rgba(15,23,42,0.08)]',
                className
            )}
            data-testid="receiving-stage"
        >
            <div className="border-b border-emerald-100 px-5 py-5">
                <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
                    <div>
                        <div className="text-[11px] font-bold uppercase tracking-[0.26em] text-emerald-500">
                            Rotatable bay stage
                        </div>
                        <div className="mt-2 text-2xl font-black tracking-tight text-slate-950">
                            {sceneState.stationLabel}
                        </div>
                        <div className="mt-1 max-w-2xl text-sm text-slate-600">
                            Drag the bay to rotate it, tap a station to focus it, and use the console for the real workflow actions.
                        </div>
                    </div>
                    <div className="flex flex-wrap gap-2 text-xs text-slate-600">
                        <span className="rounded-full border border-slate-200 bg-white/85 px-3 py-1.5">{sceneState.lineCount} lines</span>
                        <span className="rounded-full border border-slate-200 bg-white/85 px-3 py-1.5">{sceneState.unitCount} units</span>
                        <span className={clsx(
                            'rounded-full border px-3 py-1.5',
                            sceneState.blockerCount > 0
                                ? 'border-rose-200 bg-rose-50 text-rose-700'
                                : 'border-emerald-200 bg-emerald-50 text-emerald-700'
                        )}>
                            {sceneState.blockerCount > 0 ? `${sceneState.blockerCount} blockers` : 'Bay clear'}
                        </span>
                        {sceneState.quarantineCount > 0 && (
                            <span className="rounded-full border border-amber-200 bg-amber-50 px-3 py-1.5 text-amber-700">
                                {sceneState.quarantineCount} hold
                            </span>
                        )}
                    </div>
                </div>
            </div>

            <div className="grid gap-4 p-4 xl:grid-cols-[minmax(0,1.45fr)_320px]">
                <div className="overflow-hidden rounded-[30px] border border-white/70 bg-[radial-gradient(circle_at_top,rgba(255,255,255,0.98),rgba(240,253,250,0.88)_55%,rgba(226,232,240,0.78)_100%)] shadow-[inset_0_1px_0_rgba(255,255,255,0.75)]">
                    <div className="border-b border-white/80 px-4 py-3">
                        <div className="flex flex-wrap items-center justify-between gap-3">
                            <div>
                                <div className="text-[10px] font-bold uppercase tracking-[0.2em] text-slate-400">
                                    Live shipment
                                </div>
                                <div className="mt-1 text-lg font-black text-slate-950">
                                    {sceneState.shipmentTitle}
                                </div>
                            </div>
                            <div className="rounded-full border border-white/70 bg-white/85 px-3 py-1.5 text-[11px] font-semibold uppercase tracking-[0.18em] text-slate-600">
                                {sceneState.statusLabel}
                            </div>
                        </div>
                    </div>

                    <div
                        className={clsx(
                            'relative h-[320px] overflow-hidden md:h-[340px] xl:h-[360px]',
                            isStatic ? 'cursor-default' : 'cursor-grab active:cursor-grabbing'
                        )}
                        data-testid="receiving-scene"
                        data-mode={isStatic ? 'static' : 'interactive'}
                        onPointerDown={handleViewportPointerDown}
                    >
                        {isStatic ? (
                            <StaticSceneFallback
                                stations={stations}
                                focusedStationId={focusedStationId}
                                onSelectStation={handleSelectStation}
                                sceneState={sceneState}
                            />
                        ) : (
                            <Canvas
                                camera={{ position: [0, sceneState.cameraPreset.height, sceneState.cameraPreset.distance], fov: sceneState.cameraPreset.fov }}
                                dpr={[1, 1.6]}
                                gl={{ antialias: true, alpha: true, powerPreference: 'high-performance' }}
                            >
                                <ReceivingBayCanvas
                                    sceneState={sceneState}
                                    focusedStationId={focusedStationId}
                                    targetRotation={targetRotation}
                                    onSelectStation={handleSelectStation}
                                />
                            </Canvas>
                        )}
                    </div>
                </div>

                <aside className="flex max-h-[460px] min-h-0 flex-col gap-4 overflow-y-auto rounded-[30px] border border-slate-200 bg-white/94 p-5 shadow-[0_20px_54px_rgba(15,23,42,0.06)] xl:max-h-[432px]">
                    <div>
                        <div className="text-[11px] font-bold uppercase tracking-[0.22em] text-slate-400">
                            Console
                        </div>
                        <div className="mt-2 text-2xl font-black tracking-tight text-slate-950">
                            {focusedStation?.title}
                        </div>
                        <div className="mt-1 text-sm leading-6 text-slate-600">
                            {focusedStation?.detail}
                        </div>
                    </div>

                    <div className={clsx('rounded-[26px] border border-white/80 bg-gradient-to-br px-4 py-4 shadow-sm', payloadTone)}>
                        <div className="text-[10px] font-bold uppercase tracking-[0.2em] text-slate-700">
                            Payload in focus
                        </div>
                        <div className="mt-2 text-lg font-black text-slate-950">
                            {sceneState.selectedPayload?.title}
                        </div>
                        <div className="mt-1 text-sm text-slate-700">
                            {sceneState.selectedPayload?.subtitle}
                        </div>
                    </div>

                    <div className="grid grid-cols-3 gap-3">
                        <button
                            type="button"
                            className="rounded-[22px] border border-slate-200 bg-slate-50 px-3 py-4 text-left transition-colors hover:bg-white"
                            onClick={() => rotateBy(-1)}
                        >
                            <RotateCcw size={18} className="text-slate-700" />
                            <div className="mt-3 text-xs font-bold uppercase tracking-[0.18em] text-slate-400">Rotate</div>
                            <div className="mt-1 text-sm font-semibold text-slate-900">Left</div>
                        </button>
                        <button
                            type="button"
                            className="rounded-[22px] border border-slate-200 bg-slate-50 px-3 py-4 text-left transition-colors hover:bg-white"
                            onClick={resetView}
                        >
                            <Search size={18} className="text-slate-700" />
                            <div className="mt-3 text-xs font-bold uppercase tracking-[0.18em] text-slate-400">Camera</div>
                            <div className="mt-1 text-sm font-semibold text-slate-900">Reset</div>
                        </button>
                        <button
                            type="button"
                            className="rounded-[22px] border border-slate-200 bg-slate-50 px-3 py-4 text-left transition-colors hover:bg-white"
                            onClick={() => rotateBy(1)}
                        >
                            <RotateCw size={18} className="text-slate-700" />
                            <div className="mt-3 text-xs font-bold uppercase tracking-[0.18em] text-slate-400">Rotate</div>
                            <div className="mt-1 text-sm font-semibold text-slate-900">Right</div>
                        </button>
                    </div>

                    <div className="space-y-3">
                        {sceneState.consoleActions.map((action) => {
                            const Icon = ACTION_ICON_BY_KEY[action.actionKey] || ArrowRight;

                            return (
                                <button
                                    key={action.id}
                                    type="button"
                                    onClick={() => onWorkflowAction?.(action.actionKey)}
                                    disabled={action.disabled}
                                    className={clsx(
                                        'w-full rounded-[26px] border px-4 py-4 text-left transition-all disabled:cursor-not-allowed disabled:opacity-50',
                                        ACTION_TONES[action.tone] || ACTION_TONES.secondary
                                    )}
                                >
                                    <div className="flex items-start justify-between gap-3">
                                        <div>
                                            <div className={clsx(
                                                'text-[10px] font-bold uppercase tracking-[0.2em]',
                                                action.tone === 'primary' ? 'text-white/80' : 'text-slate-400'
                                            )}>
                                                Workflow action
                                            </div>
                                            <div className="mt-2 text-lg font-black">
                                                {action.label}
                                            </div>
                                            <div className={clsx(
                                                'mt-2 text-sm leading-6',
                                                action.tone === 'primary' ? 'text-white/90' : 'text-slate-600'
                                            )}>
                                                {action.description}
                                            </div>
                                        </div>
                                        <div className={clsx(
                                            'flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl border',
                                            action.tone === 'primary'
                                                ? 'border-white/20 bg-white/10 text-white'
                                                : 'border-slate-200 bg-slate-50 text-slate-700'
                                        )}>
                                            <Icon size={18} />
                                        </div>
                                    </div>
                                </button>
                            );
                        })}
                    </div>

                    <div className="grid grid-cols-2 gap-3">
                        {stations.map((station) => {
                            const tone = STATION_STATUS_STYLES[station.status] || STATION_STATUS_STYLES.idle;
                            const isSelected = focusedStationId === station.id;

                            return (
                                <button
                                    key={station.id}
                                    type="button"
                                    onClick={() => handleSelectStation(station)}
                                    className={clsx(
                                        'rounded-[20px] border px-3 py-3 text-left transition-colors',
                                        isSelected
                                            ? 'border-slate-950 bg-slate-950 text-white'
                                            : 'border-slate-200 bg-slate-50 text-slate-700 hover:bg-white'
                                    )}
                                >
                                    <div className={clsx(
                                        'text-[10px] font-bold uppercase tracking-[0.18em]',
                                        isSelected ? 'text-white/70' : tone.label
                                    )}>
                                        {station.shortLabel}
                                    </div>
                                    <div className="mt-1 text-sm font-semibold">{station.title}</div>
                                    <div className={clsx(
                                        'mt-2 text-[11px] uppercase tracking-[0.16em]',
                                        isSelected ? 'text-white/65' : 'text-slate-400'
                                    )}>
                                        {tone.badge}
                                    </div>
                                </button>
                            );
                        })}
                    </div>

                    <motion.div
                        initial={false}
                        animate={{ opacity: 1, y: 0 }}
                        className="flex items-start gap-3 rounded-[24px] border border-slate-200 bg-slate-50 px-4 py-4"
                    >
                        <CheckCircle2 size={18} className="mt-0.5 shrink-0 text-emerald-600" />
                        <div className="text-sm text-slate-600">
                            The stage can rotate and focus stations, but every mutation still uses the same save, review, and commit handlers as the form and footer.
                        </div>
                    </motion.div>
                </aside>
            </div>
        </section>
    );
};
