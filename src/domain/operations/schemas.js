import { z } from 'zod';

export const CommonSchemas = {
    uuid: z.string().uuid({ message: "Invalid UUID format" }),
    positiveNumber: z.number().min(0.000001, { message: "Must be greater than zero" }),
    nonEmptyString: z.string().trim().min(1, { message: "Required" }),
    dateString: z.string().datetime().or(z.string().regex(/^\d{4}-\d{2}-\d{2}$/)),
};

export const ReceiveSchema = z.object({
    item_id: CommonSchemas.uuid,
    quantity: CommonSchemas.positiveNumber,
    unit: CommonSchemas.nonEmptyString,
    location_id: CommonSchemas.uuid.optional(),
    lot_number: z.string().optional(),
    internal_id: z.string().optional(),
    concentration: z.string().optional(),
    supplier_id: CommonSchemas.uuid.optional(),
    manufacturer: z.string().optional(),
    packaging: z.string().optional(),
    coa_document_path: z.string().optional(),
    acceptance_status: z.enum(['received', 'quarantined', 'accepted', 'closed']).optional(),
    label_state: z.enum(['missing', 'draft', 'verified']).optional(),
    responsible_department: z.string().optional(),
    sds_url: z.string().url().optional(),
    cost_per_unit: z.number().min(0).optional(),
    expiry_date: CommonSchemas.dateString.optional(),
    notes: z.string().optional(),
    actor_user_id: CommonSchemas.uuid.optional(),
    user_name: z.string().optional()
});

export const MoveSchema = z.object({
    lot_id: CommonSchemas.uuid,
    target_location_id: CommonSchemas.uuid,
    reason: z.string().optional(),
    actor_user_id: CommonSchemas.uuid.optional(),
    user_name: z.string().optional()
});

export const ConsumeSchema = z.object({
    lot_id: CommonSchemas.uuid,
    quantity: CommonSchemas.positiveNumber,
    reason_code: CommonSchemas.nonEmptyString,
    notes: z.string().optional(),
    session_label: z.string().optional(),
    actor_user_id: CommonSchemas.uuid.optional(),
    user_name: z.string().optional(),
    mark_empty: z.boolean().optional()
});

export const DisposeSchema = z.object({
    lot_id: CommonSchemas.uuid,
    reason: CommonSchemas.nonEmptyString,
    disposal_method: CommonSchemas.nonEmptyString,
    waste_container_id: CommonSchemas.uuid.optional(),
    notes: z.string().optional(),
    actor_user_id: CommonSchemas.uuid.optional(),
    user_name: z.string().optional()
});

export const WasteEntrySchema = z.object({
    container_id: CommonSchemas.uuid,
    item_name: CommonSchemas.nonEmptyString,
    quantity: CommonSchemas.positiveNumber,
    unit: CommonSchemas.nonEmptyString,
    hazard_groups: z.array(z.string()).optional(),
    notes: z.string().optional(),
    actor_user_id: CommonSchemas.uuid.optional(),
    user_name: z.string().optional()
});

export const ReceiveShipmentSchema = z.object({
    shipment_id: CommonSchemas.uuid,
    printer_name: z.string().optional(),
    actor_user_id: CommonSchemas.uuid.optional(),
    user_name: z.string().optional()
});
