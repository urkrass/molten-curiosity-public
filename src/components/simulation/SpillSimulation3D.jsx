import React, { useRef, useMemo, useState, useEffect } from 'react';
import { Canvas, useFrame } from '@react-three/fiber';
import { Grid, Environment } from '@react-three/drei';
import * as THREE from 'three';

// --- Color Mapping ---
const getChemicalColor = (chemId) => {
    switch (chemId) {
        case 'acetone': return '#06b6d4'; // Cyan
        case 'ethanol': return '#3b82f6'; // Electric Blue
        case 'toluene': return '#d946ef'; // Fuchsia/Purple
        case 'hydrogen': return '#ef4444'; // Danger Red
        default: return '#06b6d4';
    }
};

// --- Procedural Irregular Blob (Physics-Based Spreading) ---
const PuddleBlob = ({ targetRadius, color, roomId, growthProgress }) => {
    const meshRef = useRef();
    const isEnclosed = roomId === 'hood' || roomId === 'cabinet';

    // Generate the "Base" Irregular Shape (Unit Scale) ONCE
    // We will scale and clamp this dynamically in useFrame
    const { basePositions } = useMemo(() => {
        const segments = 128; // Higher resolution for smooth curves
        const geom = new THREE.CircleGeometry(1, segments);
        const positionAttribute = geom.attributes.position;
        const count = positionAttribute.count;

        const basePos = [];

        for (let i = 0; i < count; i++) {
            const x = positionAttribute.getX(i);
            const y = positionAttribute.getY(i);

            if (i === 0) {
                basePos.push(new THREE.Vector2(0, 0));
                continue;
            }

            const angle = Math.atan2(y, x);
            // Smooth Organic Noise (Wobble)
            const noise = Math.sin(angle * 3) * 0.05 + Math.cos(angle * 5) * 0.05 + Math.sin(angle * 7) * 0.02;
            const r = 1.0 + noise;

            basePos.push(new THREE.Vector2(x * r, y * r));
        }

        return { basePositions: basePos };
    }, []);

    useFrame(() => {
        if (!meshRef.current) return;

        const positions = meshRef.current.geometry.attributes.position;
        const bounds = isEnclosed ? { x: 0.9, z: 0.7 } : { x: 10, z: 10 };
        const currentRadius = Math.max(0.001, targetRadius * growthProgress);

        for (let i = 0; i < basePositions.length; i++) {
            const base = basePositions[i];

            // 1. Scale relative to center
            let x = base.x * currentRadius;
            let y = base.y * currentRadius;

            // 2. Physics Clamp (Collision)
            x = Math.max(-bounds.x, Math.min(bounds.x, x));
            y = Math.max(-bounds.z, Math.min(bounds.z, y));

            positions.setXY(i, x, y);
        }

        positions.needsUpdate = true;
    });

    return (
        <mesh
            ref={meshRef}
            rotation={[-Math.PI / 2, 0, 0]}
            position={[0, 0.02, 0]}
            renderOrder={4}
        >
            <circleGeometry args={[1, 128]} />
            <meshPhysicalMaterial
                color={color}
                transparent
                opacity={0.9}
                roughness={0.2}
                metalness={0.1}
                transmission={0}
                side={THREE.DoubleSide}
            />
        </mesh>
    );
};

