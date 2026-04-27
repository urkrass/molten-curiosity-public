import { getLabVesselSpecById } from './labVesselSpecs';

const duranOriginalGl45Spec = getLabVesselSpecById('duran-original-gl45-1000ml');

export const sceneAssets = {
  'duran-original-gl45-1000ml': {
    id: 'duran-original-gl45-1000ml',
    url: '/models/lab/duran-original-gl45-1000ml.glb',
    type: 'vessel',
    defaultScale: 1,
    pivot: [0, 0, 0],
    bounds: {
      center: [0, 0, 0],
      size: [
        duranOriginalGl45Spec.diameterMm * duranOriginalGl45Spec.scene.unitScale,
        duranOriginalGl45Spec.heightMm * duranOriginalGl45Spec.scene.unitScale,
        duranOriginalGl45Spec.diameterMm * duranOriginalGl45Spec.scene.unitScale,
      ],
    },
    boundsPadding: 1.24,
    cameraPreset: {
      fov: 31,
      target: [0, 0, 0],
      minPolarAngle: Math.PI / 2.85,
      maxPolarAngle: Math.PI / 1.82,
      rotateSpeed: 0.62,
    },
    materialOverrides: {
      glass_outer: {
        transparent: true,
        opacity: 0.32,
        depthWrite: false,
        roughness: 0.05,
        metalness: 0,
      },
      glass_inner_reference: {
        transparent: true,
        opacity: 0.08,
        depthWrite: false,
        roughness: 0.12,
      },
      pouring_ring: {
        transparent: true,
        opacity: 0.44,
        depthWrite: false,
        roughness: 0.18,
      },
    },
    labVesselSpec: duranOriginalGl45Spec,
  },
};

export const getSceneAsset = (assetId) => {
  const asset = sceneAssets[assetId];
  if (!asset) {
    throw new Error(`Unknown 3D asset: ${assetId}`);
  }
  return asset;
};
