import { useDeferredValue, useRef, useState } from 'react';

export const useReceivingSession = ({
    createLineDraft,
    createBlankInlineItem,
    formatDateToken,
    initialDepartment = '\u269B\uFE0F Physics Lab'
}) => {
    const [sessionShipmentIds, setSessionShipmentIds] = useState([]);
    const [activeShipmentId, setActiveShipmentId] = useState(null);
    const [currentStep, setCurrentStep] = useState('lines');
    const [selectedLineId, setSelectedLineId] = useState(null);
    const [selectedInboxShipmentId, setSelectedInboxShipmentId] = useState(null);
    const [inboxFilter, setInboxFilter] = useState('all');
    const [shipmentDraft, setShipmentDraft] = useState({
        supplierId: '',
        shipmentReference: '',
        receivedAt: new Date().toISOString().slice(0, 16),
        responsibleDepartment: initialDepartment,
        notes: ''
    });
    const [lineDraft, setLineDraft] = useState(createLineDraft({ responsibleDepartment: initialDepartment }));
    const [inlineItemDraft, setInlineItemDraft] = useState(createBlankInlineItem());
    const [unitDrafts, setUnitDrafts] = useState([]);
    const [internalPrefix, setInternalPrefix] = useState(`REC-${formatDateToken()}`);
    const [internalStart, setInternalStart] = useState(1);
    const [searchTerm, setSearchTerm] = useState('');
    const [itemSearchTerm, setItemSearchTerm] = useState('');
    const [isInlineCreate, setIsInlineCreate] = useState(false);
    const [currentPrompt, setCurrentPrompt] = useState('setup_vendor');
    const [itemEntryMode, setItemEntryMode] = useState('roster');
    const [activePromptId, setActivePromptId] = useState('material');
    const [sampleSupplierId, setSampleSupplierId] = useState('');
    const [isMutating, setIsMutating] = useState(false);
    const [successMessage, setSuccessMessage] = useState('');
    const [errorMessage, setErrorMessage] = useState('');

    const seededRef = useRef(null);
    const itemSearchRef = useRef(null);
    const supplierFieldRef = useRef(null);
    const referenceFieldRef = useRef(null);
    const receivedAtFieldRef = useRef(null);
    const departmentFieldRef = useRef(null);
    const locationFieldRef = useRef(null);
    const sdsFieldRef = useRef(null);
    const unitRosterRef = useRef(null);

    return {
        state: {
            sessionShipmentIds,
            activeShipmentId,
            currentStep,
            selectedLineId,
            selectedInboxShipmentId,
            inboxFilter,
            shipmentDraft,
            lineDraft,
            inlineItemDraft,
            unitDrafts,
            internalPrefix,
            internalStart,
            searchTerm,
            itemSearchTerm,
            isInlineCreate,
            currentPrompt,
            itemEntryMode,
            activePromptId,
            sampleSupplierId,
            isMutating,
            successMessage,
            errorMessage
        },
        actions: {
            setSessionShipmentIds,
            setActiveShipmentId,
            setCurrentStep,
            setSelectedLineId,
            setSelectedInboxShipmentId,
            setInboxFilter,
            setShipmentDraft,
            setLineDraft,
            setInlineItemDraft,
            setUnitDrafts,
            setInternalPrefix,
            setInternalStart,
            setSearchTerm,
            setItemSearchTerm,
            setIsInlineCreate,
            setCurrentPrompt,
            setItemEntryMode,
            setActivePromptId,
            setSampleSupplierId,
            setIsMutating,
            setSuccessMessage,
            setErrorMessage
        },
        deferred: {
            deferredSearchTerm: useDeferredValue(searchTerm),
            deferredItemSearch: useDeferredValue(itemSearchTerm)
        },
        refs: {
            seededRef,
            itemSearchRef,
            supplierFieldRef,
            referenceFieldRef,
            receivedAtFieldRef,
            departmentFieldRef,
            locationFieldRef,
            sdsFieldRef,
            unitRosterRef
        }
    };
};
