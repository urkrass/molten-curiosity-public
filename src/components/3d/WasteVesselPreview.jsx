import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Canvas, useFrame } from '@react-three/fiber';
import { LabVesselStage } from './core';
import { clampFillPercent } from './core/sceneUtils';

const DURAN_ASSET_ID = 'duran-original-gl45-1000ml';

const statusPalette = {
  healthy: { shell: '#0f766e', fill: '#14b8a6', surface: '#ecfdf5' },
  warning: { shell: '#b45309', fill: '#f59e0b', surface: '#fffbeb' },
  danger: { shell: '#b91c1c', fill: '#ef4444', surface: '#fef2f2' },
  neutral: { shell: '#475569', fill: '#64748b', surface: '#f8fafc' },
};

const displayAreaName = (name) =>
  String(name || 'Waste area').replace(/local hazardous waste station/gi, 'Satellite accumulation area');

const getContainerVisualTone = (container, area) => {
  if (area?.status === 'blocked' || container?.compatibility?.ok === false) return 'danger';
  if (container?.deadline?.status === 'overdue' || container?.fillPercent >= 95) return 'danger';
  if (container?.deadline?.status === 'warning' || container?.fillPercent >= 80 || container?.status === 'ready_for_pickup') return 'warning';
  if (container?.status === 'closed') return 'neutral';
  return 'healthy';
};

const normalizeVesselType = (container) => {
  const type = String(container?.container_type || container?.containerType || '').toLowerCase();
  if (type.includes('drum')) return 'drum';
  if (type.includes('carboy')) return 'carboy';
  if (type.includes('bottle') || type.includes('jar')) return 'bottle';
  if (type.includes('box')) return 'box';
  if (type.includes('bag')) return 'bag';
  if (Number(container?.capacity || 0) >= 8000) return 'drum';
  if (Number(container?.capacity || 0) >= 3000) return 'carboy';
  return 'bottle';
};

const useAnimatedCompactFill = (container, fillAnimation) => {
  const targetFillPercent = clampFillPercent(fillAnimation?.toPercent ?? container?.fillPercent);
  const [displayFill, setDisplayFill] = useState(fillAnimation ? clampFillPercent(fillAnimation.fromPercent) : targetFillPercent);
  const targetRef = useRef(targetFillPercent);
  const animationKey = fillAnimation?.key || container?.id;

  useEffect(() => {
    targetRef.current = targetFillPercent;
  }, [targetFillPercent]);

  useEffect(() => {
    if (!fillAnimation) return;
    setDisplayFill(clampFillPercent(fillAnimation.fromPercent));
    targetRef.current = targetFillPercent;
  }, [animationKey, fillAnimation, targetFillPercent]);

  useFrame((_, delta) => {
    setDisplayFill((current) => {
      const target = targetRef.current;
      if (Math.abs(current - target) < 0.2) return target;
      return current + (target - current) * Math.min(1, delta * 2.8);
    });
  });

  return displayFill;
};

