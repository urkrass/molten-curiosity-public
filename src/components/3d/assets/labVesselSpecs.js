export const labVesselSpecs = {
  'duran-original-gl45-1000ml': {
    id: 'duran-original-gl45-1000ml',
    manufacturer: 'DWK Life Sciences',
    model: 'DURAN Original GL 45 Laboratory Bottle',
    nominalCapacityMl: 1000,
    brimCapacityMl: 1150,
    heightMm: 230,
    bottleHeightMm: 205,
    diameterMm: 101,
    thread: 'GL 45',
    source: {
      label: 'DWK DURAN Original GL 45 Laboratory Bottle 1000 mL',
      url: 'https://www.dwk.com/na/duran-original-gl-45-laboratory-bottle-clear-with-screw-cap-and-pouring-ring-pp-blue-1000-ml-218015455',
    },
    scene: {
      unitScale: 1 / 75,
      yOffsetMm: -115,
    },
    meshNames: {
      glassOuter: 'glass_outer',
      glassInnerReference: 'glass_inner_reference',
      cap: 'cap',
      pouringRing: 'pouring_ring',
      liquidVolume: 'liquid_volume',
      graduationSurface: 'graduation_surface',
    },
    materialNames: {
      glass: 'duran_clear_borosilicate',
      cap: 'gl45_cap_gray',
      capSeal: 'gl45_cap_black_rim',
      pouringRing: 'pouring_ring_clear',
      graduations: 'white_enamel_graduations',
      liquid: 'waste_liquid_preview',
    },
    outerProfileMm: [
      { yMm: 0, radiusMm: 0 },
      { yMm: 3, radiusMm: 38 },
      { yMm: 8, radiusMm: 50.5 },
      { yMm: 132, radiusMm: 50.5 },
      { yMm: 148, radiusMm: 47 },
      { yMm: 166, radiusMm: 34 },
      { yMm: 184, radiusMm: 24 },
      { yMm: 205, radiusMm: 24 },
    ],
    innerProfileMm: [
      { yMm: 8, radiusMm: 20.805 },
      { yMm: 12, radiusMm: 39.53 },
      { yMm: 22, radiusMm: 48.373 },
      { yMm: 132, radiusMm: 48.373 },
      { yMm: 150, radiusMm: 44.732 },
      { yMm: 168, radiusMm: 31.208 },
      { yMm: 196, radiusMm: 22.366 },
    ],
    graduationsMl: [
      { volumeMl: 250, label: '250', major: true },
      { volumeMl: 375, major: false },
      { volumeMl: 500, label: '500', major: true },
      { volumeMl: 625, major: false },
      { volumeMl: 750, label: '750', major: true },
      { volumeMl: 875, major: false },
      { volumeMl: 1000, label: '1000 mL', major: true },
    ],
    graduationSurface: {
      sideAngleRad: 0.46,
      labelAngleOffsetRad: 0.22,
      surfaceOffsetMm: 0.45,
      tickLengthMm: 11,
      minorTickLengthMm: 6,
      patchWidthRad: 0.35,
    },
    liquidMaterial: {
      opacity: 0.68,
      roughness: 0.18,
    },
  },
};

export const getLabVesselSpecById = (id) => {
  const spec = labVesselSpecs[id];
  if (!spec) {
    throw new Error(`Unknown lab vessel spec: ${id}`);
  }
  return spec;
};
