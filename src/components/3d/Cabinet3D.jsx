import React, { useRef, useState } from 'react';
import { useFrame } from '@react-three/fiber';
import { Text, Html, useCursor, Edges } from '@react-three/drei';
import * as THREE from 'three';

export const Cabinet3D = ({ position, rotation, dimensions, color, name, id, safetyStatus, overlay, isEditMode, onUpdate, isSelected, onClick, onOpen, shelves, ...props }) => {
    const mesh = useRef();
    const [hovered, setHover] = useState(false);

    // Change cursor on hover
    useCursor(hovered);

    const handleClick = (e) => {
        e.stopPropagation();
        if (isEditMode) {
            onClick(id);
        } else {
            onOpen?.(id);
        }
    };

    // Visual feedback for selection/hover
    const targetColor = isSelected ? '#4f46e5' : (hovered ? '#6366f1' : color);
    const { width, height, depth } = dimensions || { width: 1, height: 2, depth: 1 };
    const opacity = isSelected ? 1.0 : 0.4; // Dim unselected cabinets

    const conflictCount = overlay?.conflictCount || 0;
    const expiringCount = overlay?.expiringLotCount || 0;
    const expiredCount = overlay?.expiredLotCount || 0;
    const lowStockCount = overlay?.lowStockItemCount || 0;
    const itemCount = overlay?.itemCount ?? null;
    const lotCount = overlay?.lotCount ?? null;
    const hazardGroups = overlay?.hazardGroups || [];

    return (
        <group position={position} rotation={[0, rotation || 0, 0]}>
            <mesh
                ref={mesh}
                onClick={handleClick}
                onPointerOver={() => setHover(true)}
                onPointerOut={() => setHover(false)}
            >
                {/* Main Cabinet Frame (Back, Sides, Top, Bottom) - Simplified as a box with open front? 
                    Better: Use individual boxes for realism as requested. 
                    Structure: 
                    - Back Panel
                    - Side Panels (L/R)
                    - Top/Bottom Panels
                    - Shelves
                */}

                {/* Back Panel */}
                <mesh position={[0, 0, -depth / 2 + 0.05]}>
                    <boxGeometry args={[width, height, 0.1]} />
                    <meshStandardMaterial color={targetColor} transparent opacity={opacity} />
                </mesh>

                {/* Left Side */}
                <mesh position={[-width / 2 + 0.05, 0, 0]}>
                    <boxGeometry args={[0.1, height, depth]} />
                    <meshStandardMaterial color={targetColor} transparent opacity={opacity} />
                </mesh>

                {/* Right Side */}
                <mesh position={[width / 2 - 0.05, 0, 0]}>
                    <boxGeometry args={[0.1, height, depth]} />
                    <meshStandardMaterial color={targetColor} transparent opacity={opacity} />
                </mesh>

                {/* Top */}
                <mesh position={[0, height / 2 - 0.05, 0]}>
                    <boxGeometry args={[width, 0.1, depth]} />
                    <meshStandardMaterial color={targetColor} transparent opacity={opacity} />
                </mesh>

                {/* Bottom */}
                <mesh position={[0, -height / 2 + 0.05, 0]}>
                    <boxGeometry args={[width, 0.1, depth]} />
                    <meshStandardMaterial color={targetColor} transparent opacity={opacity} />
                </mesh>

                {/* Shelves */}
                {Array.from({ length: Math.max(0, (props.shelves || 3) - 1) }).map((_, i, arr) => {
                    // Distribute shelves evenly inside the cabinet
                    // Available height is height - top(0.1) - bottom(0.1)
                    // Spacing = availableHeight / (shelves_count)
                    const innerHeight = height - 0.2;
                    const spacing = innerHeight / (props.shelves || 3);
                    const yPos = -innerHeight / 2 + spacing * (i + 1);

                    return (
                        <mesh key={i} position={[0, yPos, 0]}>
                            <boxGeometry args={[width - 0.2, 0.05, depth - 0.1]} />
                            <meshStandardMaterial color="#e5e5e5" />
                        </mesh>
                    );
                })}

                {/* Glass Door Effect (optional, adding subtle reflection) */}
                <mesh position={[0, 0, depth / 2]}>
                    <planeGeometry args={[width, height]} />
                    <meshPhysicalMaterial
                        color="white"
                        transparent
                        opacity={0.1}
                        roughness={0}
                        metalness={0.9}
                        side={THREE.DoubleSide}
                    />
                </mesh>
            </mesh>

            {/* Label floating above */}
            <Html position={[0, height / 2 + 0.6, 0]} center distanceFactor={10} style={{ pointerEvents: 'none' }} zIndexRange={[40, 0]}>
                <div className="bg-white/90 backdrop-blur px-2 py-1 rounded shadow-sm text-xs font-bold border border-gray-200 select-none min-w-[120px]">
                    <div className="flex items-center justify-between gap-2">
                        <span>{name}</span>
                        {!safetyStatus.safe && (
                            <span className="text-red-500">⚠️</span>
                        )}
                    </div>
                    {(itemCount !== null || lotCount !== null) && (
                        <div className="text-[10px] text-gray-500 mt-1">{itemCount ?? 0} items · {lotCount ?? 0} lots</div>
                    )}
                    {(conflictCount > 0 || expiringCount > 0 || expiredCount > 0 || lowStockCount > 0) && (
                        <div className="flex flex-wrap gap-1 mt-1">
                            {conflictCount > 0 && (
                                <span className="badge badge-danger text-[9px]">conflicts</span>
                            )}
                            {(expiredCount + expiringCount) > 0 && (
                                <span className="badge badge-warning text-[9px]">{expiredCount + expiringCount} exp</span>
                            )}
                            {lowStockCount > 0 && (
                                <span className="badge badge-warning text-[9px]">{lowStockCount} low</span>
                            )}
                        </div>
                    )}
                    {hazardGroups.length > 0 && (
                        <div className="flex flex-wrap gap-1 mt-1">
                            {hazardGroups.slice(0, 2).map((tag) => (
                                <span key={tag} className="badge badge-neutral text-[9px] uppercase">{tag}</span>
                            ))}
                            {hazardGroups.length > 2 && (
                                <span className="badge badge-neutral text-[9px]">+{hazardGroups.length - 2}</span>
                            )}
                        </div>
                    )}
                </div>
            </Html>
        </group>
    );
};