const VesselGeometry = ({ container, area, selected = false, fillAnimation = null }) => {
  const vesselType = normalizeVesselType(container);
  const tone = getContainerVisualTone(container, area);
  const palette = statusPalette[tone] || statusPalette.neutral;
  const displayFill = useAnimatedCompactFill(container, fillAnimation);

  const fillRatio = clampFillPercent(displayFill) / 100;
  const fillHeight = Math.max(0.04, fillRatio);
  const isBox = vesselType === 'box' || vesselType === 'bag';
  const isBottle = vesselType === 'bottle';
  const radius = vesselType === 'drum' ? 0.34 : vesselType === 'carboy' ? 0.3 : 0.2;
  const bodyHeight = vesselType === 'drum' ? 1.1 : vesselType === 'carboy' ? 0.92 : 0.78;

  return (
    <group>
      {isBox ? (
        <>
          <mesh position={[0, 0.52, 0]} scale={[0.72, 1, 0.58]}>
            <boxGeometry args={[1, 1, 1]} />
            <meshStandardMaterial color="#f8fafc" roughness={0.7} transparent opacity={0.32} />
          </mesh>
          <mesh position={[0, fillHeight * 0.5, 0]} scale={[0.58, fillHeight, 0.46]}>
            <boxGeometry args={[1, 1, 1]} />
            <meshStandardMaterial color={palette.fill} roughness={0.42} transparent opacity={0.78} />
          </mesh>
          <mesh position={[0, 0.52, 0]} scale={[0.74, 1.02, 0.6]}>
            <boxGeometry args={[1, 1, 1]} />
            <meshBasicMaterial color={palette.shell} wireframe transparent opacity={0.86} toneMapped={false} />
          </mesh>
        </>
      ) : (
        <>
          <mesh position={[0, bodyHeight / 2, 0]}>
            <cylinderGeometry args={[radius, vesselType === 'drum' ? radius * 1.03 : radius * 1.12, bodyHeight, 32]} />
            <meshStandardMaterial color="#f8fafc" roughness={0.54} transparent opacity={0.28} />
          </mesh>
          <mesh position={[0, (bodyHeight * fillRatio) / 2, 0]}>
            <cylinderGeometry args={[radius * 0.82, radius * 0.9, Math.max(0.04, bodyHeight * fillRatio), 32]} />
            <meshStandardMaterial color={palette.fill} roughness={0.36} transparent opacity={0.82} />
          </mesh>
          <mesh position={[0, bodyHeight + 0.03, 0]} rotation={[Math.PI / 2, 0, 0]}>
            <torusGeometry args={[radius * 0.92, 0.018, 8, 36]} />
            <meshStandardMaterial color={palette.shell} roughness={0.38} />
          </mesh>
          <mesh position={[0, 0.04, 0]} rotation={[Math.PI / 2, 0, 0]}>
            <torusGeometry args={[radius * 0.96, 0.018, 8, 36]} />
            <meshStandardMaterial color={palette.shell} roughness={0.38} />
          </mesh>
          {!isBottle ? null : (
            <mesh position={[0, bodyHeight + 0.18, 0]}>
              <cylinderGeometry args={[radius * 0.34, radius * 0.4, 0.34, 18]} />
              <meshStandardMaterial color="#e2e8f0" roughness={0.52} />
            </mesh>
          )}
        </>
      )}

      {selected ? (
        <mesh position={[0, 0.03, 0]} rotation={[-Math.PI / 2, 0, 0]}>
          <ringGeometry args={[0.48, 0.55, 48]} />
          <meshBasicMaterial color="#2563eb" transparent opacity={0.88} toneMapped={false} />
        </mesh>
      ) : null}
    </group>
  );
};

