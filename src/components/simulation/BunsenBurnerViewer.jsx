import React, { useRef } from 'react';
import { Canvas, useFrame } from '@react-three/fiber';
import { OrbitControls, Stage, Float } from '@react-three/drei';

const BunsenBurnerModel = () => {
    // Procedural Bunsen Burner
    return (
        <group position={[0, -1, 0]}>
            {/* Base */}
            <mesh position={[0, 0.2, 0]} castShadow receiveShadow>
                <cylinderGeometry args={[1.2, 1.4, 0.4, 32]} />
                <meshStandardMaterial color="#374151" metalness={0.6} roughness={0.2} />
            </mesh>

            {/* Neck / Tube */}
            <mesh position={[0, 1.5, 0]} castShadow receiveShadow>
                <cylinderGeometry args={[0.3, 0.3, 2.5, 32]} />
                <meshStandardMaterial color="#9ca3af" metalness={0.8} roughness={0.2} />
            </mesh>

            {/* Collar (Air intake) */}
            <mesh position={[0, 0.8, 0]} castShadow receiveShadow>
                <cylinderGeometry args={[0.35, 0.35, 0.5, 32]} />
                <meshStandardMaterial color="#d1d5db" metalness={0.8} roughness={0.2} />
            </mesh>

            {/* Gas Inlet */}
            <mesh position={[0.8, 0.3, 0]} rotation={[0, 0, -Math.PI / 2]} castShadow receiveShadow>
                <cylinderGeometry args={[0.15, 0.1, 1.0, 16]} />
                <meshStandardMaterial color="#b45309" metalness={0.5} roughness={0.4} />
            </mesh>

            {/* Flame */}
            <Float speed={5} rotationIntensity={0.1} floatIntensity={0.2}>
                <mesh position={[0, 3.2, 0]}>
                    <coneGeometry args={[0.2, 1.5, 16]} />
                    <meshStandardMaterial
                        color="#facc15"
                        emissive="#f59e0b"
                        emissiveIntensity={2}
                        transparent
                        opacity={0.8}
                        toneMapped={false}
                    />
                </mesh>
                {/* Inner Blue Flame */}
                <mesh position={[0, 2.8, 0]}>
                    <coneGeometry args={[0.1, 0.8, 16]} />
                    <meshStandardMaterial
                        color="#3b82f6"
                        emissive="#2563eb"
                        emissiveIntensity={4}
                        transparent
                        opacity={0.9}
                        toneMapped={false}
                    />
                </mesh>
            </Float>
        </group>
    );
};

export const BunsenBurnerViewer = () => {
    return (
        <div className="card w-full h-[500px] border border-gray-200 rounded-xl overflow-hidden bg-gradient-to-br from-gray-50 to-gray-100 relative">
            <div className="absolute top-4 left-4 z-10">
                <h3 className="text-lg font-bold text-gray-900">Bunsen Burner</h3>
                <p className="text-sm text-gray-500">Standard Lab Equipment • 3D View</p>
            </div>

            <Canvas camera={{ position: [0, 2, 5], fov: 45 }}>
                <ambientLight intensity={0.5} />
                <directionalLight position={[5, 10, 5]} intensity={1} castShadow />
                <pointLight position={[-2, 5, -2]} color="orange" intensity={0.5} />

                <Stage environment="city" intensity={0.5} contactShadow={false} adjustCamera={false}>
                    <BunsenBurnerModel />
                </Stage>

                <OrbitControls makeDefault minPolarAngle={0} maxPolarAngle={Math.PI / 2} />
            </Canvas>
        </div>
    );
};
