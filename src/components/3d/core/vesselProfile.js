import * as THREE from 'three';
import { getSceneAsset } from '../assets/registry';

const MM3_PER_ML = 1000;

const safeNumber = (value, fallback = 0) => {
  const number = Number(value);
  return Number.isFinite(number) ? number : fallback;
};

const getCapacityMl = (profileOrSpec) =>
  safeNumber(profileOrSpec?.nominalCapacityMl ?? profileOrSpec?.capacityMl ?? profileOrSpec?.workingVolumeMl);

const getBrimCapacityMl = (profileOrSpec) =>
  safeNumber(profileOrSpec?.brimCapacityMl ?? profileOrSpec?.nominalCapacityMl ?? profileOrSpec?.capacityMl);

const getRawPoints = (profileOrSpec) =>
  profileOrSpec?.innerProfileMm || profileOrSpec?.innerProfile || [];

const getProfilePoints = (profileOrSpec) =>
  [...getRawPoints(profileOrSpec)]
    .map((point) => ({
      y: safeNumber(point.yMm ?? point.y),
      radius: Math.max(0, safeNumber(point.radiusMm ?? point.radius)),
    }))
    .sort((a, b) => a.y - b.y);

const getScene = (spec) => spec?.scene || { unitScale: 1, yOffsetMm: 0 };

export const sceneYFromMm = (spec, yMm) => {
  const scene = getScene(spec);
  return (safeNumber(yMm) + safeNumber(scene.yOffsetMm)) * safeNumber(scene.unitScale, 1);
};

export const sceneRadiusFromMm = (spec, radiusMm) => safeNumber(radiusMm) * safeNumber(getScene(spec).unitScale, 1);

const frustumVolumeMm3 = (heightMm, radiusAmm, radiusBmm) =>
  Math.PI * heightMm * (radiusAmm ** 2 + radiusAmm * radiusBmm + radiusBmm ** 2) / 3;

const partialSegmentVolumeMm3 = (fromPoint, toPoint, yMm) => {
  const height = toPoint.y - fromPoint.y;
  if (height <= 0) return 0;

  const clampedY = Math.max(fromPoint.y, Math.min(toPoint.y, yMm));
  const partialHeight = clampedY - fromPoint.y;
  const progress = partialHeight / height;
  const radiusAtY = fromPoint.radius + (toPoint.radius - fromPoint.radius) * progress;

  return frustumVolumeMm3(partialHeight, fromPoint.radius, radiusAtY);
};

const profileVolumeMl = (profileOrSpec) => {
  const points = getProfilePoints(profileOrSpec);
  if (points.length < 2) return 0;

  const volumeMm3 = points.slice(1).reduce((total, point, index) => {
    const previous = points[index];
    return total + frustumVolumeMm3(point.y - previous.y, previous.radius, point.radius);
  }, 0);

  return volumeMm3 / MM3_PER_ML;
};

export const getLabVesselSpec = (assetId) => {
  const asset = getSceneAsset(assetId);
  if (!asset.labVesselSpec) {
    throw new Error(`Asset ${assetId} does not define a lab vessel spec.`);
  }
  return asset.labVesselSpec;
};

export const getVesselProfile = (assetId) => {
  const asset = getSceneAsset(assetId);
  const profile = asset.labVesselSpec || asset.vesselProfile;
  if (!profile) {
    throw new Error(`Asset ${assetId} does not define a calibrated vessel profile.`);
  }
  return profile;
};

export const clampVolumeMl = (volumeMl, capacityMl) => {
  const safeCapacity = Math.max(0, safeNumber(capacityMl));
  return Math.max(0, Math.min(safeCapacity, safeNumber(volumeMl)));
};

export const radiusAtHeightMm = (profileOrSpec, heightMm) => {
  const points = getProfilePoints(profileOrSpec);
  if (!points.length) return 0;
  if (heightMm <= points[0].y) return points[0].radius;
  if (heightMm >= points[points.length - 1].y) return points[points.length - 1].radius;

  for (let index = 1; index < points.length; index += 1) {
    const previous = points[index - 1];
    const next = points[index];
    if (heightMm <= next.y) {
      const progress = (heightMm - previous.y) / (next.y - previous.y);
      return previous.radius + (next.radius - previous.radius) * progress;
    }
  }

  return points[points.length - 1].radius;
};

