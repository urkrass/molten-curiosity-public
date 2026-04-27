import { useMemo, useRef, useState, useEffect } from 'react';
import * as THREE from 'three';
import { OrbitControls, Grid, GizmoHelper, GizmoViewcube, RoundedBox, Html } from '@react-three/drei';
import { useFrame } from '@react-three/fiber';
import { animated, useSpring } from '@react-spring/three';
import useLabStore from '../../stores/useLabStore';
import { useLocationStateQuery } from '../../hooks/queries/useLocationStateQuery';
import clsx from 'clsx';
import { wouldCollide, isOnFloorTiles, getOccupiedCells } from '../../utils/collisionDetection';

const FLOOR_TILE_HEIGHT = 0.05;
const WALL_HEIGHT = 3;
const WALL_THICKNESS = 1;
const EQUIPMENT_META = {
    floorTile: {
        width: 1,
        depth: 1,
        height: FLOOR_TILE_HEIGHT,
        color: '#b0b8c1',
        roughness: 0.9,
        pivot: { x: 0, z: 0 },
        anchorOffset: { x: 0, z: 0 },
        anchorSnap: 1,
    },
    bench: {
        width: 2,
        depth: 1,
        height: 1,
        color: '#6b9b7a',
        roughness: 0.85,
        pivot: { x: 0.5, z: 0 },
        anchorOffset: { x: 0, z: 0 },
        anchorSnap: 1,
    },
    fumeHood: {
        width: 2,
        depth: 2,
        height: 2.5,
        color: '#c57680',
        roughness: 0.85,
        pivot: { x: 0, z: 0 },
        anchorOffset: { x: 0.5, z: 0.5 },
        anchorSnap: 1,
    },
    sink: {
        width: 1,
        depth: 1,
        height: 1,
        color: '#5aa7d6',
        roughness: 0.8,
        pivot: { x: 0, z: 0 },
        anchorOffset: { x: 0, z: 0 },
        anchorSnap: 1,
    },
    cabinet: {
        width: 2,
        depth: 1,
        height: 2.2,
        color: '#d97706',
        roughness: 0.85,
        pivot: { x: 0, z: 0 },
        anchorOffset: { x: 0, z: 0 },
        anchorSnap: 1,
    },
    shelf: {
        width: 2,
        depth: 1,
        height: 1.6,
        color: '#8b5cf6',
        roughness: 0.85,
        pivot: { x: 0, z: 0 },
        anchorOffset: { x: 0, z: 0 },
        anchorSnap: 1,
    },
};

function getItemYPosition(type) {
    if (type === 'floorTile') {
        return FLOOR_TILE_HEIGHT / 2;
    }

    const height = EQUIPMENT_META[type]?.height ?? 1;
    return FLOOR_TILE_HEIGHT + height / 2;
}

function rotateOffset(offset, rotation = 0) {
    const cosTheta = Math.cos(rotation);
    const sinTheta = Math.sin(rotation);
    return {
        x: (offset.x * cosTheta) - (offset.z * sinTheta),
        z: (offset.x * sinTheta) + (offset.z * cosTheta),
    };
}

function getAnchorFromPoint(type, point) {
    const meta = EQUIPMENT_META[type] ?? EQUIPMENT_META.floorTile;
    const snap = meta.anchorSnap ?? 1;
    const offset = meta.anchorOffset ?? { x: 0, z: 0 };
    return [
        Math.round((point[0] - offset.x) / snap) * snap + offset.x,
        Math.round((point[2] - offset.z) / snap) * snap + offset.z,
    ];
}

function getAnchorFromPosition(type, position, rotation = 0) {
    const meta = EQUIPMENT_META[type] ?? EQUIPMENT_META.floorTile;
    const pivot = rotateOffset(meta.pivot ?? { x: 0, z: 0 }, rotation);
    return [position[0] - pivot.x, position[2] - pivot.z];
}

function getAnchorForItem(item) {
    if (item.gridAnchor) {
        return item.gridAnchor;
    }
    return getAnchorFromPosition(item.type, item.position, item.rotation || 0);
}

function getPositionFromAnchor(type, anchor, rotation = 0) {
    const meta = EQUIPMENT_META[type] ?? EQUIPMENT_META.floorTile;
    const pivot = rotateOffset(meta.pivot ?? { x: 0, z: 0 }, rotation);
    return [anchor[0] + pivot.x, getItemYPosition(type), anchor[1] + pivot.z];
}

function getSnappedPlacementFromPoint(type, point, rotation = 0) {
    const anchor = getAnchorFromPoint(type, point);
    return {
        anchor,
        position: getPositionFromAnchor(type, anchor, rotation),
    };
}

function getWallKey(_axis, x, z) {
    return `${x.toFixed(2)}:${z.toFixed(2)}`;
}

function snapWallPoint(point) {
    return [Math.round(point[0]), 0, Math.round(point[2])];
}

/**
 * Animated PlacedItem - Drops from sky with physics-based spring animation
 */
