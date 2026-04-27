import React, { Suspense, useMemo } from 'react';
import { OrbitControls } from '@react-three/drei';
import { SceneCanvas } from './SceneCanvas';
import { AssetModel } from './AssetModel';
import { getSceneAsset } from '../assets/registry';
import { resolveObjectStageCamera } from './sceneUtils';

export const ObjectStage = ({
  assetId,
  ariaLabel,
  onInspect,
  className = '',
  dataTestId,
  rotation = [0, -0.18, 0],
  children,
}) => {
  const asset = getSceneAsset(assetId);
  const camera = useMemo(() => resolveObjectStageCamera({ asset }), [asset]);
  const preset = asset.cameraPreset || {};

  const handleKeyboardInspect = (event) => {
    if (!onInspect || !['Enter', ' '].includes(event.key)) return;
    event.preventDefault();
    onInspect();
  };

  return (
    <div
      className={`${className} outline-none focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 focus-visible:ring-offset-2`}
      role={onInspect ? 'button' : 'img'}
      tabIndex={onInspect ? 0 : undefined}
      aria-label={onInspect ? `${ariaLabel} Drag to rotate. Press Enter or click to inspect.` : ariaLabel}
      data-testid={dataTestId}
      onClick={onInspect}
      onKeyDown={handleKeyboardInspect}
    >
      <SceneCanvas
        aria-hidden="true"
        fallbackLabel="3D object preview unavailable"
        camera={{ position: camera.position, fov: camera.fov }}
        dpr={[1, 1.5]}
      >
        <ambientLight intensity={1.05} />
        <directionalLight position={[4, 5, 4]} intensity={1.05} />
        <directionalLight position={[-3, 4, 2]} intensity={0.46} />
        <Suspense fallback={null}>
          <group rotation={rotation}>
            <AssetModel assetId={assetId}>
              {children}
            </AssetModel>
          </group>
        </Suspense>
        <OrbitControls
          enablePan={false}
          enableZoom={false}
          rotateSpeed={preset.rotateSpeed || 0.65}
          target={camera.target}
          minDistance={camera.distance}
          maxDistance={camera.distance}
          minPolarAngle={preset.minPolarAngle || Math.PI / 2.8}
          maxPolarAngle={preset.maxPolarAngle || Math.PI / 1.8}
        />
      </SceneCanvas>
    </div>
  );
};
