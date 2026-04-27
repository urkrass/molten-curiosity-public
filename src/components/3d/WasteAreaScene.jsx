import React, { Suspense, useEffect, useMemo, useRef, useState } from 'react';
import { Canvas, useFrame } from '@react-three/fiber';
import { Circle, ContactShadows, Grid } from '@react-three/drei';
import { CameraRig } from './CameraRig';

const getAreaTone = (area) => {
  if (area.status === 'blocked') {
    return { base: '#fee2e2', edge: '#ef4444', vessel: '#dc2626', accent: '#fecaca' };
  }
  if (area.areaType === 'central_storage') {
    return { base: '#e2e8f0', edge: '#475569', vessel: '#64748b', accent: '#cbd5e1' };
  }
  if (area.transferRequired || area.warningLoad) {
    return { base: '#fef3c7', edge: '#f59e0b', vessel: '#d97706', accent: '#fde68a' };
  }
  return { base: '#ecfdf5', edge: '#10b981', vessel: '#0f766e', accent: '#bbf7d0' };
};

const getContainerTone = (container, area) => {
  if (area?.status === 'blocked') return '#ef4444';
  if (container.status === 'picked_up') return '#f97316';
  if (container.status === 'ready_for_pickup') return '#f59e0b';
  if (container.status === 'closed') return '#94a3b8';
  if (!container.wasteStreamName) return '#ef4444';
  return area?.areaType === 'central_storage' ? '#64748b' : '#0f766e';
};

const SelectionEffect = ({ position }) => {
  const ringRef = useRef(null);

  useFrame((_, delta) => {
    if (ringRef.current) {
      ringRef.current.rotation.z += delta * 0.35;
    }
  });

  const radius = 0.38;

  return (
    <group position={position}>
      <Circle ref={ringRef} args={[radius, 64]} rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.02, 0]}>
        <meshBasicMaterial color="#60a5fa" transparent opacity={0.1} toneMapped={false} />
      </Circle>
      <Circle args={[radius * 0.74, 64]} rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.021, 0]}>
        <meshBasicMaterial color="#93c5fd" transparent opacity={0.18} toneMapped={false} />
      </Circle>
    </group>
  );
};

const AreaFootprint = ({ width, depth, tone, isSelected, onSelect }) => (
  <group position={[0, 0.012, 0]} onClick={onSelect}>
    <mesh rotation={[-Math.PI / 2, 0, 0]} visible={false}>
      <planeGeometry args={[width * 0.84, depth * 0.68]} />
      <meshBasicMaterial transparent opacity={0} />
    </mesh>
    {isSelected ? null : (
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.002, 0]}>
        <ringGeometry args={[0.16, 0.21, 48]} />
        <meshBasicMaterial color={tone.edge} transparent opacity={0.05} toneMapped={false} />
      </mesh>
    )}
  </group>
);

const LocalBottleLandmark = ({ tone }) => (
  <group scale={0.62}>
    <mesh position={[0, 0.66, 0]}>
      <cylinderGeometry args={[0.56, 0.74, 1.2, 28]} />
      <meshStandardMaterial color={tone.vessel} metalness={0.08} roughness={0.32} transparent opacity={0.92} />
    </mesh>
    <mesh position={[0, 1.42, 0]}>
      <cylinderGeometry args={[0.18, 0.18, 0.34, 16]} />
      <meshStandardMaterial color="#e2e8f0" metalness={0.16} roughness={0.38} />
    </mesh>
    <mesh position={[0, 0.68, 0.58]}>
      <planeGeometry args={[0.72, 0.34]} />
      <meshStandardMaterial color="#f8fafc" metalness={0.02} roughness={0.9} />
    </mesh>
  </group>
);

const CentralBarrelLandmark = ({ tone }) => (
  <group scale={0.66}>
    {[
      [-0.52, 0.34, 0],
      [0, 0.34, 0],
      [0.52, 0.34, 0],
    ].map((position, index) => (
      <group key={index} position={position}>
        <mesh>
          <cylinderGeometry args={[0.32, 0.35, 0.76, 32]} />
          <meshStandardMaterial color={tone.vessel} metalness={0.18} roughness={0.34} />
        </mesh>
        <mesh position={[0, 0.42, 0]}>
          <cylinderGeometry args={[0.28, 0.28, 0.06, 24]} />
          <meshStandardMaterial color="#f8fafc" />
        </mesh>
      </group>
    ))}
  </group>
);

