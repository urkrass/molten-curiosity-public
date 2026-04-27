import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useFrame } from '@react-three/fiber';
import {
  buildLiquidGeometry,
  clampVolumeMl,
  getLabVesselSpec,
} from './vesselProfile';

const useAnimatedVolume = ({ assetId, currentMl, previewMl, animation, capacityMl }) => {
  const spec = getLabVesselSpec(assetId);
  const target = clampVolumeMl(animation?.toMl ?? previewMl ?? currentMl, capacityMl || spec.nominalCapacityMl);
  const [displayMl, setDisplayMl] = useState(animation ? clampVolumeMl(animation.fromMl, capacityMl || spec.nominalCapacityMl) : target);
  const targetRef = useRef(target);
  const animationKey = animation?.key || `${assetId}:${target}`;

  useEffect(() => {
    targetRef.current = target;
  }, [target]);

  useEffect(() => {
    if (!animation) return;
    setDisplayMl(clampVolumeMl(animation.fromMl, capacityMl || spec.nominalCapacityMl));
    targetRef.current = target;
  }, [animation, animationKey, capacityMl, spec.nominalCapacityMl, target]);

  useFrame((_, delta) => {
    setDisplayMl((current) => {
      const next = targetRef.current;
      if (Math.abs(current - next) < 1) return next;
      return current + (next - current) * Math.min(1, delta * 2.7);
    });
  });

  return displayMl;
};

export const CalibratedLiquidVolume = ({
  assetId,
  currentMl = 0,
  previewMl = null,
  capacityMl = null,
  animation = null,
  color = '#14b8a6',
  opacity = 0.66,
}) => {
  const spec = getLabVesselSpec(assetId);
  const effectiveCapacity = capacityMl || spec.nominalCapacityMl;
  const displayMl = useAnimatedVolume({ assetId, currentMl, previewMl, animation, capacityMl: effectiveCapacity });
  const specMl = effectiveCapacity && effectiveCapacity !== spec.nominalCapacityMl
    ? (clampVolumeMl(displayMl, effectiveCapacity) / effectiveCapacity) * spec.nominalCapacityMl
    : clampVolumeMl(displayMl, spec.brimCapacityMl || spec.nominalCapacityMl);

  const geometry = useMemo(
    () => buildLiquidGeometry({ spec, volumeMl: specMl }),
    [spec, specMl]
  );

  useEffect(() => () => geometry?.dispose(), [geometry]);

  if (!geometry) return null;

  return (
    <mesh geometry={geometry} name={spec.meshNames?.liquidVolume || 'liquid_volume_runtime'} renderOrder={2}>
      <meshStandardMaterial
        color={color}
        roughness={spec.liquidMaterial?.roughness ?? 0.18}
        metalness={0}
        transparent
        opacity={spec.liquidMaterial?.opacity ?? opacity}
        depthWrite={false}
      />
    </mesh>
  );
};
