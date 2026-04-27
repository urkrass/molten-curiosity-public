import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, test } from 'vitest';
import { getSceneAsset } from '../src/components/3d/assets/registry';
import {
  clampFillPercent,
  computeCameraDistanceToFitBounds,
  resolveObjectStageCamera,
} from '../src/components/3d/core/sceneUtils';
import {
  buildLiquidGeometry,
  clampVolumeMl,
  getLabVesselSpec,
  getVesselProfile,
  heightForVolumeMl,
  radiusAtHeightMm,
  volumeForHeightMm,
} from '../src/components/3d/core/vesselProfile';

describe('local 3D scene framework', () => {
  test('resolves the validated DURAN bottle asset descriptor', () => {
    const asset = getSceneAsset('duran-original-gl45-1000ml');

    expect(asset.url).toBe('/models/lab/duran-original-gl45-1000ml.glb');
    expect(asset.type).toBe('vessel');
    expect(asset.labVesselSpec.nominalCapacityMl).toBe(1000);
    expect(asset.labVesselSpec.brimCapacityMl).toBe(1150);
    expect(asset.labVesselSpec.innerProfileMm.length).toBeGreaterThan(3);
    expect(asset.labVesselSpec.graduationsMl.length).toBeGreaterThan(0);
  });

  test('generated DURAN asset and metadata include required calibrated meshes', () => {
    const modelPath = path.resolve('public/models/lab/duran-original-gl45-1000ml.glb');
    const metadataPath = path.resolve('public/models/lab/duran-original-gl45-1000ml.metadata.json');
    const model = fs.readFileSync(modelPath);
    const metadata = JSON.parse(fs.readFileSync(metadataPath, 'utf8'));
    const spec = getLabVesselSpec('duran-original-gl45-1000ml');

    expect(model.length).toBeGreaterThan(100000);
    Object.values(metadata.meshNames).forEach((name) => {
      expect(model.includes(Buffer.from(name))).toBe(true);
    });
    expect(metadata.source.url).toContain('dwk.com');
    metadata.graduations.forEach((graduation) => {
      expect(graduation.heightMm).toBeCloseTo(heightForVolumeMl(spec, graduation.volumeMl), 2);
    });
  });

  test('computes stable fit distances for different object shapes', () => {
    const tall = computeCameraDistanceToFitBounds({ size: [1, 4, 1], fov: 32, aspect: 1.6, padding: 1.2 });
    const wide = computeCameraDistanceToFitBounds({ size: [4, 1, 1], fov: 32, aspect: 1.6, padding: 1.2 });

    expect(tall).toBeGreaterThan(wide);
    expect(tall).toBeGreaterThan(7);
    expect(wide).toBeGreaterThan(5);
  });

  test('clamps fill percent for volume-driven objects', () => {
    expect(clampFillPercent(-12)).toBe(0);
    expect(clampFillPercent(42.5)).toBe(42.5);
    expect(clampFillPercent(120)).toBe(100);
  });

  test('clamps calibrated vessel volumes', () => {
    expect(clampVolumeMl(-10, 1000)).toBe(0);
    expect(clampVolumeMl(450, 1000)).toBe(450);
    expect(clampVolumeMl(1200, 1000)).toBe(1000);
  });

  test('maps calibrated DURAN volumes to monotonic fill heights', () => {
    const profile = getVesselProfile('duran-original-gl45-1000ml');
    const heights = [0, 250, 500, 750, 1000].map((volume) => heightForVolumeMl(profile, volume));

    expect(heights[0]).toBeLessThan(heights[1]);
    expect(heights[1]).toBeLessThan(heights[2]);
    expect(heights[2]).toBeLessThan(heights[3]);
    expect(heights[3]).toBeLessThan(heights[4]);
  });

  test('round-trips calibrated vessel height and volume within tolerance', () => {
    const profile = getVesselProfile('duran-original-gl45-1000ml');

    [125, 250, 500, 750, 1000, 1150].forEach((volume) => {
      const height = heightForVolumeMl(profile, volume);
      expect(volumeForHeightMm(profile, height)).toBeCloseTo(volume, 0);
    });
  });

  test('narrows calibrated vessel radius at the shoulder', () => {
    const profile = getVesselProfile('duran-original-gl45-1000ml');
    const bodyRadius = radiusAtHeightMm(profile, heightForVolumeMl(profile, 500));
    const shoulderRadius = radiusAtHeightMm(profile, heightForVolumeMl(profile, 1000));

    expect(bodyRadius).toBeGreaterThan(shoulderRadius);
  });

  test('liquid geometry stays inside generated vessel profile', () => {
    const spec = getLabVesselSpec('duran-original-gl45-1000ml');
    const geometry = buildLiquidGeometry({ spec, volumeMl: 1000, radialSegments: 16, heightSegments: 8 });
    const positions = geometry.getAttribute('position');
    let maxRadius = 0;
    let maxY = -Infinity;

    for (let index = 0; index < positions.count; index += 1) {
      const x = positions.getX(index);
      const y = positions.getY(index);
      const z = positions.getZ(index);
      maxRadius = Math.max(maxRadius, Math.hypot(x, z));
      maxY = Math.max(maxY, y);
    }

    expect(maxRadius).toBeLessThan((spec.diameterMm / 2) * spec.scene.unitScale);
    expect(maxY).toBeLessThan(spec.bottleHeightMm * spec.scene.unitScale);
    geometry.dispose();
  });

  test('camera resolution uses asset bounds and target defaults', () => {
    const asset = getSceneAsset('duran-original-gl45-1000ml');
    const camera = resolveObjectStageCamera({ asset, aspect: 1.4 });

    expect(camera.fov).toBe(asset.cameraPreset.fov);
    expect(camera.target).toEqual(asset.cameraPreset.target);
    expect(camera.distance).toBeGreaterThan(4);
    expect(camera.position[2]).toBe(camera.distance);
  });
});
