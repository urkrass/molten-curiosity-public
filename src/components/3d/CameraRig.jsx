import React, { useEffect } from 'react';
import { useThree, useFrame } from '@react-three/fiber';
import * as THREE from 'three';

export const CameraRig = ({
    targetX = null,
    minZ = 5,
    maxZ = 35,
    cameraY = 2,
    lookAtY = 2,
    lookAtZ = 0,
    enableFreeLook = false
}) => {
    const { camera } = useThree();

    // Smooth movement parameters
    const lerpSpeed = 0.1;

    useFrame((state, delta) => {
        // Enforce Height
        camera.position.y = cameraY;

        // X-Axis Logic
        if (targetX !== null) {
            // Smoothly interpolate current X to target X
            camera.position.x = THREE.MathUtils.lerp(camera.position.x, targetX, lerpSpeed);
        }

        camera.lookAt(camera.position.x, lookAtY, lookAtZ);
    });

    useEffect(() => {
        // Initial set if needed
        if (targetX !== null && Math.abs(camera.position.x - targetX) > 50) {
            camera.position.x = targetX;
        }
    }, []);

    return null;
};
