import { Suspense } from 'react';
import { Canvas } from '@react-three/fiber';
import { ContactShadows, OrbitControls, RoundedBox, Sparkles } from '@react-three/drei';
import { motion, useReducedMotion } from 'framer-motion';
import { Barcode, ClipboardList, PackagePlus, Printer, ShieldAlert } from 'lucide-react';

const STATION_ICON_BY_STEP = {
    arrival: ClipboardList,
    lines: PackagePlus,
    verify: ShieldAlert,
    units: Barcode,
    review: Printer
};

let webglSupport;

const supportsWebGL = () => {
    if (typeof window === 'undefined' || typeof document === 'undefined') return false;
    if (typeof webglSupport === 'boolean') return webglSupport;

    try {
        const canvas = document.createElement('canvas');
        webglSupport = Boolean(canvas.getContext('webgl') || canvas.getContext('experimental-webgl') || canvas.getContext('webgl2'));
    } catch (error) {
        webglSupport = false;
    }

    return webglSupport;
};

const Bottle = ({ position = [0, 0, 0], color = '#14b8a6' }) => (
    <group position={position}>
        <mesh position={[0, 0.52, 0]}>
            <cylinderGeometry args={[0.18, 0.22, 0.88, 18]} />
            <meshStandardMaterial color={color} roughness={0.35} />
        </mesh>
        <mesh position={[0, 1, 0]}>
            <cylinderGeometry args={[0.07, 0.07, 0.14, 16]} />
            <meshStandardMaterial color="#e2e8f0" roughness={0.35} />
        </mesh>
    </group>
);

const DeskScene = ({ scene }) => (
    <group position={[0, 0.18, 0]}>
        <RoundedBox args={[3.6, 0.18, 2.1]} radius={0.08} smoothness={4}>
            <meshStandardMaterial color="#f8fafc" roughness={0.62} />
        </RoundedBox>
        <RoundedBox args={[1.4, 0.06, 0.94]} radius={0.04} smoothness={4} position={[-0.72, 0.18, 0.14]} rotation={[-0.18, 0, 0.08]}>
            <meshStandardMaterial color="#ffffff" roughness={0.95} />
        </RoundedBox>
        <RoundedBox args={[0.92, 0.1, 0.62]} radius={0.05} smoothness={4} position={[0.94, 0.2, -0.08]}>
            <meshStandardMaterial color={scene?.supplierReady ? '#34d399' : '#cbd5e1'} roughness={0.42} />
        </RoundedBox>
        {scene?.supplierReady && <Sparkles count={10} scale={[1.2, 0.8, 0.8]} size={3} speed={0.3} opacity={0.45} color="#6ee7b7" position={[0.92, 0.6, -0.08]} />}
    </group>
);

const PalletScene = ({ scene }) => (
    <group position={[0, 0.08, 0]}>
        <RoundedBox args={[3.6, 0.18, 2.3]} radius={0.05} smoothness={4}>
            <meshStandardMaterial color="#b45309" roughness={0.7} />
        </RoundedBox>
        <RoundedBox args={[0.94, 0.64, 0.74]} radius={0.08} smoothness={4} position={[-0.86, 0.42, -0.18]}>
            <meshStandardMaterial color="#f8fafc" roughness={0.4} />
        </RoundedBox>
        <RoundedBox args={[0.94, 0.64, 0.74]} radius={0.08} smoothness={4} position={[0.12, 0.42, 0.24]}>
            <meshStandardMaterial color="#bae6fd" roughness={0.4} />
        </RoundedBox>
        {Array.from({ length: Math.min(scene?.containerCount || 0, 4) }).map((_, index) => (
            <Bottle key={`bottle-${index}`} position={[0.88 + ((index % 2) * 0.34), 0.08, -0.42 + (Math.floor(index / 2) * 0.4)]} color={scene?.kindTone || '#14b8a6'} />
        ))}
    </group>
);

const VerifyScene = ({ scene }) => (
    <group position={[0, 0.26, 0]}>
        <RoundedBox args={[2.7, 0.14, 1.8]} radius={0.08} smoothness={4} position={[0, 0.08, 0]}>
            <meshStandardMaterial color="#e2e8f0" roughness={0.68} />
        </RoundedBox>
        <RoundedBox args={[0.22, 1.72, 0.3]} radius={0.06} smoothness={4} position={[-0.92, 0.88, 0]}>
            <meshStandardMaterial color={scene?.locationReady ? '#22c55e' : '#f59e0b'} roughness={0.35} />
        </RoundedBox>
        <RoundedBox args={[0.22, 1.72, 0.3]} radius={0.06} smoothness={4} position={[0.92, 0.88, 0]}>
            <meshStandardMaterial color={scene?.sdsReady ? '#0ea5e9' : '#fb7185'} roughness={0.35} />
        </RoundedBox>
        <RoundedBox args={[2.1, 0.18, 0.26]} radius={0.06} smoothness={4} position={[0, 1.62, 0]}>
            <meshStandardMaterial color="#cbd5e1" roughness={0.32} />
        </RoundedBox>
        <Bottle position={[0, 0.08, -0.08]} color={scene?.kindTone || '#14b8a6'} />
    </group>
);

