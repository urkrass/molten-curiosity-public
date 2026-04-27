import { z } from 'zod';
import { CommonSchemas } from '../operations/schemas';

// Common shared fields
const BaseEntity = {
    id: CommonSchemas.uuid,
    created_at: z.string().optional(),
    updated_at: z.string().optional(),
};

// Item Read Schema (Inventory)
export const ItemReadSchema = z.object({
    ...BaseEntity,
    name: z.string(),
    description: z.string().nullable().optional(),
    category: z.string().nullable().optional(),
    unit: z.string().nullable().optional(),
    status: z.enum(['active', 'archived', 'draft']).optional().default('active'),
    deleted_at: z.string().nullable().optional(),
    // Arrays often come back as null from left joins if empty, handle gracefully
    hazard_groups: z.array(z.string()).nullable().optional().transform(v => v || []),
    ghs: z.array(z.string()).nullable().optional().transform(v => v || [])
});

// Location Read Schema
export const LocationReadSchema = z.object({
    id: CommonSchemas.uuid,
    name: z.string()
});

// Lot Read Schema
export const LotReadSchema = z.object({
    ...BaseEntity,
    item_id: CommonSchemas.uuid,
    location_id: CommonSchemas.uuid.nullable().optional(),
    quantity: z.number().nullable().transform(v => Number(v) || 0),
    unit: z.string().nullable().optional(),
    lot_number: z.string().nullable().optional(),
    internal_id: z.string().nullable().optional(),
    expiry_at: z.string().nullable().optional(),
    received_at: z.string().nullable().optional(),
    lifecycle_status: z.enum(['active', 'consumed', 'disposed', 'archived']).optional(),
    disposition: z.string().nullable().optional(),

    // Relations (flattened or nested)
    item: ItemReadSchema.nullable().optional(),
    location: LocationReadSchema.nullable().optional(),

    // Computed / Normalized fields helper
    itemName: z.string().nullable().optional(),
    locationName: z.string().nullable().optional()
});

export const ContainerReadSchema = z.object({
    ...BaseEntity,
    containerId: CommonSchemas.uuid.optional(),
    lotId: CommonSchemas.uuid.nullable().optional(),
    itemId: CommonSchemas.uuid.optional(),
    locationId: CommonSchemas.uuid.nullable().optional(),
    quantity: z.number().nullable().transform(v => Number(v) || 0),
    currentQuantity: z.number().nullable().transform(v => Number(v) || 0).optional(),
    originalQuantity: z.number().nullable().transform(v => Number(v) || 0).optional(),
    unit: z.string().nullable().optional(),
    internalId: z.string().nullable().optional(),
    lotNumber: z.string().nullable().optional(),
    labelState: z.string().nullable().optional(),
    containerStatus: z.string().nullable().optional(),
    lifecycle_status: z.enum(['active', 'consumed', 'disposed', 'archived']).optional(),
    expiryAt: z.string().nullable().optional(),
    item: ItemReadSchema.nullable().optional(),
    location: LocationReadSchema.nullable().optional(),
    itemName: z.string().nullable().optional(),
    locationName: z.string().nullable().optional()
});

export const ItemInventorySummarySchema = ItemReadSchema.extend({
    quantity: z.number().optional(),
    low_stock: z.boolean().optional(),
    activeContainerCount: z.number().optional(),
    locationCount: z.number().optional(),
    nextExpiryAt: z.string().nullable().optional(),
    preferredStorageLabel: z.string().nullable().optional(),
    exactLocationLabel: z.string().nullable().optional()
});
