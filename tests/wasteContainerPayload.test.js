import { describe, expect, it } from 'vitest';
import {
  isMissingWasteAreaCellColumnError,
  omitWasteAreaCellId,
} from '../src/lib/waste/containerPayload';

describe('waste container payload compatibility', () => {
  it('detects local schemas missing waste_area_cell_id', () => {
    expect(isMissingWasteAreaCellColumnError(
      {
        code: 'PGRST204',
        message: "Could not find the 'waste_area_cell_id' column of 'waste_containers' in the schema cache",
      },
      { waste_area_cell_id: 'cell-1' }
    )).toBe(true);
  });

  it('does not retry when no cell id was sent', () => {
    expect(isMissingWasteAreaCellColumnError(
      {
        code: 'PGRST204',
        message: "Could not find the 'waste_area_cell_id' column of 'waste_containers' in the schema cache",
      },
      { label: 'Bottle' }
    )).toBe(false);
  });

  it('removes only the compatibility cell column for fallback insert', () => {
    expect(omitWasteAreaCellId({
      label: 'Bottle',
      waste_area_id: 'area-1',
      waste_area_cell_id: 'cell-1',
      capacity: 1000,
    })).toEqual({
      label: 'Bottle',
      waste_area_id: 'area-1',
      capacity: 1000,
    });
  });
});
