import { afterEach, describe, expect, it, vi } from 'vitest';
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import {
  assertMoveSafetyAllowed,
  enforceAuthoritativeMoveSafety,
} from '../src/lib/inventory/moveSafety';
import { MoveLotDrawer } from '../src/components/MoveLotDrawer';

const mocks = vi.hoisted(() => ({
  lotsRepo: {
    getById: vi.fn(),
    getByLocation: vi.fn(),
  },
  blessedOps: {
    moveLot: vi.fn(),
  },
  invalidateQueries: vi.fn(),
  setQueryData: vi.fn(),
  ensureActionAllowed: vi.fn(),
  toastError: vi.fn(),
}));

vi.mock('@tanstack/react-query', async (importOriginal) => {
  const actual = await importOriginal();
  return {
    ...actual,
    useQueryClient: () => ({
      invalidateQueries: mocks.invalidateQueries,
      setQueryData: mocks.setQueryData,
    }),
  };
});

vi.mock('../src/lib/supabase', () => ({
  supabase: {
    channel: () => ({
      on: () => ({
        on: () => ({
          subscribe: () => ({ id: 'channel-1' }),
        }),
        subscribe: () => ({ id: 'channel-1' }),
      }),
    }),
    removeChannel: vi.fn(),
  },
}));

vi.mock('../src/hooks/queries/useItemsQuery', () => ({
  QUERY_KEYS: {
    items: ['items'],
    item: (id) => ['items', id],
  },
  useItemsQuery: () => ({ data: [], isLoading: false }),
}));

vi.mock('../src/hooks/queries/useInventoryMutations', () => ({
  useInventoryMutations: () => ({
    addItem: { mutateAsync: vi.fn() },
    deleteItem: { mutateAsync: vi.fn() },
    updateItem: { mutateAsync: vi.fn() },
  }),
}));

vi.mock('../src/hooks/queries/useLocationsQuery', () => ({
  useLocationsQuery: () => ({ data: [] }),
}));

vi.mock('../src/hooks/queries/useLogsQuery', () => ({
  LOGS_QUERY_KEYS: { recentActivity: ['logs', 'recent'] },
  useActivityLogsQuery: () => ({ data: [] }),
}));

vi.mock('../src/hooks/queries/useLotsQuery', () => ({
  useLotsMutations: () => ({
    updateLot: { mutateAsync: vi.fn() },
    trashLot: { mutateAsync: vi.fn() },
    restoreLot: { mutateAsync: vi.fn() },
    deleteLot: { mutateAsync: vi.fn() },
  }),
  useLotsByLocationQuery: () => ({
    data: [
      {
        id: 'target-lot',
        item: {
          id: 'oxidizer',
          name: 'Oxidizer',
          hazard_groups: ['oxidizer'],
          ghs: [],
        },
      },
    ],
    isLoading: false,
  }),
}));

vi.mock('../src/hooks/queries/useConsumptionQuery', () => ({
  useConsumptionMutations: () => ({
    consumeAtomic: { mutateAsync: vi.fn() },
    adjustAtomic: { mutateAsync: vi.fn() },
    disposeAtomic: { mutateAsync: vi.fn() },
  }),
}));

vi.mock('../src/lib/repositories/lotsRepo', () => ({
  lotsRepo: mocks.lotsRepo,
}));

vi.mock('../src/lib/repositories/logsRepo', () => ({
  logsRepo: { logActivity: vi.fn() },
}));

vi.mock('../src/lib/repositories/itemsRepo', () => ({
  itemsRepo: { getById: vi.fn() },
  normalizeItem: (item) => item,
}));

vi.mock('../src/context/AuthContext', () => ({
  useAuth: () => ({
    user: {
      id: 'user-1',
      display_name: 'Lab Tech',
      email: 'tech@example.com',
    },
    authReady: true,
    hasAnyRole: () => true,
  }),
}));

vi.mock('../src/context/TrainingContext', () => ({
  useTraining: () => ({
    ensureActionAllowed: mocks.ensureActionAllowed,
    getGateStatus: () => ({ missingModules: [], gate: null }),
  }),
}));

vi.mock('../src/context/ToastContext', () => ({
  useToast: () => ({
    error: mocks.toastError,
  }),
}));

vi.mock('../src/domain/operations', () => ({
  blessedOps: mocks.blessedOps,
}));

const makeLot = (hazards = ['flammable']) => ({
  id: 'lot-1',
  item_id: 'item-1',
  location_id: 'from-location',
  item: {
    id: 'item-1',
    name: 'Moving item',
    hazard_groups: hazards,
    ghs: [],
  },
});

const targetLot = (hazards, id = 'target-item') => ({
  id: `${id}-lot`,
  item: {
    id,
    name: id,
    hazard_groups: hazards,
    ghs: [],
  },
});

