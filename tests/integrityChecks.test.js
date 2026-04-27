import { describe, expect, it, vi } from 'vitest';

const { callCounts, tableResponses } = vi.hoisted(() => ({
  callCounts: {},
  tableResponses: {
    inventory: [
      [],
      [],
      [
        {
          id: 'item-1',
          name: 'Acetone',
          category: 'reagent',
          material_kind: 'regulated_material',
          hazard_groups: [],
          deleted_at: null,
          status: 'active',
        },
      ],
      [],
    ],
    lots: [
      [],
      [],
      [],
      [
        { id: 'lot-missing', item_id: 'item-1', quantity: 10, unit: 'mL', lifecycle_status: 'active', deleted_at: null },
        { id: 'lot-drift', item_id: 'item-1', quantity: 5, unit: 'mL', lifecycle_status: 'active', deleted_at: null },
      ],
      [],
    ],
    material_containers: [
      [
        { id: 'container-drift', lot_id: 'lot-drift', current_quantity: 3, unit: 'mL', status: 'stored' },
      ],
    ],
    waste_containers: [
      [
        { id: 'waste-closed', label: 'Waste A', status: 'closed' },
      ],
    ],
    waste_disposal_records: [
      [
        { id: 'record-1', waste_container_id: 'waste-closed', contractor_name: '', pickup_date: null, closure_confirmed: false },
      ],
    ],
    sds_docs: [[]],
  },
}));

vi.mock('../src/lib/supabase', () => ({
  supabase: {
    from: (table) => ({
      table,
      select() { return this; },
      lt() { return this; },
      or() { return this; },
      not() { return this; },
      eq() { return this; },
      is() { return this; },
      in() { return this; },
      then(resolve) {
        const index = callCounts[this.table] || 0;
        callCounts[this.table] = index + 1;
        const responses = tableResponses[this.table] || [[]];
        return resolve({ data: responses[index] || [], error: null });
      },
    }),
  },
}));

describe('runIntegrityChecks custody rules', () => {
  it('reports missing containers, quantity drift, weak hazard profiles, and waste evidence gaps', async () => {
    Object.keys(callCounts).forEach((key) => delete callCounts[key]);
    const { runIntegrityChecks } = await import('../src/lib/integrity/integrityChecks');

    const result = await runIntegrityChecks({ source: 'test' });
    const ruleKeys = result.violations.map((violation) => violation.rule_key);

    expect(ruleKeys).toContain('active_lot_missing_material_container');
    expect(ruleKeys).toContain('lot_container_quantity_drift');
    expect(ruleKeys).toContain('active_regulated_material_missing_hazard_profile');
    expect(ruleKeys).toContain('waste_closeout_missing_evidence');
  });
});