function PlacedItem({ type, position, rotation = 0, playKey, rotationRejected, children }) {
    const startY = 12; // Spawn height
    const targetY = position[1]; // Final Y position
    const [lastValidRotation, setLastValidRotation] = useState(rotation);
    const lastRotationRef = useRef(rotation);
    const [isRotationShift, setIsRotationShift] = useState(false);

    // Track rotation changes for bounce-back
    useEffect(() => {
        if (!rotationRejected) {
            setLastValidRotation(rotation);
        }
    }, [rotation, rotationRejected]);

    useEffect(() => {
        if (lastRotationRef.current !== rotation) {
            lastRotationRef.current = rotation;
            setIsRotationShift(true);
            const timeout = setTimeout(() => setIsRotationShift(false), 220);
            return () => clearTimeout(timeout);
        }
        return undefined;
    }, [rotation]);

    const dropConfig = rotationRejected
        ? {
            tension: 300,  // Fast bounce
            friction: 20,  // Quick return
            mass: 0.5,
        }
        : {
            tension: 180,   // Fast drop
            friction: 26,   // Higher friction for smooth deceleration
            mass: 1.0,      // Standard mass
            clamp: true,    // Prevent overshoot below floor
        };
    const moveConfig = isRotationShift
        ? {
            tension: 90,
            friction: 22,
            mass: 1.1,
        }
        : {
            tension: 170,
            friction: 24,
            mass: 0.9,
        };

    const { x, y, z, rot } = useSpring({
        from: {
            x: position[0],
            y: startY,
            z: position[2],
            rot: 0,
        },
        to: {
            x: position[0],
            y: targetY,
            z: position[2],
            rot: rotationRejected ? lastValidRotation : rotation,
        },
        config: (key) => {
            if (key === 'y' || key === 'rot') {
                return dropConfig;
            }
            return moveConfig;
        },
        // Restart animation when a new item is placed
        key: `${playKey}`,
    });

    const { shake } = useSpring({
        from: {
            shake: 0,
        },
        to: {
            shake: rotationRejected ? 0.08 : 0,
        },
        config: { tension: 320, friction: 10, mass: 0.4 },
        loop: rotationRejected ? { reverse: true } : false,
    });

    return (
        <animated.group
            position-x={x}
            position-y={y}
            position-z={z}
            rotation-x={shake.to((value) => value * 0.6)}
            rotation-y={rot}
            rotation-z={shake}
        >
            {children}
        </animated.group>
    );
}

/**
 * Equipment Component - Renders lab equipment with soft, rounded geometry
 */
function Equipment({
    type,
    position,
    rotation = 0,
    playKey = Date.now(),
    itemId,
    isSelected,
    onSelect,
    rotationRejected,
    onDragStart,
    onDragMove,
    onDragEnd,
}) {
    const config = EQUIPMENT_META[type] || EQUIPMENT_META.bench;

    const selectionSpring = useSpring({
        scale: isSelected ? 1.04 : 1,
        config: { tension: 220, friction: 18 },
        loop: isSelected ? { reverse: true } : false,
    });

    const handlePointerDown = (event) => {
        event.stopPropagation();
        if (type === 'floorTile') return;
        if (onSelect) {
            onSelect(itemId);
        }
        if (onDragStart) {
            onDragStart(event, itemId);
        }
    };

    const handlePointerMove = (event) => {
        if (type === 'floorTile') return;
        if (onDragMove) {
            onDragMove(event, itemId);
        }
    };

    const handlePointerUp = (event) => {
        event.stopPropagation();
        if (type === 'floorTile') return;
        if (onDragEnd) {
            onDragEnd(event, itemId);
        }
    };

    const interactionHandlers = type === 'floorTile' ? {} : {
        onPointerDown: handlePointerDown,
        onPointerMove: handlePointerMove,
        onPointerUp: handlePointerUp,
    };

    const mesh = (
        <animated.group scale={selectionSpring.scale}>
            <RoundedBox
                args={[config.width, config.height, config.depth]}
                position={[0, 0, 0]}
                radius={0.05}
                smoothness={4}
                castShadow
                receiveShadow
                {...interactionHandlers}
            >
                <meshStandardMaterial
                    color={config.color}
                    roughness={config.roughness}
                    metalness={0.0}
                    envMapIntensity={0.3}
                    emissive={isSelected ? '#3b82f6' : '#000000'}
                    emissiveIntensity={isSelected ? 0.3 : 0}
                />
            </RoundedBox>
        </animated.group>
    );

    // Wrap equipment (not floor tiles) in animated drop
    if (type !== 'floorTile') {
        return (
            <PlacedItem type={type} position={position} rotation={rotation} playKey={playKey} rotationRejected={rotationRejected}>
                {mesh}
            </PlacedItem>
        );
    }

    // Floor tiles don't animate
    return <group position={position}>{mesh}</group>;
}

/**
 * GhostPreview Component - Semi-transparent preview of where equipment will be placed
 */
function GhostPreview({ type, position, isValid }) {
    const config = EQUIPMENT_META[type] || EQUIPMENT_META.bench;
    const color = isValid ? '#3b82f6' : '#dc2626';
    const emissive = isValid ? '#1e40af' : '#991b1b';

    return (
        <RoundedBox
            args={[config.width, config.height, config.depth]}
            position={position}
            radius={0.05}
            smoothness={4}
        >
            <meshStandardMaterial
                color={color}
                transparent
                opacity={0.4}
                emissive={emissive}
                emissiveIntensity={0.3}
            />
        </RoundedBox>
    );
}

/**
 * SelectionBox Component - Visual feedback during area selection
 */
