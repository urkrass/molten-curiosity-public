import { beforeEach, describe, expect, it, vi } from 'vitest';

const makeQuery = (result, operations) => ({
    delete() {
        operations.push({ type: 'delete' });
        return this;
    },
    insert(payload) {
        operations.push({ type: 'insert', payload });
        return this;
    },
    update(payload) {
        operations.push({ type: 'update', payload });
        return this;
    },
    select(columns) {
        operations.push({ type: 'select', columns });
        return this;
    },
    eq(column, value) {
        operations.push({ type: 'eq', column, value });
        return this;
    },
    single: vi.fn(async () => result),
    then(resolve, reject) {
        return Promise.resolve(result).then(resolve, reject);
    },
});

const loadReceivingRepo = async (results) => {
    const operations = [];
    const from = vi.fn(() => makeQuery(results.shift(), operations));
    const rpc = vi.fn(async (name, payload) => {
        operations.push({ type: 'rpc', name, payload });
        return results.shift();
    });

    vi.doMock('../src/lib/supabase', () => ({
        supabase: { from, rpc },
    }));

    const { receivingRepo } = await import('../src/lib/repositories/receivingRepo.js');
    return { receivingRepo, from, rpc, operations };
};

describe('receivingRepo', () => {
    beforeEach(() => {
        vi.resetModules();
        vi.clearAllMocks();
    });

    it('retries receiving line inserts without package columns when PostgREST has an older schema cache', async () => {
        const { receivingRepo, operations } = await loadReceivingRepo([
            {
                data: null,
                error: {
                    code: 'PGRST204',
                    message: "Could not find the 'custom_package_type' column of 'receiving_shipment_lines' in the schema cache",
                },
            },
            {
                data: {
                    id: 'line-1',
                    shipment_id: 'shipment-1',
                    item_id: null,
                    line_kind: 'equipment',
                    received_count: 1,
                    quantity_per_unit: 1,
                },
                error: null,
            },
        ]);

        const result = await receivingRepo.addLine({
            shipmentId: 'shipment-1',
            lineKind: 'equipment',
            receivedCount: 1,
            quantityPerUnit: 1,
            packageType: 'other',
            packageTypeOther: 'crate',
        });

        const insertPayloads = operations
            .filter((operation) => operation.type === 'insert')
            .map((operation) => operation.payload[0]);

        expect(result.id).toBe('line-1');
        expect(insertPayloads[0]).toMatchObject({
            shipment_id: 'shipment-1',
            package_type: 'other',
            custom_package_type: 'crate',
        });
        expect(insertPayloads[1]).toMatchObject({ shipment_id: 'shipment-1' });
        expect(insertPayloads[1]).not.toHaveProperty('package_type');
        expect(insertPayloads[1]).not.toHaveProperty('custom_package_type');
    });

    it('uses the atomic replace units RPC without direct table writes', async () => {
        const { receivingRepo, from, rpc } = await loadReceivingRepo([
            {
                data: [
                    {
                        id: 'unit-1',
                        line_id: 'line-1',
                        sequence: 1,
                        proposed_internal_id: 'REC-001',
                        label_state: 'verified',
                    },
                    {
                        id: 'unit-2',
                        line_id: 'line-1',
                        sequence: 2,
                        proposed_internal_id: 'REC-002',
                        label_state: 'verified',
                    },
                ],
                error: null,
            },
        ]);

        const result = await receivingRepo.replaceUnits('line-1', [
            { sequence: 1, proposedInternalId: 'REC-001', labelState: 'verified' },
            { sequence: 2, proposedInternalId: 'REC-002', labelState: 'verified' },
        ]);

        expect(rpc).toHaveBeenCalledWith('replace_receiving_line_units', {
            p_line_id: 'line-1',
            p_units: [
                expect.objectContaining({ sequence: 1, proposed_internal_id: 'REC-001' }),
                expect.objectContaining({ sequence: 2, proposed_internal_id: 'REC-002' }),
            ],
        });
        expect(from).not.toHaveBeenCalled();
        expect(result.map((unit) => unit.proposedInternalId)).toEqual(['REC-001', 'REC-002']);
    });

    it('throws and does not perform direct writes when the replace units RPC is missing', async () => {
        const rpcError = {
            code: 'PGRST202',
            message: 'Could not find the function public.replace_receiving_line_units(p_line_id, p_units) in the schema cache',
        };
        const { receivingRepo, from, operations, rpc } = await loadReceivingRepo([
            {
                data: null,
                error: rpcError,
            },
        ]);

        await expect(receivingRepo.replaceUnits('line-1', [
            { sequence: 1, proposedInternalId: 'REC-001', labelState: 'verified' },
        ])).rejects.toBe(rpcError);

        expect(rpc).toHaveBeenCalledWith('replace_receiving_line_units', {
            p_line_id: 'line-1',
            p_units: [
                expect.objectContaining({ sequence: 1, proposed_internal_id: 'REC-001' }),
            ],
        });
        expect(from).not.toHaveBeenCalled();
        expect(operations).toEqual([
            {
                type: 'rpc',
                name: 'replace_receiving_line_units',
                payload: {
                    p_line_id: 'line-1',
                    p_units: [
                        expect.objectContaining({ sequence: 1, proposed_internal_id: 'REC-001' }),
                    ],
                },
            },
        ]);
    });

    it('also throws without direct writes when the replace units RPC misses with a plain 404 schema error', async () => {
        const rpcError = {
            status: 404,
            message: 'Could not find the function public.replace_receiving_line_units in the schema cache',
        };
        const { receivingRepo, from, operations } = await loadReceivingRepo([
            {
                data: null,
                error: rpcError,
            },
        ]);

        await expect(receivingRepo.replaceUnits('line-1', [
            { sequence: 1, proposedInternalId: 'REC-001', labelState: 'verified' },
        ])).rejects.toBe(rpcError);

        expect(from).not.toHaveBeenCalled();
        expect(operations).toEqual([
            {
                type: 'rpc',
                name: 'replace_receiving_line_units',
                payload: {
                    p_line_id: 'line-1',
                    p_units: [
                        expect.objectContaining({ sequence: 1, proposed_internal_id: 'REC-001' }),
                    ],
                },
            },
        ]);
    });

    it('does not forward caller-supplied actor identity when committing a shipment', async () => {
        const { receivingRepo, rpc } = await loadReceivingRepo([
            {
                data: {
                    success: true,
                    shipment_id: 'shipment-1',
                    status: 'committed',
                },
                error: null,
            },
        ]);

        const result = await receivingRepo.commitShipment({
            shipmentId: 'shipment-1',
            printerName: 'Receiving Printer',
            actorUserId: '00000000-0000-0000-0000-000000000001',
            userName: 'Spoofed Operator',
        });

        expect(result.success).toBe(true);
        expect(rpc).toHaveBeenCalledWith('atomic_receive_shipment', {
            p_shipment_id: 'shipment-1',
            p_printer_name: 'Receiving Printer',
        });
        expect(rpc.mock.calls[0][1]).not.toHaveProperty('p_actor_user_id');
        expect(rpc.mock.calls[0][1]).not.toHaveProperty('p_user_name');
    });
});
