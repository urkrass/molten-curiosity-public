import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';
import * as THREE from 'three';
import { GLTFExporter } from 'three/examples/jsm/exporters/GLTFExporter.js';
import { FontLoader } from 'three/examples/jsm/loaders/FontLoader.js';
import { TextGeometry } from 'three/examples/jsm/geometries/TextGeometry.js';
import { getLabVesselSpecById } from '../../src/components/3d/assets/labVesselSpecs.js';

const require = createRequire(import.meta.url);
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const outputDir = path.join(root, 'public/models/lab');
const spec = getLabVesselSpecById('duran-original-gl45-1000ml');
const scale = spec.scene.unitScale;
const yOffset = spec.scene.yOffsetMm;

globalThis.FileReader = class FileReader {
  readAsArrayBuffer(blob) {
    blob.arrayBuffer().then((buffer) => {
      this.result = buffer;
      this.onloadend?.();
    });
  }
};

const sceneY = (yMm) => (yMm + yOffset) * scale;
const sceneRadius = (radiusMm) => radiusMm * scale;

const makeMaterial = ({ name, color, opacity = 1, roughness = 0.35, metalness = 0, transparent = opacity < 1 }) => {
  const material = new THREE.MeshPhysicalMaterial({
    color,
    roughness,
    metalness,
    transparent,
    opacity,
    depthWrite: opacity >= 0.8,
    transmission: name.includes('borosilicate') ? 0.18 : 0,
    thickness: name.includes('borosilicate') ? 0.3 : 0,
  });
  material.name = name;
  return material;
};

const materials = {
  glass: makeMaterial({ name: spec.materialNames.glass, color: '#dbe4e9', opacity: 0.34, roughness: 0.06 }),
  inner: makeMaterial({ name: `${spec.materialNames.glass}_inner_reference`, color: '#b8c4cc', opacity: 0.08, roughness: 0.12 }),
  cap: makeMaterial({ name: spec.materialNames.cap, color: '#c9c9c4', opacity: 1, roughness: 0.42 }),
  capSeal: makeMaterial({ name: spec.materialNames.capSeal, color: '#050914', opacity: 1, roughness: 0.36 }),
  pouringRing: makeMaterial({ name: spec.materialNames.pouringRing, color: '#e5edf2', opacity: 0.5, roughness: 0.2 }),
  graduations: makeMaterial({ name: spec.materialNames.graduations, color: '#40516a', opacity: 0.9, roughness: 0.5 }),
  graduationBacking: makeMaterial({ name: `${spec.materialNames.graduations}_backing`, color: '#f8fafc', opacity: 0.1, roughness: 0.5 }),
  liquid: makeMaterial({ name: spec.materialNames.liquid, color: '#14b8a6', opacity: 0, roughness: 0.18 }),
};

const radiusAtProfileHeight = (profile, yMm) => {
  if (yMm <= profile[0].yMm) return profile[0].radiusMm;
  if (yMm >= profile[profile.length - 1].yMm) return profile[profile.length - 1].radiusMm;

  for (let index = 1; index < profile.length; index += 1) {
    const previous = profile[index - 1];
    const next = profile[index];
    if (yMm <= next.yMm) {
      const progress = (yMm - previous.yMm) / (next.yMm - previous.yMm);
      return previous.radiusMm + (next.radiusMm - previous.radiusMm) * progress;
    }
  }
  return profile[profile.length - 1].radiusMm;
};

const frustumVolumeMl = (heightMm, radiusAmm, radiusBmm) =>
  Math.PI * heightMm * (radiusAmm ** 2 + radiusAmm * radiusBmm + radiusBmm ** 2) / 3000;

const volumeForHeightMm = (heightMm) => {
  const profile = spec.innerProfileMm;
  const totalPhysicalMl = profile.slice(1).reduce((sum, point, index) => {
    const previous = profile[index];
    return sum + frustumVolumeMl(point.yMm - previous.yMm, previous.radiusMm, point.radiusMm);
  }, 0);

  let physicalMl = 0;
  for (let index = 1; index < profile.length; index += 1) {
    const previous = profile[index - 1];
    const next = profile[index];
    if (heightMm >= next.yMm) {
      physicalMl += frustumVolumeMl(next.yMm - previous.yMm, previous.radiusMm, next.radiusMm);
    } else {
      const clampedHeight = Math.max(0, heightMm - previous.yMm);
      const radiusAtHeight = radiusAtProfileHeight(profile, heightMm);
      physicalMl += frustumVolumeMl(clampedHeight, previous.radiusMm, radiusAtHeight);
      break;
    }
  }

  return Math.max(0, Math.min(spec.brimCapacityMl, (physicalMl / totalPhysicalMl) * spec.brimCapacityMl));
};

