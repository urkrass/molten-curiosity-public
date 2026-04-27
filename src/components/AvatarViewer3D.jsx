import React, { Suspense, useMemo, useEffect } from 'react';
import { Canvas, createPortal } from '@react-three/fiber';
import { OrbitControls, Stage, useGLTF, useProgress, Html, Center } from '@react-three/drei';
import clsx from 'clsx';
import { Glasses, Shirt, HardHat, Shield, Hand } from 'lucide-react';
import * as THREE from 'three';
import { useControls, Leva, buttonGroup } from 'leva';

function Loader() {
    const { progress } = useProgress();
    return (
        <Html center>
            <div className="flex flex-col items-center justify-center gap-2 p-4 bg-white/80 backdrop-blur-sm rounded-lg shadow-lg border border-gray-100">
                <div className="w-12 h-12 border-4 border-indigo-100 border-t-indigo-600 rounded-full animate-spin"></div>
                <p className="text-xs font-medium text-gray-500">{progress.toFixed(0)}% loaded</p>
            </div>
        </Html>
    );
}

// --- 3D ACCESSORY COMPONENTS ---

function GogglesModel() {
    return (
        <group scale={1.2}>
            {/* Strap */}
            <mesh position={[0, 0, -0.02]} rotation={[Math.PI / 2, 0, 0]}>
                <torusGeometry args={[0.085, 0.005, 16, 32]} />
                <meshStandardMaterial color="#333" />
            </mesh>
            {/* Lenses Frame */}
            <mesh position={[0.035, 0, 0.07]}>
                <torusGeometry args={[0.03, 0.005, 16, 32]} />
                <meshStandardMaterial color="#333" />
            </mesh>
            <mesh position={[-0.035, 0, 0.07]}>
                <torusGeometry args={[0.03, 0.005, 16, 32]} />
                <meshStandardMaterial color="#333" />
            </mesh>
            {/* Glass */}
            <mesh position={[0.035, 0, 0.07]}>
                <circleGeometry args={[0.028, 32]} />
                <meshPhysicalMaterial
                    color="#88ccff"
                    transparent
                    opacity={0.6}
                    roughness={0.1}
                    metalness={0.8}
                    transmission={0.5}
                />
            </mesh>
            <mesh position={[-0.035, 0, 0.07]}>
                <circleGeometry args={[0.028, 32]} />
                <meshPhysicalMaterial
                    color="#88ccff"
                    transparent
                    opacity={0.6}
                    roughness={0.1}
                    metalness={0.8}
                    transmission={0.5}
                />
            </mesh>
        </group>
    );
}

function FaceShieldModel() {
    return (
        <group scale={1.2}>
            {/* The Pivot Group allows us to offset the entire shield system so that the (0,0,0) rotational point sits wherever we want. */}
            <group
                position={[0, 0, 0]}
                rotation={[-0.4, 0, 0]}
            >
                {/* Headband */}
                <mesh position={[0, 0, 0]} rotation={[Math.PI / 2, 0, 0]}>
                    <torusGeometry args={[0.09, 0.008, 16, 32, Math.PI * 1.2]} />
                    <meshStandardMaterial color="#fff" />
                </mesh>
                <mesh position={[0, 0, 0]} rotation={[Math.PI / 2, 0, Math.PI]}>
                    {/* Back strap */}
                    <torusGeometry args={[0.09, 0.005, 16, 32]} />
                    <meshStandardMaterial color="#333" />
                </mesh>

                {/* Shield Plastic */}
                <mesh position={[0, -0.05, 0.04]}>
                    <cylinderGeometry args={[0.1, 0.1, 0.25, 32, 1, true, -Math.PI / 2, Math.PI]} />
                    <meshPhysicalMaterial
                        color="#ffffff"
                        transparent
                        opacity={0.3}
                        side={THREE.DoubleSide}
                        roughness={0.1}
                        clearcoat={1}
                    />
                </mesh>
            </group>
        </group>
    );
}

// --- REALISTIC GLOVE MODEL ---
function RealisticGloveModel({ hand }) {
    const handUrl = hand === 'left' ? '/models/left_hand.glb' : '/models/right_hand.glb';
    const { scene } = useGLTF(handUrl);

    const gloveMaterial = React.useMemo(() => new THREE.MeshStandardMaterial({
        color: new THREE.Color("#4f46e5"),
        emissive: new THREE.Color("#1f1a78"),
        emissiveIntensity: 0.2,
        roughness: 0.6,
        metalness: 0.1,
        side: THREE.FrontSide,
    }), []);

    const handGeometry = React.useMemo(() => {
        let geo = null;
        scene.traverse((child) => {
            if (child.isMesh && !geo) {
                // Clone the geometry to detach it from the SkinnedMesh constraints
                geo = child.geometry.clone();
            }
        });
        if (geo) {
            // Re-center bounding box to actual vertex mean 
            // so our visual offset calibration starts cleanly at 0,0,0
            geo.center();
        }
        return geo;
    }, [scene]);

    if (!handGeometry) return null;

    return (
        <mesh geometry={handGeometry} material={gloveMaterial} />
    );
}
useGLTF.preload('/models/left_hand.glb');
useGLTF.preload('/models/right_hand.glb');