function SelectionBox({ start, end }) {
    if (!start || !end) return null;

    const minX = Math.min(start[0], end[0]);
    const maxX = Math.max(start[0], end[0]);
    const minZ = Math.min(start[2], end[2]);
    const maxZ = Math.max(start[2], end[2]);

    const width = maxX - minX + 1;
    const depth = maxZ - minZ + 1;
    const centerX = (minX + maxX) / 2;
    const centerZ = (minZ + maxZ) / 2;

    return (
        <mesh position={[centerX, 0.06, centerZ]}>
            <boxGeometry args={[width, 0.02, depth]} />
            <meshStandardMaterial
                color="#3b82f6"
                transparent
                opacity={0.3}
                emissive="#1e40af"
                emissiveIntensity={0.5}
            />
        </mesh>
    );
}

/**
 * WallSegment Component - Fixed-height wall mesh
 */
function WallSegment({ position, rotation, isPreview, onRemove, progress = 0, isRemovalMode }) {
    const materialRef = useRef(null);
    const meshRef = useRef(null);
    const baseColor = isPreview ? '#93c5fd' : '#d1d5db';

    useFrame((state) => {
        if (!materialRef.current || !meshRef.current) return;
        if (!isPreview) {
            meshRef.current.scale.set(1, 1, 1);
            materialRef.current.emissiveIntensity = 0;
            return;
        }
        const phase = progress * 0.6;
        const pulse = 0.55 + Math.sin(state.clock.elapsedTime * 4 - phase) * 0.25;
        materialRef.current.emissiveIntensity = pulse;
        meshRef.current.scale.y = 0.9 + pulse * 0.12;
    });

    const materialProps = isPreview
        ? { color: baseColor, opacity: 0.45, transparent: true, emissive: '#60a5fa' }
        : { color: baseColor };

    return (
        <RoundedBox
            args={[1, WALL_HEIGHT, WALL_THICKNESS]}
            position={position}
            rotation={[0, rotation, 0]}
            radius={0.02}
            smoothness={4}
            castShadow
            receiveShadow
            onPointerDown={(event) => {
                if (!onRemove || !isRemovalMode) return;
                event.stopPropagation();
                onRemove();
            }}
            onPointerOver={(event) => {
                if (!onRemove || !isRemovalMode) return;
                if ((event.buttons & 1) === 0) return;
                event.stopPropagation();
                onRemove();
            }}
            ref={meshRef}
        >
            <meshStandardMaterial
                roughness={0.8}
                metalness={0.1}
                {...materialProps}
                ref={materialRef}
            />
        </RoundedBox>
    );
}

/**
 * Floor Plane - Interactive surface for equipment placement
 */
function FloorPlane({
    onPlace,
    onHover,
    onAreaPlace,
    onWallDragStart,
    onWallDragMove,
    onWallDragEnd,
    isAreaSelect,
    isWallMode,
    setSelectionStart,
    setSelectionEnd,
    draggedType,
    placedItems,
    isDraggingItem,
    isReadOnly,
}) {
    const meshRef = useRef();
    const [isDragging, setIsDragging] = useState(false);
    const [dragStart, setDragStartInternal] = useState(null);
    const [dragEnd, setDragEndInternal] = useState(null);

    const handlePointerMove = (event) => {
        if (isReadOnly || isDraggingItem) return;
        event.stopPropagation();
        const point = event.point;

        if (isDragging && isAreaSelect) {
            const [anchorX, anchorZ] = getAnchorFromPoint('floorTile', [point.x, 0, point.z]);
            setDragEndInternal([anchorX, 0, anchorZ]);
            setSelectionEnd([anchorX, 0, anchorZ]);
        }

        if (isDragging && isWallMode && onWallDragMove) {
            onWallDragMove([point.x, 0, point.z]);
        }

        onHover([point.x, 0, point.z]);
    };

    const handlePointerDown = (event) => {
        if (isReadOnly || isDraggingItem) return;
        // Only respond to left mouse button (button 0)
        if (event.button !== 0) return;

        event.stopPropagation();

        if (isAreaSelect) {
            const point = event.point;
            const [anchorX, anchorZ] = getAnchorFromPoint('floorTile', [point.x, 0, point.z]);
            const snappedPosition = [anchorX, 0, anchorZ];
            setDragStartInternal(snappedPosition);
            setDragEndInternal(snappedPosition);
            setSelectionStart(snappedPosition);
            setSelectionEnd(snappedPosition);
            setIsDragging(true);
        } else if (isWallMode) {
            const point = event.point;
            setIsDragging(true);
            if (onWallDragStart) {
                onWallDragStart([point.x, 0, point.z]);
            }
        }
    };

    const handlePointerUp = (event) => {
        if (isReadOnly || isDraggingItem) return;
        // Only respond to left mouse button (button 0)
        if (event.button !== 0) return;

        event.stopPropagation();

        if (isDragging && isAreaSelect && dragStart && dragEnd) {
            // Floor tile area selection
            onAreaPlace(dragStart, dragEnd);
            setIsDragging(false);
            setDragStartInternal(null);
            setDragEndInternal(null);
            setSelectionStart(null);
            setSelectionEnd(null);
        } else if (isDragging && isWallMode) {
            const point = event.point;
            if (onWallDragEnd) {
                onWallDragEnd([point.x, 0, point.z]);
            }
            setIsDragging(false);
        } else if (!isAreaSelect && !isWallMode) {
            // Equipment placement via drag from sidebar
            const point = event.point;
            onPlace([point.x, 0, point.z]);
        }
    };

    return (
        <mesh
            ref={meshRef}
            rotation={[-Math.PI / 2, 0, 0]}
            position={[0, 0, 0]}
            onPointerMove={handlePointerMove}
            onPointerDown={handlePointerDown}
            onPointerUp={handlePointerUp}
            receiveShadow
        >
            <planeGeometry args={[50, 50]} />
            <meshStandardMaterial color="#e5e7eb" transparent opacity={0.1} />
        </mesh>
    );
}