const heightForVolumeMl = (volumeMl) => {
  const profile = spec.innerProfileMm;
  const bottom = profile[0].yMm;
  const top = profile[profile.length - 1].yMm;
  const target = Math.max(0, Math.min(spec.brimCapacityMl, volumeMl));
  let low = bottom;
  let high = top;

  for (let step = 0; step < 32; step += 1) {
    const mid = (low + high) / 2;
    if (volumeForHeightMm(mid) < target) low = mid;
    else high = mid;
  }

  return (low + high) / 2;
};

const makeLatheMesh = ({ name, profile, material, segments = 128 }) => {
  const points = profile.map((point) => new THREE.Vector2(sceneRadius(point.radiusMm), sceneY(point.yMm)));
  const geometry = new THREE.LatheGeometry(points, segments);
  geometry.computeVertexNormals();
  const mesh = new THREE.Mesh(geometry, material);
  mesh.name = name;
  return mesh;
};

const surfacePoint = (radiusMm, theta, yMm) =>
  new THREE.Vector3(Math.sin(theta) * sceneRadius(radiusMm), sceneY(yMm), Math.cos(theta) * sceneRadius(radiusMm));

const makeCurvedPatch = ({ name, yMinMm, yMaxMm, thetaMin, thetaMax, material, rows = 8, columns = 3, profile = spec.outerProfileMm, offsetMm = 0.45 }) => {
  const vertices = [];
  const indices = [];

  for (let row = 0; row <= rows; row += 1) {
    const yMm = yMinMm + ((yMaxMm - yMinMm) * row) / rows;
    const radiusMm = radiusAtProfileHeight(profile, yMm) + offsetMm;
    for (let column = 0; column <= columns; column += 1) {
      const theta = thetaMin + ((thetaMax - thetaMin) * column) / columns;
      const point = surfacePoint(radiusMm, theta, yMm);
      vertices.push(point.x, point.y, point.z);
    }
  }

  const stride = columns + 1;
  for (let row = 0; row < rows; row += 1) {
    for (let column = 0; column < columns; column += 1) {
      const a = row * stride + column;
      const b = a + 1;
      const c = (row + 1) * stride + column;
      const d = c + 1;
      indices.push(a, c, b, b, c, d);
    }
  }

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(vertices, 3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  const mesh = new THREE.Mesh(geometry, material);
  mesh.name = name;
  return mesh;
};

const makeCylinder = ({ name, radiusTopMm, radiusBottomMm, heightMm, centerYmm, material, segments = 96 }) => {
  const geometry = new THREE.CylinderGeometry(sceneRadius(radiusTopMm), sceneRadius(radiusBottomMm), heightMm * scale, segments, 1, false);
  const mesh = new THREE.Mesh(geometry, material);
  mesh.name = name;
  mesh.position.y = sceneY(centerYmm);
  return mesh;
};

const makeTorus = ({ name, radiusMm, tubeMm, yMm, material }) => {
  const geometry = new THREE.TorusGeometry(sceneRadius(radiusMm), sceneRadius(tubeMm), 12, 96);
  const mesh = new THREE.Mesh(geometry, material);
  mesh.name = name;
  mesh.position.y = sceneY(yMm);
  mesh.rotation.x = Math.PI / 2;
  return mesh;
};

const fontPath = require.resolve('three/examples/fonts/helvetiker_regular.typeface.json');
const fontJson = JSON.parse(await fs.readFile(fontPath, 'utf8'));
const font = new FontLoader().parse(fontJson);

const makeGraduationLabel = ({ label, yMm, theta, radiusMm }) => {
  const geometry = new TextGeometry(label, {
    font,
    size: 3.2 * scale,
    height: 0.08 * scale,
    curveSegments: 2,
  });
  geometry.computeBoundingBox();
  const mesh = new THREE.Mesh(geometry, materials.graduations);
  mesh.name = `graduation_label_${label.replace(/\s+/g, '_')}`;
  mesh.position.copy(surfacePoint(radiusMm, theta, yMm - 1.2));
  mesh.rotation.y = theta;
  return mesh;
};

const makeGraduations = () => {
  const group = new THREE.Group();
  group.name = spec.meshNames.graduationSurface;

  const sideAngle = spec.graduationSurface.sideAngleRad;
  const patchWidth = spec.graduationSurface.patchWidthRad;
  const heights = spec.graduationsMl.map((graduation) => heightForVolumeMl(graduation.volumeMl));
  const yMin = Math.min(...heights) - 9;
  const yMax = Math.max(...heights) + 9;

  group.add(makeCurvedPatch({
    name: spec.meshNames.graduationSurface,
    yMinMm: yMin,
    yMaxMm: yMax,
    thetaMin: sideAngle - 0.035,
    thetaMax: sideAngle + patchWidth,
    material: materials.graduationBacking,
    rows: 16,
    columns: 4,
  }));

  spec.graduationsMl.forEach((graduation) => {
    const yMm = heightForVolumeMl(graduation.volumeMl);
    const surfaceRadiusMm = radiusAtProfileHeight(spec.outerProfileMm, yMm) + spec.graduationSurface.surfaceOffsetMm;
    const tickLengthMm = graduation.major ? spec.graduationSurface.tickLengthMm : spec.graduationSurface.minorTickLengthMm;
    const tickAngle = tickLengthMm / surfaceRadiusMm;
    group.add(makeCurvedPatch({
      name: `graduation_tick_${graduation.volumeMl}`,
      yMinMm: yMm - (graduation.major ? 0.75 : 0.45),
      yMaxMm: yMm + (graduation.major ? 0.75 : 0.45),
      thetaMin: sideAngle,
      thetaMax: sideAngle + tickAngle,
      material: materials.graduations,
      rows: 1,
      columns: 4,
    }));

    if (graduation.label) {
      group.add(makeGraduationLabel({
        label: graduation.label,
        yMm,
        theta: sideAngle + tickAngle + spec.graduationSurface.labelAngleOffsetRad,
        radiusMm: surfaceRadiusMm + 0.55,
      }));
    }
  });

  return group;
};

const buildScene = () => {
  const rootGroup = new THREE.Group();
  rootGroup.name = spec.id;

  rootGroup.add(makeLatheMesh({ name: spec.meshNames.glassOuter, profile: spec.outerProfileMm, material: materials.glass }));
  rootGroup.add(makeLatheMesh({ name: spec.meshNames.glassInnerReference, profile: spec.innerProfileMm, material: materials.inner }));
  rootGroup.add(makeCylinder({ name: spec.meshNames.cap, radiusTopMm: 28.5, radiusBottomMm: 28.5, heightMm: 24, centerYmm: 218, material: materials.cap }));
  rootGroup.add(makeTorus({ name: 'cap_top_black_rim', radiusMm: 27, tubeMm: 1.9, yMm: 230, material: materials.capSeal }));
  rootGroup.add(makeTorus({ name: spec.meshNames.pouringRing, radiusMm: 25.8, tubeMm: 1.8, yMm: 201, material: materials.pouringRing }));
  rootGroup.add(makeTorus({ name: 'gl45_thread_ring_1', radiusMm: 25.2, tubeMm: 1.1, yMm: 188, material: materials.pouringRing }));
  rootGroup.add(makeTorus({ name: 'gl45_thread_ring_2', radiusMm: 25.2, tubeMm: 1.1, yMm: 194, material: materials.pouringRing }));
  rootGroup.add(makeTorus({ name: 'gl45_thread_ring_3', radiusMm: 25.2, tubeMm: 1.1, yMm: 200, material: materials.pouringRing }));
  rootGroup.add(makeGraduations());

  const liquidPlaceholder = makeCylinder({
    name: spec.meshNames.liquidVolume,
    radiusTopMm: 1,
    radiusBottomMm: 1,
    heightMm: 1,
    centerYmm: spec.innerProfileMm[0].yMm,
    material: materials.liquid,
    segments: 12,
  });
  rootGroup.add(liquidPlaceholder);

  return rootGroup;
};

const exportGlb = (input) =>
  new Promise((resolve, reject) => {
    const exporter = new GLTFExporter();
    exporter.parse(
      input,
      (result) => resolve(Buffer.from(result)),
      (error) => reject(error),
      { binary: true, trs: false }
    );
  });

const metadata = () => ({
  id: spec.id,
  manufacturer: spec.manufacturer,
  model: spec.model,
  nominalCapacityMl: spec.nominalCapacityMl,
  brimCapacityMl: spec.brimCapacityMl,
  dimensions: {
    heightMm: spec.heightMm,
    bottleHeightMm: spec.bottleHeightMm,
    diameterMm: spec.diameterMm,
    thread: spec.thread,
  },
  source: spec.source,
  meshNames: spec.meshNames,
  materialNames: spec.materialNames,
  innerProfileMm: spec.innerProfileMm,
  graduations: spec.graduationsMl.map((graduation) => ({
    ...graduation,
    heightMm: Number(heightForVolumeMl(graduation.volumeMl).toFixed(3)),
  })),
  volumeHeightLookup: [0, 250, 500, 750, 1000, 1150].map((volumeMl) => ({
    volumeMl,
    heightMm: Number(heightForVolumeMl(volumeMl).toFixed(3)),
    radiusMm: Number(radiusAtProfileHeight(spec.innerProfileMm, heightForVolumeMl(volumeMl)).toFixed(3)),
  })),
});

await fs.mkdir(outputDir, { recursive: true });
const model = buildScene();
const glb = await exportGlb(model);
await fs.writeFile(path.join(outputDir, `${spec.id}.glb`), glb);
await fs.writeFile(path.join(outputDir, `${spec.id}.metadata.json`), `${JSON.stringify(metadata(), null, 2)}\n`);
console.log(`Generated ${path.relative(root, path.join(outputDir, `${spec.id}.glb`))}`);
