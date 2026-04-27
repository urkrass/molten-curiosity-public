import React, { useEffect, useMemo } from 'react';
import { useGLTF } from '@react-three/drei';
import { getSceneAsset } from '../assets/registry';
import { cloneSceneWithMaterialOverrides, getObjectBounds } from './sceneUtils';

export const AssetModel = ({
  assetId,
  scale,
  pivot,
  materialOverrides,
  onBounds,
  children,
}) => {
  const asset = getSceneAsset(assetId);
  const { scene } = useGLTF(asset.url);
  const object = useMemo(
    () => cloneSceneWithMaterialOverrides(scene, materialOverrides || asset.materialOverrides),
    [asset.materialOverrides, materialOverrides, scene]
  );
  const resolvedScale = scale ?? asset.defaultScale ?? 1;
  const resolvedPivot = pivot || asset.pivot || [0, 0, 0];
  const bounds = useMemo(() => getObjectBounds(object), [object]);

  useEffect(() => {
    onBounds?.(bounds);
  }, [bounds, onBounds]);

  return (
    <group scale={[resolvedScale, resolvedScale, resolvedScale]} position={[-resolvedPivot[0], -resolvedPivot[1], -resolvedPivot[2]]}>
      <primitive object={object} />
      {children}
    </group>
  );
};

export const preloadAssetModel = (assetId) => {
  const asset = getSceneAsset(assetId);
  useGLTF.preload(asset.url);
};