const WasteVessel = ({ container, area, position, isSelected, onSelect }) => {
  const tone = getContainerTone(container, area);
  const isBarrel = ['drum', 'carboy'].includes(container.container_type) || Number(container.capacity || 0) >= 4000;

  return (
    <group position={position} onClick={onSelect}>
      {isBarrel ? (
        <>
          <mesh position={[0, 0.38, 0]}>
            <cylinderGeometry args={[0.18, 0.2, 0.92, 24]} />
            <meshStandardMaterial color={tone} metalness={0.18} roughness={0.4} />
          </mesh>
          <mesh position={[0, 0.88, 0]}>
            <cylinderGeometry args={[0.16, 0.16, 0.06, 18]} />
            <meshStandardMaterial color="#f8fafc" />
          </mesh>
        </>
      ) : (
        <>
          <mesh position={[0, 0.42, 0]}>
            <cylinderGeometry args={[0.1, 0.14, 0.68, 18]} />
            <meshStandardMaterial color={tone} metalness={0.06} roughness={0.38} />
          </mesh>
          <mesh position={[0, 0.82, 0]}>
            <cylinderGeometry args={[0.05, 0.05, 0.16, 12]} />
            <meshStandardMaterial color="#e5e7eb" />
          </mesh>
        </>
      )}
      {isSelected ? (
        <mesh position={[0, 0.04, 0]} rotation={[-Math.PI / 2, 0, 0]}>
          <ringGeometry args={[0.16, 0.22, 28]} />
          <meshBasicMaterial color="#2563eb" transparent opacity={0.85} />
        </mesh>
      ) : null}
    </group>
  );
};

const WasteAreaZone = ({
  area,
  position,
  size,
  isSelected,
  selectedContainerId,
  onSelectArea,
  onSelectContainer,
}) => {
  const tone = getAreaTone(area);
  const activeContainers = area.activeContainers || [];
  const orbitRadius = area.areaType === 'central_storage' ? 1.1 : 0.88;

  return (
    <group position={position}>
      <AreaFootprint width={size.width} depth={size.depth} tone={tone} isSelected={isSelected} onSelect={onSelectArea} />

      <group position={[0, 0.04, 0]}>
        {area.areaType === 'central_storage' ? (
          <CentralBarrelLandmark tone={tone} />
        ) : (
          <LocalBottleLandmark tone={tone} />
        )}
      </group>

      {activeContainers.slice(0, 8).map((container, index) => {
        const angle = (index / Math.max(activeContainers.length, 1)) * Math.PI * 2;
        const childX = Math.cos(angle) * orbitRadius;
        const childZ = Math.sin(angle) * orbitRadius * 0.72;

        return (
          <WasteVessel
            key={container.id}
            container={container}
            area={area}
            position={[childX, 0.12, childZ]}
            isSelected={selectedContainerId === container.id}
            onSelect={(event) => {
              event.stopPropagation();
              onSelectContainer(container.id, area.id);
            }}
          />
        );
      })}
    </group>
  );
};

const getSceneSize = (area) => {
  const layout = area.scene_layout || area.sceneLayout || {};
  return {
    width: typeof layout.width === 'number' ? layout.width : area.areaType === 'central_storage' ? 5.6 : 4.4,
    depth: typeof layout.depth === 'number' ? layout.depth : area.areaType === 'central_storage' ? 3.2 : 3,
  };
};

