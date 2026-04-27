import { describe, expect, it } from 'vitest';
import {
  buildReviewChecklist,
  buildUnitDrafts,
  deriveLineKind,
  getNextInternalStart,
  getShipmentStepStates,
  validateShipmentDraft,
} from '../src/lib/receiving/shipmentWorkbook';

describe('shipmentWorkbook helpers', () => {
  it('builds one tracked unit row per physical unit and preserves existing fields when regenerating', () => {
    const result = buildUnitDrafts({
      prefix: 'ACE-20260329',
      start: 7,
      count: 3,
      existingUnits: [
        {
          id: 'unit-1',
          sequence: 1,
          proposedInternalId: 'ACE-20260329-007',
          serialNumber: 'SER-1',
          targetLocationId: 'loc-1',
        },
      ],
      defaultLocationId: 'loc-1',
    });

    expect(result).toHaveLength(3);
    expect(result[0].serialNumber).toBe('SER-1');
    expect(result[0].proposedInternalId).toBe('ACE-20260329-007');
    expect(result[1].proposedInternalId).toBe('ACE-20260329-008');
    expect(result[2].proposedInternalId).toBe('ACE-20260329-009');
  });

  it('finds the next shipment-wide internal ID start for tracked receiving lines', () => {
    const lines = [
      {
        id: 'line-1',
        itemNameSnapshot: 'Acetic acid',
        lineKind: 'chemical',
        units: [{ proposedInternalId: 'REC-20260424-001' }],
      },
      {
        id: 'line-2',
        itemNameSnapshot: 'Beaker',
        lineKind: 'glassware',
        units: [{ proposedInternalId: 'REC-20260424-002' }],
      },
      {
        id: 'line-3',
        itemNameSnapshot: 'Pipette tips',
        lineKind: 'disposable',
        units: [{ proposedInternalId: 'REC-20260424-099' }],
      },
    ];

    expect(getNextInternalStart({
      prefix: 'REC-20260424',
      lines,
      fallbackStart: 1,
    })).toBe(3);

    expect(getNextInternalStart({
      prefix: 'REC-20260424',
      lines,
      excludeLineId: 'line-2',
      fallbackStart: 1,
    })).toBe(2);
  });

  it('hard-blocks chemical receipt without SDS or accepted storage assignments', () => {
    const validation = validateShipmentDraft({
      shipment: { id: 'shipment-1' },
      itemsById: {},
      locationsById: {},
      lines: [
        {
          id: 'line-1',
          itemId: null,
          itemNameSnapshot: 'Hydrochloric Acid',
          lineKind: 'chemical',
          receivedCount: 1,
          quantityPerUnit: 1,
          unit: 'L',
          acceptanceStatus: 'accepted',
          labelState: 'missing',
          targetLocationId: '',
          sdsUrl: '',
          draftItemPayload: {
            name: 'Hydrochloric Acid',
            category: 'reagent',
          },
          units: [
            {
              sequence: 1,
              proposedInternalId: 'HCL-001',
              labelState: 'missing',
              targetLocationId: '',
            },
          ],
        },
      ],
    });

    expect(validation.hardBlocks).toEqual(expect.arrayContaining([
      'Hydrochloric Acid requires a current SDS document or a valid SDS URL before receipt.',
      'Hydrochloric Acid unit 1 requires a storage assignment.',
      'Hydrochloric Acid unit 1 requires a printable label state.',
    ]));
  });

  it('classifies guided workflow step states and review readiness', () => {
    const shipment = {
      id: 'shipment-1',
      supplierId: 'supplier-1',
      shipmentReference: 'PO-001',
      currentStep: 'review',
      receivedAt: '2026-03-29T09:00:00.000Z',
      responsibleDepartment: 'Science Department',
      status: 'needs_review',
    };

    const lines = [
      {
        id: 'line-1',
        itemId: 'item-1',
        itemNameSnapshot: 'Acetone',
        lineKind: 'chemical',
        receivedCount: 1,
        quantityPerUnit: 1,
        unit: 'L',
        acceptanceStatus: 'accepted',
        labelState: 'verified',
        targetLocationId: 'loc-1',
        sdsUrl: '',
        units: [
          {
            sequence: 1,
            proposedInternalId: 'ACE-001',
            labelState: 'verified',
            targetLocationId: 'loc-1',
          },
        ],
      },
    ];

    const validation = validateShipmentDraft({
      shipment,
      lines,
      itemsById: {},
      locationsById: { 'loc-1': { id: 'loc-1', name: 'Cabinet A' } },
    });

    const stepStates = getShipmentStepStates({ shipment, lines, validation });
    const checklist = buildReviewChecklist({ shipment, lines, validation });

    expect(stepStates.arrival).toBe('complete');
    expect(stepStates.lines).toBe('complete');
    expect(stepStates.verify).toBe('blocked');
    expect(stepStates.review).toBe('blocked');
    expect(checklist.find((entry) => entry.id === 'verify')?.state).toBe('blocked');
    expect(checklist.find((entry) => entry.id === 'review')?.state).toBe('blocked');
  });

  it('blocks final receipt when required shipment header fields are missing, while optional metadata is ignored', () => {
    const validation = validateShipmentDraft({
      shipment: {
        id: 'shipment-1',
        supplierId: '',
        shipmentReference: '',
        receivedAt: '',
        responsibleDepartment: '',
      },
      lines: [
        {
          id: 'line-1',
          itemNameSnapshot: 'Pipette tips',
          lineKind: 'disposable',
          receivedCount: 2,
          quantityPerUnit: 1,
          unit: 'box',
          acceptanceStatus: 'accepted',
          labelState: 'verified',
          targetLocationId: 'loc-1',
          draftItemPayload: { name: 'Pipette tips', category: 'disposable' },
          units: [],
        },
      ],
      locationsById: { 'loc-1': { id: 'loc-1', name: 'Stockroom' } },
      requireShipmentReadiness: true,
    });

    expect(validation.hardBlocks).toEqual(expect.arrayContaining([
      'Choose a supplier before receiving.',
      'Set the received-at time before receiving.',
      'Choose a responsible department before receiving.',
    ]));
  });

  it('does not require SDS for non-chemical equipment or glassware, regardless of category casing', () => {
    expect(deriveLineKind('Consumable')).toBe('disposable');
    expect(deriveLineKind('Tool')).toBe('equipment');

    const validation = validateShipmentDraft({
      shipment: {
        id: 'shipment-1',
        supplierId: 'supplier-1',
        receivedAt: '2026-03-29T09:00',
        responsibleDepartment: 'General Science Lab',
      },
      lines: [
        {
          id: 'line-1',
          itemNameSnapshot: 'Beaker 250mL',
          itemCategorySnapshot: 'Glassware',
          lineKind: 'Glassware',
          receivedCount: 1,
          quantityPerUnit: 1,
          unit: 'pcs',
          acceptanceStatus: 'accepted',
          labelState: 'verified',
          targetLocationId: 'loc-1',
          draftItemPayload: { name: 'Beaker 250mL', category: 'glassware' },
          units: [
            {
              sequence: 1,
              proposedInternalId: 'BEA-001',
              labelState: 'verified',
              targetLocationId: 'loc-1',
            },
          ],
        },
        {
          id: 'line-2',
          itemNameSnapshot: 'Digital Balance',
          itemCategorySnapshot: 'Equipment',
          lineKind: 'Equipment',
          receivedCount: 1,
          quantityPerUnit: 1,
          unit: 'pcs',
          acceptanceStatus: 'accepted',
          labelState: 'verified',
          targetLocationId: 'loc-1',
          draftItemPayload: { name: 'Digital Balance', category: 'equipment' },
          units: [
            {
              sequence: 1,
              proposedInternalId: 'BAL-001',
              labelState: 'verified',
              targetLocationId: 'loc-1',
            },
          ],
        },
      ],
      locationsById: { 'loc-1': { id: 'loc-1', name: 'Stockroom' } },
      requireShipmentReadiness: true,
    });

    expect(validation.hardBlocks).toEqual([]);
    expect(validation.summary.chemicalCount).toBe(0);
  });

  it('allows disposable aggregate lines without tracked unit rows', () => {
    const validation = validateShipmentDraft({
      shipment: {
        id: 'shipment-1',
        supplierId: 'supplier-1',
        shipmentReference: 'PO-001',
        receivedAt: '2026-03-29T09:00',
        responsibleDepartment: 'Physics Lab',
      },
      lines: [
        {
          id: 'line-1',
          itemNameSnapshot: 'Pipette tips',
          lineKind: 'disposable',
          receivedCount: 4,
          quantityPerUnit: 1,
          unit: 'box',
          acceptanceStatus: 'accepted',
          labelState: 'verified',
          targetLocationId: 'loc-1',
          draftItemPayload: { name: 'Pipette tips', category: 'disposable' },
          units: [],
        },
      ],
      locationsById: { 'loc-1': { id: 'loc-1', name: 'Stockroom' } },
      requireShipmentReadiness: true,
    });

    expect(validation.hardBlocks).toEqual([]);
    expect(validation.summary).toMatchObject({ unitCount: 4, labelCount: 1 });
  });

  it('blocks proposed internal IDs that already exist in inventory', () => {
    const validation = validateShipmentDraft({
      shipment: { id: 'shipment-1' },
      lines: [
        {
          id: 'line-1',
          itemNameSnapshot: 'Microscope',
          lineKind: 'equipment',
          receivedCount: 1,
          quantityPerUnit: 1,
          unit: 'pcs',
          acceptanceStatus: 'accepted',
          labelState: 'verified',
          targetLocationId: 'loc-1',
          draftItemPayload: { name: 'Microscope', category: 'equipment' },
          units: [
            {
              sequence: 1,
              proposedInternalId: 'MIC-001',
              labelState: 'verified',
              targetLocationId: 'loc-1',
            },
          ],
        },
      ],
      locationsById: { 'loc-1': { id: 'loc-1', name: 'Equipment room' } },
      existingInternalIds: ['MIC-001'],
    });

    expect(validation.hardBlocks).toContain('Internal ID MIC-001 already exists in inventory.');
  });
});