// --- Vapor Field V3 (Deterministic render order, two-zone haze) ---
const VaporField = ({ isGas, puddleRadius, growthProgress, roomId, color, density = 1.0, concentrationPct = 0, ventilationAch = 0, releaseActive = false }) => {
    const nearCount = isGas ? 420 : 520;
    const loftCount = isGas ? 260 : 180;
    const nearRef = useRef(null);
    const loftRef = useRef(null);
    const nearParticlesRef = useRef([]);
    const loftParticlesRef = useRef([]);
    const dummy = useMemo(() => new THREE.Object3D(), []);

    const isEnclosed = roomId === 'hood' || roomId === 'cabinet';
    const bounds = isEnclosed ? { x: 0.9, z: 0.7 } : { x: 10, z: 10 };
    const isHeavy = density > 1.0;

    const vaporColor = useMemo(() => {
        const base = new THREE.Color(color || '#a78bfa');
        return base.lerp(new THREE.Color('#ffffff'), 0.25);
    }, [color]);

    const texture = useMemo(() => {
        const canvas = document.createElement('canvas');
        const size = 96;
        canvas.width = size;
        canvas.height = size;
        const ctx = canvas.getContext('2d');
        const gradient = ctx.createRadialGradient(size / 2, size / 2, 4, size / 2, size / 2, size / 2);
        gradient.addColorStop(0, 'rgba(255,255,255,0.55)');
        gradient.addColorStop(0.45, 'rgba(255,255,255,0.2)');
        gradient.addColorStop(1, 'rgba(255,255,255,0)');
        ctx.fillStyle = gradient;
        ctx.fillRect(0, 0, size, size);
        const tex = new THREE.CanvasTexture(canvas);
        tex.needsUpdate = true;
        return tex;
    }, []);

    useEffect(() => {
        nearParticlesRef.current = Array.from({ length: nearCount }).map(() => ({
            x: 0,
            z: 0,
            y: isGas ? 0.16 : 0.09,
            vx: (Math.random() - 0.5) * 0.05,
            vz: (Math.random() - 0.5) * 0.05,
            phase: Math.random() * Math.PI * 2,
            size: Math.random() * 0.2 + 0.15,
        }));
        loftParticlesRef.current = Array.from({ length: loftCount }).map(() => ({
            x: 0,
            z: 0,
            y: isGas ? 0.38 : 0.16,
            vx: (Math.random() - 0.5) * 0.035,
            vz: (Math.random() - 0.5) * 0.035,
            phase: Math.random() * Math.PI * 2,
            size: Math.random() * 0.24 + 0.18,
        }));
    }, [nearCount, loftCount, isGas]);

    const clampToBounds = (p) => {
        if (!isEnclosed) {
            return;
        }

        const nx = p.x / bounds.x;
        const nz = p.z / bounds.z;
        const d = Math.sqrt(nx * nx + nz * nz);
        if (d > 1) {
            p.x = (nx / d) * bounds.x;
            p.z = (nz / d) * bounds.z;
            p.vx *= -0.2;
            p.vz *= -0.2;
        }
    };

    const updateLayer = (mesh, particles, radius, dt, elapsed, riseOffset) => {
        for (let i = 0; i < particles.length; i += 1) {
            const p = particles[i];

            if (Math.abs(p.x) < 0.001 && Math.abs(p.z) < 0.001) {
                const a = Math.random() * Math.PI * 2;
                const r = Math.sqrt(Math.random()) * radius;
                p.x = Math.cos(a) * r;
                p.z = Math.sin(a) * r;
            }

            const drift = isGas ? 0.028 : 0.018;
            p.vx += (Math.random() - 0.5) * dt * drift;
            p.vz += (Math.random() - 0.5) * dt * drift;
            p.vx *= 0.988;
            p.vz *= 0.988;

            const dist = Math.sqrt(p.x * p.x + p.z * p.z) || 1;
            const dirX = p.x / dist;
            const dirZ = p.z / dist;
            const outward = isGas ? 0.018 : 0.01;

            p.x += (p.vx + dirX * outward + Math.sin(p.phase + elapsed * 0.2) * 0.01) * dt;
            p.z += (p.vz + dirZ * outward + Math.cos(p.phase + elapsed * 0.18) * 0.01) * dt;

            if (isHeavy) {
                const targetY = (isGas ? 0.14 : 0.085) + riseOffset;
                p.y += (targetY - p.y) * dt * 3;
            } else {
                const targetY = 0.2 + riseOffset;
                p.y += (targetY - p.y) * dt * 1.5;
                p.y += dt * 0.015;
            }

            clampToBounds(p);

            const size = p.size * (isGas ? 1.25 : 1.05) * (riseOffset > 0 ? 1.2 : 1);
            dummy.position.set(p.x, p.y, p.z);
            dummy.scale.set(size, size, size);
            dummy.lookAt(0, p.y, 6);
            dummy.updateMatrix();
            mesh.setMatrixAt(i, dummy.matrix);
        }

        mesh.instanceMatrix.needsUpdate = true;
    };

    useFrame((state, delta) => {
        if (!nearRef.current || !loftRef.current) {
            return;
        }

        const dt = Math.min(delta, 0.06);
        const activeMix = releaseActive && (puddleRadius > 0 || concentrationPct > 0.0005);

        if (!activeMix) {
            for (let i = 0; i < nearCount; i += 1) {
                dummy.position.set(0, -12, 0);
                dummy.scale.set(0, 0, 0);
                dummy.updateMatrix();
                nearRef.current.setMatrixAt(i, dummy.matrix);
            }
            nearRef.current.instanceMatrix.needsUpdate = true;

            for (let i = 0; i < loftCount; i += 1) {
                dummy.position.set(0, -12, 0);
                dummy.scale.set(0, 0, 0);
                dummy.updateMatrix();
                loftRef.current.setMatrixAt(i, dummy.matrix);
            }
            loftRef.current.instanceMatrix.needsUpdate = true;
            return;
        }

        const baseRadius = Math.max(0.12, puddleRadius * Math.max(growthProgress, 0.1));
        const nearRadius = baseRadius * (isGas ? 1.45 : 1.2);
        const loftRadius = baseRadius * (isGas ? 1.75 : 1.45);

        updateLayer(nearRef.current, nearParticlesRef.current, nearRadius, dt, state.clock.elapsedTime, 0);
        updateLayer(loftRef.current, loftParticlesRef.current, loftRadius, dt, state.clock.elapsedTime, isGas ? 0.14 : 0.05);
    });

    const concentrationFactor = THREE.MathUtils.clamp(concentrationPct / 0.45, 0, 1.2);
    const ventilationFactor = THREE.MathUtils.clamp(1 - ventilationAch / 16, 0.35, 1);
    const active = releaseActive ? 1 : 0;
    const nearOpacity = active * (0.12 + concentrationFactor * (isGas ? 0.12 : 0.16)) * ventilationFactor;
    const loftOpacity = active * (0.07 + concentrationFactor * (isGas ? 0.1 : 0.12)) * ventilationFactor;

    return (
        <group>
            <instancedMesh ref={nearRef} args={[null, null, nearCount]} renderOrder={6}>
                <planeGeometry args={[1, 1]} />
                <meshBasicMaterial
                    map={texture}
                    transparent
                    opacity={nearOpacity}
                    depthWrite={false}
                    depthTest={false}
                    toneMapped={false}
                    color={vaporColor}
                    blending={THREE.NormalBlending}
                    side={THREE.DoubleSide}
                />
            </instancedMesh>

            <instancedMesh ref={loftRef} args={[null, null, loftCount]} renderOrder={7}>
                <planeGeometry args={[1, 1]} />
                <meshBasicMaterial
                    map={texture}
                    transparent
                    opacity={loftOpacity}
                    depthWrite={false}
                    depthTest={false}
                    toneMapped={false}
                    color={vaporColor}
                    blending={THREE.NormalBlending}
                    side={THREE.DoubleSide}
                />
            </instancedMesh>
        </group>
    );
};