export const WasteAreaScene = ({
  wasteAreas = [],
  selectedAreaId = null,
  selectedContainerId = null,
  onSelectArea,
  onSelectContainer,
}) => {
  const sceneRef = useRef(null);
  const [activeIndex, setActiveIndex] = useState(0);
  const [sceneWidth, setSceneWidth] = useState(1200);

  useEffect(() => {
    if (!sceneRef.current || typeof ResizeObserver === 'undefined') return undefined;

    const observer = new ResizeObserver((entries) => {
      const entry = entries[0];
      if (entry) {
        setSceneWidth(entry.contentRect.width);
      }
    });

    observer.observe(sceneRef.current);
    return () => observer.disconnect();
  }, []);

  const compactMode = sceneWidth < 1180;
  const sceneGap = compactMode ? 2.6 : 2.8;
  const cameraY = compactMode ? 0.86 : 0.96;
  const cameraZ = compactMode ? 4.1 : 4.5;
  const cameraFov = compactMode ? 26 : 24;
  const lookAtY = compactMode ? 0.28 : 0.32;
  const lookAtZ = compactMode ? 0.08 : 0.06;

  const arrangedAreas = useMemo(() => {
    const orderedAreas = [...wasteAreas].sort((left, right) => {
      if (left.areaType === right.areaType) {
        return left.name.localeCompare(right.name);
      }
      return left.areaType === 'local_accumulation' ? -1 : 1;
    });

    const withSizes = orderedAreas.map((area) => ({
      ...area,
      sceneSize: getSceneSize(area),
    }));

    const totalWidth = withSizes.reduce((sum, area) => sum + area.sceneSize.width, 0);
    const totalGap = Math.max(withSizes.length - 1, 0) * sceneGap;
    let cursor = -(totalWidth + totalGap) / 2;

    return withSizes.map((area, index) => {
      const x = cursor + area.sceneSize.width / 2;
      cursor += area.sceneSize.width + sceneGap;
      return {
        ...area,
        sceneIndex: index,
        scenePosition: [x, 0, 0],
      };
    });
  }, [sceneGap, wasteAreas]);

  useEffect(() => {
    if (!arrangedAreas.length) {
      setActiveIndex(0);
      return;
    }

    if (selectedAreaId) {
      const targetIndex = arrangedAreas.findIndex((area) => area.id === selectedAreaId);
      if (targetIndex >= 0) {
        setActiveIndex(targetIndex);
        return;
      }
    }

    setActiveIndex((current) => Math.min(current, arrangedAreas.length - 1));
  }, [arrangedAreas, selectedAreaId]);

  const handleNav = (direction) => {
    setActiveIndex((current) => {
      const next = Math.max(0, Math.min(arrangedAreas.length - 1, current + direction));
      const nextArea = arrangedAreas[next];
      if (nextArea) {
        onSelectArea(nextArea.id);
      }
      return next;
    });
  };

  const activeArea = arrangedAreas[activeIndex] || null;
  const activeX = activeArea?.scenePosition?.[0] ?? 0;

  return (
    <div
      ref={sceneRef}
      className="relative h-full min-h-0 w-full overflow-hidden rounded-[28px] border border-gray-100 bg-[linear-gradient(180deg,#f8fafc_0%,#eef2f7_58%,#e9eef5_100%)] shadow-[inset_0_1px_0_rgba(255,255,255,0.6)]"
      onWheel={(event) => {
        event.preventDefault();
        if (Math.abs(event.deltaY) > 24) {
          handleNav(Math.sign(event.deltaY));
        }
      }}
      onKeyDown={(event) => {
        if (event.key === 'ArrowLeft' || event.key === 'a') {
          event.preventDefault();
          handleNav(-1);
        }
        if (event.key === 'ArrowRight' || event.key === 'd') {
          event.preventDefault();
          handleNav(1);
        }
      }}
      tabIndex={0}
    >
      <Canvas key={compactMode ? 'compact' : 'default'} camera={{ position: [0, cameraY, cameraZ], fov: cameraFov }} dpr={[1, 1.5]}>
        <ambientLight intensity={1.04} />
        <directionalLight position={[4, 6, 5]} intensity={0.88} />
        <Suspense fallback={null}>
          {arrangedAreas.map((area) => (
            <group key={area.id}>
              <WasteAreaZone
                area={area}
                position={area.scenePosition}
                size={area.sceneSize}
                isSelected={selectedAreaId === area.id}
                selectedContainerId={selectedContainerId}
                onSelectArea={() => {
                  setActiveIndex(area.sceneIndex);
                  onSelectArea(area.id);
                }}
                onSelectContainer={onSelectContainer}
              />
              {selectedAreaId === area.id ? (
                <SelectionEffect
                  position={[area.scenePosition[0], 0, area.scenePosition[2]]}
                />
              ) : null}
            </group>
          ))}
          <ContactShadows position={[0, -0.02, 0]} opacity={0.08} scale={12} blur={1.2} far={2.2} />
          <Grid
            args={[16, 8]}
            cellSize={0.55}
            cellThickness={0.22}
            cellColor="#e7eef6"
            sectionSize={2.2}
            sectionThickness={0.3}
            sectionColor="#dde6f0"
            fadeDistance={8}
            fadeStrength={1.2}
            position={[0, 0, 0]}
          />
          <CameraRig targetX={activeX} cameraY={cameraY} lookAtY={lookAtY} lookAtZ={lookAtZ} />
        </Suspense>
      </Canvas>
    </div>
  );
};
