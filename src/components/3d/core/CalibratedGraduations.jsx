import React, { useMemo } from 'react';
import { Text } from '@react-three/drei';
import * as THREE from 'three';
import {
  getVesselProfile,
  heightForVolumeMl,
  radiusAtHeight,
} from './vesselProfile';

const surfacePoint = (radius, theta, y) => [
  Math.sin(theta) * radius,
  y,
  Math.cos(theta) * radius,
];

const surfaceArc = ({ radius, thetaStart, thetaEnd, y, segments = 10 }) => {
  const points = [];
  for (let index = 0; index <= segments; index += 1) {
    const progress = index / segments;
    points.push(surfacePoint(radius, thetaStart + (thetaEnd - thetaStart) * progress, y));
  }
  return points;
};

const SurfaceStroke = ({ points, radius = 0.0035, color, opacity }) => {
  const curve = useMemo(() => new THREE.CatmullRomCurve3(points.map((point) => new THREE.Vector3(...point))), [points]);

  return (
    <mesh renderOrder={5}>
      <tubeGeometry args={[curve, 10, radius, 5, false]} />
      <meshBasicMaterial color={color} transparent opacity={opacity} depthWrite={false} toneMapped={false} />
    </mesh>
  );
};

export const CalibratedGraduations = ({
  assetId,
  sideAngle = 0.48,
  visibleLabels = true,
  color = '#48576a',
  opacity = 0.72,
}) => {
  const profile = getVesselProfile(assetId);
  const graduations = profile.graduations || [];
  if (!graduations.length) return null;

  const surfaceOffset = profile.graduationSurfaceOffset ?? 0.008;
  const labelAngleOffset = profile.graduationLabelAngleOffset ?? 0.23;
  const labelOffset = profile.graduationLabelOffset ?? 0.012;
  const labelTheta = sideAngle + labelAngleOffset;
  const marks = graduations.map((graduation) => {
    const y = heightForVolumeMl(profile, graduation.volumeMl);
    const radius = radiusAtHeight(profile, y) + surfaceOffset;
    return {
      ...graduation,
      y,
      radius,
    };
  });
  const bottom = Math.min(...marks.map((mark) => mark.y));
  const top = Math.max(...marks.map((mark) => mark.y));

  return (
    <group>
      <SurfaceStroke
        points={[
          surfacePoint(radiusAtHeight(profile, bottom) + surfaceOffset, sideAngle, bottom - 0.035),
          surfacePoint(radiusAtHeight(profile, top) + surfaceOffset, sideAngle, top + 0.035),
        ]}
        radius={profile.graduationSpineRadius ?? 0.0034}
        color={color}
        opacity={opacity}
      />

      {marks.map((mark, index) => {
        const tickAngle = mark.tickAngle ?? (mark.major ? 0.19 : 0.11);
        const tickRadius = mark.major ? (profile.majorGraduationRadius ?? 0.0042) : (profile.minorGraduationRadius ?? 0.003);
        const labelRadius = mark.radius + labelOffset;
        return (
          <group key={`${mark.volumeMl}-${index}`}>
            <SurfaceStroke
              points={surfaceArc({
                radius: mark.radius,
                thetaStart: sideAngle,
                thetaEnd: sideAngle + tickAngle,
                y: mark.y,
                segments: 8,
              })}
              radius={tickRadius}
              color={mark.color || color}
              opacity={mark.opacity ?? opacity}
            />
            {visibleLabels && mark.label ? (
              <Text
                position={surfacePoint(labelRadius, labelTheta, mark.y)}
                rotation={[0, labelTheta, 0]}
                fontSize={mark.fontSize || 0.052}
                anchorX="left"
                anchorY="middle"
                color={mark.color || color}
                fillOpacity={mark.textOpacity ?? Math.min(0.8, opacity + 0.1)}
                depthOffset={-2}
                renderOrder={6}
              >
                {mark.label}
              </Text>
            ) : null}
          </group>
        );
      })}
    </group>
  );
};
