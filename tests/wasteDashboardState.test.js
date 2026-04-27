import { describe, expect, it } from 'vitest';
import { deriveWasteDashboardState } from '../src/lib/waste/dashboardState';

describe('deriveWasteDashboardState', () => {
  it('treats missing classification as needs review instead of healthy generic data', () => {
    const result = deriveWasteDashboardState({
      bins: [
        {
          id: 'waste-1',
          label: 'Waste 01',
          status: 'open',
          currentLevel: 250,
          capacity: 1000,
          contents: [{ id: 'entry-1', quantity: 250, unit: 'mL' }],
          accumulationStartDate: '2026-03-20T00:00:00Z',
          approved_location_id: 'loc-1',
          waste_stream_id: null,
          wasteStreamName: null,
          hazardClassification: null,
          findings: [],
        },
      ],
      manifests: [],
    });

    expect(result.sections.needsActionNow.rows[0]).toMatchObject({
      title: 'Waste 01',
      statusLabel: 'Needs review',
      actionLabel: 'Classify container',
    });
  });

  it('surfaces pickup, evidence, and manifest gaps in separate operational sections', () => {
    const result = deriveWasteDashboardState({
      bins: [
        {
          id: 'waste-2',
          label: 'Acid waste 02',
          status: 'ready_for_pickup',
          currentLevel: 900,
          capacity: 1000,
          contents: [{ id: 'entry-2', quantity: 900, unit: 'mL' }],
          accumulationStartDate: '2025-12-01T00:00:00Z',
          approved_location_id: 'loc-1',
          waste_stream_id: 'stream-1',
          wasteStreamName: 'Acid waste',
          hazardClassification: 'corrosive',
          findings: [],
        },
        {
          id: 'waste-3',
          label: 'Organic waste 03',
          status: 'picked_up',
          currentLevel: 1200,
          capacity: 2000,
          contents: [{ id: 'entry-3', quantity: 1200, unit: 'mL' }],
          accumulationStartDate: '2026-03-01T00:00:00Z',
          approved_location_id: 'loc-2',
          waste_stream_id: 'stream-2',
          wasteStreamName: 'Organic waste',
          hazardClassification: 'flammable',
          findings: [],
          disposalRecord: null,
        },
      ],
      manifests: [
        {
          id: 'manifest-1',
          manifestNumber: 'MAN-001',
          status: 'closed',
          pickupDate: '2026-03-10',
          scheduledReturnDate: '2026-03-20',
          containers: [],
        },
      ],
    });

    expect(result.sections.pickupAndTransport.rows.map((row) => row.title)).toContain('Acid waste 02');
    expect(result.sections.evidenceAndCloseout.rows.map((row) => row.title)).toContain('Organic waste 03');
    expect(result.summary.openManifests).toBe(0);
  });
});
