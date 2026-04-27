import React, { useMemo, useRef } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import clsx from 'clsx';

const GRID_X = 140;
const GRID_Z = 120;
const POINT_SPACING = 0.42;

const DotField = () => {
    const pointsRef = useRef(null);
    const { camera } = useThree();

    const { basePositions, animatedPositions } = useMemo(() => {
        const count = GRID_X * GRID_Z;
        const base = new Float32Array(count * 3);
        const animated = new Float32Array(count * 3);

        for (let z = 0; z < GRID_Z; z += 1) {
            for (let x = 0; x < GRID_X; x += 1) {
                const index = z * GRID_X + x;
                const i3 = index * 3;
                const centeredX = (x - GRID_X / 2) * POINT_SPACING;
                const depthZ = 6 - z * POINT_SPACING;

                base[i3] = centeredX;
                base[i3 + 1] = 0;
                base[i3 + 2] = depthZ;

                animated[i3] = centeredX;
                animated[i3 + 1] = 0;
                animated[i3 + 2] = depthZ;
            }
        }

        return { basePositions: base, animatedPositions: animated };
    }, []);

    useFrame(({ clock }) => {
        const points = pointsRef.current;
        if (!points) {
            return;
        }

        const time = clock.getElapsedTime() * 1.0;
        const positionAttribute = points.geometry.getAttribute('position');
        const array = positionAttribute.array;

        for (let i = 0; i < GRID_X * GRID_Z; i += 1) {
            const i3 = i * 3;
            const x = basePositions[i3];
            const z = basePositions[i3 + 2];

            const depth = Math.max(0, Math.min(1, ((-z) + 8) / 46));
            const swell = Math.sin(z * 0.34 - time * 1.35) * 0.22;
            const cross = Math.sin((x + z) * 0.16 - time * 1.05) * 0.14;
            const detail = Math.cos(x * 0.32 + time * 1.6) * 0.08;

            array[i3 + 1] = (swell + cross + detail) * (0.3 + depth * 1.05);
        }

        positionAttribute.needsUpdate = true;

        points.position.y = -2.75;
        camera.position.set(0, 1.15, 7.2);
        camera.lookAt(0, -0.35, -24);
    });

    return (
        <points ref={pointsRef} frustumCulled={false}>
            <bufferGeometry>
                <bufferAttribute attach="attributes-position" args={[animatedPositions, 3]} />
            </bufferGeometry>
            <pointsMaterial
                color="#000000"
                size={0.046}
                sizeAttenuation
                transparent
                opacity={0.8}
                depthWrite={false}
            />
        </points>
    );
};

export const DottedSurface = ({ className, children }) => {
    return (
        <div className={clsx('relative overflow-hidden bg-white', className)}>
            <Canvas
                className="absolute inset-0"
                dpr={[1, 1.5]}
                camera={{ position: [0, 1.15, 7.2], fov: 43 }}
                gl={{ antialias: true, alpha: true, powerPreference: 'high-performance' }}
            >
                <color attach="background" args={['#ffffff']} />
                <fog attach="fog" args={['#ffffff', 12, 58]} />
                <ambientLight intensity={0.46} />
                <pointLight position={[4, 5, 10]} intensity={6} color="#ffffff" distance={40} decay={2} />
                <DotField />
            </Canvas>
            {children}
        </div>
    );
};