// --- Environment Models ---
const RoomEnvironment = ({ roomId }) => {
    if (roomId === 'hood') {
        return (
            <group>
                <mesh position={[0, -0.05, 0]} rotation={[-Math.PI / 2, 0, 0]}>
                    <planeGeometry args={[2, 1.5]} />
                    <meshStandardMaterial color="#64748b" roughness={0.2} />
                </mesh>
                <mesh position={[0, 1, -0.75]}> <boxGeometry args={[2, 2, 0.05]} /> <meshStandardMaterial color="#cbd5e1" /> </mesh>
                <mesh position={[-1, 1, 0]}> <boxGeometry args={[0.05, 2, 1.5]} /> <meshPhysicalMaterial color="#bae6fd" transmission={0.9} transparent opacity={0.3} roughness={0} /> </mesh>
                <mesh position={[1, 1, 0]}> <boxGeometry args={[0.05, 2, 1.5]} /> <meshPhysicalMaterial color="#bae6fd" transmission={0.9} transparent opacity={0.3} roughness={0} /> </mesh>
                <mesh position={[0, 2, 0]}> <boxGeometry args={[2.1, 0.1, 1.6]} /> <meshStandardMaterial color="#475569" /> </mesh>
                <Grid position={[0, 0.01, 0]} args={[2, 1.5]} cellSize={0.2} cellColor="#94a3b8" sectionSize={1} fadeDistance={5} />
            </group>
        );
    }
    if (roomId === 'cabinet') {
        return (
            <group>
                <mesh position={[0, -0.05, 0]} rotation={[-Math.PI / 2, 0, 0]}>
                    <planeGeometry args={[2, 1.5]} />
                    <meshStandardMaterial color="#94a3b8" metalness={0.6} roughness={0.4} />
                </mesh>
                <mesh position={[0, 0.05, 0.75]}> <boxGeometry args={[2.0, 0.1, 0.05]} /> <meshStandardMaterial color="#fab005" /> </mesh>
                <mesh position={[0, 0.05, -0.75]}> <boxGeometry args={[2.0, 0.1, 0.05]} /> <meshStandardMaterial color="#fab005" /> </mesh>
                <mesh position={[-1, 0.05, 0]}> <boxGeometry args={[0.05, 0.1, 1.5]} /> <meshStandardMaterial color="#fab005" /> </mesh>
                <mesh position={[1, 0.05, 0]}> <boxGeometry args={[0.05, 0.1, 1.5]} /> <meshStandardMaterial color="#fab005" /> </mesh>
                <mesh position={[0, 1, -0.75]}> <boxGeometry args={[2, 2, 0.05]} /> <meshStandardMaterial color="#eab308" metalness={0.1} /> </mesh>
                <mesh position={[-1, 1, 0]}> <boxGeometry args={[0.05, 2, 1.5]} /> <meshStandardMaterial color="#eab308" metalness={0.1} /> </mesh>
                <mesh position={[1, 1, 0]}> <boxGeometry args={[0.05, 2, 1.5]} /> <meshStandardMaterial color="#eab308" metalness={0.1} /> </mesh>
                <mesh position={[0, 1.2, -0.7]}> <boxGeometry args={[1.9, 0.05, 0.5]} /> <meshStandardMaterial color="#d4d4d8" /> </mesh>
                <mesh position={[0, 2, 0]}> <boxGeometry args={[2.1, 0.1, 1.6]} /> <meshStandardMaterial color="#eab308" /> </mesh>
                <Grid position={[0, 0.01, 0]} args={[2, 1.5]} cellSize={0.2} cellColor="#713f12" sectionSize={1} fadeDistance={5} />
            </group>
        );
    }
    return <Grid position={[0, -0.01, 0]} args={[20, 20]} cellSize={1} cellColor="#64748b" sectionColor="#94a3b8" fadeDistance={15} />;
};