/**
 * RotationController - Handles keyboard input for rotating selected objects
 */
function RotationController({ isReadOnly }) {
    const {
        placedItems,
        updateItemRotation,
        updateItemPosition,
        selectedItemId,
        setItemRotationRejected,
        walls,
    } = useLabStore();
    const wallOccupiedSet = useMemo(() => new Set(
        walls.map((wall) => `${wall.position[0]},${wall.position[2]}`)
    ), [walls]);

    useEffect(() => {
        const handleKeyPress = (event) => {
            if (event.key === 'r' || event.key === 'R') {
                if (isReadOnly) return;
                if (selectedItemId) {
                    const item = placedItems.find(i => i.id === selectedItemId);
                    if (item && item.type !== 'floorTile') {
                        // Rotate by 45 degrees (π/4 radians) clockwise
                        const step = Math.PI / 2;
                        const currentRotation = item.rotation || 0;
                        const currentStep = Math.round(currentRotation / step);
                        const newRotation = (currentStep + 1) * step;
                        const gridAnchor = getAnchorForItem(item);
                        const snappedPosition = getPositionFromAnchor(item.type, gridAnchor, newRotation);

                        // Create test item with new rotation
                        const testItem = { ...item, rotation: newRotation, position: snappedPosition };

                        // Check if rotation would cause collision
                        if (wouldCollide(testItem, placedItems, selectedItemId)) {
                            console.warn('Cannot rotate: collision detected');
                            // Trigger bounce-back animation
                            setItemRotationRejected(selectedItemId, true);
                            // Reset rejection after animation
                            setTimeout(() => {
                                setItemRotationRejected(selectedItemId, false);
                            }, 500);
                            return;
                        }

                        const blockedByWalls = getOccupiedCells(testItem).some((cell) =>
                            wallOccupiedSet.has(`${cell.x},${cell.z}`)
                        );

                        if (blockedByWalls) {
                            console.warn('Cannot rotate: wall blocked');
                            // Trigger bounce-back animation
                            setItemRotationRejected(selectedItemId, true);
                            setTimeout(() => {
                                setItemRotationRejected(selectedItemId, false);
                            }, 500);
                            return;
                        }

                        // Check if all cells still on floor tiles
                        if (!isOnFloorTiles(testItem, placedItems)) {
                            console.warn('Cannot rotate: would go off floor tiles');
                            // Trigger bounce-back animation
                            setItemRotationRejected(selectedItemId, true);
                            setTimeout(() => {
                                setItemRotationRejected(selectedItemId, false);
                            }, 500);
                            return;
                        }

                        // Rotation is valid, apply it
                        updateItemRotation(selectedItemId, newRotation);
                        updateItemPosition(selectedItemId, snappedPosition, gridAnchor);
                    }
                }
            }
        };

        window.addEventListener('keydown', handleKeyPress);
        return () => window.removeEventListener('keydown', handleKeyPress);
    }, [selectedItemId, placedItems, updateItemRotation, updateItemPosition, setItemRotationRejected, wallOccupiedSet, isReadOnly]);

    return null;
}

/**
 * Lab Editor Scene - Main 3D scene component
 */
