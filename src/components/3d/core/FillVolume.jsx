import React, { useEffect, useRef, useState } from 'react';
import { useFrame } from '@react-three/fiber';
import { getSceneAsset } from '../assets/registry';
import { clampFillPercent } from './sceneUtils';

export const FillVolume = ({
  assetId,
  percent,
  animation = null,
  color = '#14b8a6',
  opacity = 0.68,
}) => {
  const asset = getSceneAsset(assetId);
  const volume = asset.fillVolume || {};
  const targetPercent = clampFillPercent(animation?.toPercent ?? percent);
  const [displayFill, setDisplayFill] = useState(animation ? clampFillPercent(animation.fromPercent) : targetPercent);
  const targetRef = useRef(targetPercent);
  const animationKey = animation?.key || `${assetId}:${targetPercent}`;

  useEffect(() => {
    targetRef.current = targetPercent;
  }, [targetPercent]);

  useEffect(() => {
    if (!animation) return;
    setDisplayFill(clampFillPercent(animation.fromPercent));
    targetRef.current = targetPercent;
  }, [animation, animationKey, targetPercent]);

  useFrame((_, delta) => {
    setDisplayFill((current) => {
      const target = targetRef.current;
      if (Math.abs(current - target) < 0.2) return target;
      return current + (target - current) * Math.min(1, delta * 2.8);
    });
  });

  const fillRatio = clampFillPercent(displayFill) / 100;
  if (fillRatio <= 0.005) return null;

  const radius = volume.radius || 0.45;
  const fullHeight = volume.height || 1;
  const bottom = volume.bottom || 0;
  const liquidHeight = Math.max(0.035, fullHeight * fillRatio);
  const surfaceY = bottom + liquidHeight - (volume.surfaceYInset || 0);

  return (
    <group>
      <mesh position={[0, bottom + liquidHeight / 2, 0]} scale={[radius, liquidHeight, radius]}>
        <cylinderGeometry args={[1, 1, 1, 96]} />
        <meshStandardMaterial color={color} roughness={0.22} transparent opacity={opacity} depthWrite={false} />
      </mesh>
      <mesh position={[0, surfaceY, 0]} rotation={[Math.PI / 2, 0, 0]} scale={[radius, radius, radius]}>
        <circleGeometry args={[1, 96]} />
        <meshStandardMaterial color={color} roughness={0.16} transparent opacity={Math.min(0.9, opacity + 0.12)} depthWrite={false} />
      </mesh>
    </group>
  );
};
