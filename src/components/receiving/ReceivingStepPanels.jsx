import { cloneElement, isValidElement, useEffect, useId, useMemo, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import {
    ArrowLeft,
    ArrowRight,
    Beaker,
    Box,
    Building2,
    CalendarClock,
    CheckCircle2,
    ClipboardCheck,
    FlaskConical,
    MapPin,
    Package,
    Plus,
    Printer,
    Scale,
    Search,
    ShieldCheck,
    Tag,
    Truck,
    Wrench
} from 'lucide-react';
import {
    buildLineAttentionReasons,
    buildReceivingWizardState,
    RECEIVING_ITEM_ADDED_PROMPT
} from '../../lib/receiving/receivingWorkspaceModel';
import {
    buildUnitDrafts,
    formatDateToken,
    lineRequiresTrackedPieces
} from '../../lib/receiving/shipmentWorkbook';
import {
    deriveLineKind,
    getReceivingUnitSuggestions,
    inferTemporaryItemCategory
} from '../../lib/receiving/itemCategories';

const PACKAGE_OPTIONS = [
    { value: 'bottle', label: 'Bottle', Icon: FlaskConical },
    { value: 'box', label: 'Box', Icon: Box },
    { value: 'instrument', label: 'Instrument', Icon: Wrench },
    { value: 'other', label: 'Other', Icon: Package }
];

const CATEGORY_OPTIONS = [
    { value: 'reagent', label: 'Chemical', Icon: FlaskConical },
    { value: 'equipment', label: 'Equipment', Icon: Wrench },
    { value: 'glassware', label: 'Glassware', Icon: Beaker },
    { value: 'disposable', label: 'Disposable', Icon: Package }
];

const PRINT_STATUS_OPTIONS = [
    { value: 'verified', label: 'Ready to print', Icon: CheckCircle2 },
    { value: 'draft', label: 'Draft label', Icon: Tag },
    { value: 'missing', label: 'Not ready to print', Icon: Printer }
];

const TYPEFORM_INPUT_CLASS = 'input h-14 rounded-[18px] border-slate-200 bg-white px-5 text-lg text-slate-950 shadow-[0_1px_0_rgba(15,23,42,0.03)] transition-colors placeholder:text-slate-400 focus:border-slate-950 focus:ring-4 focus:ring-slate-100 disabled:bg-slate-50 disabled:text-slate-400';
const TYPEFORM_SEARCH_INPUT_CLASS = `${TYPEFORM_INPUT_CLASS} !pl-11`;
const TYPEFORM_PRIMARY_BUTTON_CLASS = 'inline-flex min-h-12 items-center justify-center rounded-[14px] bg-indigo-600 px-6 py-3 text-base font-semibold text-white transition-colors hover:bg-indigo-700 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-indigo-100 disabled:cursor-not-allowed disabled:bg-slate-200 disabled:text-slate-500';
const TYPEFORM_SECONDARY_BUTTON_CLASS = 'inline-flex min-h-12 items-center justify-center rounded-[14px] border border-slate-200 bg-white px-5 py-3 text-base font-semibold text-slate-700 transition-colors hover:border-slate-300 hover:bg-slate-50 hover:text-slate-950 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-slate-100 disabled:cursor-not-allowed disabled:text-slate-400';
const TYPEFORM_TEXT_BUTTON_CLASS = 'inline-flex min-h-10 items-center rounded-[12px] px-1 text-sm font-semibold text-slate-500 transition-colors hover:text-slate-950 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-slate-100';
const typeformChoiceClass = (selected) => `flex w-full items-center justify-between gap-4 rounded-[20px] border px-5 py-4 text-left transition-colors focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-slate-100 disabled:cursor-not-allowed disabled:opacity-60 ${
    selected
        ? 'border-slate-950 bg-slate-950 text-white'
        : 'border-slate-200 bg-white text-slate-700 hover:border-slate-300 hover:bg-slate-50 hover:text-slate-950'
}`;

const DEPARTMENT_OPTIONS = [
    {
        value: '\u{1F9EA} Chemistry Lab',
        Icon: FlaskConical,
        label: 'Chemistry Lab',
        description: 'Chemicals, reagents, and wet lab stock'
    },
    {
        value: '\u269B\uFE0F Physics Lab',
        Icon: Wrench,
        label: 'Physics Lab',
        description: 'Instruments, sensors, and apparatus'
    },
    {
        value: '\u{1F9EC} Biology Lab',
        Icon: Beaker,
        label: 'Biology Lab',
        description: 'Bio materials and classroom specimens'
    },
    {
        value: '\u{1F52C} General Science Lab',
        Icon: ClipboardCheck,
        label: 'General Science Lab',
        description: 'Shared classroom science supplies'
    },
    {
        value: '\u{1F6E0}\uFE0F Prep Room',
        Icon: Wrench,
        label: 'Prep Room',
        description: 'Teacher prep and temporary handling'
    },
    {
        value: '\u{1F4E6} Shared Storage',
        Icon: Package,
        label: 'Shared Storage',
        description: 'Central stock and common storage'
    }
];

const hasValue = (value) => Boolean(String(value || '').trim());
const formatDateTimeLabel = (value) => (hasValue(value) ? String(value).replace('T', ' ') : 'Not set');

const toCategoryOptionValue = (value) => (deriveLineKind(value) === 'chemical' ? 'reagent' : deriveLineKind(value));

const PROMPT_SHORT_LABELS = {
    setup_vendor: 'Vendor',
    setup_received_at: 'Arrival time',
    setup_department: 'Owner',
    item_identity: 'Item identity',
    item_package: 'Package contents',
    item_sds: 'SDS',
    item_location: 'Storage',
    item_print: 'Print status',
    item_labels: 'Labels',
    item_added: 'Item saved',
    review_shipment: 'Review shipment',
    finalize_receive: 'Commit receipt'
};

const PROMPT_ICONS = {
    setup_vendor: Truck,
    setup_received_at: CalendarClock,
    setup_department: Building2,
    item_identity: ClipboardCheck,
    item_package: Package,
    item_sds: ShieldCheck,
    item_location: MapPin,
    item_print: Printer,
    item_labels: Tag,
    item_added: CheckCircle2,
    review_shipment: ClipboardCheck,
    finalize_receive: CheckCircle2
};

const getPromptShortLabel = (promptId) => PROMPT_SHORT_LABELS[promptId] || 'Next step';
const getPromptIcon = (promptId) => PROMPT_ICONS[promptId] || ClipboardCheck;

const getStageLabel = (flowMode, promptId) => {
    if (flowMode === 'setup') return 'Shipment setup';
    if (flowMode === 'checkpoint') return 'Item saved';
    if (flowMode === 'review') return 'Shipment review';
    if (flowMode === 'finalize') return 'Final commit';
    if (promptId === 'item_sds' || promptId === 'item_location' || promptId === 'item_print') return 'Safety and storage';
    if (promptId === 'item_labels') return 'Labels';
    return 'Item details';
};

const Field = ({ label, hint, children, className = '' }) => {
    const generatedId = useId();
    const canAssociateLabel = isValidElement(children)
        && typeof children.type === 'string'
        && ['input', 'select', 'textarea'].includes(children.type);
    const controlId = canAssociateLabel ? children.props.id || generatedId : undefined;
    const renderedChildren = canAssociateLabel ? cloneElement(children, { id: controlId }) : children;

    return (
        <div className={`block ${className}`}>
            <div className="mb-3 flex items-center justify-between gap-3">
                {canAssociateLabel ? (
                    <label htmlFor={controlId} className="text-[11px] font-bold uppercase tracking-[0.18em] text-slate-400">
                        {label}
                    </label>
                ) : (
                    <span className="text-[11px] font-bold uppercase tracking-[0.18em] text-slate-400">{label}</span>
                )}
                {hint ? <span className="text-sm text-slate-500">{hint}</span> : null}
            </div>
            {renderedChildren}
        </div>
    );
};

const StickyFooter = ({ children }) => (
    <div className="mt-12" data-testid="receiving-sticky-footer">
        <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
            {children}
        </div>
    </div>
);

const FieldSupport = ({ children, tone = 'default' }) => (
    <div className={`mt-2 text-sm ${tone === 'warning' ? 'text-amber-700' : 'text-slate-500'}`}>
        {children}
    </div>
);

const StatusPill = ({ tone = 'muted', children }) => {
    const toneClass = {
        success: 'bg-emerald-50 text-emerald-700',
        warning: 'bg-amber-50 text-amber-700',
        info: 'bg-sky-50 text-sky-700',
        muted: 'bg-slate-100 text-slate-600'
    };

    return (
        <span className={`inline-flex items-center rounded-full px-3 py-1 text-xs font-semibold ${toneClass[tone] || toneClass.muted}`}>
            {children}
        </span>
    );
};

const Pictogram = ({ Icon, active = false, muted = false, className = '' }) => (
    <span
        className={`inline-flex size-10 shrink-0 items-center justify-center rounded-full ${
            active
                ? 'bg-white/15 text-white'
                : muted
                    ? 'bg-slate-100 text-slate-400'
                    : 'bg-slate-100 text-slate-600'
        } ${className}`}
        aria-hidden="true"
    >
        <Icon size={18} strokeWidth={2.2} />
    </span>
);

const DisclosureButton = ({ label, open, onClick, testId }) => (
    <button
        type="button"
        className={TYPEFORM_TEXT_BUTTON_CLASS}
        onClick={onClick}
        aria-expanded={open}
        data-testid={testId}
    >
        <span>{label}</span>
        <span className="text-slate-400">{open ? 'Hide' : 'Show'}</span>
    </button>
);

const SearchResults = ({ items, onSelect }) => (
    <div className="space-y-3" data-testid="receiving-item-results">
        {items.map((item) => (
            <button
                key={item.id}
                type="button"
                className="group flex w-full items-center justify-between rounded-[20px] border border-slate-200 bg-white px-5 py-4 text-left transition-colors hover:border-slate-300 hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-slate-100"
                onClick={() => onSelect(item)}
            >
                <div className="flex min-w-0 items-center gap-4">
                    <Pictogram Icon={deriveLineKind(item.category) === 'chemical' ? FlaskConical : deriveLineKind(item.category) === 'equipment' ? Wrench : deriveLineKind(item.category) === 'glassware' ? Beaker : Package} />
                    <div className="min-w-0">
                        <div className="truncate text-lg font-semibold text-slate-950">{item.name}</div>
                        <div className="truncate text-sm text-slate-500">{item.category} | {item.unit || 'unit'}</div>
                    </div>
                </div>
                <span className="text-sm font-semibold text-slate-400 group-hover:text-slate-700">Use</span>
            </button>
        ))}
    </div>
);

const OptionPills = ({ options, value, onChange, disabled = false, gridClassName = 'grid max-w-2xl gap-3' }) => (
    <div className={gridClassName}>
        {options.map((option) => {
            const selected = value === option.value;
            const Icon = option.Icon || Tag;

            return (
                <button
                    key={option.value}
                    type="button"
                    className={`flex min-h-14 items-center gap-4 rounded-[20px] border px-5 py-4 text-left text-lg font-semibold transition-colors focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-slate-100 disabled:cursor-not-allowed disabled:opacity-60 ${
                        selected
                            ? 'border-slate-950 bg-slate-950 text-white'
                            : 'border-slate-200 bg-white text-slate-700 hover:border-slate-300 hover:bg-slate-50 hover:text-slate-950'
                    }`}
                    onClick={() => onChange(option.value)}
                    disabled={disabled}
                >
                    <Pictogram Icon={Icon} active={selected} />
                    <span>{option.label}</span>
                </button>
            );
        })}
    </div>
);

const PackageContentsGroup = ({ title, icon: Icon, children }) => (
    <div className="space-y-4">
        <div className="flex items-center gap-3 text-sm font-bold uppercase tracking-[0.18em] text-slate-400">
            <Pictogram Icon={Icon} muted className="size-8" />
            <span>{title}</span>
        </div>
        {children}
    </div>
);

const DepartmentChips = ({ value, onChange, disabled }) => (
    <div className="grid max-w-3xl gap-3 md:grid-cols-2" data-testid="receiving-department-chips">
        {DEPARTMENT_OPTIONS.map((department) => (
            <button
                key={department.value}
                type="button"
                onClick={() => onChange(department.value)}
                disabled={disabled}
                className={`rounded-[20px] border px-5 py-5 text-left transition-colors focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-slate-100 disabled:cursor-not-allowed disabled:opacity-60 ${
                    value === department.value
                        ? 'border-slate-950 bg-slate-950 text-white'
                        : 'border-slate-200 bg-white text-slate-700 hover:border-slate-300 hover:bg-slate-50'
                }`}
            >
                <div className="flex items-start gap-4">
                    <Pictogram Icon={department.Icon} active={value === department.value} />
                    <div>
                        <div className="text-lg font-semibold">{department.label}</div>
                        <div className={`mt-1 text-sm ${value === department.value ? 'text-white/80' : 'text-slate-500'}`}>
                            {department.description}
                        </div>
                    </div>
                </div>
            </button>
        ))}
    </div>
);

const UnitChip = ({ active, index, onClick }) => (
    <button
        type="button"
        className={`rounded-full px-3 py-1.5 text-sm transition-colors ${
            active
                ? 'bg-slate-950 text-white'
                : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
        }`}
        onClick={onClick}
    >
        Label {index + 1}
    </button>
);

const UnitEditor = ({
    unit,
    unitIndex,
    unitCount,
    locations,
    setUnitDrafts,
    disabled
}) => {
    const [advancedOpen, setAdvancedOpen] = useState(false);

    if (!unit) return null;

    return (
        <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="text-sm font-semibold text-slate-950">
                    Reviewing label {unitIndex + 1} of {unitCount}
                </div>
                <DisclosureButton
                    label="Advanced options"
                    open={advancedOpen}
                    onClick={() => setAdvancedOpen((current) => !current)}
                    testId="receiving-unit-advanced-toggle"
                />
            </div>

            <div className="grid gap-4 md:grid-cols-2">
                <Field label="Label code">
                    <input
                        className={TYPEFORM_INPUT_CLASS}
                        value={unit.proposedInternalId || ''}
                        onChange={(event) => setUnitDrafts((current) => current.map((entry, entryIndex) => (
                            entryIndex === unitIndex ? { ...entry, proposedInternalId: event.target.value } : entry
                        )))}
                        disabled={disabled}
                    />
                </Field>

                <Field label="Supplier lot / serial" hint="Optional">
                    <input
                        className={TYPEFORM_INPUT_CLASS}
                        value={unit.serialNumber || ''}
                        onChange={(event) => setUnitDrafts((current) => current.map((entry, entryIndex) => (
                            entryIndex === unitIndex ? { ...entry, serialNumber: event.target.value } : entry
                        )))}
                        disabled={disabled}
                    />
                </Field>
            </div>

            {advancedOpen ? (
                <div className="grid gap-4 md:grid-cols-2" data-testid="receiving-unit-advanced">
                    <Field label="Print status">
                        <select
                            className={TYPEFORM_INPUT_CLASS}
                            value={unit.labelState || 'verified'}
                            onChange={(event) => setUnitDrafts((current) => current.map((entry, entryIndex) => (
                                entryIndex === unitIndex ? { ...entry, labelState: event.target.value } : entry
                            )))}
                            disabled={disabled}
                        >
                            {PRINT_STATUS_OPTIONS.map((option) => (
                                <option key={option.value} value={option.value}>{option.label}</option>
                            ))}
                        </select>
                    </Field>

                    <Field label="Storage override" hint="Optional">
                        <select
                            className={TYPEFORM_INPUT_CLASS}
                            value={unit.targetLocationId || ''}
                            onChange={(event) => setUnitDrafts((current) => current.map((entry, entryIndex) => (
                                entryIndex === unitIndex ? { ...entry, targetLocationId: event.target.value } : entry
                            )))}
                            disabled={disabled}
                        >
                            <option value="">Use the item storage location</option>
                            {locations.map((location) => (
                                <option key={location.id} value={location.id}>{location.name}</option>
                            ))}
                        </select>
                    </Field>
                </div>
            ) : null}
        </div>
    );
};

const packageSummary = (line) => {
    const count = Math.max(0, Number(line?.receivedCount || 0));
    const packageType = line?.packageType || 'bottle';

    if (packageType === 'other' && hasValue(line?.packageTypeOther)) {
        return `${count} ${String(line.packageTypeOther).trim()}`;
    }

    const label = {
        bottle: count === 1 ? 'bottle' : 'bottles',
        box: count === 1 ? 'box' : 'boxes',
        instrument: count === 1 ? 'instrument' : 'instruments',
        other: count === 1 ? 'unit' : 'units'
    }[packageType] || (count === 1 ? 'unit' : 'units');

    return `${count} ${label}`;
};

const buildSectionIssueCounts = (reasons = [], needsTrackedPieces = false) => {
    const counts = {
        identity: 0,
        requirements: 0,
        tracking: 0
    };

    reasons.forEach((reason) => {
        if (reason.kind === 'labels' || reason.kind === 'label_ids' || reason.kind === 'label_location' || reason.kind === 'label_print') {
            counts.tracking += 1;
            return;
        }
        if (reason.kind === 'quarantine' || reason.kind === 'sds' || reason.kind === 'location' || reason.kind === 'print') {
            counts.requirements += 1;
            return;
        }
        counts.identity += 1;
    });

    if (!needsTrackedPieces) {
        counts.tracking = 0;
    }

    return counts;
};

const getNextRequiredSection = ({ captureReady, sectionIssueCounts, needsTrackedPieces, acceptanceStatus }) => {
    if (String(acceptanceStatus || 'accepted') === 'quarantined') {
        return null;
    }

    if (!captureReady || sectionIssueCounts.identity > 0) {
        return 'identity';
    }

    if (sectionIssueCounts.requirements > 0) {
        return 'requirements';
    }

    if (needsTrackedPieces && sectionIssueCounts.tracking > 0) {
        return 'tracking';
    }

    return null;
};

const buildDraftLineModel = ({ previewLine, reasons }) => {
    const kind = deriveLineKind(previewLine.lineKind || previewLine.itemCategorySnapshot);
    const needsTrackedPieces = lineRequiresTrackedPieces(previewLine);
    const sectionIssueCounts = buildSectionIssueCounts(reasons, needsTrackedPieces);
    const captureReady = Boolean(
        (previewLine.itemId || hasValue(previewLine.itemNameSnapshot) || hasValue(previewLine.draftItemPayload?.name))
        && hasValue(previewLine.packageType)
        && (previewLine.packageType !== 'other' || hasValue(previewLine.packageTypeOther))
        && Number(previewLine.receivedCount || 0) > 0
        && Number(previewLine.quantityPerUnit || 0) > 0
        && hasValue(previewLine.unit)
    );
    const nextRequiredSection = getNextRequiredSection({
        captureReady,
        sectionIssueCounts,
        needsTrackedPieces,
        acceptanceStatus: previewLine.acceptanceStatus
    });
    const ready = !nextRequiredSection && String(previewLine.acceptanceStatus || 'accepted') !== 'quarantined';
    const receivedCount = Math.max(0, Number(previewLine.receivedCount || 0));
    const unitCount = Array.isArray(previewLine.units) ? previewLine.units.length : 0;
    let trackingSummary = null;

    if (needsTrackedPieces) {
        if (unitCount === 0) {
            trackingSummary = `${receivedCount || 0} label${receivedCount === 1 ? '' : 's'} pending`;
        } else if (sectionIssueCounts.tracking > 0) {
            trackingSummary = `${unitCount}/${receivedCount} label${receivedCount === 1 ? '' : 's'} need review`;
        } else {
            trackingSummary = `${receivedCount} label${receivedCount === 1 ? '' : 's'} ready`;
        }
    }

    return {
        id: previewLine.id || '__draft_line__',
        displayName: previewLine.itemNameSnapshot || previewLine.draftItemPayload?.name || 'New item',
        kindLabel: String(kind || 'chemical').replace(/\b\w/g, (character) => character.toUpperCase()),
        packageSummary: packageSummary(previewLine),
        quantitySummary: Number(previewLine.quantityPerUnit || 0) > 0
            ? `${previewLine.quantityPerUnit} ${previewLine.unit || 'units'} each`
            : 'Amount not set',
        needsTrackedPieces,
        trackingSummary,
        issueCount: reasons.length,
        firstIssue: reasons[0]?.message || null,
        attentionReasons: reasons,
        nextRequiredSection,
        isReady: ready
    };
};

const defaultInternalPrefixFromLine = (line = {}) => {
    const seed = String(
        line.itemNameSnapshot
        || line.draftItemPayload?.name
        || line.itemCategorySnapshot
        || line.lineKind
        || 'REC'
    )
        .replace(/[^A-Za-z0-9]/g, '')
        .slice(0, 3)
        .toUpperCase();

    return `${seed || 'REC'}-${formatDateToken()}`;
};

const buildPromptPreviewLine = ({ previewLine, internalPrefix, internalStart, unitDrafts }) => {
    const nextLine = {
        ...previewLine,
        units: Array.isArray(unitDrafts) ? unitDrafts : []
    };

    if (!lineRequiresTrackedPieces(nextLine)) {
        nextLine.units = [];
        return nextLine;
    }

    nextLine.units = buildUnitDrafts({
        prefix: internalPrefix || defaultInternalPrefixFromLine(nextLine),
        start: internalStart || 1,
        count: Math.max(1, Number(nextLine.receivedCount || 1)),
        existingUnits: unitDrafts,
        defaultLocationId: nextLine.targetLocationId || '',
        defaultLabelState: nextLine.labelState || 'verified'
    });

    return nextLine;
};

const parseProgress = (label = '') => {
    const match = String(label).match(/(\d+)\s+of\s+(\d+)/i);
    if (!match) return 0;
    const current = Number(match[1]);
    const total = Number(match[2]);
    return total > 0 ? Math.min(100, Math.max(0, (current / total) * 100)) : 0;
};

const TEXT_ENTRY_INPUT_TYPES = new Set([
    '',
    'date',
    'datetime-local',
    'email',
    'month',
    'number',
    'password',
    'search',
    'tel',
    'text',
    'time',
    'url',
    'week'
]);

const isTextEntryTarget = (target) => {
    const tagName = String(target?.tagName || '').toLowerCase();
    if (tagName === 'textarea') return true;
    if (tagName !== 'input') return false;
    return TEXT_ENTRY_INPUT_TYPES.has(String(target?.type || '').toLowerCase());
};

const PromptFrame = ({
    progressLabel,
    stageLabel,
    stageIcon: StageIcon = ClipboardCheck,
    nextLabel,
    nextIcon: NextIcon = ArrowRight,
    contextLabel,
    title,
    detail,
    children,
    backLabel = 'Back',
    onBack,
    primaryLabel,
    onPrimary,
    primaryDisabled = false,
    footerNote = '',
    testId
}) => {
    const progressPercent = parseProgress(progressLabel);
    const shouldReduceMotion = useReducedMotion();

    useEffect(() => {
        const handleKeyDown = (event) => {
            if (event.defaultPrevented || event.isComposing) return;

            const target = event.target;
            const tagName = String(target?.tagName || '').toLowerCase();
            const inputType = String(target?.type || '').toLowerCase();
            const isTextEntry = isTextEntryTarget(target);
            const isButton = tagName === 'button' || inputType === 'button' || inputType === 'submit';
            const isSelect = tagName === 'select';
            const isContentEditable = Boolean(target?.isContentEditable);

            if (event.key === 'Enter' && !primaryDisabled && onPrimary && !isTextEntry && !isButton && !isSelect && !isContentEditable) {
                event.preventDefault();
                onPrimary();
            }

            if (event.key === 'Escape' && onBack) {
                event.preventDefault();
                onBack();
            }
        };

        document.addEventListener('keydown', handleKeyDown);
        return () => document.removeEventListener('keydown', handleKeyDown);
    }, [onBack, onPrimary, primaryDisabled]);

    const handleFrameKeyDownCapture = (event) => {
        if (event.key !== 'Enter' || event.defaultPrevented || event.isComposing) return;
        if (!isTextEntryTarget(event.target)) return;

        event.preventDefault();
        event.stopPropagation();
    };

    return (
        <section
            key={testId}
            className="mx-auto flex min-h-[620px] w-full max-w-5xl flex-col justify-center px-1 py-8 md:min-h-[calc(100vh-220px)] md:px-4 md:py-12"
            data-testid={testId}
            onKeyDownCapture={handleFrameKeyDownCapture}
        >
            <div className="mb-10 max-w-3xl space-y-6 md:mb-14">
                <div className="space-y-4">
                    <div className="flex items-center gap-4">
                        <div className="h-1 flex-1 overflow-hidden rounded-full bg-slate-100">
                            <div
                                className="h-full rounded-full bg-slate-950 transition-all duration-500 ease-out"
                                style={{ width: `${progressPercent || 8}%` }}
                            />
                        </div>
                        <div className="shrink-0 text-[10px] font-bold uppercase tracking-[0.24em] text-slate-400">{progressLabel}</div>
                    </div>
                    <div className="flex flex-wrap items-center gap-x-3 gap-y-2 text-[11px] font-bold uppercase tracking-[0.18em] text-slate-400">
                        {stageLabel ? (
                            <span className="inline-flex items-center gap-2">
                                <StageIcon size={14} strokeWidth={2.4} aria-hidden="true" />
                                Now <span className="text-slate-700">{stageLabel}</span>
                            </span>
                        ) : null}
                        {nextLabel ? (
                            <span className="inline-flex items-center gap-2 text-slate-300">
                                <NextIcon size={14} strokeWidth={2.4} aria-hidden="true" />
                                Next <span className="text-slate-500">{nextLabel}</span>
                            </span>
                        ) : null}
                    </div>
                    {contextLabel ? <div className="text-lg text-slate-500">{contextLabel}</div> : null}
                </div>
                <h2 className="max-w-4xl text-[clamp(2.55rem,6vw,5.25rem)] font-black leading-[0.98] tracking-normal text-slate-950">{title}</h2>
                {detail ? <p className="max-w-2xl text-lg leading-8 text-slate-600">{detail}</p> : null}
            </div>

            <AnimatePresence mode="wait" initial={false}>
                <motion.div
                    key={`${testId}-body`}
                    className="max-w-3xl space-y-7"
                    initial={shouldReduceMotion ? false : { opacity: 0 }}
                    animate={{ opacity: 1 }}
                    exit={shouldReduceMotion ? { opacity: 1 } : { opacity: 0 }}
                    transition={{ duration: shouldReduceMotion ? 0 : 0.18, ease: [0.22, 1, 0.36, 1] }}
                >
                    {children}
                </motion.div>
            </AnimatePresence>

            <StickyFooter>
                <div className="max-w-md text-sm text-slate-500">{footerNote}</div>
                <div className="flex flex-wrap gap-3">
                    {onBack ? (
                        <button type="button" className={`${TYPEFORM_SECONDARY_BUTTON_CLASS} gap-2`} onClick={onBack}>
                            <ArrowLeft size={17} aria-hidden="true" />
                            {backLabel}
                        </button>
                    ) : null}
                    <button type="button" className={`${TYPEFORM_PRIMARY_BUTTON_CLASS} gap-2`} onClick={onPrimary} disabled={primaryDisabled} data-testid="receiving-primary">
                        {primaryLabel}
                        <ArrowRight size={17} aria-hidden="true" />
                    </button>
                </div>
            </StickyFooter>
        </section>
    );
};

const getPromptFromLineModel = (lineModel) => {
    if (lineModel?.nextRequiredSection === 'tracking') return 'item_labels';
    if (lineModel?.nextRequiredSection === 'requirements') {
        const requirementReason = (lineModel.attentionReasons || []).find((reason) => (
            reason.kind === 'sds' || reason.kind === 'location' || reason.kind === 'print'
        ));

        if (requirementReason?.kind === 'location') return 'item_location';
        if (requirementReason?.kind === 'print') return 'item_print';
        return 'item_sds';
    }
    return 'item_identity';
};

export const ReceivingStepPanels = ({
    surfaceMode,
    currentPrompt,
    workspaceModel,
    shipmentDraft,
    lineDraft,
    inlineItemDraft,
    unitDrafts,
    isInlineCreate,
    isMutating,
    isCompletedShipment,
    isCreatingLine = false,
    itemSearchTerm,
    internalPrefix,
    internalStart,
    resources,
    actions,
    refs
}) => {
    const [showReference, setShowReference] = useState(hasValue(shipmentDraft.shipmentReference));
    const [numberingOpen, setNumberingOpen] = useState(false);
    const [activeUnitIndex, setActiveUnitIndex] = useState(0);
    const [supplierSearch, setSupplierSearch] = useState('');
    const [supplierEntryMode, setSupplierEntryMode] = useState('pick');
    const [newSupplierName, setNewSupplierName] = useState('');
    const [itemIdentityMode, setItemIdentityMode] = useState('search');
    const [locationSearch, setLocationSearch] = useState('');

    const itemsById = useMemo(
        () => (resources.items || []).reduce((acc, item) => {
            acc[item.id] = item;
            return acc;
        }, {}),
        [resources.items]
    );

    const locationsById = useMemo(
        () => (resources.locations || []).reduce((acc, location) => {
            acc[location.id] = location;
            return acc;
        }, {}),
        [resources.locations]
    );

    const suppliersById = useMemo(
        () => (resources.suppliers || []).reduce((acc, supplier) => {
            acc[supplier.id] = supplier;
            return acc;
        }, {}),
        [resources.suppliers]
    );
    const filteredSuppliers = useMemo(() => {
        const term = String(supplierSearch || '').trim().toLowerCase();
        const suppliers = resources.suppliers || [];
        if (!term) return suppliers.slice(0, 8);
        return suppliers.filter((supplier) => String(supplier.name || '').toLowerCase().includes(term)).slice(0, 8);
    }, [resources.suppliers, supplierSearch]);
    const quickSuppliers = useMemo(() => {
        const curatedNames = ['Fisher Scientific', 'Merck', 'Sigma-Aldrich', 'VWR'];
        const supplierMap = new Map((resources.suppliers || []).map((supplier) => [String(supplier.name || '').toLowerCase(), supplier]));
        return curatedNames
            .map((name) => supplierMap.get(name.toLowerCase()))
            .filter(Boolean);
    }, [resources.suppliers]);

    const previewLine = useMemo(() => ({
        ...lineDraft,
        itemNameSnapshot: isInlineCreate ? inlineItemDraft.name : lineDraft.itemNameSnapshot,
        itemCategorySnapshot: isInlineCreate ? inlineItemDraft.category : lineDraft.itemCategorySnapshot,
        lineKind: isInlineCreate ? deriveLineKind(inlineItemDraft.category) : deriveLineKind(lineDraft.lineKind || lineDraft.itemCategorySnapshot),
        draftItemPayload: isInlineCreate
            ? {
                name: inlineItemDraft.name,
                category: String(inlineItemDraft.category || 'reagent').toLowerCase(),
                unit: inlineItemDraft.unit || lineDraft.unit || null,
                hazard_groups: [],
                ghs: [],
                sds_url: inlineItemDraft.sdsUrl || null,
                location_id: lineDraft.targetLocationId || null
            }
            : lineDraft.draftItemPayload || {},
        units: unitDrafts
    }), [inlineItemDraft, isInlineCreate, lineDraft, unitDrafts]);

    const draftReasons = useMemo(
        () => buildLineAttentionReasons({
            line: previewLine,
            item: previewLine.itemId ? itemsById[previewLine.itemId] : null,
            itemsById,
            locationsById
        }).reasons,
        [itemsById, locationsById, previewLine]
    );

    const selectedLineModel = useMemo(
        () => workspaceModel.lines.find((line) => line.id === workspaceModel.selectedLine?.id) || workspaceModel.selectedLine || null,
        [workspaceModel.lines, workspaceModel.selectedLine]
    );

    const activeLineModel = isCreatingLine || !selectedLineModel
        ? buildDraftLineModel({ previewLine, reasons: draftReasons })
        : selectedLineModel;
    const supplierName = resources.activeShipment?.supplier?.name
        || suppliersById[shipmentDraft.supplierId]?.name
        || '';
    const selectedCatalogItem = lineDraft.itemId ? itemsById[lineDraft.itemId] : null;
    const unitSuggestions = useMemo(
        () => getReceivingUnitSuggestions(lineDraft, inlineItemDraft),
        [inlineItemDraft, lineDraft]
    );
    const recentLocationIds = useMemo(() => {
        const recent = [];
        (workspaceModel.itemTabs || []).forEach((line) => {
            if (hasValue(line.targetLocationId)) {
                recent.push(line.targetLocationId);
            }
        });
        if (hasValue(lineDraft.targetLocationId)) {
            recent.unshift(lineDraft.targetLocationId);
        }
        return Array.from(new Set(recent.filter(Boolean)));
    }, [lineDraft.targetLocationId, workspaceModel.itemTabs]);
    const suggestedLocations = useMemo(() => {
        const byId = new Map((resources.locations || []).map((location) => [location.id, location]));
        return recentLocationIds
            .map((locationId) => byId.get(locationId))
            .filter(Boolean)
            .slice(0, 4);
    }, [recentLocationIds, resources.locations]);
    const searchableLocations = useMemo(() => {
        const term = String(locationSearch || '').trim().toLowerCase();
        const locations = resources.locations || [];
        if (!term) return locations.slice(0, 8);
        return locations.filter((location) => String(location.name || '').toLowerCase().includes(term)).slice(0, 8);
    }, [locationSearch, resources.locations]);
    const flowMode = surfaceMode === 'checkpoint'
        ? 'checkpoint'
        : surfaceMode === 'review'
            ? 'review'
            : surfaceMode === 'finalize'
                ? 'finalize'
                : surfaceMode;

    const wizardState = useMemo(
        () => buildReceivingWizardState({
            flowMode,
            currentPrompt,
            shipment: shipmentDraft,
            supplierName,
            workspaceModel,
            activeLineModel,
            previewLine,
            isCreatingLine
        }),
        [activeLineModel, currentPrompt, flowMode, isCreatingLine, previewLine, shipmentDraft, supplierName, workspaceModel]
    );

    useEffect(() => {
        setActiveUnitIndex((current) => Math.min(current, Math.max(0, unitDrafts.length - 1)));
    }, [unitDrafts.length]);

    useEffect(() => {
        if (isInlineCreate) {
            setItemIdentityMode('temporary');
        }
    }, [isInlineCreate]);

    const activeUnit = unitDrafts[activeUnitIndex] || null;
    const progressLabel = flowMode === 'item'
        ? `Step ${wizardState.promptIndex + 1} of ${wizardState.promptCount}`
        : flowMode === 'setup'
            ? `Step ${wizardState.promptIndex + 1} of ${wizardState.promptCount}`
            : flowMode === 'checkpoint'
                ? 'Item added'
                : flowMode === 'review'
                    ? 'Review'
                    : 'Finish';

    const resolveItemPrimaryLabel = () => {
        if (wizardState.nextPrompt) return 'Next';
        return 'Review shipment';
    };

    const handleBack = () => {
        if (flowMode === 'setup') {
            if (wizardState.previousPrompt) {
                actions.setCurrentPrompt(wizardState.previousPrompt);
            }
            return;
        }

        if (flowMode === 'item') {
            if (wizardState.previousPrompt) {
                actions.setCurrentPrompt(wizardState.previousPrompt);
                return;
            }

            if ((workspaceModel.itemTabs || []).length > 0 && !isCreatingLine) {
                actions.onOpenReview();
                return;
            }

            actions.onEditShipment();
            return;
        }

        if (flowMode === 'checkpoint') {
            if (activeLineModel?.id) {
                actions.onSelectLine(activeLineModel.id, 'identity', 'item_identity');
            }
            return;
        }

        if (flowMode === 'review') {
            const targetLine = workspaceModel.selectedLine || workspaceModel.itemTabs[workspaceModel.itemTabs.length - 1] || null;

            if (targetLine?.id) {
                actions.onSelectLine(targetLine.id, targetLine.nextRequiredSection || 'identity', getPromptFromLineModel(targetLine));
                return;
            }

            actions.onEditShipment();
            return;
        }

        actions.onOpenReview();
    };

    const handleNext = async () => {
        if (flowMode === 'setup') {
            if (wizardState.nextPrompt) {
                actions.setCurrentPrompt(wizardState.nextPrompt);
                return;
            }

            await actions.onContinueFromSetup();
            actions.setCurrentPrompt('item_identity');
            return;
        }

        if (flowMode === 'item') {
            const savedLineId = await actions.onSaveLine({ silent: true });

            if (!savedLineId) {
                return;
            }

            const navigationPreviewLine = buildPromptPreviewLine({
                previewLine,
                internalPrefix,
                internalStart,
                unitDrafts
            });
            const navigationReasons = buildLineAttentionReasons({
                line: navigationPreviewLine,
                item: navigationPreviewLine.itemId ? itemsById[navigationPreviewLine.itemId] : null,
                itemsById,
                locationsById
            }).reasons;
            const navigationLineModel = buildDraftLineModel({
                previewLine: navigationPreviewLine,
                reasons: navigationReasons
            });
            const navigationState = buildReceivingWizardState({
                flowMode: 'item',
                currentPrompt: wizardState.currentPrompt,
                shipment: shipmentDraft,
                supplierName,
                workspaceModel,
                activeLineModel: navigationLineModel,
                previewLine: navigationPreviewLine,
                isCreatingLine: false
            });

              if (navigationState.nextPrompt) {
                  actions.onSelectLine(savedLineId || selectedLineModel?.id, navigationLineModel.nextRequiredSection || 'identity', navigationState.nextPrompt);
                  return;
              }

              if (isCreatingLine) {
                  actions.onOpenCheckpoint(savedLineId);
                  return;
              }

              actions.onOpenReview();
              return;
          }

          if (flowMode === 'checkpoint') {
              actions.onStartNewLine();
              return;
          }

          if (flowMode === 'review') {
              if (wizardState.currentPrompt === RECEIVING_ITEM_ADDED_PROMPT) {
                  actions.onStartNewLine();
                  return;
              }

              if ((workspaceModel.itemTabs || []).length === 0) {
                  actions.onStartNewLine();
                  return;
              }

            if ((workspaceModel.finalizeSummary?.blockers || []).length > 0) {
                const targetLine = workspaceModel.attentionLines?.[0];

                if (targetLine?.id) {
                    actions.onSelectLine(targetLine.id, targetLine.nextRequiredSection || 'identity', getPromptFromLineModel(targetLine));
                }
                return;
            }

            actions.onOpenFinalize();
            return;
        }

        actions.onCommitShipment();
    };

    const renderItemIdentityBody = () => (
        <div className="space-y-6">
            {selectedCatalogItem && !isInlineCreate && !hasValue(itemSearchTerm) ? (
                <div className="space-y-3">
                    <div className="rounded-[18px] bg-emerald-50 px-4 py-4">
                        <div className="font-semibold text-emerald-900">{selectedCatalogItem.name}</div>
                        <div className="mt-1 text-sm text-emerald-700">Catalog item selected.</div>
                    </div>
                    <button
                        type="button"
                        className={TYPEFORM_SECONDARY_BUTTON_CLASS}
                        onClick={() => {
                            actions.setLineDraft((current) => ({
                                ...current,
                                itemId: null,
                                itemNameSnapshot: '',
                                itemCategorySnapshot: '',
                                lineKind: ''
                            }));
                            actions.setItemSearchTerm('');
                            setItemIdentityMode('search');
                        }}
                        disabled={isMutating || isCompletedShipment}
                    >
                        Change item
                    </button>
                </div>
            ) : null}

            {(!selectedCatalogItem || hasValue(itemSearchTerm) || isInlineCreate) && itemIdentityMode === 'search' ? (
                <div className="space-y-3">
                    <Field label="Item search">
                        <div className="relative">
                            <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                            <input
                                ref={refs.itemSearchRef}
                                className={TYPEFORM_SEARCH_INPUT_CLASS}
                                value={itemSearchTerm}
                                onChange={(event) => actions.setItemSearchTerm(event.target.value)}
                                placeholder="Search catalog item"
                                disabled={isMutating || isCompletedShipment}
                            />
                        </div>
                    </Field>
                    {hasValue(itemSearchTerm) && (resources.filteredItems || []).length > 0 ? (
                        <SearchResults
                            items={resources.filteredItems}
                            onSelect={(item) => {
                                actions.selectExistingItem(item);
                                actions.setItemSearchTerm(item.name || '');
                            }}
                        />
                    ) : null}
                    {hasValue(itemSearchTerm) ? (
                        <button
                            type="button"
                            className={TYPEFORM_SECONDARY_BUTTON_CLASS}
                            onClick={() => {
                                const inferredCategory = inferTemporaryItemCategory(itemSearchTerm);
                                setItemIdentityMode('temporary');
                                actions.setIsInlineCreate(true);
                                actions.setInlineItemDraft((current) => ({
                                    ...current,
                                    name: itemSearchTerm,
                                    category: inferredCategory
                                }));
                                actions.setLineDraft((current) => ({
                                    ...current,
                                    itemId: null,
                                    itemNameSnapshot: itemSearchTerm,
                                    itemCategorySnapshot: inferredCategory,
                                    lineKind: deriveLineKind(inferredCategory)
                                }));
                            }}
                            disabled={isMutating || isCompletedShipment}
                        >
                            Create temporary item
                        </button>
                    ) : null}
                </div>
            ) : null}

            {itemIdentityMode === 'temporary' ? (
                <div className="space-y-4">
                    <button
                        type="button"
                        className={TYPEFORM_TEXT_BUTTON_CLASS}
                        onClick={() => {
                            actions.setIsInlineCreate(false);
                            setItemIdentityMode('search');
                        }}
                    >
                        Back to catalog search
                    </button>
                    <div className="rounded-[18px] bg-slate-50 px-4 py-4">
                        <div className="font-semibold text-slate-950">
                            Temporary item: {inlineItemDraft.name || itemSearchTerm || 'Unnamed item'}
                        </div>
                        <div className="mt-1 text-sm text-slate-500">
                            Use this only when the catalog does not have the item yet.
                        </div>
                    </div>
                    <Field label="Item category">
                        <OptionPills
                            options={CATEGORY_OPTIONS}
                            value={toCategoryOptionValue(inlineItemDraft.category || lineDraft.itemCategorySnapshot || 'reagent')}
                            onChange={(value) => {
                                actions.setIsInlineCreate(true);
                                actions.setInlineItemDraft((current) => ({
                                    ...current,
                                    category: value,
                                    name: current.name || itemSearchTerm
                                }));
                                actions.setLineDraft((current) => ({
                                    ...current,
                                    itemId: null,
                                    itemCategorySnapshot: value,
                                    lineKind: deriveLineKind(value),
                                    itemNameSnapshot: current.itemNameSnapshot || itemSearchTerm
                                }));
                            }}
                            disabled={isMutating || isCompletedShipment}
                        />
                    </Field>
                    <FieldSupport>
                        Chemicals need SDS before receipt. Equipment, glassware, and disposables do not.
                    </FieldSupport>
                </div>
            ) : null}
        </div>
    );

    const renderPromptBody = () => {
        switch (wizardState.currentPrompt) {
            case 'setup_vendor':
                return (
                    <div className="space-y-5">
                        <Field label="Vendor">
                            <div className="space-y-4">
                                {supplierEntryMode === 'pick' ? (
                                    <>
                                        {shipmentDraft.supplierId && supplierName ? (
                                            <div className="rounded-[20px] border border-emerald-200 bg-emerald-50 px-5 py-4 text-lg font-semibold text-emerald-900">
                                                {supplierName}
                                            </div>
                                        ) : null}

                                        {quickSuppliers.length > 0 ? (
                                            <div className="grid max-w-2xl gap-3">
                                                {quickSuppliers.map((supplier) => (
                                                    <button
                                                        key={supplier.id}
                                                        type="button"
                                                        className={typeformChoiceClass(shipmentDraft.supplierId === supplier.id)}
                                                        onClick={() => {
                                                            actions.setShipmentDraft((current) => ({ ...current, supplierId: supplier.id }));
                                                            setSupplierSearch('');
                                                        }}
                                                        disabled={isMutating || isCompletedShipment}
                                                    >
                                                        <span className="flex min-w-0 items-center gap-4">
                                                            <Pictogram Icon={Truck} active={shipmentDraft.supplierId === supplier.id} />
                                                            <span className="truncate text-lg font-semibold">{supplier.name}</span>
                                                        </span>
                                                        <span className={shipmentDraft.supplierId === supplier.id ? 'text-sm font-semibold text-white/70' : 'text-sm font-semibold text-slate-400'}>
                                                            Select
                                                        </span>
                                                    </button>
                                                ))}
                                            </div>
                                        ) : null}

                                        <div className="flex flex-wrap gap-3">
                                            <button
                                                type="button"
                                                className={`${TYPEFORM_SECONDARY_BUTTON_CLASS} gap-2`}
                                                onClick={() => setSupplierEntryMode('search')}
                                                disabled={isMutating || isCompletedShipment}
                                            >
                                                <Search size={17} aria-hidden="true" />
                                                Search vendors
                                            </button>
                                            <button
                                                type="button"
                                                className={`${TYPEFORM_SECONDARY_BUTTON_CLASS} gap-2`}
                                                onClick={() => setSupplierEntryMode('new')}
                                                disabled={isMutating || isCompletedShipment}
                                            >
                                                <Plus size={17} aria-hidden="true" />
                                                + New vendor
                                            </button>
                                        </div>
                                    </>
                                ) : null}

                                {supplierEntryMode === 'search' ? (
                                    <div className="space-y-3">
                                        <button
                                            type="button"
                                            className={TYPEFORM_TEXT_BUTTON_CLASS}
                                            onClick={() => setSupplierEntryMode('pick')}
                                        >
                                            Back to vendor choices
                                        </button>
                                        <div className="relative">
                                            <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                                            <input
                                                ref={refs.supplierFieldRef}
                                                className={TYPEFORM_SEARCH_INPUT_CLASS}
                                                value={supplierSearch}
                                                onChange={(event) => setSupplierSearch(event.target.value)}
                                                placeholder="Search vendors"
                                                disabled={isMutating || isCompletedShipment}
                                            />
                                        </div>

                                        {filteredSuppliers.length > 0 ? (
                                            <div className="space-y-3">
                                                {filteredSuppliers.map((supplier) => (
                                                    <button
                                                        key={supplier.id}
                                                        type="button"
                                                        className={typeformChoiceClass(shipmentDraft.supplierId === supplier.id)}
                                                        onClick={() => {
                                                            actions.setShipmentDraft((current) => ({ ...current, supplierId: supplier.id }));
                                                            setSupplierEntryMode('pick');
                                                            setSupplierSearch('');
                                                        }}
                                                        disabled={isMutating || isCompletedShipment}
                                                    >
                                                        <span className="flex min-w-0 items-center gap-4">
                                                            <Pictogram Icon={Truck} active={shipmentDraft.supplierId === supplier.id} />
                                                            <span className="truncate text-lg font-semibold">{supplier.name}</span>
                                                        </span>
                                                        <span className={shipmentDraft.supplierId === supplier.id ? 'text-white/70' : 'text-slate-400'}>
                                                            Use
                                                        </span>
                                                    </button>
                                                ))}
                                            </div>
                                        ) : null}
                                    </div>
                                ) : null}

                                {supplierEntryMode === 'new' ? (
                                    <div className="space-y-3">
                                        <button
                                            type="button"
                                            className={TYPEFORM_TEXT_BUTTON_CLASS}
                                            onClick={() => setSupplierEntryMode('pick')}
                                        >
                                            Back to vendor choices
                                        </button>
                                        <div className="flex flex-col gap-3 md:flex-row md:items-center">
                                            <input
                                                className={TYPEFORM_INPUT_CLASS}
                                                value={newSupplierName}
                                                onChange={(event) => setNewSupplierName(event.target.value)}
                                                placeholder="Add vendor name for now"
                                                disabled={isMutating || isCompletedShipment}
                                            />
                                            <button
                                                type="button"
                                                className={TYPEFORM_PRIMARY_BUTTON_CLASS}
                                                onClick={async () => {
                                                    const supplier = await actions.onCreateSupplier(newSupplierName);
                                                    if (supplier?.id) {
                                                        actions.setShipmentDraft((current) => ({ ...current, supplierId: supplier.id }));
                                                        setSupplierSearch('');
                                                        setNewSupplierName('');
                                                        setSupplierEntryMode('pick');
                                                    }
                                                }}
                                                disabled={!hasValue(newSupplierName) || isMutating || isCompletedShipment}
                                            >
                                                Save vendor
                                            </button>
                                        </div>
                                    </div>
                                ) : null}
                            </div>
                        </Field>
                        <FieldSupport>
                            Choose the vendor named on the box, packing slip, or invoice.
                        </FieldSupport>
                    </div>
                );
            case 'setup_received_at':
                return (
                    <div className="space-y-4">
                        <Field label="Received at">
                            <input
                                ref={refs.receivedAtFieldRef}
                                type="datetime-local"
                                className={TYPEFORM_INPUT_CLASS}
                                value={shipmentDraft.receivedAt}
                                onChange={(event) => actions.setShipmentDraft((current) => ({ ...current, receivedAt: event.target.value }))}
                                disabled={isMutating || isCompletedShipment}
                            />
                        </Field>
                    </div>
                );
            case 'setup_department':
                return (
                    <Field label="Department">
                        <DepartmentChips
                            value={shipmentDraft.responsibleDepartment}
                            onChange={(nextDepartment) => actions.setShipmentDraft((current) => ({ ...current, responsibleDepartment: nextDepartment }))}
                            disabled={isMutating || isCompletedShipment}
                        />
                    </Field>
                );
            case 'setup_reference':
                return (
                    <div className="space-y-4">
                        <Field label="Vendor note / PO" hint="Optional">
                            <div className="space-y-3">
                                <DisclosureButton
                                    label="Add optional reference"
                                    open={showReference}
                                    onClick={() => setShowReference((current) => !current)}
                                    testId="receiving-reference-toggle"
                                />
                                {showReference ? (
                                    <div>
                                        <input
                                            ref={refs.referenceFieldRef}
                                            className={TYPEFORM_INPUT_CLASS}
                                            value={shipmentDraft.shipmentReference}
                                            onChange={(event) => actions.setShipmentDraft((current) => ({ ...current, shipmentReference: event.target.value }))}
                                            disabled={isMutating || isCompletedShipment}
                                            placeholder="PO, packing slip, or invoice reference"
                                        />
                                        <FieldSupport>
                                            Use this only if it will help match paperwork later.
                                        </FieldSupport>
                                    </div>
                                ) : null}
                            </div>
                        </Field>
                    </div>
                );
            case 'item_identity':
                return renderItemIdentityBody();
            case 'item_package':
                return (
                    <div className="space-y-8">
                        <PackageContentsGroup title="Package type" icon={Package}>
                            <Field label="How it is packaged">
                                <OptionPills
                                    options={PACKAGE_OPTIONS}
                                    value={lineDraft.packageType || 'bottle'}
                                    onChange={(value) => actions.setLineDraft((current) => ({ ...current, packageType: value }))}
                                    disabled={isMutating || isCompletedShipment}
                                    gridClassName="grid max-w-2xl gap-3 md:grid-cols-2"
                                />
                            </Field>
                            {(lineDraft.packageType || 'bottle') === 'other' ? (
                                <Field label="Custom package label">
                                    <input
                                        className={TYPEFORM_INPUT_CLASS}
                                        value={lineDraft.packageTypeOther || ''}
                                        onChange={(event) => actions.setLineDraft((current) => ({ ...current, packageTypeOther: event.target.value }))}
                                        disabled={isMutating || isCompletedShipment}
                                    />
                                </Field>
                            ) : null}
                        </PackageContentsGroup>

                        <PackageContentsGroup title="Physical units" icon={Tag}>
                            <Field label="How many units arrived">
                                <input
                                    className={TYPEFORM_INPUT_CLASS}
                                    type="number"
                                    min="1"
                                    value={lineDraft.receivedCount ?? ''}
                                    onChange={(event) => actions.setLineDraft((current) => ({
                                        ...current,
                                        receivedCount: event.target.value === '' ? '' : Number(event.target.value)
                                    }))}
                                    disabled={isMutating || isCompletedShipment}
                                    data-testid="receiving-count"
                                />
                            </Field>
                        </PackageContentsGroup>

                        <PackageContentsGroup title="Amount per unit" icon={Scale}>
                            <div className="grid gap-4 md:grid-cols-[minmax(0,1fr)_minmax(220px,0.75fr)]">
                                <Field label="How much is in each unit">
                                    <input
                                        className={TYPEFORM_INPUT_CLASS}
                                        type="number"
                                        min="0"
                                        step="any"
                                        value={lineDraft.quantityPerUnit ?? ''}
                                        onChange={(event) => actions.setLineDraft((current) => ({
                                            ...current,
                                            quantityPerUnit: event.target.value === '' ? '' : Number(event.target.value)
                                        }))}
                                        disabled={isMutating || isCompletedShipment}
                                        data-testid="receiving-quantity"
                                    />
                                </Field>
                                <Field label="Unit">
                                    <input
                                        className={TYPEFORM_INPUT_CLASS}
                                        value={lineDraft.unit || ''}
                                        onChange={(event) => {
                                            actions.setLineDraft((current) => ({ ...current, unit: event.target.value }));
                                            if (isInlineCreate) {
                                                actions.setInlineItemDraft((current) => ({ ...current, unit: event.target.value }));
                                            }
                                        }}
                                        disabled={isMutating || isCompletedShipment}
                                    />
                                </Field>
                            </div>
                            <Field label="Common units">
                                <OptionPills
                                    options={unitSuggestions.map((value) => ({ value, label: value, Icon: Scale }))}
                                    value={unitSuggestions.includes(lineDraft.unit) ? lineDraft.unit : ''}
                                    onChange={(value) => {
                                        actions.setLineDraft((current) => ({ ...current, unit: value }));
                                        if (isInlineCreate) {
                                            actions.setInlineItemDraft((current) => ({ ...current, unit: value }));
                                        }
                                    }}
                                    disabled={isMutating || isCompletedShipment}
                                    gridClassName="grid max-w-2xl gap-3 sm:grid-cols-2 md:grid-cols-4"
                                />
                            </Field>
                        </PackageContentsGroup>
                    </div>
                );
            case 'item_lot':
                return (
                    <div className="space-y-4">
                        <Field label="Supplier lot / serial" hint="Optional">
                            <input
                                className={TYPEFORM_INPUT_CLASS}
                                value={lineDraft.supplierLotNumber || ''}
                                onChange={(event) => actions.setLineDraft((current) => ({ ...current, supplierLotNumber: event.target.value }))}
                                disabled={isMutating || isCompletedShipment}
                            />
                        </Field>
                        <FieldSupport>
                            Leave this blank if the shipment does not provide a lot or serial.
                        </FieldSupport>
                    </div>
                );
            case 'item_sds':
                return (
                    <div className="space-y-4">
                        <Field label="SDS URL">
                            <input
                                ref={refs.sdsFieldRef}
                                className={TYPEFORM_INPUT_CLASS}
                                value={lineDraft.sdsUrl || ''}
                                onChange={(event) => {
                                    actions.setLineDraft((current) => ({ ...current, sdsUrl: event.target.value }));
                                    if (isInlineCreate) {
                                        actions.setInlineItemDraft((current) => ({ ...current, sdsUrl: event.target.value }));
                                    }
                                }}
                                disabled={isMutating || isCompletedShipment}
                                data-testid="receiving-sds-url"
                            />
                        </Field>
                        <div className="rounded-[18px] bg-amber-50 px-4 py-4 text-sm text-amber-900">
                            This chemical needs a valid SDS before it can move forward.
                        </div>
                        <button
                            type="button"
                            className={TYPEFORM_SECONDARY_BUTTON_CLASS}
                            onClick={() => actions.setLineDraft((current) => ({
                                ...current,
                                acceptanceStatus: 'quarantined',
                                targetLocationId: ''
                            }))}
                            disabled={isMutating || isCompletedShipment}
                        >
                            Quarantine this item
                        </button>
                    </div>
                );
            case 'item_location':
                return (
                    <div className="space-y-4">
                        {suggestedLocations.length > 0 ? (
                            <Field label="Suggested locations">
                                <div className="grid max-w-2xl gap-3">
                                    {suggestedLocations.map((location) => (
                                        <button
                                            key={location.id}
                                            type="button"
                                            className={typeformChoiceClass(lineDraft.targetLocationId === location.id)}
                                            onClick={() => actions.setLineDraft((current) => ({ ...current, targetLocationId: location.id }))}
                                            disabled={isMutating || isCompletedShipment}
                                        >
                                            <span className="flex min-w-0 items-center gap-4">
                                                <Pictogram Icon={MapPin} active={lineDraft.targetLocationId === location.id} />
                                                <span className="truncate text-lg font-semibold">{location.name}</span>
                                            </span>
                                            <span className={lineDraft.targetLocationId === location.id ? 'text-sm font-semibold text-white/70' : 'text-sm font-semibold text-slate-400'}>
                                                Use
                                            </span>
                                        </button>
                                    ))}
                                </div>
                            </Field>
                        ) : null}
                        <Field label="Search all locations">
                            <div className="space-y-3">
                                <div className="relative">
                                    <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                                    <input
                                        ref={refs.locationFieldRef}
                                        className={TYPEFORM_SEARCH_INPUT_CLASS}
                                        value={locationSearch}
                                        onChange={(event) => setLocationSearch(event.target.value)}
                                        placeholder="Search storage locations"
                                        disabled={isMutating || isCompletedShipment}
                                    />
                                </div>
                                <div className="space-y-3">
                                    {searchableLocations.map((location) => (
                                        <button
                                            key={location.id}
                                            type="button"
                                            className={typeformChoiceClass(lineDraft.targetLocationId === location.id)}
                                            onClick={() => actions.setLineDraft((current) => ({ ...current, targetLocationId: location.id }))}
                                            disabled={isMutating || isCompletedShipment}
                                        >
                                            <span className="flex min-w-0 items-center gap-4">
                                                <Pictogram Icon={MapPin} active={lineDraft.targetLocationId === location.id} />
                                                <span className="truncate text-lg font-semibold">{location.name}</span>
                                            </span>
                                            <span className={lineDraft.targetLocationId === location.id ? 'text-white/70' : 'text-slate-400'}>
                                                Use
                                            </span>
                                        </button>
                                    ))}
                                </div>
                            </div>
                        </Field>
                    </div>
                );
            case 'item_print':
                return (
                    <Field label="Print status">
                        <OptionPills
                            options={PRINT_STATUS_OPTIONS}
                            value={lineDraft.labelState || 'verified'}
                            onChange={(value) => actions.setLineDraft((current) => ({ ...current, labelState: value }))}
                            disabled={isMutating || isCompletedShipment}
                        />
                    </Field>
                );
            case 'item_labels':
                return (
                    <div className="space-y-6" data-testid="receiving-section-tracking">
                        <div className="rounded-[18px] bg-slate-50 px-4 py-4 text-sm text-slate-600" data-testid="receiving-tracking-summary">
                            {activeLineModel?.trackingSummary || 'Labels are ready to review.'}
                        </div>

                        <div className="flex flex-wrap items-center justify-between gap-3">
                            <div className="text-sm text-slate-600">
                                Review labels only if the summary says they still need attention.
                            </div>
                            <DisclosureButton
                                label="Customize numbering"
                                open={numberingOpen}
                                onClick={() => setNumberingOpen((current) => !current)}
                                testId="receiving-numbering-toggle"
                            />
                        </div>

                        {numberingOpen ? (
                            <div className="grid gap-4 md:grid-cols-[minmax(0,1fr)_200px_auto]" data-testid="receiving-numbering-details">
                                <Field label="Label code prefix">
                                    <input
                                        className={TYPEFORM_INPUT_CLASS}
                                        value={internalPrefix}
                                        onChange={(event) => actions.setInternalPrefix(event.target.value)}
                                        disabled={isMutating || isCompletedShipment}
                                    />
                                </Field>

                                <Field label="Start numbering at">
                                    <input
                                        className={TYPEFORM_INPUT_CLASS}
                                        type="number"
                                        min="1"
                                        value={internalStart}
                                        onChange={(event) => actions.setInternalStart(Number(event.target.value || 0))}
                                        disabled={isMutating || isCompletedShipment}
                                    />
                                </Field>

                                <div className="flex items-end">
                                    <button
                                        type="button"
                                        className={TYPEFORM_SECONDARY_BUTTON_CLASS}
                                        onClick={actions.onGenerateUnits}
                                        disabled={isMutating || isCompletedShipment}
                                    >
                                        {unitDrafts.length > 0 ? 'Regenerate labels' : 'Generate labels'}
                                    </button>
                                </div>
                            </div>
                        ) : null}

                        {unitDrafts.length > 0 ? (
                            <div className="space-y-4">
                                <div className="flex flex-wrap gap-2">
                                    {unitDrafts.map((unit, index) => (
                                        <UnitChip
                                            key={unit.id || unit.proposedInternalId || `unit-${index + 1}`}
                                            active={index === activeUnitIndex}
                                            index={index}
                                            onClick={() => setActiveUnitIndex(index)}
                                        />
                                    ))}
                                </div>
                                <UnitEditor
                                    unit={activeUnit}
                                    unitIndex={activeUnitIndex}
                                    unitCount={unitDrafts.length}
                                    locations={resources.locations || []}
                                    setUnitDrafts={actions.setUnitDrafts}
                                    disabled={isMutating || isCompletedShipment}
                                />
                            </div>
                        ) : (
                            <div className="rounded-[18px] border border-dashed border-slate-300 px-4 py-4 text-sm text-slate-500">
                                Generate labels when this item is ready for tracking review.
                            </div>
                        )}
                    </div>
                );
            case RECEIVING_ITEM_ADDED_PROMPT:
                return (
                    <div className="space-y-5" data-testid="receiving-item-added-surface">
                        <div className="rounded-[18px] bg-emerald-50 px-4 py-4 text-sm text-emerald-900">
                            <div className="font-semibold text-emerald-950">{activeLineModel?.displayName || 'Item added'}</div>
                            <div className="mt-1">This item is saved in the shipment.</div>
                        </div>
                        <div className="rounded-[18px] bg-slate-50 px-4 py-4 text-sm text-slate-600">
                            <div><span className="font-semibold text-slate-950">Package</span> {activeLineModel?.packageSummary || 'Not set'}</div>
                            <div className="mt-1"><span className="font-semibold text-slate-950">Amount</span> {activeLineModel?.quantitySummary || 'Not set'}</div>
                            {activeLineModel?.trackingSummary ? (
                                <div className="mt-1"><span className="font-semibold text-slate-950">Labels</span> {activeLineModel.trackingSummary}</div>
                            ) : null}
                        </div>
                    </div>
                );
            case 'review_shipment':
                return (
                    <div className="space-y-5" data-testid="receiving-review-surface">
                        <div className="rounded-[18px] bg-slate-50 px-4 py-4 text-sm text-slate-600">
                            <div><span className="font-semibold text-slate-950">Vendor</span> {supplierName || 'Not set'}</div>
                            <div className="mt-1"><span className="font-semibold text-slate-950">Received</span> {formatDateTimeLabel(shipmentDraft.receivedAt)}</div>
                            <div className="mt-1"><span className="font-semibold text-slate-950">Department</span> {shipmentDraft.responsibleDepartment || 'Not set'}</div>
                            <div className="mt-3 flex flex-wrap gap-2">
                                <StatusPill tone={workspaceModel.counts?.attention > 0 ? 'warning' : 'success'}>
                                    {workspaceModel.counts?.attention || 0} need attention
                                </StatusPill>
                                <StatusPill>{workspaceModel.counts?.ready || 0} ready</StatusPill>
                                <StatusPill tone={workspaceModel.counts?.quarantined > 0 ? 'info' : 'muted'}>
                                    {workspaceModel.counts?.quarantined || 0} quarantined
                                </StatusPill>
                            </div>
                        </div>

                        <div className="space-y-3">
                            <DisclosureButton
                                label="Vendor note / PO"
                                open={showReference}
                                onClick={() => setShowReference((current) => !current)}
                                testId="receiving-reference-toggle"
                            />
                            {showReference ? (
                                <input
                                    ref={refs.referenceFieldRef}
                                    className={TYPEFORM_INPUT_CLASS}
                                    value={shipmentDraft.shipmentReference}
                                    onChange={(event) => actions.setShipmentDraft((current) => ({ ...current, shipmentReference: event.target.value }))}
                                    disabled={isMutating || isCompletedShipment}
                                    placeholder="PO, packing slip, or invoice reference"
                                />
                            ) : null}
                        </div>

                        {(workspaceModel.itemTabs || []).length === 0 ? (
                            <div className="rounded-[18px] bg-slate-50 px-4 py-4 text-sm text-slate-600">
                                No items have been added to this shipment yet.
                            </div>
                        ) : (
                            <div className="space-y-3">
                                {workspaceModel.itemTabs.map((line) => (
                                    <div key={line.id} className="flex flex-col gap-3 rounded-[18px] border border-slate-200 px-4 py-4 md:flex-row md:items-center md:justify-between">
                                        <div className="min-w-0">
                                            <div className="font-semibold text-slate-950">{line.displayName}</div>
                                            <div className="mt-1 text-sm text-slate-500">
                                                {line.packageSummary} | {line.quantitySummary}
                                            </div>
                                            {line.firstIssue ? (
                                                <div className="mt-2 text-sm text-amber-700">{line.firstIssue}</div>
                                            ) : null}
                                        </div>
                                        <div className="flex shrink-0 items-center gap-3">
                                            <StatusPill tone={line.displayTone}>{line.displayStatus}</StatusPill>
                                            <button
                                                type="button"
                                                className={TYPEFORM_SECONDARY_BUTTON_CLASS}
                                                onClick={() => actions.onSelectLine(line.id, line.nextRequiredSection || 'identity', getPromptFromLineModel(line))}
                                            >
                                                Edit
                                            </button>
                                        </div>
                                    </div>
                                ))}
                            </div>
                        )}

                        {(workspaceModel.finalizeSummary?.blockers || []).length > 0 ? (
                            <div className="rounded-[18px] bg-amber-50 px-4 py-4 text-sm text-amber-900">
                                {workspaceModel.finalizeSummary.blockers[0].message}
                            </div>
                        ) : null}
                    </div>
                );
            case 'finalize_receive':
                return (
                    <div className="space-y-5" data-testid="receiving-finalize-surface">
                        <div className="rounded-[18px] bg-slate-50 px-4 py-4 text-sm text-slate-600">
                            <div><span className="font-semibold text-slate-950">Vendor</span> {supplierName || 'Not set'}</div>
                            <div className="mt-1"><span className="font-semibold text-slate-950">Received</span> {formatDateTimeLabel(shipmentDraft.receivedAt)}</div>
                            <div className="mt-1"><span className="font-semibold text-slate-950">Department</span> {shipmentDraft.responsibleDepartment || 'Not set'}</div>
                        </div>

                        {(workspaceModel.finalizeSummary?.blockers || []).length > 0 ? (
                            <div className="space-y-3" data-testid="receiving-finalize-blockers">
                                {workspaceModel.finalizeSummary.blockers.map((blocker) => (
                                    <div key={blocker.id} className="flex flex-col gap-3 rounded-[18px] bg-amber-50 px-4 py-4 text-sm text-amber-900 md:flex-row md:items-center md:justify-between">
                                        <div>{blocker.message}</div>
                                        <button
                                            type="button"
                                            className={TYPEFORM_SECONDARY_BUTTON_CLASS}
                                            onClick={() => {
                                                if (blocker.target?.surfaceMode === 'setup') {
                                                    actions.onEditShipment();
                                                    actions.setCurrentPrompt('setup_vendor');
                                                    return;
                                                }

                                                if (blocker.target?.lineId) {
                                                    const blockerLine = workspaceModel.itemTabs.find((line) => line.id === blocker.target.lineId);
                                                    actions.onSelectLine(
                                                        blocker.target.lineId,
                                                        blocker.target.focusedSection || 'identity',
                                                        getPromptFromLineModel(blockerLine)
                                                    );
                                                }
                                            }}
                                        >
                                            Open needed step
                                        </button>
                                    </div>
                                ))}
                            </div>
                        ) : (
                            <div className="rounded-[18px] bg-emerald-50 px-4 py-4 text-sm text-emerald-900">
                                Everything is ready. Receive this shipment and print the labels.
                            </div>
                        )}
                    </div>
                );
            default:
                return null;
        }
    };

    const primaryLabel = flowMode === 'setup'
        ? (wizardState.nextPrompt ? 'Next' : 'Continue to items')
        : flowMode === 'item'
            ? resolveItemPrimaryLabel()
            : flowMode === 'checkpoint'
                ? 'Add next item'
            : flowMode === 'review'
                ? ((workspaceModel.itemTabs || []).length === 0 ? 'Add first item' : (workspaceModel.finalizeSummary?.blockers || []).length > 0 ? 'Fix next issue' : 'Finish shipment')
                : 'Receive and print';
    const primaryDisabled = isMutating
        || isCompletedShipment
        || !wizardState.canAdvance
        || (flowMode === 'finalize' && !workspaceModel.canFinalize);
    const stageLabel = getStageLabel(flowMode, wizardState.currentPrompt);
    const StageIcon = getPromptIcon(wizardState.currentPrompt);
    const nextLabel = wizardState.nextPrompt
        ? getPromptShortLabel(wizardState.nextPrompt)
        : flowMode === 'setup'
            ? 'First item'
            : flowMode === 'item'
                ? (isCreatingLine ? 'Item saved' : 'Review shipment')
                : flowMode === 'checkpoint'
                    ? 'Next item'
                    : flowMode === 'review'
                        ? ((workspaceModel.finalizeSummary?.blockers || []).length > 0 ? 'Fix next issue' : 'Final commit')
                        : null;
    const NextIcon = wizardState.nextPrompt
        ? getPromptIcon(wizardState.nextPrompt)
        : flowMode === 'setup'
            ? ClipboardCheck
            : flowMode === 'item'
                ? (isCreatingLine ? CheckCircle2 : ClipboardCheck)
                : flowMode === 'checkpoint'
                    ? ClipboardCheck
                    : flowMode === 'review'
                        ? ((workspaceModel.finalizeSummary?.blockers || []).length > 0 ? ClipboardCheck : CheckCircle2)
                        : ArrowRight;
    const footerNote = !wizardState.canAdvance
        ? 'Answer this question to continue. Your selection is not committed until you press Next.'
        : nextLabel
            ? `Next: ${nextLabel}. Press ${primaryLabel} when ready.`
            : 'This is the final confirmation before the shipment is committed.';

    return (
        <PromptFrame
            progressLabel={progressLabel}
            stageLabel={stageLabel}
            stageIcon={StageIcon}
            nextLabel={nextLabel}
            nextIcon={NextIcon}
            contextLabel={wizardState.promptContext}
            title={wizardState.promptTitle}
            detail={wizardState.promptDetail}
            onBack={flowMode === 'checkpoint' || (flowMode === 'setup' && !wizardState.previousPrompt) ? null : handleBack}
            primaryLabel={primaryLabel}
            onPrimary={handleNext}
            primaryDisabled={primaryDisabled}
            footerNote={footerNote}
            testId={`receiving-prompt-${wizardState.currentPrompt}`}
        >
            {renderPromptBody()}

            {flowMode === 'review' && (workspaceModel.itemTabs || []).length > 0 ? (
                <div className="flex flex-wrap gap-2">
                    {(workspaceModel.finalizeSummary?.blockers || []).length === 0 ? (
                        <button
                            type="button"
                            className={TYPEFORM_SECONDARY_BUTTON_CLASS}
                            onClick={actions.onStartNewLine}
                            disabled={isMutating || isCompletedShipment}
                        >
                            Add next item
                        </button>
                    ) : null}
                </div>
            ) : null}

            {flowMode === 'checkpoint' ? (
                <div className="flex flex-wrap gap-2">
                    <button
                        type="button"
                        className={TYPEFORM_SECONDARY_BUTTON_CLASS}
                        onClick={actions.onOpenReview}
                        disabled={isMutating || isCompletedShipment}
                    >
                        Review shipment
                    </button>
                </div>
            ) : null}
        </PromptFrame>
    );
};
