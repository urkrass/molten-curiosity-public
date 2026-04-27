import React, { useMemo } from 'react';
import { Text } from '@react-three/drei';
import * as THREE from 'three';
import { getSceneAsset } from '../assets/registry';

const SurfaceStroke = ({ points, radius = 0.004, color, opacity }) => {
  const curve = useMemo(() => new THREE.CatmullRomCurve3(points.map((point) => new THREE.Vector3(...point))), [points]);

  return (
    <mesh renderOrder={5}>
      <tubeGeometry args={[curve, 10, radius, 5, false]} />
      <meshBasicMaterial color={color} transparent opacity={opacity} depthWrite={false} toneMapped={false} />
    </mesh>
  );
};

const surfacePoint = (radius, theta, y) => [
  Math.sin(theta) * radius,
  y,
  Math.cos(theta) * radius,
];

const surfaceArc = ({ radius, thetaStart, thetaEnd, y, segments = 8 }) => {
  const points = [];
  for (let index = 0; index <= segments; index += 1) {
    const progress = index / segments;
    points.push(surfacePoint(radius, thetaStart + (thetaEnd - thetaStart) * progress, y));
  }
  return points;
};

const SurfaceGraduationScale = ({
  anchor,
  color,
  opacity,
}) => {
  const radius = (anchor.radius ?? 0.5) + (anchor.surfaceOffset ?? 0.006);
  const theta = anchor.theta ?? 0.54;
  const levels = anchor.levels || [];
  const minY = levels.reduce((min, level) => Math.min(min, level.y), levels[0]?.y ?? 0);
  const maxY = levels.reduce((max, level) => Math.max(max, level.y), levels[0]?.y ?? 0);
  const strokeColor = anchor.color || color;
  const strokeOpacity = anchor.opacity ?? opacity;
  const labelTheta = theta + (anchor.labelAngleOffset ?? 0.24);
  const labelRadius = radius + (anchor.labelOffset ?? 0.012);

  return (
    <group>
      <SurfaceStroke
        points={[
          surfacePoint(radius, theta, minY - 0.03),
          surfacePoint(radius, theta, maxY + 0.03),
        ]}
        radius={anchor.spineRadius ?? 0.0036}
        color={strokeColor}
        opacity={strokeOpacity}
      />

      {levels.map((level, index) => {
        const tickAngle = level.tickAngle ?? (level.major ? 0.2 : 0.125);
        const tickRadius = level.major ? (anchor.majorTickRadius ?? 0.0042) : (anchor.minorTickRadius ?? 0.003);
        return (
          <group key={`${level.label || 'tick'}-${index}`}>
            <SurfaceStroke
              points={surfaceArc({
                radius,
                thetaStart: theta,
                thetaEnd: theta + tickAngle,
                y: level.y,
                segments: 8,
              })}
              radius={tickRadius}
              color={level.color || strokeColor}
              opacity={level.opacity ?? strokeOpacity}
            />
            {level.label ? (
              <Text
                position={surfacePoint(labelRadius, labelTheta, level.y)}
                rotation={[0, labelTheta, 0]}
                fontSize={level.fontSize || 0.046}
                anchorX="left"
                anchorY="middle"
                color={level.color || strokeColor}
                fillOpacity={level.textOpacity ?? Math.min(0.78, strokeOpacity + 0.12)}
                depthOffset={-2}
                renderOrder={6}
              >
                {level.label}
              </Text>
            ) : null}
          </group>
        );
      })}
    </group>
  );
};

export const ObjectAnnotations = ({
  assetId,
  group = 'graduations',
  color = '#64748b',
  opacity = 0.5,
}) => {
  const asset = getSceneAsset(assetId);
  const anchors = asset.annotationAnchors?.[group] || [];

  if (!anchors.length) return null;

  return (
    <group>
      {anchors.map((anchor, index) => {
        if (anchor.type === 'surface-graduation-scale') {
          return <SurfaceGraduationScale key={`${group}-${index}`} anchor={anchor} color={color} opacity={opacity} />;
        }

        return (
          <mesh
            key={`${group}-${index}`}
            position={anchor.position}
            rotation={anchor.rotation || [0, 0, 0]}
            scale={anchor.size || [0.1, 0.01, 0.008]}
          >
            <boxGeometry args={[1, 1, 1]} />
            <meshBasicMaterial color={anchor.color || color} transparent opacity={anchor.opacity ?? opacity} depthWrite={false} toneMapped={false} />
          </mesh>
        );
      })}
    </group>
  );
};