const CompactPreviewVessel = ({ container, area, index, selected, onSelect, fillAnimation }) => {
  const tone = getContainerVisualTone(container, area);
  const palette = statusPalette[tone] || statusPalette.neutral;
  const row = index > 3 ? 1 : 0;
  const column = index % 4;
  const x = (column - 1.5) * 1.05 + (row ? 0.52 : 0);
  const z = row ? 0.58 : -0.42;
  const scale = selected ? 1.08 : 0.94;

  return (
    <group
      position={[x, 0.02, z]}
      scale={[scale, scale, scale]}
      onClick={(event) => {
        event.stopPropagation();
        onSelect?.(container.id);
      }}
    >
      <mesh position={[0, 0.01, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <circleGeometry args={[0.58, 48]} />
        <meshBasicMaterial color={palette.surface} transparent opacity={selected ? 0.96 : 0.62} toneMapped={false} />
      </mesh>
      <VesselGeometry container={container} area={area} selected={selected} fillAnimation={fillAnimation} />
    </group>
  );
};

const CompactEmptyPreview = () => (
  <group>
    <mesh position={[0, 0.46, 0]}>
      <cylinderGeometry args={[0.34, 0.42, 0.92, 36]} />
      <meshStandardMaterial color="#dbe3ec" roughness={0.58} transparent opacity={0.72} />
    </mesh>
    <mesh position={[0, 1.07, 0]}>
      <cylinderGeometry args={[0.15, 0.18, 0.36, 24]} />
      <meshStandardMaterial color="#e2e8f0" roughness={0.52} transparent opacity={0.9} />
    </mesh>
    <mesh position={[0, 1.28, 0]}>
      <cylinderGeometry args={[0.17, 0.17, 0.08, 24]} />
      <meshStandardMaterial color="#475569" roughness={0.44} />
    </mesh>
    <mesh position={[0, 0.02, 0]} rotation={[-Math.PI / 2, 0, 0]}>
      <ringGeometry args={[0.5, 0.56, 48]} />
      <meshBasicMaterial color="#94a3b8" transparent opacity={0.68} toneMapped={false} />
    </mesh>
  </group>
);

const CompactPreviewScene = ({ area, selectedCellId, selectedContainerId, onSelectContainer, fillAnimation }) => {
  const containers = useMemo(() => {
    const all = area?.activeContainers || [];
    const cellFiltered = selectedCellId
      ? all.filter((container) => (container.cellId || container.cell_id || container.waste_area_cell_id) === selectedCellId)
      : all;
    const selected = all.find((container) => container.id === selectedContainerId);
    const visible = cellFiltered.length ? cellFiltered : all;
    const ordered = selected
      ? [selected, ...visible.filter((container) => container.id !== selected.id)]
      : visible;
    return ordered.slice(0, 8);
  }, [area?.activeContainers, selectedCellId, selectedContainerId]);

  return (
    <>
      <ambientLight intensity={1.05} />
      <directionalLight position={[4, 5, 4]} intensity={1.05} />
      <directionalLight position={[-3, 4, 2]} intensity={0.46} />
      <group rotation={[0, -0.22, 0]} position={[0, -0.58, 0]}>
        <mesh position={[0, -0.01, 0]} rotation={[-Math.PI / 2, 0, 0]}>
          <circleGeometry args={[3.2, 80]} />
          <meshBasicMaterial color="#f8fafc" toneMapped={false} />
        </mesh>
        {containers.length ? (
          containers.map((container, index) => (
            <CompactPreviewVessel
              key={container.id}
              container={container}
              area={area}
              index={index}
              selected={selectedContainerId === container.id || (!selectedContainerId && index === 0)}
              onSelect={onSelectContainer}
              fillAnimation={fillAnimation?.containerId === container.id ? fillAnimation : null}
            />
          ))
        ) : (
          <CompactEmptyPreview />
        )}
      </group>
    </>
  );
};

export const WasteVesselPreview = ({
  area,
  selectedCellId = null,
  selectedContainerId = null,
  onSelectContainer,
  fillAnimation = null,
  variant = 'compact',
  remainingMl = null,
  capacityMl = null,
  currentVolumeMl = null,
  previewVolumeMl = null,
  onInspect,
  className = '',
}) => {
  const visibleContainers = area?.activeContainers || [];
  const selectedContainer = visibleContainers.find((container) => container.id === selectedContainerId) || visibleContainers[0] || null;
  const effectiveCapacity = Number(capacityMl || selectedContainer?.capacity || 1000);
  const currentMl = Math.max(0, Number(currentVolumeMl ?? selectedContainer?.currentLevel ?? 0));
  const previewMl = Math.max(0, Number(previewVolumeMl ?? currentMl));
  const fillLabel = selectedContainer
    ? `${selectedContainer.fillPercent || 0}% full${remainingMl != null ? `, ${Number(remainingMl).toLocaleString()} mL remaining` : ''}`
    : `${previewMl > 0 ? `${previewMl.toLocaleString()} mL preview` : 'empty DURAN GL45 bottle setup'}${capacityMl != null ? `, ${Number(capacityMl).toLocaleString()} mL capacity` : ''}`;
  const label = `${displayAreaName(area?.name)} vessel stage. ${fillLabel}.`;
  const tone = getContainerVisualTone(selectedContainer, area);

  if (variant === 'stage') {
    const stageAnimation = selectedContainer && fillAnimation?.containerId === selectedContainer.id
      ? {
          ...fillAnimation,
          fromMl: fillAnimation.fromMl ?? (clampFillPercent(fillAnimation.fromPercent) / 100) * effectiveCapacity,
          toMl: fillAnimation.toMl ?? (clampFillPercent(fillAnimation.toPercent) / 100) * effectiveCapacity,
        }
      : null;

    return (
      <LabVesselStage
        assetId={DURAN_ASSET_ID}
        ariaLabel={label}
        className={className}
        dataTestId="waste-vessel-stage"
        currentMl={currentMl}
        previewMl={previewMl}
        capacityMl={effectiveCapacity}
        status={tone}
        animation={stageAnimation}
        onInspect={() => {
          if (selectedContainer?.id) onSelectContainer?.(selectedContainer.id);
          onInspect?.(selectedContainer);
        }}
      />
    );
  }

  return (
    <div className={className} role="img" aria-label={label}>
      <Canvas
        aria-hidden="true"
        camera={{ position: [0, 1.45, 5.2], fov: 34 }}
        dpr={[1, 1.5]}
        gl={{ antialias: true, alpha: true }}
        style={{ outline: 'none' }}
      >
        <CompactPreviewScene
          area={area}
          selectedCellId={selectedCellId}
          selectedContainerId={selectedContainerId}
          onSelectContainer={onSelectContainer}
          fillAnimation={fillAnimation}
        />
      </Canvas>
    </div>
  );
};
