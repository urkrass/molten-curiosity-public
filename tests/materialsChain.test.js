import { describe, expect, it } from 'vitest';
import { deriveMaterialsBoards } from '../src/lib/materials/chainOfCustody';

describe('deriveMaterialsBoards', () => {
  it('groups lots, stock containers, and waste containers into operational custody boards', () => {
    const result = deriveMaterialsBoards({
      items: [
        { id: 'item-1', name: 'Hydrochloric Acid', sds_url: 'https://example.com/sds.pdf' },
        { id: 'item-2', name: 'Acetone', sds_url: '' },
      ],
      lots: [
        { id: 'lot-1', itemName: 'Hydrochloric Acid', acceptance_status: 'received', created_at: '2026-03-28T09:00:00Z' },
        { id: 'lot-2', itemName: 'Acetone', acceptance_status: 'accepted', created_at: '2026-03-28T08:00:00Z' },
      ],
      materialContainers: [
        {
          id: 'container-1',
          lot_id: 'lot-1',
          itemName: 'Hydrochloric Acid',
          status: 'received',
          label_state: 'draft',
          current_quantity: 1,
          unit: 'L',
          created_at: '2026-03-28T09:10:00Z',
        },
        {
          id: 'container-2',
          lot_id: 'lot-2',
          itemName: 'Acetone',
          status: 'stored',
          label_state: 'verified',
          current_quantity: 0.5,
          unit: 'L',
          created_at: '2026-03-28T10:00:00Z',
        },
        {
          id: 'container-3',
          lot_id: 'lot-2',
          itemName: 'Acetone',
          status: 'issued',
          label_state: 'verified',
          current_quantity: 0.2,
          unit: 'L',
          created_at: '2026-03-28T11:00:00Z',
        },
        {
          id: 'container-4',
          lot_id: 'lot-2',
          itemName: 'Acetone',
          status: 'closed',
          label_state: 'verified',
          current_quantity: 0,
          unit: 'L',
          created_at: '2026-03-28T12:00:00Z',
        },
      ],
      wasteContainers: [
        {
          id: 'waste-1',
          label: 'Acid waste 01',
          status: 'open',
          accumulationStartDate: '2025-12-01T00:00:00Z',
          currentLevel: 4900,
          capacity: 5000,
          created_at: '2026-03-27T12:00:00Z',
        },
        {
          id: 'waste-2',
          label: 'Closed waste 02',
          status: 'closed',
          accumulationStartDate: '2026-03-01T00:00:00Z',
          currentLevel: 5000,
          capacity: 5000,
          created_at: '2026-03-20T12:00:00Z',
        },
      ],
      storageFindings: [
        {
          id: 'finding-1',
          container_id: 'container-1',
          finding_type: 'label_missing',
          severity: 'high',
          status: 'open',
        },
      ],
      wasteDisposalRecords: [
        {
          id: 'record-1',
          waste_container_id: 'waste-2',
          contractorName: 'Fixture Contractor',
          pickupDate: '2026-03-21T00:00:00Z',
          closureConfirmed: true,
        },
      ],
    });

    expect(result.boards.incoming.map((row) => row.id)).toContain('lot-1');
    expect(result.boards.inStorage.map((row) => row.id)).toEqual(['container-2']);
    expect(result.boards.inUse.map((row) => row.id)).toEqual(['container-3']);
    expect(result.boards.wastePending.map((row) => row.id)).toEqual(['waste-1']);
    expect(result.boards.closed.map((row) => row.id)).toEqual(expect.arrayContaining(['container-4', 'waste-2']));

    expect(result.metrics.currentSdsRate).toBe(50);
    expect(result.metrics.unlabeledCount).toBe(1);
    expect(result.metrics.openFindings).toBe(1);
    expect(result.metrics.highSeverityFindings).toBe(1);
    expect(result.metrics.wastePendingCount).toBe(1);
  });
});
