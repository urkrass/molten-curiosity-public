import { create } from 'zustand';

/**
 * Laboratory Digital Twin Editor Store
 * Manages the state for the lab layout editor including placed equipment and active selection
 */
const useLabStore = create((set) => ({
    // Array of placed equipment items
    // Structure: [{ id: string, type: 'bench'|'fumeHood', position: [x, y, z], rotation: 0 }]
    placedItems: [],

    // Array of wall segments
    // Structure: [{ id: string, position: [x, y, z], rotation: 0 }]
    walls: [],

    // Currently selected equipment type from the UI menu (null if nothing selected)
    activePlacementType: null,

    // Equipment type being dragged from menu (for drag-and-drop)
    draggedEquipmentType: null,

    // Currently selected item ID for rotation/manipulation
    selectedItemId: null,

    // Add a new item to the lab
    addItem: (itemData) =>
        set((state) => ({
            placedItems: [...state.placedItems, itemData],
        })),

    // Add wall segments
    addWalls: (walls) =>
        set((state) => ({
            walls: [...state.walls, ...walls],
        })),

    // Remove a wall segment by ID
    removeWall: (id) =>
        set((state) => ({
            walls: state.walls.filter((wall) => wall.id !== id),
        })),

    // Set the active equipment type for placement
    setActivePlacementType: (type) =>
        set({ activePlacementType: type }),

    // Set the dragged equipment type
    setDraggedEquipmentType: (type) =>
        set({ draggedEquipmentType: type }),

    // Set the selected item ID
    setSelectedItemId: (id) =>
        set({ selectedItemId: id }),

    // Remove an item by ID (future enhancement)
    removeItem: (id) =>
        set((state) => ({
            placedItems: state.placedItems.filter((item) => item.id !== id),
        })),

    // Update rotation of an item
    updateItemRotation: (id, rotation) =>
        set((state) => ({
            placedItems: state.placedItems.map((item) =>
                item.id === id ? { ...item, rotation } : item
            ),
        })),

    // Update position of an item
    updateItemPosition: (id, position, gridAnchor) =>
        set((state) => ({
            placedItems: state.placedItems.map((item) =>
                item.id === id
                    ? {
                        ...item,
                        position,
                        ...(gridAnchor ? { gridAnchor } : {}),
                    }
                    : item
            ),
        })),

    // Update location mapping for an item
    updateItemLocation: (id, locationId) =>
        set((state) => ({
            placedItems: state.placedItems.map((item) =>
                item.id === id
                    ? { ...item, locationId: locationId || null }
                    : item
            ),
        })),

    // Set rotation rejected state for bounce-back animation
    setItemRotationRejected: (id, rejected) =>
        set((state) => ({
            placedItems: state.placedItems.map((item) =>
                item.id === id ? { ...item, rotationRejected: rejected } : item
            ),
        })),

    // Set layout
    setLayout: (layout) =>
        set({
            placedItems: Array.isArray(layout?.placedItems) ? layout.placedItems : [],
            walls: Array.isArray(layout?.walls) ? layout.walls : [],
            selectedItemId: null,
        }),

    // Clear all placed items (useful for reset)
    clearAll: () => set({ placedItems: [], walls: [], selectedItemId: null }),
}));

export default useLabStore;