afterEach(() => {
  vi.clearAllMocks();
});

describe('inventory move safety enforcement', () => {
  it('does not allow omitted preview safety to bypass a high-severity move', async () => {
    mocks.lotsRepo.getByLocation.mockResolvedValue([targetLot(['oxidizer'], 'oxidizer')]);

    await expect(enforceAuthoritativeMoveSafety({
      lot: makeLot(['flammable']),
      targetLocationId: 'target-location',
      acknowledged: false,
      lotsRepository: mocks.lotsRepo,
    })).rejects.toThrow('Move blocked by safety policy');
  });

  it('does not allow spoofed safe preview safety to bypass a high-severity move', async () => {
    mocks.lotsRepo.getByLocation.mockResolvedValue([targetLot(['oxidizer'], 'oxidizer')]);

    await expect(enforceAuthoritativeMoveSafety({
      lot: makeLot(['flammable']),
      targetLocationId: 'target-location',
      acknowledged: true,
      lotsRepository: mocks.lotsRepo,
      safetyResult: { severity: 'none' },
    })).rejects.toThrow('Move blocked by safety policy');
  });

  it('requires acknowledgement for non-high conflicts', async () => {
    mocks.lotsRepo.getByLocation.mockResolvedValue([targetLot(['oxidizer'], 'oxidizer')]);

    await expect(enforceAuthoritativeMoveSafety({
      lot: makeLot(['toxic']),
      targetLocationId: 'target-location',
      acknowledged: false,
      lotsRepository: mocks.lotsRepo,
    })).rejects.toThrow('Safety acknowledgement required');

    await expect(enforceAuthoritativeMoveSafety({
      lot: makeLot(['toxic']),
      targetLocationId: 'target-location',
      acknowledged: true,
      lotsRepository: mocks.lotsRepo,
    })).resolves.toMatchObject({ severity: 'medium' });
  });

  it('allows safe moves to reach blessedOps.moveLot from InventoryContext', async () => {
    const { InventoryProvider, useInventory } = await import('../src/context/InventoryContext');
    let api;

    const CaptureInventory = () => {
      api = useInventory();
      return null;
    };

    mocks.ensureActionAllowed.mockResolvedValue(true);
    mocks.lotsRepo.getById
      .mockResolvedValueOnce(makeLot(['flammable']))
      .mockResolvedValueOnce({ ...makeLot(['flammable']), location_id: 'target-location' });
    mocks.lotsRepo.getByLocation.mockResolvedValue([]);
    mocks.blessedOps.moveLot.mockResolvedValue({ success: true });

    render(
      <InventoryProvider>
        <CaptureInventory />
      </InventoryProvider>
    );

    await act(async () => {
      await api.moveLot({
        lotId: 'lot-1',
        targetLocationId: 'target-location',
        reason: 'Relocated',
        safetyResult: { severity: 'high' },
      });
    });

    expect(mocks.lotsRepo.getByLocation).toHaveBeenCalledWith('target-location', { lifecycleStatus: 'active' });
    expect(mocks.blessedOps.moveLot).toHaveBeenCalledWith(expect.objectContaining({
      lot_id: 'lot-1',
      target_location_id: 'target-location',
      reason: 'Relocated',
      actor_user_id: 'user-1',
      user_name: 'Lab Tech',
    }));
  });
});

describe('MoveLotDrawer safety preview', () => {
  it('still blocks the visible submit path for high-severity preview conflicts', async () => {
    const onConfirm = vi.fn();

    render(
      <MoveLotDrawer
        isOpen
        lot={{
          id: 'lot-1',
          location_id: 'from-location',
          internal_id: 'LOT-1',
          item: {
            id: 'flammable',
            name: 'Flammable',
            hazard_groups: ['flammable'],
            ghs: [],
          },
        }}
        item={null}
        locations={[
          { id: 'from-location', name: 'Shelf A' },
          { id: 'target-location', name: 'Shelf B' },
        ]}
        onCancel={vi.fn()}
        onConfirm={onConfirm}
        isSubmitting={false}
        t={(_, options) => options?.defaultValue || ''}
      />
    );

    fireEvent.change(screen.getByTestId('move-lot-location'), {
      target: { value: 'target-location' },
    });

    await waitFor(() => {
      expect(screen.getByText('Move blocked by safety policy')).toBeInTheDocument();
    });
    expect(screen.getByTestId('move-lot-confirm')).toBeDisabled();
    expect(onConfirm).not.toHaveBeenCalled();
  });
});

describe('move safety assertion', () => {
  it('allows explicit acknowledgement for medium or low conflicts', () => {
    expect(() => assertMoveSafetyAllowed({
      safetyResult: { severity: 'medium' },
      acknowledged: true,
    })).not.toThrow();
  });
});
