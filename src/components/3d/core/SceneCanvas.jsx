import React from 'react';
import { Canvas } from '@react-three/fiber';
import { useReducedMotion } from 'framer-motion';
import { ErrorBoundary } from '../ErrorBoundary';
import { supportsWebGL } from './sceneUtils';

const DefaultFallback = ({ label = '3D preview unavailable' }) => (
  <div className="flex h-full min-h-[120px] w-full items-center justify-center rounded-2xl bg-slate-50 text-sm font-semibold text-slate-500">
    {label}
  </div>
);

export const SceneCanvas = ({
  children,
  camera,
  dpr = [1, 1.5],
  gl,
  fallback,
  fallbackLabel,
  respectReducedMotion = false,
  className = '',
  style,
  ...canvasProps
}) => {
  const prefersReducedMotion = useReducedMotion();
  const shouldFallback = !supportsWebGL() || (respectReducedMotion && prefersReducedMotion);

  if (shouldFallback) {
    return fallback || <DefaultFallback label={fallbackLabel} />;
  }

  return (
    <ErrorBoundary>
      <Canvas
        className={className}
        camera={camera}
        dpr={dpr}
        gl={{
          antialias: true,
          alpha: true,
          powerPreference: 'high-performance',
          ...gl,
        }}
        style={{ outline: 'none', ...style }}
        {...canvasProps}
      >
        {children}
      </Canvas>
    </ErrorBoundary>
  );
};
