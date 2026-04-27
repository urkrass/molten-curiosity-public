import '@testing-library/jest-dom/vitest';
import { describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import { ReceivingActiveBay } from '../src/components/receiving/ReceivingActiveBay';
import { ReceivingStepPanels } from '../src/components/receiving/ReceivingStepPanels';

const createLineModel = (overrides = {}) => ({
    id: 'line-1',
    displayName: 'Acetone',
    kindLabel: 'Chemical',
    displayStatus: 'Needs attention',
    displayTone: 'warning',
    packageSummary: '2 bottles',
    quantitySummary: '500 mL each',
    trackingSummary: '2 labels pending',
    issueCount: 1,
    firstIssue: 'Add a valid SDS link before this chemical is ready.',
    needsTrackedPieces: true,
    attentionReasons: [{ kind: 'sds', message: 'Add a valid SDS link before this chemical is ready.' }],
    nextRequiredSection: 'requirements',
    isReady: false,
    isSelected: true,
    ...overrides
});

const createBaseProps = (overrides = {}) => {
    const lineOne = createLineModel();
    const lineTwo = createLineModel({
        id: 'line-2',
        displayName: 'Microscope',
        kindLabel: 'Equipment',
        displayStatus: 'Ready',
        displayTone: 'success',
        packageSummary: '1 instrument',
        quantitySummary: '1 pcs each',
        trackingSummary: '1 label ready',
        issueCount: 0,
        firstIssue: null,
        attentionReasons: [],
        nextRequiredSection: null,
        isReady: true,
        isSelected: false
    });

    const actions = {
        setShipmentDraft: vi.fn(),
        setLineDraft: vi.fn(),
        setInlineItemDraft: vi.fn(),
        setUnitDrafts: vi.fn(),
        setItemSearchTerm: vi.fn(),
        setIsInlineCreate: vi.fn(),
        setCurrentPrompt: vi.fn(),
        setInternalPrefix: vi.fn(),
        setInternalStart: vi.fn(),
        selectExistingItem: vi.fn(),
        onSelectLine: vi.fn(),
        onStartNewLine: vi.fn(),
        onEditShipment: vi.fn(),
        onContinueFromSetup: vi.fn(),
        onCreateSupplier: vi.fn().mockResolvedValue({ id: 'supplier-9', name: 'Fisher Scientific' }),
        onSetFocusedSection: vi.fn(),
        onOpenReview: vi.fn(),
        onOpenCheckpoint: vi.fn(),
        onOpenFinalize: vi.fn(),
        onReturnToItems: vi.fn(),
        onDeleteLine: vi.fn(),
        onSaveLine: vi.fn().mockResolvedValue('line-1'),
        onGenerateUnits: vi.fn(),
        onCommitShipment: vi.fn(),
        onReprint: vi.fn()
    };

    const baseProps = {
        surfaceMode: 'setup',
        currentPrompt: 'setup_vendor',
        focusedSection: 'identity',
        workspaceModel: {
            surfaceMode: 'setup',
            focusedSection: 'identity',
            headerCollapsed: false,
            headerReady: false,
            headerBlockers: [{ id: 'supplier', message: 'Choose a supplier before you continue.' }],
            counts: { total: 2, captured: 0, attention: 1, ready: 1, quarantined: 0 },
            itemTabs: [lineOne, lineTwo],
            lines: [lineOne, lineTwo],
            attentionLines: [lineOne],
            readyLines: [lineTwo],
            quarantinedLines: [],
            unresolvedLines: [lineOne],
            selectedLine: lineOne,
            finalizeSummary: {
                readyCount: 1,
                attentionCount: 1,
                quarantinedCount: 0,
                blockers: [
                    {
                        id: 'line-line-1',
                        message: 'Acetone: Add a valid SDS link before this chemical is ready.',
                        target: {
                            surfaceMode: 'item',
                            lineId: 'line-1',
                            focusedSection: 'requirements'
                        }
                    }
                ]
            },
            canFinalize: false
        },
        shipmentDraft: {
            supplierId: '',
            shipmentReference: '',
            receivedAt: '2026-04-23T09:30',
            responsibleDepartment: '\u{1F9EA} Chemistry Lab',
            notes: ''
        },
        lineDraft: {
            id: 'line-1',
            itemId: 'item-1',
            itemNameSnapshot: 'Acetone',
            itemCategorySnapshot: 'chemical',
            lineKind: 'chemical',
            packageType: 'bottle',
            packageTypeOther: '',
            receivedCount: 2,
            quantityPerUnit: 500,
            unit: 'mL',
            supplierLotNumber: '',
            sdsUrl: '',
            acceptanceStatus: 'accepted',
            labelState: 'verified',
            targetLocationId: 'loc-1',
            draftItemPayload: {},
            units: []
        },
        inlineItemDraft: {
            name: 'Acetone',
            category: 'chemical',
            unit: 'mL',
            hazardGroupsText: '',
            ghsText: '',
            sdsUrl: ''
        },
        unitDrafts: [
            { id: 'unit-1', proposedInternalId: 'ACE-20260423-001', serialNumber: '', labelState: 'verified', targetLocationId: '' },
            { id: 'unit-2', proposedInternalId: 'ACE-20260423-002', serialNumber: '', labelState: 'verified', targetLocationId: '' }
        ],
        isInlineCreate: false,
        isCreatingLine: false,
        isMutating: false,
        isCompletedShipment: false,
        itemSearchTerm: '',
        internalPrefix: 'ACE-20260423',
        internalStart: 1,
        resources: {
            suppliers: [
                { id: 'supplier-1', name: 'Merck' },
                { id: 'supplier-2', name: 'Fisher Scientific' }
            ],
            activeShipment: { id: 'shipment-1', status: 'draft', supplier: { name: 'Merck' } },
            canManageSuppliers: true,
            items: [
                {
                    id: 'item-1',
                    name: 'Acetone',
                    category: 'chemical',
                    unit: 'mL',
                    sds_url: '',
                    preferredStorage: 'loc-1'
                }
            ],
            filteredItems: [{ id: 'item-1', name: 'Acetone', category: 'chemical', unit: 'mL' }],
            locations: [{ id: 'loc-1', name: 'Cold room' }],
            shipmentValidation: { hardBlocks: [], warnings: [] }
        },
        actions,
        refs: {
            itemSearchRef: { current: null },
            supplierFieldRef: { current: null },
            referenceFieldRef: { current: null },
            receivedAtFieldRef: { current: null },
            departmentFieldRef: { current: null },
            locationFieldRef: { current: null },
            sdsFieldRef: { current: null }
        }
    };

    return {
        ...baseProps,
        ...overrides,
        actions: {
            ...actions,
            ...(overrides.actions || {})
        },
        resources: {
            ...baseProps.resources,
            ...(overrides.resources || {})
        },
        workspaceModel: {
            ...baseProps.workspaceModel,
            ...(overrides.workspaceModel || {})
        },
        shipmentDraft: {
            ...baseProps.shipmentDraft,
            ...(overrides.shipmentDraft || {})
        }
    };
};

describe('receiving wizard UI', () => {
    it('renders the vendor screen as one focused question', () => {
        render(<ReceivingStepPanels {...createBaseProps()} />);

        expect(screen.getByTestId('receiving-prompt-setup_vendor')).toBeInTheDocument();
        expect(screen.getByText(/who sent this shipment/i)).toBeInTheDocument();
        expect(screen.queryByPlaceholderText(/search vendors/i)).not.toBeInTheDocument();
        expect(screen.getByRole('button', { name: /^search vendors$/i })).toBeInTheDocument();
        expect(screen.getByRole('button', { name: /^\+ New vendor$/i })).toBeInTheDocument();
        expect(screen.queryByRole('combobox')).not.toBeInTheDocument();
        expect(screen.getByRole('button', { name: /^next$/i })).toBeInTheDocument();

        fireEvent.click(screen.getByRole('button', { name: /^search vendors$/i }));
        expect(screen.getByPlaceholderText(/search vendors/i)).toBeInTheDocument();
        expect(screen.queryByRole('button', { name: /^\+ New vendor$/i })).not.toBeInTheDocument();
    });

    it('keeps the optional vendor note off the main setup path and exposes it from review', () => {
        render(
            <ReceivingStepPanels
                {...createBaseProps({
                    surfaceMode: 'review',
                    currentPrompt: 'review_shipment',
                    shipmentDraft: {
                        supplierId: 'supplier-1',
                        shipmentReference: '',
                        receivedAt: '2026-04-23T09:30',
                        responsibleDepartment: '\u{1F9EA} Chemistry Lab',
                        notes: ''
                    },
                    workspaceModel: {
                        ...createBaseProps().workspaceModel,
                        surfaceMode: 'review',
                        headerReady: true,
                        headerBlockers: [],
                        finalizeSummary: {
                            readyCount: 2,
                            attentionCount: 0,
                            quarantinedCount: 0,
                            blockers: []
                        }
                    }
                })}
            />
        );

        expect(screen.queryByTestId('receiving-prompt-setup_reference')).not.toBeInTheDocument();
        expect(screen.getByTestId('receiving-review-surface')).toBeInTheDocument();
        fireEvent.click(screen.getByTestId('receiving-reference-toggle'));
        expect(screen.getByPlaceholderText(/po, packing slip, or invoice reference/i)).toBeInTheDocument();
    });

    it('renders one item question at a time without the old item workspace chrome', () => {
        const { container } = render(
            <ReceivingStepPanels
                {...createBaseProps({
                    surfaceMode: 'item',
                    currentPrompt: 'item_package',
                    shipmentDraft: {
                        supplierId: 'supplier-1',
                        shipmentReference: '',
                        receivedAt: '2026-04-23T09:30',
                        responsibleDepartment: '\u{1F9EA} Chemistry Lab',
                        notes: ''
                    },
                    workspaceModel: {
                        ...createBaseProps().workspaceModel,
                        surfaceMode: 'item',
                        headerReady: true,
                        headerBlockers: []
                    }
                })}
            />
        );

        expect(screen.getByTestId('receiving-prompt-item_package')).toBeInTheDocument();
        expect(screen.getByText(/what arrived/i)).toBeInTheDocument();
        expect(screen.getAllByText(/package type/i).length).toBeGreaterThan(0);
        expect(screen.getAllByText(/physical units/i).length).toBeGreaterThan(0);
        expect(screen.getAllByText(/amount per unit/i).length).toBeGreaterThan(0);
        expect(container.textContent).toMatch(/Now\s*Item details/i);
        expect(container.textContent).toMatch(/Next\s*SDS/i);
        expect(screen.getByRole('button', { name: /^next$/i })).toBeInTheDocument();
    });

    it('keeps next disabled until the current item question is answered', () => {
        render(
            <ReceivingStepPanels
                {...createBaseProps({
                    surfaceMode: 'item',
                    currentPrompt: 'item_package',
                    lineDraft: {
                        ...createBaseProps().lineDraft,
                        quantityPerUnit: ''
                    },
                    workspaceModel: {
                        ...createBaseProps().workspaceModel,
                        surfaceMode: 'item',
                        headerReady: true,
                        headerBlockers: []
                    }
                })}
            />
        );

        expect(screen.getByTestId('receiving-primary')).toBeDisabled();
        expect(screen.getByText(/answer this question to continue/i)).toBeInTheDocument();
    });

    it('keeps temporary item category hidden until the operator chooses that path', () => {
        const actions = createBaseProps().actions;
        render(
            <ReceivingStepPanels
                {...createBaseProps({
                    surfaceMode: 'item',
                    currentPrompt: 'item_identity',
                    itemSearchTerm: 'Unknown flask',
                    isInlineCreate: false,
                    lineDraft: {
                        ...createBaseProps().lineDraft,
                        itemId: null,
                        itemNameSnapshot: '',
                        itemCategorySnapshot: '',
                        lineKind: ''
                    },
                    resources: {
                        ...createBaseProps().resources,
                        filteredItems: []
                    },
                    actions
                })}
            />
        );

        expect(screen.getByPlaceholderText(/search catalog item/i)).toBeInTheDocument();
        expect(screen.getByRole('button', { name: /create temporary item/i })).toBeInTheDocument();
        expect(screen.queryByRole('button', { name: /^chemical$/i })).not.toBeInTheDocument();

        fireEvent.click(screen.getByRole('button', { name: /create temporary item/i }));
        expect(actions.setIsInlineCreate).toHaveBeenCalledWith(true);
    });

    it('shows category only inside the temporary item path', () => {
        render(
            <ReceivingStepPanels
                {...createBaseProps({
                    surfaceMode: 'item',
                    currentPrompt: 'item_identity',
                    itemSearchTerm: 'Unknown flask',
                    isInlineCreate: true,
                    lineDraft: {
                        ...createBaseProps().lineDraft,
                        itemId: null,
                        itemNameSnapshot: 'Unknown flask',
                        itemCategorySnapshot: 'chemical',
                        lineKind: 'chemical'
                    },
                    inlineItemDraft: {
                        ...createBaseProps().inlineItemDraft,
                        name: 'Unknown flask',
                        category: 'chemical'
                    },
                    resources: {
                        ...createBaseProps().resources,
                        filteredItems: []
                    }
                })}
            />
        );

        expect(screen.getByText(/temporary item: unknown flask/i)).toBeInTheDocument();
        expect(screen.getByText(/^Chemical$/i)).toBeInTheDocument();
        expect(screen.queryByPlaceholderText(/search catalog item/i)).not.toBeInTheDocument();
    });

    it('infers beaker as glassware when creating a temporary item', () => {
        let inlineDraftResult = null;
        let lineDraftResult = null;
        const actions = {
            ...createBaseProps().actions,
            setInlineItemDraft: vi.fn((updater) => {
                inlineDraftResult = updater({ name: '', category: 'reagent' });
            }),
            setLineDraft: vi.fn((updater) => {
                lineDraftResult = updater({ itemId: 'old', itemNameSnapshot: '', itemCategorySnapshot: '', lineKind: '' });
            })
        };

        render(
            <ReceivingStepPanels
                {...createBaseProps({
                    surfaceMode: 'item',
                    currentPrompt: 'item_identity',
                    itemSearchTerm: 'Beaker 250mL',
                    isInlineCreate: false,
                    lineDraft: {
                        ...createBaseProps().lineDraft,
                        itemId: null,
                        itemNameSnapshot: '',
                        itemCategorySnapshot: '',
                        lineKind: ''
                    },
                    resources: {
                        ...createBaseProps().resources,
                        filteredItems: []
                    },
                    actions
                })}
            />
        );

        fireEvent.click(screen.getByRole('button', { name: /create temporary item/i }));

        expect(inlineDraftResult).toMatchObject({ name: 'Beaker 250mL', category: 'glassware' });
        expect(lineDraftResult).toMatchObject({
            itemNameSnapshot: 'Beaker 250mL',
            itemCategorySnapshot: 'glassware',
            lineKind: 'glassware'
        });
    });

    it('does not show SDS as the needed step for equipment', () => {
        const locationLine = createLineModel({
            displayName: 'Microscope',
            kindLabel: 'Equipment',
            firstIssue: 'Choose where this item will be stored.',
            attentionReasons: [{ kind: 'location', message: 'Choose where this item will be stored.' }],
            nextRequiredSection: 'requirements'
        });

        render(
            <ReceivingStepPanels
                {...createBaseProps({
                    surfaceMode: 'item',
                    currentPrompt: 'item_sds',
                    lineDraft: {
                        ...createBaseProps().lineDraft,
                        itemNameSnapshot: 'Microscope',
                        itemCategorySnapshot: 'equipment',
                        lineKind: 'equipment',
                        sdsUrl: '',
                        targetLocationId: ''
                    },
                    workspaceModel: {
                        ...createBaseProps().workspaceModel,
                        surfaceMode: 'item',
                        headerReady: true,
                        headerBlockers: [],
                        selectedLine: locationLine,
                        itemTabs: [locationLine],
                        lines: [locationLine]
                    }
                })}
            />
        );

        expect(screen.queryByText(/where is the sds/i)).not.toBeInTheDocument();
        expect(screen.getByText(/where will it be stored/i)).toBeInTheDocument();
    });

    it('does not auto-jump away from the SDS prompt after the SDS value becomes valid', () => {
        const actions = {
            ...createBaseProps().actions,
            setCurrentPrompt: vi.fn()
        };

        render(
            <ReceivingStepPanels
                {...createBaseProps({
                    surfaceMode: 'item',
                    currentPrompt: 'item_sds',
                    isCreatingLine: true,
                    lineDraft: {
                        ...createBaseProps().lineDraft,
                        sdsUrl: 'https://example.com/acetone-sds.pdf'
                    },
                    workspaceModel: {
                        ...createBaseProps().workspaceModel,
                        surfaceMode: 'item',
                        headerReady: true,
                        headerBlockers: [],
                        selectedLine: null,
                        itemTabs: [],
                        lines: []
                    },
                    actions
                })}
            />
        );

        expect(screen.getByTestId('receiving-prompt-item_sds')).toBeInTheDocument();
        expect(screen.getByText(/where is the sds/i)).toBeInTheDocument();
        expect(screen.getByTestId('receiving-primary')).toBeEnabled();
        expect(actions.setCurrentPrompt).not.toHaveBeenCalled();
    });

    it('does not auto-jump away from the storage prompt after a location is selected', () => {
        const actions = {
            ...createBaseProps().actions,
            setCurrentPrompt: vi.fn()
        };

        render(
            <ReceivingStepPanels
                {...createBaseProps({
                    surfaceMode: 'item',
                    currentPrompt: 'item_location',
                    isCreatingLine: true,
                    lineDraft: {
                        ...createBaseProps().lineDraft,
                        sdsUrl: 'https://example.com/acetone-sds.pdf',
                        targetLocationId: 'loc-1'
                    },
                    workspaceModel: {
                        ...createBaseProps().workspaceModel,
                        surfaceMode: 'item',
                        headerReady: true,
                        headerBlockers: [],
                        selectedLine: null,
                        itemTabs: [],
                        lines: []
                    },
                    actions
                })}
            />
        );

        expect(screen.getByTestId('receiving-prompt-item_location')).toBeInTheDocument();
        expect(screen.getByText(/where will it be stored/i)).toBeInTheDocument();
        expect(screen.getByTestId('receiving-primary')).toBeEnabled();
        expect(actions.setCurrentPrompt).not.toHaveBeenCalled();
    });

    it('does not use Enter inside the SDS field as a hidden Next action', () => {
        const actions = {
            ...createBaseProps().actions,
            onSaveLine: vi.fn().mockResolvedValue('line-1'),
            setCurrentPrompt: vi.fn()
        };

        render(
            <ReceivingStepPanels
                {...createBaseProps({
                    surfaceMode: 'item',
                    currentPrompt: 'item_sds',
                    isCreatingLine: true,
                    lineDraft: {
                        ...createBaseProps().lineDraft,
                        sdsUrl: 'https://example.com/acetone-sds.pdf'
                    },
                    workspaceModel: {
                        ...createBaseProps().workspaceModel,
                        surfaceMode: 'item',
                        headerReady: true,
                        headerBlockers: [],
                        selectedLine: null,
                        itemTabs: [],
                        lines: []
                    },
                    actions
                })}
            />
        );

        fireEvent.keyDown(screen.getByLabelText(/sds url/i), { key: 'Enter' });

        expect(screen.getByTestId('receiving-prompt-item_sds')).toBeInTheDocument();
        expect(actions.onSaveLine).not.toHaveBeenCalled();
        expect(actions.setCurrentPrompt).not.toHaveBeenCalled();
    });

    it('does not use Enter inside a number field as a hidden Next action', () => {
        const actions = {
            ...createBaseProps().actions,
            onSaveLine: vi.fn().mockResolvedValue('line-1'),
            setCurrentPrompt: vi.fn()
        };

        render(
            <ReceivingStepPanels
                {...createBaseProps({
                    surfaceMode: 'item',
                    currentPrompt: 'item_package',
                    isCreatingLine: true,
                    lineDraft: {
                        ...createBaseProps().lineDraft,
                        quantityPerUnit: 500
                    },
                    workspaceModel: {
                        ...createBaseProps().workspaceModel,
                        surfaceMode: 'item',
                        headerReady: true,
                        headerBlockers: [],
                        selectedLine: null,
                        itemTabs: [],
                        lines: []
                    },
                    actions
                })}
            />
        );

        fireEvent.keyDown(screen.getByTestId('receiving-quantity'), { key: 'Enter' });

        expect(screen.getByTestId('receiving-prompt-item_package')).toBeInTheDocument();
        expect(actions.onSaveLine).not.toHaveBeenCalled();
        expect(actions.setCurrentPrompt).not.toHaveBeenCalled();
    });

    it('does not use Enter inside received count as a hidden Next action when package contents are complete', () => {
        const actions = {
            ...createBaseProps().actions,
            onSaveLine: vi.fn().mockResolvedValue('line-1'),
            setCurrentPrompt: vi.fn()
        };

        render(
            <ReceivingStepPanels
                {...createBaseProps({
                    surfaceMode: 'item',
                    currentPrompt: 'item_package',
                    isCreatingLine: true,
                    lineDraft: {
                        ...createBaseProps().lineDraft,
                        receivedCount: 1,
                        quantityPerUnit: 500,
                        unit: 'mL'
                    },
                    workspaceModel: {
                        ...createBaseProps().workspaceModel,
                        surfaceMode: 'item',
                        headerReady: true,
                        headerBlockers: [],
                        selectedLine: null,
                        itemTabs: [],
                        lines: []
                    },
                    actions
                })}
            />
        );

        expect(screen.getByTestId('receiving-primary')).toBeEnabled();
        fireEvent.keyDown(screen.getByTestId('receiving-count'), { key: 'Enter' });

        expect(screen.getByTestId('receiving-prompt-item_package')).toBeInTheDocument();
        expect(actions.onSaveLine).not.toHaveBeenCalled();
        expect(actions.setCurrentPrompt).not.toHaveBeenCalled();
    });

    it('still lets Enter advance when focus is not inside a text-entry field', () => {
        const actions = {
            ...createBaseProps().actions,
            onSaveLine: vi.fn().mockResolvedValue('line-1')
        };

        render(
            <ReceivingStepPanels
                {...createBaseProps({
                    surfaceMode: 'item',
                    currentPrompt: 'item_package',
                    isCreatingLine: true,
                    lineDraft: {
                        ...createBaseProps().lineDraft,
                        quantityPerUnit: 500
                    },
                    workspaceModel: {
                        ...createBaseProps().workspaceModel,
                        surfaceMode: 'item',
                        headerReady: true,
                        headerBlockers: [],
                        selectedLine: null,
                        itemTabs: [],
                        lines: []
                    },
                    actions
                })}
            />
        );

        fireEvent.keyDown(document, { key: 'Enter' });

        expect(actions.onSaveLine).toHaveBeenCalled();
    });

    it('shows common unit chips before the free-text fallback', () => {
        render(
            <ReceivingStepPanels
                {...createBaseProps({
                    surfaceMode: 'item',
                    currentPrompt: 'item_package'
                })}
            />
        );

        expect(screen.getAllByText(/^mL$/i)[0]).toBeInTheDocument();
        expect(screen.getByRole('button', { name: /^g$/i })).toBeInTheDocument();
        expect(screen.getByLabelText(/^unit$/i)).toBeInTheDocument();
    });

    it('shows suggested locations and location search instead of a large dropdown', () => {
        const locationLine = createLineModel({
            kindLabel: 'Equipment',
            firstIssue: 'Choose where this item will be stored.',
            attentionReasons: [{ kind: 'location', message: 'Choose where this item will be stored.' }],
            nextRequiredSection: 'requirements'
        });

        render(
            <ReceivingStepPanels
                {...createBaseProps({
                    surfaceMode: 'item',
                    currentPrompt: 'item_location',
                    lineDraft: {
                        ...createBaseProps().lineDraft,
                        itemCategorySnapshot: 'equipment',
                        lineKind: 'equipment',
                        sdsUrl: 'https://example.com/sds.pdf',
                        targetLocationId: ''
                    },
                    workspaceModel: {
                        ...createBaseProps().workspaceModel,
                        surfaceMode: 'item',
                        headerReady: true,
                        headerBlockers: [],
                        selectedLine: locationLine,
                        itemTabs: [locationLine],
                        lines: [locationLine]
                    }
                })}
            />
        );

        expect(screen.getByRole('button', { name: /cold room/i })).toBeInTheDocument();
        expect(screen.getByPlaceholderText(/search storage locations/i)).toBeInTheDocument();
        expect(screen.queryByRole('combobox')).not.toBeInTheDocument();
    });

    it('shows label review only on the dedicated labels prompt', () => {
        const trackedLine = createLineModel({
            nextRequiredSection: 'tracking',
            issueCount: 1,
            firstIssue: 'Inventory labels need to be created for each physical unit.',
            attentionReasons: [{ kind: 'labels', message: 'Inventory labels need to be created for each physical unit.' }]
        });

        render(
            <ReceivingStepPanels
                {...createBaseProps({
                    surfaceMode: 'item',
                    currentPrompt: 'item_labels',
                    shipmentDraft: {
                        supplierId: 'supplier-1',
                        shipmentReference: '',
                        receivedAt: '2026-04-23T09:30',
                        responsibleDepartment: '\u{1F9EA} Chemistry Lab',
                        notes: ''
                    },
                    workspaceModel: {
                        ...createBaseProps().workspaceModel,
                        surfaceMode: 'item',
                        headerReady: true,
                        headerBlockers: [],
                        selectedLine: trackedLine,
                        itemTabs: [trackedLine],
                        lines: [trackedLine]
                    }
                })}
            />
        );

        expect(screen.getByTestId('receiving-prompt-item_labels')).toBeInTheDocument();
        expect(screen.getByTestId('receiving-section-tracking')).toBeInTheDocument();
        expect(screen.queryByText(/what item are you receiving/i)).not.toBeInTheDocument();
        fireEvent.click(screen.getByRole('button', { name: /customize numbering/i }));
        expect(screen.getByTestId('receiving-numbering-details')).toBeInTheDocument();
    });

    it('offers a dedicated item-added checkpoint after a successful save', () => {
        const onStartNewLine = vi.fn();
        const onOpenReview = vi.fn();

        render(
            <ReceivingStepPanels
                {...createBaseProps({
                    surfaceMode: 'checkpoint',
                    currentPrompt: 'item_added',
                    shipmentDraft: {
                        supplierId: 'supplier-1',
                        shipmentReference: '',
                        receivedAt: '2026-04-23T09:30',
                        responsibleDepartment: '\u{1F9EA} Chemistry Lab',
                        notes: ''
                    },
                    workspaceModel: {
                        ...createBaseProps().workspaceModel,
                        surfaceMode: 'item',
                        headerReady: true,
                        headerBlockers: []
                    },
                    actions: {
                        onStartNewLine,
                        onOpenReview
                    }
                })}
            />
        );

        expect(screen.getByTestId('receiving-item-added-surface')).toBeInTheDocument();
        expect(screen.getByRole('button', { name: /add next item/i })).toBeInTheDocument();
        expect(screen.getByRole('button', { name: /review shipment/i })).toBeInTheDocument();

        fireEvent.click(screen.getByRole('button', { name: /review shipment/i }));
        expect(onOpenReview).toHaveBeenCalled();

        fireEvent.click(screen.getByRole('button', { name: /add next item/i }));
        expect(onStartNewLine).toHaveBeenCalled();
    });

    it('renders review and finalize as separate screens', () => {
        const onSelectLine = vi.fn();
        const onStartNewLine = vi.fn();
        const onOpenFinalize = vi.fn();

        const { rerender } = render(
            <ReceivingStepPanels
                {...createBaseProps({
                    surfaceMode: 'review',
                    currentPrompt: 'review_shipment',
                    shipmentDraft: {
                        supplierId: 'supplier-1',
                        shipmentReference: '',
                        receivedAt: '2026-04-23T09:30',
                        responsibleDepartment: '\u{1F9EA} Chemistry Lab',
                        notes: ''
                    },
                    workspaceModel: {
                        ...createBaseProps().workspaceModel,
                        surfaceMode: 'review',
                        headerReady: true,
                        headerBlockers: [],
                        finalizeSummary: {
                            readyCount: 2,
                            attentionCount: 0,
                            quarantinedCount: 0,
                            blockers: []
                        }
                    },
                    actions: {
                        onSelectLine,
                        onStartNewLine,
                        onOpenFinalize
                    }
                })}
            />
        );

        expect(screen.getByTestId('receiving-review-surface')).toBeInTheDocument();
        expect(screen.getByRole('button', { name: /finish shipment/i })).toBeInTheDocument();
        expect(screen.getAllByRole('button', { name: /add next item/i })).toHaveLength(1);
        fireEvent.click(screen.getByRole('button', { name: /add next item/i }));
        expect(onStartNewLine).toHaveBeenCalled();
        fireEvent.click(screen.getByRole('button', { name: /finish shipment/i }));
        expect(onOpenFinalize).toHaveBeenCalled();
        fireEvent.click(screen.getAllByRole('button', { name: /edit/i })[0]);
        expect(onSelectLine).toHaveBeenCalled();

        rerender(
            <ReceivingStepPanels
                {...createBaseProps({
                    surfaceMode: 'finalize',
                    currentPrompt: 'finalize_receive',
                    shipmentDraft: {
                        supplierId: 'supplier-1',
                        shipmentReference: '',
                        receivedAt: '2026-04-23T09:30',
                        responsibleDepartment: '\u{1F9EA} Chemistry Lab',
                        notes: ''
                    },
                    workspaceModel: {
                        ...createBaseProps().workspaceModel,
                        surfaceMode: 'finalize',
                        headerReady: true,
                        headerBlockers: [],
                        canFinalize: false
                    }
                })}
            />
        );

        expect(screen.getByTestId('receiving-finalize-surface')).toBeInTheDocument();
        expect(screen.getByRole('button', { name: /receive and print/i })).toBeInTheDocument();
        expect(screen.queryByTestId('receiving-review-surface')).not.toBeInTheDocument();
    });

    it('keeps the active bay shell generic and centered on the current shipment', () => {
        render(
            <ReceivingActiveBay
                successMessage=""
                errorMessage=""
                activeShipment={{
                    id: 'shipment-1',
                    status: 'draft',
                    supplier: { name: 'Merck' }
                }}
                shipmentStatusTone="border-gray-200 bg-gray-100 text-gray-700"
                isCompletedShipment={false}
                isMutating={false}
                handleReprint={vi.fn()}
                activeShipmentLoading={false}
                onExitSession={vi.fn()}
                stepPanelProps={createBaseProps()}
            />
        );

        expect(screen.getByTestId('receiving-active-header')).toHaveTextContent(/^Receiving/);
        expect(screen.getByTestId('receiving-active-header')).toHaveTextContent(/Merck/);
        expect(screen.getByRole('button', { name: /back to shipments/i })).toBeInTheDocument();
        expect(screen.queryByText(/vendors in this intake/i)).not.toBeInTheDocument();
    });
});