function AvatarCharacter({ url, equipment }) {
    const { scene } = useGLTF(url);
    const [bones, setBones] = React.useState({
        head: null,
        leftHand: null,
        rightHand: null,
    });

    useEffect(() => {
        let headBone = null;
        let leftHandBone = null;
        let rightHandBone = null;

        scene.traverse((child) => {
            if (!child.isBone && child.type !== 'Bone') return;
            const name = (child.name || '').toLowerCase();

            if (!headBone && (name === 'head' || name === 'mixamorighead')) {
                headBone = child;
            }
            if (!leftHandBone && (name === 'lefthand' || name === 'mixamoriglefthand' || name === 'left_hand')) {
                leftHandBone = child;
            }
            if (!rightHandBone && (name === 'righthand' || name === 'mixamorigrighthand' || name === 'right_hand')) {
                rightHandBone = child;
            }
        });

        // Fallbacks if exact names aren't found
        if (!headBone || !leftHandBone || !rightHandBone) {
            scene.traverse((child) => {
                if (!child.isBone && child.type !== 'Bone') return;
                const name = (child.name || '').toLowerCase();
                if (!headBone && name.includes('head') && !name.includes('end')) headBone = child;
                if (!leftHandBone && name.includes('lefthand')) leftHandBone = child;
                if (!rightHandBone && name.includes('righthand')) rightHandBone = child;
            });
        }

        setBones({ head: headBone, leftHand: leftHandBone, rightHand: rightHandBone });
    }, [scene]);

    const hasGloves = equipment.includes('Wear Nitrile Gloves');
    const hasGoggles = equipment.includes('Wear Safety Goggles') || equipment.includes('Wear Splash Goggles');
    const hasFaceShield = equipment.includes('Wear Face Shield');

    // --- TEMPORARY LEVA CALIBRATION UI ---
    // User can tweak these in the browser to find perfect offsets,
    // and then provide us the final values to hardcode.
    // Note: Mixamo rigs are often 100x smaller (so we multiply our old defaults by 100)
    const [headOffsets, setHeadOffsets] = useControls('Head PPE', () => ({
        x: { value: 0, min: -200, max: 200, step: 0.05 },
        y: { value: 6, min: -200, max: 200, step: 0.05 },
        z: { value: 8, min: -200, max: 200, step: 0.05 },
        'Adj X': buttonGroup({
            '-0.5': (get) => setHeadOffsets({ x: get('Head PPE.x') - 0.5 }),
            '+0.5': (get) => setHeadOffsets({ x: get('Head PPE.x') + 0.5 })
        }),
        'Adj Y': buttonGroup({
            '-0.5': (get) => setHeadOffsets({ y: get('Head PPE.y') - 0.5 }),
            '+0.5': (get) => setHeadOffsets({ y: get('Head PPE.y') + 0.5 })
        }),
        'Adj Z': buttonGroup({
            '-0.5': (get) => setHeadOffsets({ z: get('Head PPE.z') - 0.5 }),
            '+0.5': (get) => setHeadOffsets({ z: get('Head PPE.z') + 0.5 })
        }),
        rotX: { value: 0, min: -Math.PI, max: Math.PI, step: 0.01 },
        rotY: { value: 0, min: -Math.PI, max: Math.PI, step: 0.01 },
        rotZ: { value: -Math.PI / 2, min: -Math.PI, max: Math.PI, step: 0.01 },
        'Adj rotX': buttonGroup({
            '-0.1': (get) => setHeadOffsets({ rotX: get('Head PPE.rotX') - 0.1 }),
            '+0.1': (get) => setHeadOffsets({ rotX: get('Head PPE.rotX') + 0.1 })
        }),
        'Adj rotY': buttonGroup({
            '-0.1': (get) => setHeadOffsets({ rotY: get('Head PPE.rotY') - 0.1 }),
            '+0.1': (get) => setHeadOffsets({ rotY: get('Head PPE.rotY') + 0.1 })
        }),
        'Adj rotZ': buttonGroup({
            '-0.1': (get) => setHeadOffsets({ rotZ: get('Head PPE.rotZ') - 0.1 }),
            '+0.1': (get) => setHeadOffsets({ rotZ: get('Head PPE.rotZ') + 0.1 })
        }),
        scale: { value: 120, min: 1, max: 1000, step: 1 },
    }), { collapsed: false });

    // Hardcoded perfect fit for Face Shield
    const FACE_SHIELD_OFFSET = {
        position: [-5.15, 10, 0],
        rotation: [-0.2, 1.65, 0.1492],
        scale: 90
    };


    // Format the Leva output for our components
    const HEAD_OFFSET = {
        position: [headOffsets.x, headOffsets.y, headOffsets.z],
        rotation: [headOffsets.rotX, headOffsets.rotY, headOffsets.rotZ],
        scale: headOffsets.scale
    };



    const LEFT_GLOVE_OFFSET = {
        position: [0, 0, 0],
        rotation: [-1.57, 1.57, 0],
        scale: 1.4
    };

    const RIGHT_GLOVE_OFFSET = {
        position: [0, 0, 0],
        rotation: [1.57, -1.57, 0],
        scale: 1.4
    };

    const GOGGLES_OFFSET = {
        position: [-6, 4, 0],
        rotation: [0, 1.57, 0],
        scale: 110
    };

    return (
        <group>
            <primitive object={scene} />

            {/* Debug UI within the Canvas */}
            <Html position={[0, 2.2, 0]} center>
                <div className="bg-black/80 text-white text-xs p-2 rounded whitespace-nowrap font-mono">
                    <div>Bones Found Status:</div>
                    <div className={bones.head ? "text-green-400" : "text-red-400"}>Head: {bones.head?.name || 'Missing'}</div>
                    <div className={bones.leftHand ? "text-green-400" : "text-red-400"}>L-Hand: {bones.leftHand?.name || 'Missing'}</div>
                    <div className={bones.rightHand ? "text-green-400" : "text-red-400"}>R-Hand: {bones.rightHand?.name || 'Missing'}</div>
                </div>
            </Html>

            {bones.rightHand && hasGloves && createPortal(
                <group
                    position={RIGHT_GLOVE_OFFSET.position}
                    rotation={RIGHT_GLOVE_OFFSET.rotation}
                    scale={RIGHT_GLOVE_OFFSET.scale}
                >
                    <RealisticGloveModel hand="right" />
                </group>,
                bones.rightHand
            )}

            {bones.leftHand && hasGloves && createPortal(
                <group
                    position={LEFT_GLOVE_OFFSET.position}
                    rotation={LEFT_GLOVE_OFFSET.rotation}
                    scale={LEFT_GLOVE_OFFSET.scale}
                >
                    <RealisticGloveModel hand="left" />
                </group>,
                bones.leftHand
            )}

            {bones.head && hasGoggles && createPortal(
                <group
                    position={GOGGLES_OFFSET.position}
                    rotation={GOGGLES_OFFSET.rotation}
                    scale={GOGGLES_OFFSET.scale}
                >
                    <GogglesModel />
                </group>,
                bones.head
            )}

            {bones.head && hasFaceShield && createPortal(
                <group
                    position={FACE_SHIELD_OFFSET.position}
                    rotation={FACE_SHIELD_OFFSET.rotation}
                    scale={FACE_SHIELD_OFFSET.scale}
                >
                    <FaceShieldModel />
                </group>,
                bones.head
            )}

        </group>
    );
}

