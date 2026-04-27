import { describe, expect, it } from 'vitest';
import {
  deriveDeadlineState,
  evaluateWasteCompatibility,
  getWasteHazardConflicts,
} from '../src/lib/waste/compatibility';
import { deriveWasteAreaComplianceState } from '../src/lib/waste/wasteAreaState';

describe('waste compatibility policy', () => {
  it('blocks high-severity incompatible hazard pairs', () => {
    expect(getWasteHazardConflicts(['acid'], ['base'])).toEqual([
      expect.objectContaining({ code: 'acid_vs_base', severity: 'high' }),
    ]);

    expect(getWasteHazardConflicts(['organic'], ['oxidizer'])).toEqual([
      expect.objectContaining({ code: 'flammable_vs_oxidizer', severity: 'high' }),
    ]);
  });

  it('enforces stream, hazard, and blocked-destination restrictions', () => {
    const result = evaluateWasteCompatibility({
      incomingHazards: ['base'],
      existingHazards: ['acid'],
      allowedWasteStreamIds: ['acid-stream'],
      wasteStreamId: 'base-stream',
      allowedHazardGroups: ['acid'],
      incompatibleHazardGroups: ['base'],
      destinationStatus: 'blocked',
    });

    expect(result.ok).toBe(false);
    expect(result.blockers).toEqual(expect.arrayContaining([
      'Destination is blocked.',
      'Waste stream is not allowed in this destination.',
      'Hazard group not allowed here: base.',
      'Hazard group is explicitly incompatible with this destination: base.',
      'Acid waste must not be collected with base waste.',
    ]));
  });

  it('derives satellite transfer and central disposal deadlines from policy', () => {
    const satelliteDeadline = deriveDeadlineState({
      startDate: '2026-04-01T00:00:00Z',
      limitDays: 3,
      warningDays: 3,
      now: new Date('2026-04-05T00:00:00Z'),
    });
    const centralDeadline = deriveDeadlineState({
      startDate: '2026-01-01T00:00:00Z',
      limitDays: 90,
      warningDays: 14,
      now: new Date('2026-04-05T00:00:00Z'),
    });

    expect(satelliteDeadline.status).toBe('overdue');
    expect(centralDeadline.status).toBe('overdue');
  });

  it('surfaces compatibility conflicts in the shared area compliance read model', () => {
    const result = deriveWasteAreaComplianceState({
      wasteAreas: [
        {
          id: 'area-1',
          name: 'Satellite A',
          area_type: 'local_accumulation',
          status: 'active',
          max_volume_ml: 5000,
          allowed_waste_stream_ids: [],
          cells: [
            {
              id: 'cell-1',
              waste_area_id: 'area-1',
              name: 'Acid cell',
              status: 'active',
              allowed_hazard_groups: ['acid'],
              incompatible_hazard_groups: ['base'],
              max_volume_ml: 2000,
            },
          ],
        },
      ],
      bins: [
        {
          id: 'acid',
          label: 'Acid bottle',
          waste_area_id: 'area-1',
          waste_area_cell_id: 'cell-1',
          status: 'open',
          currentLevel: 250,
          capacity: 1000,
          hazard_groups: ['acid'],
        },
        {
          id: 'base',
          label: 'Base bottle',
          waste_area_id: 'area-1',
          waste_area_cell_id: 'cell-1',
          status: 'open',
          currentLevel: 250,
          capacity: 1000,
          hazard_groups: ['base'],
        },
      ],
      now: new Date('2026-04-05T00:00:00Z'),
    });

    expect(result.summary.compatibilityConflicts).toBeGreaterThan(0);
    expect(result.queues.compatibility[0]).toMatchObject({
      statusLabel: 'Incompatible',
      actionKind: 'view_area',
    });
  });
});
