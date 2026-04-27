import { describe, expect, it } from 'vitest';
import { deriveWasteAreaDashboardState } from '../src/lib/waste/wasteAreaState';

describe('deriveWasteAreaDashboardState', () => {
  it('flags local accumulation areas that need transfer to central storage', () => {
    const result = deriveWasteAreaDashboardState({
      wasteAreas: [
        {
          id: 'local-1',
          name: 'Local hazardous waste station A',
          area_type: 'local_accumulation',
          status: 'active',
          max_volume_ml: 1000,
          inspections: [],
          created_at: '2026-03-01T00:00:00Z',
        },
        {
          id: 'central-1',
          name: 'Central hazardous waste storage',
          area_type: 'central_storage',
          status: 'active',
          max_volume_ml: 10000,
          inspection_frequency_days: 7,
          inspections: [],
          created_at: '2026-03-01T00:00:00Z',
        },
      ],
      bins: [
        {
          id: 'bin-1',
          label: 'Acid waste drum',
          waste_area_id: 'local-1',
          status: 'ready_for_pickup',
          wasteStreamName: 'Acid waste',
          currentLevel: 900,
        },
      ],
      manifests: [],
      now: new Date('2026-03-29T00:00:00Z'),
    });

    expect(result.summary.localAreasNeedingTransfer).toBe(1);
    expect(result.queues.transferToCentral[0]).toMatchObject({
      title: 'Acid waste drum',
      statusLabel: 'Transfer to central',
      actionKind: 'transfer_to_central',
      targetAreaId: 'central-1',
    });
  });

  it('surfaces overdue inspections and closeout evidence gaps in central storage', () => {
    const result = deriveWasteAreaDashboardState({
      wasteAreas: [
        {
          id: 'central-1',
          name: 'Central hazardous waste storage',
          area_type: 'central_storage',
          status: 'active',
          max_volume_ml: 10000,
          inspection_frequency_days: 7,
          inspections: [
            {
              id: 'inspection-1',
              inspected_at: '2026-03-10T00:00:00Z',
              next_due_date: '2026-03-17T00:00:00Z',
            },
          ],
          created_at: '2026-03-01T00:00:00Z',
        },
      ],
      bins: [
        {
          id: 'bin-2',
          label: 'Organic waste bottle',
          waste_area_id: 'central-1',
          status: 'picked_up',
          wasteStreamName: 'Organic waste',
          currentLevel: 500,
          disposalRecord: null,
        },
      ],
      manifests: [
        {
          id: 'manifest-1',
          status: 'open',
          containers: ['bin-2'],
        },
      ],
      now: new Date('2026-03-29T00:00:00Z'),
    });

    expect(result.summary.centralAreasInspectionDue).toBe(1);
    expect(result.summary.centralContainersAwaitingCloseout).toBe(1);
    expect(result.queues.inspectionDue[0]).toMatchObject({
      title: 'Central hazardous waste storage',
      actionKind: 'record_inspection',
    });
    expect(result.queues.awaitingCloseout[0]).toMatchObject({
      title: 'Organic waste bottle',
      statusLabel: 'Awaiting evidence',
      actionKind: 'attach_evidence',
    });
  });
});