export default function LabEditorScene({ isReadOnly = false }) {
    const {
        placedItems,
        activePlacementType,
        addItem,
        draggedEquipmentType,
        selectedItemId,
        setSelectedItemId,
        updateItemPosition,
        walls,
        addWalls,
        removeWall,
    } = useLabStore();
    const [ghostPosition, setGhostPosition] = useState([0, 0, 0]);
    const [selectionStart, setSelectionStart] = useState(null);
    const [selectionEnd, setSelectionEnd] = useState(null);
    const [isValidPlacement, setIsValidPlacement] = useState(true);
    const [draggingItemId, setDraggingItemId] = useState(null);
    const [wallStart, setWallStart] = useState(null);
    const [wallEnd, setWallEnd] = useState(null);
    const [wallAxis, setWallAxis] = useState('x');
    const [isWallRemovalMode, setIsWallRemovalMode] = useState(false);
    const { data: locationStates = [] } = useLocationStateQuery();
    const dragPlaneRef = useRef(new THREE.Plane(new THREE.Vector3(0, 1, 0), 0));
    const dragIntersectionRef = useRef(new THREE.Vector3());
    const dragCandidateRef = useRef(null);
    const toggleOffSelectionRef = useRef(false);
    const draggingItemIdRef = useRef(null);
    const wallDragStartRef = useRef(null);
    const wallAxisRef = useRef(null);
    const wallStartSnapRef = useRef(null);
    const isDraggingItem = Boolean(draggingItemId);
    const floorTileSet = useMemo(() => new Set(
        placedItems
            .filter((item) => item.type === 'floorTile')
            .map((item) => `${item.position[0]},${item.position[2]}`)
    ), [placedItems]);
    const equipmentOccupiedSet = useMemo(() => {
        const occupied = new Set();
        placedItems
            .filter((item) => item.type !== 'floorTile')
            .forEach((item) => {
                getOccupiedCells(item).forEach((cell) => {
                    occupied.add(`${cell.x},${cell.z}`);
                });
            });
        return occupied;
    }, [placedItems]);
    const wallKeySet = useMemo(() => new Set(
        walls.map((wall) => {
            const axis = wall.axis ?? (Math.abs(wall.rotation) > 0.1 ? 'z' : 'x');
            return getWallKey(axis, wall.position[0], wall.position[2]);
        })
    ), [walls]);
    const wallOccupiedSet = useMemo(() => new Set(
        walls.map((wall) => `${wall.position[0]},${wall.position[2]}`)
    ), [walls]);
    const locationStateMap = useMemo(() => new Map(
        locationStates.map((state) => [state.locationId, state])
    ), [locationStates]);

    const handlePlace = (position) => {
        if (isReadOnly) return;
        const typeToPlace = draggedEquipmentType || activePlacementType;
        if (!typeToPlace) return;
        if (typeToPlace === 'wall') return;

        const isBlockedByWalls = (item) =>
            getOccupiedCells(item).some((cell) => wallOccupiedSet.has(`${cell.x},${cell.z}`));

        const { anchor, position: snappedPosition } = getSnappedPlacementFromPoint(
            typeToPlace,
            [position[0], 0, position[2]],
            0
        );
        const [adjustedX, yPos, adjustedZ] = snappedPosition;

        const newItem = {
            id: crypto.randomUUID(),
            type: typeToPlace,
            position: [adjustedX, yPos, adjustedZ],
            rotation: 0,
            gridAnchor: anchor,
            playKey: Date.now(), // Unique key to trigger animation
        };

        // Check for collisions with existing equipment (skip for floor tiles)
        if (typeToPlace !== 'floorTile') {
            if (!isOnFloorTiles(newItem, placedItems)) {
                return;
            }

            if (wouldCollide(newItem, placedItems)) {
                console.warn('Cannot place equipment: collision detected');
                return; // Don't place if collision detected
            }

            if (isBlockedByWalls(newItem)) {
                console.warn('Cannot place equipment: wall blocked');
                return;
            }

            // Already verified on floor tiles
        }

        addItem(newItem);
    };

    const handleAreaPlace = (start, end) => {
        if (isReadOnly) return;
        const minX = Math.min(start[0], end[0]);
        const maxX = Math.max(start[0], end[0]);
        const minZ = Math.min(start[2], end[2]);
        const maxZ = Math.max(start[2], end[2]);

        const newItems = [];
        for (let x = minX; x <= maxX; x++) {
            for (let z = minZ; z <= maxZ; z++) {
                // Check if tile already exists at this position
                const exists = placedItems.some(
                    item => item.type === 'floorTile' &&
                        item.position[0] === x &&
                        item.position[2] === z
                );

                if (!exists) {
                    newItems.push({
                        id: crypto.randomUUID(),
                        type: 'floorTile',
                        position: [x, FLOOR_TILE_HEIGHT / 2, z],
                        gridAnchor: [x, z],
                        rotation: 0,
                        playKey: Date.now() + newItems.length, // Unique for each
                    });
                }
            }
        }

        newItems.forEach(item => addItem(item));
    };

    const handleHover = (position) => {
        if (activePlacementType === 'wall') return;
        const typeToCheck = draggedEquipmentType || activePlacementType;
        if (typeToCheck) {
            const { position: snappedPosition } = getSnappedPlacementFromPoint(
                typeToCheck,
                [position[0], 0, position[2]],
                0
            );
            setGhostPosition(snappedPosition);
        } else {
            setGhostPosition([position[0], FLOOR_TILE_HEIGHT / 2, position[2]]);
        }

        // Check if placement is valid for equipment
        if (typeToCheck && typeToCheck !== 'floorTile') {
            const { position: snappedPosition, anchor } = getSnappedPlacementFromPoint(
                typeToCheck,
                [position[0], 0, position[2]],
                0
            );
            const testItem = {
                id: 'ghost',
                type: typeToCheck,
                position: snappedPosition,
                rotation: 0,
                gridAnchor: anchor
            };
            const hasFloorTiles = isOnFloorTiles(testItem, placedItems);
            const hasCollision = wouldCollide(testItem, placedItems);
            const blockedByWalls = getOccupiedCells(testItem).some((cell) =>
                wallOccupiedSet.has(`${cell.x},${cell.z}`)
            );
            setIsValidPlacement(hasFloorTiles && !hasCollision && !blockedByWalls);
        } else {
            setIsValidPlacement(true);
        }
    };

    const resolveWallAxis = (start, end) => {
        const deltaX = Math.abs(end[0] - start[0]);
        const deltaZ = Math.abs(end[2] - start[2]);
        if (deltaX === 0 && deltaZ === 0) {
            const xFraction = Math.abs(start[0] - Math.round(start[0]));
            const zFraction = Math.abs(start[2] - Math.round(start[2]));
            return zFraction >= xFraction ? 'x' : 'z';
        }
        return deltaX >= deltaZ ? 'x' : 'z';
    };

    const buildWallSegments = (start, end, axis) => {
        if (!start || !end) return [];
        const snappedStart = snapWallPoint(start);
        const snappedEnd = snapWallPoint(end);
        const segments = [];
        const wallY = FLOOR_TILE_HEIGHT + WALL_HEIGHT / 2;

        if (axis === 'x') {
            const z = snappedStart[2];
            const step = snappedEnd[0] >= snappedStart[0] ? 1 : -1;
            for (let x = snappedStart[0]; step > 0 ? x <= snappedEnd[0] : x >= snappedEnd[0]; x += step) {
                const key = getWallKey('x', x, z);
                if (wallKeySet.has(key)) break;
                if (!floorTileSet.has(`${x},${z}`)) break;
                if (equipmentOccupiedSet.has(`${x},${z}`)) break;
                segments.push({
                    id: crypto.randomUUID(),
                    axis: 'x',
                    position: [x, wallY, z],
                    rotation: 0,
                    progress: Math.abs(x - snappedStart[0]),
                });
            }
        } else {
            const x = snappedStart[0];
            const step = snappedEnd[2] >= snappedStart[2] ? 1 : -1;
            for (let z = snappedStart[2]; step > 0 ? z <= snappedEnd[2] : z >= snappedEnd[2]; z += step) {
                const key = getWallKey('z', x, z);
                if (wallKeySet.has(key)) break;
                if (!floorTileSet.has(`${x},${z}`)) break;
                if (equipmentOccupiedSet.has(`${x},${z}`)) break;
                segments.push({
                    id: crypto.randomUUID(),
                    axis: 'z',
                    position: [x, wallY, z],
                    rotation: Math.PI / 2,
                    progress: Math.abs(z - snappedStart[2]),
                });
            }
        }

        return segments;
    };

    const handleWallDragStart = (point) => {
        if (isReadOnly) return;
        wallAxisRef.current = null;
        wallDragStartRef.current = point;
        const snappedPoint = snapWallPoint(point);
        if (!floorTileSet.has(`${snappedPoint[0]},${snappedPoint[2]}`)) {
            wallDragStartRef.current = null;
            return;
        }
        wallStartSnapRef.current = snappedPoint;
        setWallStart(snappedPoint);
        setWallEnd(snappedPoint);
    };

    const handleWallDragMove = (point) => {
        if (isReadOnly) return;
        if (!wallDragStartRef.current) return;
        const startPoint = wallStartSnapRef.current ?? snapWallPoint(wallDragStartRef.current);
        const deltaX = Math.abs(point[0] - wallDragStartRef.current[0]);
        const deltaZ = Math.abs(point[2] - wallDragStartRef.current[2]);
        const axisCandidate = deltaX >= deltaZ ? 'x' : 'z';

        if (!wallAxisRef.current) {
            setWallAxis(axisCandidate);
            if (deltaX > 0.2 || deltaZ > 0.2) {
                wallAxisRef.current = axisCandidate;
            }
        }

        const axis = wallAxisRef.current ?? axisCandidate;
        const snappedPoint = snapWallPoint(point);
        const endPoint = axis === 'x'
            ? [snappedPoint[0], 0, startPoint[2]]
            : [startPoint[0], 0, snappedPoint[2]];
        setWallStart(startPoint);
        setWallEnd(endPoint);
    };

    const handleWallDragEnd = (point) => {
        if (isReadOnly) return;
        if (!wallDragStartRef.current) return;
        const axisCandidate = wallAxisRef.current ?? resolveWallAxis(wallDragStartRef.current, point);
        const startPoint = wallStartSnapRef.current ?? snapWallPoint(wallDragStartRef.current);
        const snappedPoint = snapWallPoint(point);
        const endPoint = axisCandidate === 'x'
            ? [snappedPoint[0], 0, startPoint[2]]
            : [startPoint[0], 0, snappedPoint[2]];
        const segments = buildWallSegments(startPoint, endPoint, axisCandidate);
        if (segments.length) {
            addWalls(segments);
        }
        wallDragStartRef.current = null;
        wallAxisRef.current = null;
        wallStartSnapRef.current = null;
        setWallStart(null);
        setWallEnd(null);
    };

    const handleDragStart = (event, itemId) => {
        if (isReadOnly) return;
        const item = placedItems.find((placedItem) => placedItem.id === itemId);
        if (!item || item.type === 'floorTile') return;
        event.stopPropagation();
        const isSelected = selectedItemId === itemId;
        if (!isSelected) {
            setSelectedItemId(itemId);
        }
        toggleOffSelectionRef.current = isSelected;
        dragCandidateRef.current = {
            id: itemId,
            startX: event.clientX,
            startY: event.clientY,
        };
        if (event.target?.setPointerCapture) {
            event.target.setPointerCapture(event.pointerId);
        }
    };

    const handleDragMove = (event, itemId) => {
        if (isReadOnly) return;
        const candidate = dragCandidateRef.current;
        if (!candidate || candidate.id !== itemId) return;
        const activeDragId = draggingItemIdRef.current;
        if (activeDragId && activeDragId !== itemId) return;
        const item = placedItems.find((placedItem) => placedItem.id === itemId);
        if (!item || item.type === 'floorTile') return;

        event.stopPropagation();
        if (!activeDragId) {
            const distance = Math.hypot(event.clientX - candidate.startX, event.clientY - candidate.startY);
            if (distance < 4) {
                return;
            }
            draggingItemIdRef.current = itemId;
            setDraggingItemId(itemId);
            toggleOffSelectionRef.current = false;
        }
        const intersection = dragIntersectionRef.current;
        if (!event.ray.intersectPlane(dragPlaneRef.current, intersection)) return;

        const { anchor: gridAnchor, position: snappedPosition } = getSnappedPlacementFromPoint(
            item.type,
            [intersection.x, intersection.y, intersection.z],
            item.rotation || 0
        );
        const testItem = { ...item, position: snappedPosition };
        const hasCollision = wouldCollide(testItem, placedItems, item.id);
        const isOnTiles = isOnFloorTiles(testItem, placedItems);
        const isBlockedByWalls = getOccupiedCells(testItem).some((cell) =>
            wallOccupiedSet.has(`${cell.x},${cell.z}`)
        );

        if (hasCollision || !isOnTiles || isBlockedByWalls) {
            return;
        }

        updateItemPosition(item.id, snappedPosition, gridAnchor);
    };

    const handleDragEnd = (event, itemId) => {
        if (isReadOnly) return;
        const candidate = dragCandidateRef.current;
        if (!candidate || candidate.id !== itemId) return;
        event.stopPropagation();
        if (event.target?.releasePointerCapture) {
            event.target.releasePointerCapture(event.pointerId);
        }
        if (draggingItemIdRef.current === itemId) {
            draggingItemIdRef.current = null;
            setDraggingItemId(null);
        } else if (toggleOffSelectionRef.current) {
            setSelectedItemId(null);
        }
        dragCandidateRef.current = null;
        toggleOffSelectionRef.current = false;
    };

    useEffect(() => {
        const handlePointerUp = () => {
            if (!draggingItemIdRef.current && !dragCandidateRef.current) return;
            draggingItemIdRef.current = null;
            setDraggingItemId(null);
            dragCandidateRef.current = null;
            toggleOffSelectionRef.current = false;
        };

        window.addEventListener('pointerup', handlePointerUp);
        return () => window.removeEventListener('pointerup', handlePointerUp);
    }, [draggingItemId]);

    useEffect(() => {
        if (activePlacementType === 'wall') return;
        wallDragStartRef.current = null;
        wallAxisRef.current = null;
        wallStartSnapRef.current = null;
        setWallStart(null);
        setWallEnd(null);
    }, [activePlacementType]);

    useEffect(() => {
        const handleKeyDown = (event) => {
            if (isReadOnly) return;
            if (event.key === 'x' || event.key === 'X') {
                setIsWallRemovalMode(true);
            }
        };

        const handleKeyUp = (event) => {
            if (isReadOnly) return;
            if (event.key === 'x' || event.key === 'X') {
                setIsWallRemovalMode(false);
            }
        };

        window.addEventListener('keydown', handleKeyDown);
        window.addEventListener('keyup', handleKeyUp);
        return () => {
            window.removeEventListener('keydown', handleKeyDown);
            window.removeEventListener('keyup', handleKeyUp);
        };
    }, [isReadOnly]);

    const isAreaSelectMode = !isReadOnly && activePlacementType === 'floorTile';
    const isWallMode = !isReadOnly && activePlacementType === 'wall';
    const showGhost = !isReadOnly && (draggedEquipmentType || activePlacementType) && !isAreaSelectMode && !isWallMode;
    const wallPreviewSegments = useMemo(() => {
        if (!wallStart || !wallEnd || !isWallMode) return [];
        return buildWallSegments(wallStart, wallEnd, wallAxis);
    }, [wallStart, wallEnd, wallAxis, isWallMode, wallKeySet, floorTileSet, equipmentOccupiedSet]);

    return (
        <>
            {/* Soft Diorama Lighting */}
            <ambientLight intensity={0.4} color="#f0f0ff" />
            <directionalLight
                position={[10, 15, 10]}
                intensity={1.2}
                castShadow
                shadow-mapSize={[2048, 2048]}
                shadow-camera-left={-20}
                shadow-camera-right={20}
                shadow-camera-top={20}
                shadow-camera-bottom={-20}
                shadow-camera-near={0.1}
                shadow-camera-far={50}
                shadow-bias={-0.0001}
                shadow-normalBias={0.02}
                color="#fffbf0"
            />
            <hemisphereLight intensity={0.3} color="#e8f4ff" groundColor="#d4c4b0" />

            {/* Camera Controls - Right-click to Rotate, Scroll to Zoom */}
            <OrbitControls
                enabled={!isDraggingItem}
                enableRotate={true}
                enablePan={true}
                enableZoom={true}
                maxPolarAngle={Math.PI / 2.2}
                minPolarAngle={Math.PI / 6}
                minDistance={10}
                maxDistance={40}
                mouseButtons={{
                    LEFT: null,  // Left button reserved for floor interaction
                    MIDDLE: 2,   // Pan with middle mouse drag
                    RIGHT: 0     // Rotate with right mouse button
                }}
                makeDefault
            />

            {/* Grid Helper */}
            <Grid
                args={[50, 50]}
                cellSize={1}
                cellThickness={0.5}
                cellColor="#9ca3af"
                sectionSize={5}
                sectionThickness={1}
                sectionColor="#6b7280"
                fadeDistance={50}
                fadeStrength={1}
                position={[0, 0, 0]}
            />

            {/* Interactive Floor Plane */}
            <FloorPlane
                onPlace={handlePlace}
                onHover={handleHover}
                onAreaPlace={handleAreaPlace}
                onWallDragStart={handleWallDragStart}
                onWallDragMove={handleWallDragMove}
                onWallDragEnd={handleWallDragEnd}
                isAreaSelect={isAreaSelectMode}
                isWallMode={isWallMode}
                setSelectionStart={setSelectionStart}
                setSelectionEnd={setSelectionEnd}
                draggedType={draggedEquipmentType}
                placedItems={placedItems}
                isDraggingItem={isDraggingItem}
                isReadOnly={isReadOnly}
            />

            {/* Selection Box Preview */}
            {isAreaSelectMode && <SelectionBox start={selectionStart} end={selectionEnd} />}

            {/* Wall Preview */}
            {isWallMode && wallPreviewSegments.map((segment) => (
                <WallSegment
                    key={`preview-${getWallKey(segment.axis, segment.position[0], segment.position[2])}`}
                    position={segment.position}
                    rotation={segment.rotation}
                    isPreview
                    progress={segment.progress}
                    isRemovalMode={false}
                />
            ))}

            {/* Walls */}
            {walls.map((wall) => (
                <WallSegment
                    key={wall.id}
                    position={wall.position}
                    rotation={wall.rotation}
                    onRemove={() => removeWall(wall.id)}
                    isRemovalMode={isWallRemovalMode}
                />
            ))}

            {/* Ghost Preview */}
            {showGhost && (
                <GhostPreview
                    type={draggedEquipmentType || activePlacementType}
                    position={ghostPosition}
                    isValid={isValidPlacement}
                />
            )}

            {/* Render Placed Items with Drop Animation */}
            {placedItems.map((item) => {
                const isSelected = item.id === selectedItemId;
                const isMappable = ['cabinet', 'shelf'].includes(item.type);
                const overlay = isMappable && item.locationId ? locationStateMap.get(item.locationId) : null;
                const overlayHeight = (EQUIPMENT_META[item.type]?.height ?? 1) / 2 + 0.4;
                const hasConflicts = overlay?.conflictCount > 0;
                const expiring = overlay?.expiringLotCount ?? 0;
                const expired = overlay?.expiredLotCount ?? 0;
                const lowStock = overlay?.lowStockItemCount ?? 0;
                const hazardGroups = overlay?.hazardGroups ?? [];

                return (
                    <group key={item.id}>
                        <Equipment
                            itemId={item.id}
                            type={item.type}
                            position={item.position}
                            rotation={item.rotation || 0}
                            playKey={item.playKey}
                            isSelected={isSelected}
                            onSelect={setSelectedItemId}
                            rotationRejected={item.rotationRejected || false}
                            onDragStart={handleDragStart}
                            onDragMove={handleDragMove}
                            onDragEnd={handleDragEnd}
                        />
                        {overlay && (
                            <Html position={[item.position[0], item.position[1] + overlayHeight, item.position[2]]} center distanceFactor={10} zIndexRange={[20, 0]}>
                                <div className={clsx(
                                    'rounded-lg border px-2 py-1 text-[10px] font-semibold shadow-md backdrop-blur bg-white/90',
                                    hasConflicts ? 'border-red-200 text-red-700' : 'border-gray-200 text-gray-700'
                                )}>
                                    <div className="flex items-center gap-1">
                                        <span>{overlay.locationName || 'Location'}</span>
                                    </div>
                                    <div className="flex items-center gap-1 mt-1 flex-wrap">
                                        <span className="badge badge-neutral text-[9px]">{overlay.itemCount} items</span>
                                        <span className="badge badge-neutral text-[9px]">{overlay.lotCount} lots</span>
                                        {hasConflicts && <span className="badge badge-danger text-[9px]">conflicts</span>}
                                        {(expired || expiring) > 0 && (
                                            <span className="badge badge-warning text-[9px]">{expired + expiring} exp</span>
                                        )}
                                        {lowStock > 0 && (
                                            <span className="badge badge-warning text-[9px]">{lowStock} low</span>
                                        )}
                                    </div>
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
                        )}
                    </group>
                );
            })}

            {/* Rotation Controller */}
            <RotationController isReadOnly={isReadOnly} />


            {/* Interactive ViewCube - Bottom Right with high contrast */}
            <GizmoHelper
                alignment="bottom-right"
                margin={[100, 100]}
                renderPriority={1}
            >
                <group scale={1.5}>
                    {/* Dark backdrop circle for contrast */}
                    <mesh position={[0, 0, -0.5]}>
                        <circleGeometry args={[2, 32]} />
                        <meshBasicMaterial color="#111827" opacity={0.9} transparent />
                    </mesh>

                    <GizmoViewcube
                        color="#ffffff"
                        strokeColor="#000000"
                        hoverColor="#3b82f6"
                        textColor="#000000"
                        opacity={1}
                        font="18px Inter, system-ui, sans-serif"
                        faces={['Front', 'Back', 'Top', 'Bottom', 'Right', 'Left']}
                    />
                </group>
            </GizmoHelper>
        </>
    );
}