export const SpillSimulation3D = ({ chemical, spillAmount, evaporationProgress, roomId, concentrationPct = 0, ventilationAch = 0, releaseActive = false }) => {
    const [growthProgress, setGrowthProgress] = useState(0);
    useEffect(() => {
        setGrowthProgress(0);
        let start = null; const duration = 5000;
        const animate = (timestamp) => {
            if (!start) start = timestamp;
            const progress = timestamp - start;
            const t = Math.min(progress / duration, 1.0);
            const ease = 1 - Math.pow(1 - t, 3);
            setGrowthProgress(ease);
            if (t < 1.0) requestAnimationFrame(animate);
        };
        const handle = requestAnimationFrame(animate);
        return () => cancelAnimationFrame(handle);
    }, [spillAmount]);

    const isGas = chemical?.type === 'gas';
    const startRadius = Math.sqrt(spillAmount / 100);
    const cameraPos = roomId === 'hood' || roomId === 'cabinet' ? [0, 1.5, 3] : [0, 3, 6];

    // Dynamic Color Mapping
    const themeColor = getChemicalColor(chemical?.id);

    return (
        <Canvas camera={{ position: cameraPos, fov: 45 }}>
            <color attach="background" args={['#1e293b']} />
            <ambientLight intensity={2} />
            <Environment preset="city" />
            <RoomEnvironment roomId={roomId} />
            {!isGas && (
                <PuddleBlob targetRadius={startRadius} color={themeColor} roomId={roomId} growthProgress={growthProgress} />
            )}
            {isGas && (
                <mesh position={[0, 0, 0]}> <cylinderGeometry args={[0.05, 0.1, 0.5]} /> <meshBasicMaterial color={themeColor} /> </mesh>
            )}
            <VaporField
                isGas={isGas}
                puddleRadius={startRadius}
                growthProgress={growthProgress}
                roomId={roomId}
                color={themeColor}
                density={chemical?.vaporDensity}
                concentrationPct={concentrationPct}
                ventilationAch={ventilationAch}
                releaseActive={releaseActive || spillAmount > 0 || evaporationProgress > 0}
            />
        </Canvas>
    );
};
