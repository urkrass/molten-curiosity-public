import React, { useRef, useState } from 'react';
import { Canvas, useFrame } from '@react-three/fiber';
import { OrbitControls, Html, Float } from '@react-three/drei';

const Atom = ({ position, color, radius, label, onClick }) => {
    const [hovered, setHover] = useState(false);

    return (
        <group position={position}>
            <mesh
                onPointerOver={() => setHover(true)}
                onPointerOut={() => setHover(false)}
                onClick={onClick}
                scale={hovered ? 1.2 : 1}
            >
                <sphereGeometry args={[radius, 32, 32]} />
                <meshStandardMaterial
                    color={color}
                    roughness={0.3}
                    metalness={0.2}
                />
            </mesh>
            {label && (
                <Html distanceFactor={10} position={[radius, radius, 0]}>
                    <div className="bg-black/80 text-white px-2 py-1 rounded text-xs whitespace-nowrap backdrop-blur-sm pointer-events-none">
                        {label}
                    </div>
                </Html>
            )}
        </group>
    );
};

const Bond = ({ start, end, radius = 0.15, color = "#9ca3af" }) => {
    const startVec = new THREE.Vector3(...start);
    const endVec = new THREE.Vector3(...end);
    const direction = new THREE.Vector3().subVectors(endVec, startVec);
    const length = direction.length();

    // Position is midpoint
    const position = new THREE.Vector3().addVectors(startVec, endVec).multiplyScalar(0.5);

    // Quaternion for rotation
    const quaternion = new THREE.Quaternion();
    quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), direction.clone().normalize());

    return (
        <mesh position={position} quaternion={quaternion}>
            <cylinderGeometry args={[radius, radius, length, 16]} />
            <meshStandardMaterial color={color} roughness={0.4} />
        </mesh>
    );
};

import * as THREE from 'three';

const Molecule = () => {
    // Ethanol Structure (C2H5OH)
    // Approximate coordinates for visual representation
    const c1 = [0, 0, 0];       // Carbon 1
    const c2 = [1.5, 0.5, 0];   // Carbon 2
    const o = [2.5, -0.5, 0.5]; // Oxygen
    const h_o = [3.2, -0.2, 0.3]; // Hydrogen on Oxygen

    // Hydrogens on C1
    const h1_1 = [-0.5, 0.8, 0.5];
    const h1_2 = [-0.5, -0.8, 0.5];
    const h1_3 = [-0.5, 0, -1.0];

    // Hydrogens on C2
    const h2_1 = [1.5, 1.3, 0.5];
    const h2_2 = [1.5, 0.5, -1.0];

    return (
        <Float speed={2} rotationIntensity={0.5} floatIntensity={0.5}>
            <group>
                {/* Atoms */}
                <Atom position={c1} color="#1f2937" radius={0.5} label="Carbon (C)" />
                <Atom position={c2} color="#1f2937" radius={0.5} label="Carbon (C)" />
                <Atom position={o} color="#ef4444" radius={0.45} label="Oxygen (O) - Polar End" />

                {/* Hydrogens */}
                <Atom position={h_o} color="#f3f4f6" radius={0.3} />
                <Atom position={h1_1} color="#f3f4f6" radius={0.3} />
                <Atom position={h1_2} color="#f3f4f6" radius={0.3} />
                <Atom position={h1_3} color="#f3f4f6" radius={0.3} />
                <Atom position={h2_1} color="#f3f4f6" radius={0.3} />
                <Atom position={h2_2} color="#f3f4f6" radius={0.3} />

                {/* Bonds */}
                <Bond start={c1} end={c2} />
                <Bond start={c2} end={o} />
                <Bond start={o} end={h_o} />

                {/* C1 Hydrogens */}
                <Bond start={c1} end={h1_1} />
                <Bond start={c1} end={h1_2} />
                <Bond start={c1} end={h1_3} />

                {/* C2 Hydrogens */}
                <Bond start={c2} end={h2_1} />
                <Bond start={c2} end={h2_2} />
            </group>
        </Float>
    );
};

export const EthanolMolecule3D = () => {
    return (
        <div className="card w-full h-[500px] border border-gray-200 rounded-xl overflow-hidden bg-gradient-to-br from-slate-50 to-white relative">
            <div className="absolute top-4 left-4 z-10">
                <h3 className="text-lg font-bold text-gray-900">Ethanol Molecule (C₂H₅OH)</h3>
                <p className="text-sm text-gray-500">Interactive 3D View • Drag to rotate</p>
            </div>

            <Canvas camera={{ position: [0, 0, 6], fov: 45 }}>
                <ambientLight intensity={0.7} />
                <directionalLight position={[5, 5, 5]} intensity={1} castShadow />
                <pointLight position={[-5, -5, -5]} intensity={0.5} color="blue" />

                <Molecule />

                <OrbitControls enableZoom={true} minDistance={3} maxDistance={10} />
            </Canvas>
        </div>
    );
};
