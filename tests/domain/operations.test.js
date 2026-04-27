import { describe, it, expect, beforeAll } from 'vitest';
import { z } from 'zod'; // Ensure zod is available
import { ReceiveSchema, ReceiveShipmentSchema, ConsumeSchema, MoveSchema, DisposeSchema, WasteEntrySchema } from '../../src/domain/operations/schemas';
import { createClient } from '@supabase/supabase-js';
import dotenv from 'dotenv';
dotenv.config();

const supabaseUrl = process.env.VITE_SUPABASE_URL || '';
const serviceKey = process.env.SUPABASE_SERVICE_KEY || '';
const isLocalSupabaseUrl = (url) => {
    try {
        const parsed = new URL(url);
        return ['127.0.0.1', 'localhost', '::1'].includes(parsed.hostname);
    } catch {
        return false;
    }
};
const hasLocalRpcEnvironment = isLocalSupabaseUrl(supabaseUrl) && Boolean(serviceKey);
const rpcIt = hasLocalRpcEnvironment ? it : it.skip;
let supabase;

const ITEM_ID = '11111111-1111-4111-8111-111111111111';
const LOT_ID = '22222222-2222-4222-8222-222222222222';
const TARGET_LOCATION_ID = '33333333-3333-4333-8333-333333333333';
const ACTOR_USER_ID = '44444444-4444-4444-8444-444444444444';
const WASTE_CONTAINER_ID = '55555555-5555-4555-8555-555555555555';
const SHIPMENT_ID = '66666666-6666-4666-8666-666666666666';

describe('Blessed Operations API', () => {
    beforeAll(() => {
        if (hasLocalRpcEnvironment) {
            supabase = createClient(supabaseUrl, serviceKey);
        }
    });

    it('validates ReceiveSchema correctly', () => {
        // Valid
        const valid = {
            item_id: ITEM_ID,
            quantity: 10,
            unit: 'L'
        };
        expect(ReceiveSchema.parse(valid)).toBeTruthy();

        // Invalid (negative qty)
        expect(() => ReceiveSchema.parse({ ...valid, quantity: -5 })).toThrow();
        // Invalid (missing unit)
        expect(() => ReceiveSchema.parse({ ...valid, unit: '' })).toThrow();
    });

    it('validates ConsumeSchema correctly', () => {
        const valid = {
            lot_id: LOT_ID,
            quantity: 5,
            reason_code: 'experiment',
            actor_user_id: ACTOR_USER_ID,
            user_name: 'Test User',
            mark_empty: false
        };
        expect(ConsumeSchema.parse(valid)).toBeTruthy();

        // Invalid UUID
        expect(() => ConsumeSchema.parse({ ...valid, lot_id: 'bad-uuid' })).toThrow();
    });

    it('validates custody actor fields for move, disposal, and waste logging', () => {
        expect(MoveSchema.parse({
            lot_id: LOT_ID,
            target_location_id: TARGET_LOCATION_ID,
            reason: 'Shelf reassignment',
            actor_user_id: ACTOR_USER_ID,
            user_name: 'Lab Tech'
        })).toBeTruthy();

        expect(DisposeSchema.parse({
            lot_id: LOT_ID,
            reason: 'Expired',
            disposal_method: 'expired',
            waste_container_id: WASTE_CONTAINER_ID,
            actor_user_id: ACTOR_USER_ID,
            user_name: 'Lab Tech'
        })).toBeTruthy();

        expect(WasteEntrySchema.parse({
            container_id: WASTE_CONTAINER_ID,
            item_name: 'Unknown rinse waste',
            quantity: 10,
            unit: 'mL',
            hazard_groups: ['aqueous'],
            actor_user_id: ACTOR_USER_ID,
            user_name: 'Lab Tech'
        })).toBeTruthy();
    });

    it('validates ReceiveShipmentSchema correctly', () => {
        const valid = {
            shipment_id: SHIPMENT_ID,
            printer_name: 'Main Printer'
        };
        expect(ReceiveShipmentSchema.parse(valid)).toBeTruthy();
        expect(() => ReceiveShipmentSchema.parse({ shipment_id: 'bad-uuid' })).toThrow();
    });

    // Integration Test (requires running DB)
    // We will basic check if RPC exists by calling it with invalid ID
    rpcIt('can call atomic_receive_inventory RPC', async () => {
        const { data, error } = await supabase.rpc('atomic_receive_inventory', {
            p_item_id: ITEM_ID, // Fake ID
            p_quantity: 10,
            p_unit: 'L',
            p_user_name: 'Test Runner'
        });

        // Should return error because Item ID doesn't exist, but confirming RPC was called
        expect(error).toBeTruthy();
        expect(error.message).toContain('Only lab staff may receive stock materials');
    });

    rpcIt('can call atomic_receive_shipment RPC', async () => {
        const { data, error } = await supabase.rpc('atomic_receive_shipment', {
            p_shipment_id: SHIPMENT_ID,
            p_user_name: 'Test Runner'
        });

        expect(error).toBeTruthy();
        expect(error.message).toContain('Only lab staff may receive shipments');
    });

    rpcIt('can call atomic_dispose_inventory RPC', async () => {
        const { error } = await supabase.rpc('atomic_dispose_inventory', {
            p_lot_id: LOT_ID,
            p_reason: 'Test disposal',
            p_disposal_method: 'expired',
            p_user_name: 'Test Runner'
        });

        expect(error).toBeTruthy();
        expect(error.message).toContain('Only lab staff may dispose stock containers');
    });

    rpcIt('can call atomic_log_waste RPC', async () => {
        const { error } = await supabase.rpc('atomic_log_waste', {
            p_container_id: WASTE_CONTAINER_ID,
            p_item_name: 'Test waste',
            p_quantity: 1,
            p_unit: 'mL',
            p_user_name: 'Test Runner'
        });

        expect(error).toBeTruthy();
        expect(error.message).toContain('Only lab staff may log waste');
    });

});
