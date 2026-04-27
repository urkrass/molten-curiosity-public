import * as THREE from 'three';

let webglSupport;

export const clampFillPercent = (value) => Math.max(0, Math.min(100, Number(value || 0)));

export const supportsWebGL = () => {
  if (typeof window === 'undefined' || typeof document === 'undefined') return false;
  if (typeof webglSupport === 'boolean') return webglSupport;

  try {
    const canvas = document.createElement('canvas');
    webglSupport = Boolean(canvas.getContext('webgl2') || canvas.getContext('webgl') || canvas.getContext('experimental-webgl'));
  } catch {
    webglSupport = false;
  }

  return webglSupport;
};

export const computeCameraDistanceToFitBounds = ({
  size = [1, 1, 1],
  fov = 35,
  aspect = 1,
  padding = 1.2,
}) => {
  const [width = 1, height = 1, depth = 1] = size;
  const safeAspect = Number.isFinite(aspect) && aspect > 0 ? aspect : 1;
  const safeFov = Math.max(12, Math.min(75, Number(fov || 35)));
  const halfFov = THREE.MathUtils.degToRad(safeFov / 2);
  const verticalDistance = ((height * padding) / 2) / Math.tan(halfFov);
  const horizontalDistance = ((width * padding) / 2) / (Math.tan(halfFov) * safeAspect);

  return Math.max(verticalDistance, horizontalDistance) + (depth * padding * 0.42);
};

export const resolveObjectStageCamera = ({ asset, aspect = 1 }) => {
  const preset = asset.cameraPreset || {};
  const fov = preset.fov || 34;
  const target = preset.target || asset.bounds?.center || [0, 0, 0];
  const distance = preset.distance || computeCameraDistanceToFitBounds({
    size: asset.bounds?.size || [1, 1, 1],
    fov,
    aspect,
    padding: asset.boundsPadding || 1.2,
  });

  return {
    fov,
    target,
    distance,
    position: preset.position || [0, target[1] + Math.max(0.2, distance * 0.1), distance],
  };
};

export const cloneSceneWithMaterialOverrides = (source, overrides = {}) => {
  const clone = source.clone(true);

  clone.traverse((node) => {
    if (!node.isMesh) return;
    node.castShadow = true;
    node.receiveShadow = true;

    if (node.material) {
      node.material = node.material.clone();
      const override = overrides[node.name] || overrides[node.material.name];
      if (override) {
        Object.assign(node.material, override);
        node.material.needsUpdate = true;
      }
    }
  });

  return clone;
};

export const getObjectBounds = (object) => {
  const box = new THREE.Box3().setFromObject(object);
  const size = new THREE.Vector3();
  const center = new THREE.Vector3();
  box.getSize(size);
  box.getCenter(center);
  return {
    size: size.toArray(),
    center: center.toArray(),
    box,
  };
};
