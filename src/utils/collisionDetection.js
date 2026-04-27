/**
 * Collision Detection Utilities for Lab Equipment
 */

const ITEM_DIMENSIONS = {
    floorTile: { width: 1, depth: 1 },
    bench: { width: 2, depth: 1 },
    fumeHood: { width: 2, depth: 2 },
    sink: { width: 1, depth: 1 },
    cabinet: { width: 2, depth: 1 },
    shelf: { width: 2, depth: 1 },
};

const COLLISION_EPSILON = 1e-3;

function getObb(item, padding = 0) {
    const dim = ITEM_DIMENSIONS[item.type] || { width: 1, depth: 1 };
    const rotation = item.rotation || 0;
    const halfWidth = (dim.width / 2) + padding;
    const halfDepth = (dim.depth / 2) + padding;
    const cosTheta = Math.cos(rotation);
    const sinTheta = Math.sin(rotation);

    return {
        centerX: item.position[0],
        centerZ: item.position[2],
        halfWidth,
        halfDepth,
        axisX: { x: cosTheta, z: sinTheta },
        axisZ: { x: -sinTheta, z: cosTheta },
    };
}

function projectionRadius(rect, axis) {
    const axisDotX = axis.x * rect.axisX.x + axis.z * rect.axisX.z;
    const axisDotZ = axis.x * rect.axisZ.x + axis.z * rect.axisZ.z;
    return (rect.halfWidth * Math.abs(axisDotX)) + (rect.halfDepth * Math.abs(axisDotZ));
}

function rectanglesOverlap(rectA, rectB) {
    const axes = [rectA.axisX, rectA.axisZ, rectB.axisX, rectB.axisZ];
    const deltaX = rectB.centerX - rectA.centerX;
    const deltaZ = rectB.centerZ - rectA.centerZ;

    for (const axis of axes) {
        const distance = Math.abs(deltaX * axis.x + deltaZ * axis.z);
        const radiusA = projectionRadius(rectA, axis);
        const radiusB = projectionRadius(rectB, axis);
        if (distance > radiusA + radiusB - COLLISION_EPSILON) {
            return false;
        }
    }

    return true;
}

function getTileObb(x, z) {
    return {
        centerX: x,
        centerZ: z,
        halfWidth: 0.5,
        halfDepth: 0.5,
        axisX: { x: 1, z: 0 },
        axisZ: { x: 0, z: 1 },
    };
}

/**
 * Get all grid cells occupied by an equipment item
 */
export function getOccupiedCells(item) {
    const cells = [];
    const obb = getObb(item);
    const radius = Math.sqrt(obb.halfWidth ** 2 + obb.halfDepth ** 2);
    const minX = Math.floor(obb.centerX - radius);
    const maxX = Math.ceil(obb.centerX + radius);
    const minZ = Math.floor(obb.centerZ - radius);
    const maxZ = Math.ceil(obb.centerZ + radius);

    for (let x = minX; x <= maxX; x++) {
        for (let z = minZ; z <= maxZ; z++) {
            const tileObb = getTileObb(x, z);
            if (rectanglesOverlap(obb, tileObb)) {
                cells.push({ x, z });
            }
        }
    }

    return cells;
}

/**
 * Check if two items collide (excluding floor tiles)
 */
export function checkCollision(item1, item2) {
    // Floor tiles don't collide with anything
    if (item1.type === 'floorTile' || item2.type === 'floorTile') {
        return false;
    }

    const rect1 = getObb(item1);
    const rect2 = getObb(item2);
    const collision = rectanglesOverlap(rect1, rect2);

    return collision;
}

/**
 * Check if an item would collide with any placed items
 */
export function wouldCollide(newItem, placedItems, excludeId = null) {
    return placedItems.some(item => {
        // Don't check against the item itself
        if (item.id === excludeId) return false;

        return checkCollision(newItem, item);
    });
}

/**
 * Check if all cells are on floor tiles
 */
export function isOnFloorTiles(item, placedItems) {
    if (item.type === 'floorTile') return true;

    const floorTileSet = new Set(
        placedItems
            .filter((floorItem) => floorItem.type === 'floorTile')
            .map((floorItem) => `${floorItem.position[0]},${floorItem.position[2]}`)
    );
    const cells = getOccupiedCells(item);

    return cells.every(cell => floorTileSet.has(`${cell.x},${cell.z}`));
}
