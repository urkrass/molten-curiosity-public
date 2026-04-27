import React from 'react';
import { CalibratedLiquidVolume } from './CalibratedLiquidVolume';
import { ObjectStage } from './ObjectStage';
import { getLabVesselSpec } from './vesselProfile';

export const LabVesselStage = ({
  assetId,
  ariaLabel,
  currentMl = 0,
  previewMl = null,
  capacityMl = null,
  status = 'healthy',
  animation = null,
  onInspect,
  className = '',
  dataTestId = 'lab-vessel-stage',
}) => {
  const spec = getLabVesselSpec(assetId);
  const toneFill = {
    healthy: '#14b8a6',
    warning: '#f59e0b',
    danger: '#ef4444',
    neutral: '#64748b',
  };

  return (
    <ObjectStage
      assetId={assetId}
      ariaLabel={ariaLabel || `${spec.manufacturer} ${spec.model} vessel stage`}
      className={className}
      dataTestId={dataTestId}
      onInspect={onInspect}
    >
      <CalibratedLiquidVolume
        assetId={assetId}
        currentMl={currentMl}
        previewMl={previewMl}
        capacityMl={capacityMl}
        animation={animation}
        color={toneFill[status] || toneFill.healthy}
      />
    </ObjectStage>
  );
};