const ForgeScene = ({ scene }) => (
    <group position={[0, 0.22, 0]}>
        <RoundedBox args={[3.1, 0.18, 1.9]} radius={0.08} smoothness={4}>
            <meshStandardMaterial color="#e0e7ff" roughness={0.42} />
        </RoundedBox>
        <RoundedBox args={[1.08, 0.7, 0.84]} radius={0.1} smoothness={4} position={[-0.62, 0.42, -0.04]}>
            <meshStandardMaterial color="#ffffff" roughness={0.4} />
        </RoundedBox>
        <RoundedBox args={[0.92, 0.54, 0.72]} radius={0.1} smoothness={4} position={[1.02, 0.34, 0]}>
            <meshStandardMaterial color={scene?.rosterBlocked ? '#fda4af' : '#7c3aed'} roughness={0.3} />
        </RoundedBox>
        {Array.from({ length: Math.min(scene?.labelStripCount || 0, 4) }).map((_, index) => (
            <RoundedBox key={`strip-${index}`} args={[0.52, 0.04, 0.2]} radius={0.03} smoothness={4} position={[-0.94 + (index * 0.28), 0.82, 0.2]} rotation={[0.08, 0, -0.08]}>
                <meshStandardMaterial color={scene?.rosterBlocked && index > 1 ? '#fecaca' : '#ffffff'} roughness={0.92} />
            </RoundedBox>
        ))}
    </group>
);

const PrintScene = ({ scene }) => (
    <group position={[0, 0.16, 0]}>
        <RoundedBox args={[3.4, 0.18, 2.1]} radius={0.08} smoothness={4}>
            <meshStandardMaterial color="#cbd5e1" roughness={0.52} />
        </RoundedBox>
        <RoundedBox args={[1.14, 0.76, 0.86]} radius={0.1} smoothness={4} position={[-0.74, 0.46, 0]}>
            <meshStandardMaterial color={scene?.dispatchBlocked ? '#fb7185' : '#0ea5e9'} roughness={0.28} />
        </RoundedBox>
        <RoundedBox args={[0.84, 0.58, 0.72]} radius={0.1} smoothness={4} position={[0.96, 0.36, 0]}>
            <meshStandardMaterial color="#ffffff" roughness={0.66} />
        </RoundedBox>
        {scene?.quarantineCount > 0 && <Bottle position={[1.42, 0.08, -0.54]} color="#f59e0b" />}
    </group>
);

const StepSceneObject = ({ sceneState }) => {
    const scene = sceneState.scene || {};
    const camera = {
        position: scene.camera?.position || [0, 2.3, 7.2],
        target: scene.camera?.target || [0, 0.75, 0]
    };

    return (
        <>
            <ambientLight intensity={0.92} />
            <directionalLight position={[5, 8, 4]} intensity={1.05} />
            <directionalLight position={[-4, 5, -2]} intensity={0.35} />
            <Suspense fallback={null}>
                <group>
                    {scene.kind === 'arrival' && <DeskScene scene={scene} />}
                    {scene.kind === 'lines' && <PalletScene scene={scene} />}
                    {scene.kind === 'verify' && <VerifyScene scene={scene} />}
                    {scene.kind === 'units' && <ForgeScene scene={scene} />}
                    {scene.kind === 'review' && <PrintScene scene={scene} />}
                    <ContactShadows position={[0, 0, 0]} opacity={0.28} scale={10} blur={2.2} far={4.2} />
                </group>
            </Suspense>
            <OrbitControls
                enablePan={false}
                enableZoom={false}
                minPolarAngle={0.98}
                maxPolarAngle={1.28}
                minAzimuthAngle={-0.42}
                maxAzimuthAngle={0.42}
                target={camera.target}
            />
            <color attach="background" args={['#f8fafc']} />
        </>
    );
};

const StaticScenePreview = ({ sceneState }) => {
    const StationIcon = STATION_ICON_BY_STEP[sceneState?.step] || ClipboardList;

    return (
        <div className="flex h-[72px] w-[112px] items-center justify-center rounded-[14px] bg-slate-50">
            <div className="flex flex-col items-center gap-2 text-center text-slate-500">
                <div className="flex h-7 w-7 items-center justify-center rounded-[10px] bg-slate-950 text-white">
                    <StationIcon size={16} />
                </div>
            </div>
        </div>
    );
};

export const ReceivingStepScene = ({ sceneState, forceStatic = false }) => {
    const prefersReducedMotion = useReducedMotion();
    const renderStatic = forceStatic || prefersReducedMotion || !supportsWebGL();
    const StationIcon = STATION_ICON_BY_STEP[sceneState?.step] || ClipboardList;

    if (!sceneState) return null;

    return (
        <motion.section
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.24, ease: 'easeOut' }}
            className="grid items-center gap-2 px-1 py-1 md:grid-cols-[minmax(0,1fr)_112px]"
            data-testid="receiving-step-scene"
            data-mode={renderStatic ? 'static' : 'canvas'}
        >
            <div className="min-w-0">
                <div className="flex items-center gap-3">
                    <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-[12px] bg-slate-950 text-white">
                        <StationIcon size={18} />
                    </div>
                    <div className="truncate text-[0.95rem] font-semibold tracking-tight text-slate-950">
                        {sceneState.title}
                    </div>
                </div>

            </div>

            <div className="flex items-center justify-center md:justify-end">
                {renderStatic ? (
                    <StaticScenePreview sceneState={sceneState} />
                ) : (
                    <div className="h-[72px] w-[112px] overflow-hidden rounded-[14px] bg-slate-50">
                        <Canvas camera={{ position: sceneState.scene?.camera?.position || [0, 2.3, 7.2], fov: 34 }} dpr={[1, 1.75]}>
                            <StepSceneObject sceneState={sceneState} />
                        </Canvas>
                    </div>
                )}
            </div>
        </motion.section>
    );
};