export const volumeForHeightMm = (profileOrSpec, heightMm) => {
  const points = getProfilePoints(profileOrSpec);
  if (points.length < 2) return 0;

  const brimCapacityMl = getBrimCapacityMl(profileOrSpec) || profileVolumeMl(profileOrSpec);
  const physicalProfileVolumeMl = profileVolumeMl(profileOrSpec);
  if (brimCapacityMl <= 0 || physicalProfileVolumeMl <= 0) return 0;

  const bottom = points[0].y;
  const top = points[points.length - 1].y;
  const clampedY = Math.max(bottom, Math.min(top, safeNumber(heightMm, bottom)));

  let volumeMm3 = 0;
  for (let index = 1; index < points.length; index += 1) {
    const previous = points[index - 1];
    const next = points[index];
    if (clampedY >= next.y) {
      volumeMm3 += frustumVolumeMm3(next.y - previous.y, previous.radius, next.radius);
    } else {
      volumeMm3 += partialSegmentVolumeMm3(previous, next, clampedY);
      break;
    }
  }

  const physicalMl = volumeMm3 / MM3_PER_ML;
  return clampVolumeMl((physicalMl / physicalProfileVolumeMl) * brimCapacityMl, brimCapacityMl);
};

export const heightForVolumeMl = (profileOrSpec, volumeMl) => {
  const points = getProfilePoints(profileOrSpec);
  if (points.length < 2) return 0;

  const brimCapacityMl = getBrimCapacityMl(profileOrSpec);
  const targetMl = clampVolumeMl(volumeMl, brimCapacityMl);
  const bottom = points[0].y;
  const top = points[points.length - 1].y;

  if (targetMl <= 0) return bottom;
  if (targetMl >= brimCapacityMl) return top;

  let low = bottom;
  let high = top;
  for (let step = 0; step < 32; step += 1) {
    const mid = (low + high) / 2;
    if (volumeForHeightMm(profileOrSpec, mid) < targetMl) {
      low = mid;
    } else {
      high = mid;
    }
  }

  return (low + high) / 2;
};

export const radiusAtHeight = radiusAtHeightMm;
export const volumeForHeight = volumeForHeightMm;

export const getVesselProfileBounds = (profileOrSpec) => {
  const points = getProfilePoints(profileOrSpec);
  if (!points.length) {
    return { bottom: 0, top: 0, maxRadius: 0 };
  }

  return {
    bottom: points[0].y,
    top: points[points.length - 1].y,
    maxRadius: Math.max(...points.map((point) => point.radius)),
  };
};

export const buildLiquidGeometry = ({
  spec,
  volumeMl,
  radialSegments = 96,
  heightSegments = 24,
}) => {
  const bounds = getVesselProfileBounds(spec);
  const topMm = heightForVolumeMl(spec, volumeMl);
  const bottomMm = bounds.bottom;
  const liquidHeightMm = Math.max(0, topMm - bottomMm);

  if (liquidHeightMm <= 0.5) return null;

  const vertices = [];
  const indices = [];
  const normals = [];
  const effectiveHeightSegments = Math.max(2, Math.ceil(heightSegments * (liquidHeightMm / Math.max(1, bounds.top - bottomMm))));

  for (let row = 0; row <= effectiveHeightSegments; row += 1) {
    const yMm = bottomMm + (liquidHeightMm * row) / effectiveHeightSegments;
    const radiusMm = Math.max(0.5, radiusAtHeightMm(spec, yMm) - 2.2);
    const y = sceneYFromMm(spec, yMm);
    const radius = sceneRadiusFromMm(spec, radiusMm);

    for (let column = 0; column < radialSegments; column += 1) {
      const theta = (column / radialSegments) * Math.PI * 2;
      vertices.push(Math.sin(theta) * radius, y, Math.cos(theta) * radius);
      normals.push(Math.sin(theta), 0, Math.cos(theta));
    }
  }

  for (let row = 0; row < effectiveHeightSegments; row += 1) {
    for (let column = 0; column < radialSegments; column += 1) {
      const nextColumn = (column + 1) % radialSegments;
      const a = row * radialSegments + column;
      const b = row * radialSegments + nextColumn;
      const c = (row + 1) * radialSegments + column;
      const d = (row + 1) * radialSegments + nextColumn;
      indices.push(a, c, b, b, c, d);
    }
  }

  const topCenterIndex = vertices.length / 3;
  vertices.push(0, sceneYFromMm(spec, topMm), 0);
  normals.push(0, 1, 0);
  const topRowStart = effectiveHeightSegments * radialSegments;
  for (let column = 0; column < radialSegments; column += 1) {
    indices.push(topCenterIndex, topRowStart + column, topRowStart + ((column + 1) % radialSegments));
  }

  const bottomCenterIndex = vertices.length / 3;
  vertices.push(0, sceneYFromMm(spec, bottomMm), 0);
  normals.push(0, -1, 0);
  for (let column = 0; column < radialSegments; column += 1) {
    indices.push(bottomCenterIndex, (column + 1) % radialSegments, column);
  }

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(vertices, 3));
  geometry.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  geometry.setIndex(indices);
  geometry.computeBoundingSphere();

  return geometry;
};

export const getNominalCapacityMl = getCapacityMl;
