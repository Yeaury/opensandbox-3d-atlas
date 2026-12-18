import React from 'react';

export interface ModelAssetSlotProps {
  /** Logical asset key reserved for optional future Draco .glb hero replacements */
  assetKey: string;
  position?: [number, number, number];
  rotation?: [number, number, number];
  scale?: number | [number, number, number];
  /** Default procedural R3F hardware model rendered when no external .glb override is active */
  children: React.ReactNode;
}

/**
 * Hybrid 3D pipeline extension slot (Design #01 §2.2):
 * Keeps procedural models 100% self-contained today with zero Blender dependency,
 * while providing a clean mount point if a sculpted .glb hero asset is added later.
 */
export const ModelAssetSlot: React.FC<ModelAssetSlotProps> = ({
  assetKey,
  position,
  rotation,
  scale,
  children,
}) => {
  return (
    <group name={`asset-slot:${assetKey}`} position={position} rotation={rotation} scale={scale}>
      {children}
    </group>
  );
};