export function AvatarViewer3D({
    equipment = [],
    onChange,
    height = '500px',
    className
}) {
    // Determine Model based on equipment
    const activeModelUrl = useMemo(() => {
        const hasLabCoat = equipment.includes('Wear Lab Coat');
        const hasHazmat = equipment.includes('Wear Acid Resistant Coat') || equipment.includes('Wear Apron');

        // Priority: Hazmat > Lab Coat > Casual
        if (hasHazmat) {
            return 'https://cdn.jsdelivr.net/gh/c-frame/valid-avatars-glb@c539a28/avatars/AIAN/AIAN_M_1_Util.glb';
        }
        if (hasLabCoat) {
            return 'https://cdn.jsdelivr.net/gh/c-frame/valid-avatars-glb@c539a28/avatars/AIAN/AIAN_M_1_Medi.glb';
        }
        // Default Casual Male
        return 'https://cdn.jsdelivr.net/gh/c-frame/valid-avatars-glb@c539a28/avatars/AIAN/AIAN_M_1_Casual.glb';
    }, [equipment]);

    const toggleEquip = (item) => {
        if (!onChange) return;
        const exists = equipment.includes(item);
        if (exists) {
            onChange(equipment.filter(e => e !== item));
        } else {
            // Logic to prevent conflicting coats
            let newEquip = [...equipment, item];
            if (item === 'Wear Lab Coat') {
                newEquip = newEquip.filter(e => e !== 'Wear Acid Resistant Coat');
            } else if (item === 'Wear Acid Resistant Coat') {
                newEquip = newEquip.filter(e => e !== 'Wear Lab Coat');
            }
            onChange(newEquip);
        }
    };

    const PPE_OPTIONS = [
        { id: 'Wear Lab Coat', label: 'Lab Coat', icon: Shirt, color: 'text-indigo-600', bg: 'bg-indigo-50' },
        { id: 'Wear Safety Goggles', label: 'Goggles', icon: Glasses, color: 'text-blue-600', bg: 'bg-blue-50' },
        { id: 'Wear Nitrile Gloves', label: 'Gloves', icon: Hand, color: 'text-purple-600', bg: 'bg-purple-50' },
        { id: 'Wear Face Shield', label: 'Face Shield', icon: Shield, color: 'text-orange-600', bg: 'bg-orange-50' },
        { id: 'Wear Acid Resistant Coat', label: 'Acid Coat', icon: HardHat, color: 'text-yellow-600', bg: 'bg-yellow-50' },
    ];

    return (
        <div
            className={clsx("w-full relative bg-gray-50 rounded-xl overflow-hidden border border-gray-200 flex", className)}
            style={{ height }}
        >
            <Leva
                fill={false}
                titleBar={true}
                drag={true}
                hideCopyButton={false}
                theme={{
                    space: { rowGap: '4px', colGap: '8px' },
                    sizes: { rootWidth: '320px', controlWidth: '160px' }
                }}
            />
            <Canvas shadows dpr={[1, 2]} camera={{ fov: 50, position: [0, 1.5, 3] }}>
                <Suspense fallback={<Loader />}>
                    <Stage environment="city" intensity={0.6} contactShadow={{ opacity: 0.5, blur: 2 }} adjustCamera={false}>
                        <AvatarCharacter url={activeModelUrl} equipment={equipment} />
                    </Stage>
                </Suspense>
                <OrbitControls
                    enableZoom={true}
                    autoRotate={false}
                    autoRotateSpeed={0.5}
                    makeDefault
                    minPolarAngle={Math.PI / 4}
                    maxPolarAngle={Math.PI / 2}
                    target={[0, 1, 0]}
                />
            </Canvas>

            {/* PPE Controls Overlay - Right Side */}
            <div className="absolute top-4 right-4 flex flex-col gap-2">
                <div className="bg-white/90 backdrop-blur shadow-sm border border-gray-100 p-2 rounded-xl flex flex-col gap-2">
                    <span className="text-[10px] font-bold text-gray-400 uppercase tracking-wider text-center mb-1">Wardrobe</span>

                    {PPE_OPTIONS.map((opt) => {
                        const isEquipped = equipment.includes(opt.id);
                        const Icon = opt.icon;

                        return (
                            <button
                                key={opt.id}
                                onClick={() => toggleEquip(opt.id)}
                                className={clsx(
                                    "flex items-center gap-2 px-3 py-2 rounded-lg text-xs font-medium transition-all w-32",
                                    isEquipped
                                        ? `${opt.bg} ${opt.color} border border-transparent shadow-sm`
                                        : "hover:bg-gray-100 text-gray-500 border border-transparent"
                                )}
                            >
                                <Icon size={14} className={isEquipped ? opt.color : "text-gray-400"} />
                                <span>{opt.label}</span>
                                {isEquipped && <div className="ml-auto w-1.5 h-1.5 rounded-full bg-current" />}
                            </button>
                        );
                    })}
                </div>
            </div>

            <div className="absolute bottom-4 left-4 pointer-events-none">
                <div className="bg-white/80 backdrop-blur-md px-3 py-1.5 rounded-full text-xs font-small text-gray-500 shadow-sm border border-white/50 flex flex-wrap gap-1 max-w-[200px]">
                    {equipment.length === 0 ? "No PPE Equipped" : equipment.map(e => e.replace('Wear ', '')).join(', ')}
                </div>
            </div>
        </div>
    );
}

// Preload models
useGLTF.preload('https://cdn.jsdelivr.net/gh/c-frame/valid-avatars-glb@c539a28/avatars/AIAN/AIAN_M_1_Casual.glb');
useGLTF.preload('https://cdn.jsdelivr.net/gh/c-frame/valid-avatars-glb@c539a28/avatars/AIAN/AIAN_M_1_Medi.glb');
useGLTF.preload('https://cdn.jsdelivr.net/gh/c-frame/valid-avatars-glb@c539a28/avatars/AIAN/AIAN_M_1_Util.glb');
