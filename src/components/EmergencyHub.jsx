import React, { useMemo, useState } from 'react';
import { Phone, FireExtinguisher, AlertTriangle, HeartPulse, FlaskConical, Droplets, Zap, X, ChevronRight, ChevronLeft, FileText } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';
import { useInventory } from '../context/InventoryContext';
import { useEmergencyContactsQuery, useEmergencyProtocolsQuery } from '../hooks/queries/useEmergencyQuery';

const ICONS = {
    fire: FireExtinguisher,
    chemical: AlertTriangle,
    medical: HeartPulse,
    electrical: AlertTriangle,
    general: Phone
};

const PROTOCOL_ORDER = [
    'emergency.protocols.fire.title',
    'emergency.protocols.spill.title',
    'emergency.protocols.chemical_burn.title',
    'emergency.protocols.shock.title',
    'emergency.protocols.trauma.title'
];

const PROTOCOL_FLOW_KEYS = {
    'emergency.protocols.fire.title': 'fire',
    'emergency.protocols.spill.title': 'spill',
    'emergency.protocols.chemical_burn.title': 'chemical_burn',
    'emergency.protocols.shock.title': 'shock',
    'emergency.protocols.trauma.title': 'trauma'
};

const PROTOCOL_APPEARANCE = {
    'emergency.protocols.fire.title': {
        icon: FireExtinguisher,
        color: 'bg-gradient-to-br from-red-600 via-orange-500 to-red-500 text-white'
    },
    'emergency.protocols.spill.title': {
        icon: FlaskConical,
        color: 'bg-gradient-to-br from-emerald-600 via-teal-500 to-cyan-500 text-white'
    },
    'emergency.protocols.chemical_burn.title': {
        icon: Droplets,
        color: 'bg-gradient-to-br from-amber-500 via-orange-400 to-yellow-400 text-white'
    },
    'emergency.protocols.shock.title': {
        icon: Zap,
        color: 'bg-gradient-to-br from-fuchsia-600 via-violet-600 to-indigo-600 text-white'
    },
    'emergency.protocols.trauma.title': {
        icon: HeartPulse,
        color: 'bg-gradient-to-br from-rose-600 via-pink-500 to-orange-500 text-white'
    }
};

const CONTACT_LABEL_OVERRIDES = {
    '112': 'Unified emergency',
    '101': 'Fire rescue',
    '102': 'Police',
    '103': 'Ambulance',
    '104': 'Gas emergency'
};

const normalizePhone = (phone = '') => phone.replace(/[^\d+]/g, '');

const countProtocolFlowSteps = (flow = []) =>
    flow.reduce((total, node) => {
        if (node?.type === 'question') {
            const longestBranch = Math.max(
                0,
                ...((node.options || []).map((option) => countProtocolFlowSteps(option.branch || [])))
            );
            return total + longestBranch;
        }
        return total + 1;
    }, 0);

const getFlowDefinition = (flowKey, steps, t) => {
    const byIndex = (index) => steps[index] || null;

    const definitions = {
        fire: [
            { type: 'action', step: byIndex(0) },
            {
                type: 'question',
                title: t('emergency.runner.fire.size_question', { defaultValue: 'Is the fire small and contained?' }),
                description: t('emergency.runner.fire.size_hint', { defaultValue: 'Choose the safer path before deciding whether to fight the fire.' }),
                options: [
                    {
                        label: t('emergency.runner.fire.size_yes', { defaultValue: 'Yes, small and contained' }),
                        branch: [
                            { type: 'action', step: byIndex(2) },
                            { type: 'action', step: byIndex(1) },
                            { type: 'action', step: byIndex(3) }
                        ]
                    },
                    {
                        label: t('emergency.runner.fire.size_no', { defaultValue: 'No, spreading or uncertain' }),
                        branch: [
                            { type: 'action', step: byIndex(1) },
                            { type: 'action', step: byIndex(3) }
                        ]
                    }
                ]
            }
        ],
        spill: [
            { type: 'action', step: byIndex(0) },
            {
                type: 'question',
                title: t('emergency.runner.spill.type_question', { defaultValue: 'What type of spill is it?' }),
                description: t('emergency.runner.spill.type_hint', { defaultValue: 'If the material is unknown, take the most conservative path.' }),
                options: [
                    {
                        label: t('emergency.runner.spill.type_acid_alkali', { defaultValue: 'Acid or alkali' }),
                        branch: [
                            { type: 'action', step: byIndex(1) },
                            {
                                type: 'action',
                                step: {
                                    cmd: t('emergency.runner.spill.flush.cmd', { defaultValue: 'NEUTRALIZE CAREFULLY' }),
                                    desc: t('emergency.runner.spill.flush.desc', { defaultValue: 'Use the correct neutralizer only if the spill kit and local instructions allow it.' })
                                }
                            },
                            { type: 'action', step: byIndex(2) },
                            { type: 'action', step: byIndex(3) }
                        ]
                    },
                    {
                        label: t('emergency.runner.spill.type_solvent', { defaultValue: 'Solvent or volatile liquid' }),
                        branch: [
                            { type: 'action', step: byIndex(1) },
                            {
                                type: 'action',
                                step: {
                                    cmd: t('emergency.runner.spill.ventilate.cmd', { defaultValue: 'REMOVE IGNITION SOURCES' }),
                                    desc: t('emergency.runner.spill.ventilate.desc', { defaultValue: 'Shut off nearby flames or sparks and increase ventilation if that can be done safely.' })
                                }
                            },
                            { type: 'action', step: byIndex(2) },
                            { type: 'action', step: byIndex(3) }
                        ]
                    },
                    {
                        label: t('emergency.runner.spill.type_unknown', { defaultValue: 'Unknown material' }),
                        branch: [
                            { type: 'action', step: byIndex(1) },
                            {
                                type: 'action',
                                step: {
                                    cmd: t('emergency.runner.spill.escalate.cmd', { defaultValue: 'ESCALATE' }),
                                    desc: t('emergency.runner.spill.escalate.desc', { defaultValue: 'Do not attempt cleanup until the material is identified and an SDS or supervisor confirms the response path.' })
                                }
                            },
                            { type: 'action', step: byIndex(3) }
                        ]
                    }
                ]
            }
        ],
        chemical_burn: [
            {
                type: 'question',
                title: t('emergency.runner.burn.location_question', { defaultValue: 'Where is the exposure?' }),
                options: [
                    {
                        label: t('emergency.runner.burn.location_eye', { defaultValue: 'Eyes' }),
                        branch: [
                            {
                                type: 'action',
                                step: {
                                    cmd: t('emergency.runner.burn.eyes.cmd', { defaultValue: 'EYEWASH' }),
                                    desc: t('emergency.runner.burn.eyes.desc', { defaultValue: 'Flush eyes continuously at the eyewash station for at least 15 minutes and hold eyelids open.' })
                                }
                            },
                            { type: 'action', step: byIndex(1) },
                            { type: 'action', step: byIndex(2) }
                        ]
                    },
                    {
                        label: t('emergency.runner.burn.location_skin', { defaultValue: 'Skin or clothing' }),
                        branch: [
                            { type: 'action', step: byIndex(0) },
                            { type: 'action', step: byIndex(1) },
                            { type: 'action', step: byIndex(2) }
                        ]
                    }
                ]
            }
        ],
        shock: [
            { type: 'action', step: byIndex(0) },
            {
                type: 'question',
                title: t('emergency.runner.shock.state_question', { defaultValue: 'Is the person responsive and breathing?' }),
                options: [
                    {
                        label: t('emergency.runner.shock.state_yes', { defaultValue: 'Yes' }),
                        branch: [
                            { type: 'action', step: byIndex(1) },
                            { type: 'action', step: byIndex(2) },
                            { type: 'action', step: byIndex(3) }
                        ]
                    },
                    {
                        label: t('emergency.runner.shock.state_no', { defaultValue: 'No or uncertain' }),
                        branch: [
                            { type: 'action', step: byIndex(1) },
                            {
                                type: 'action',
                                step: {
                                    cmd: t('emergency.runner.shock.cpr.cmd', { defaultValue: 'START CPR / AED' }),
                                    desc: t('emergency.runner.shock.cpr.desc', { defaultValue: 'Begin trained CPR and use an AED if available while emergency services are being called.' })
                                }
                            },
                            { type: 'action', step: byIndex(3) }
                        ]
                    }
                ]
            }
        ],
        trauma: [
            {
                type: 'question',
                title: t('emergency.runner.trauma.type_question', { defaultValue: 'What is the primary injury?' }),
                options: [
                    {
                        label: t('emergency.runner.trauma.type_bleeding', { defaultValue: 'Bleeding or cut' }),
                        branch: [
                            { type: 'action', step: byIndex(0) },
                            { type: 'action', step: byIndex(1) },
                            { type: 'action', step: byIndex(2) }
                        ]
                    },
                    {
                        label: t('emergency.runner.trauma.type_burn', { defaultValue: 'Burn or heat injury' }),
                        branch: [
                            {
                                type: 'action',
                                step: {
                                    cmd: t('emergency.runner.trauma.cool.cmd', { defaultValue: 'COOL THE BURN' }),
                                    desc: t('emergency.runner.trauma.cool.desc', { defaultValue: 'Cool the burn with clean running water, then continue with first-aid protection and documentation.' })
                                }
                            },
                            { type: 'action', step: byIndex(1) },
                            { type: 'action', step: byIndex(2) }
                        ]
                    }
                ]
            }
        ]
    };

    const flow = definitions[flowKey] || steps.map((step) => ({ type: 'action', step }));
    return flow.filter((item) => item && (item.type !== 'action' || item.step));
};

const getProtocolStyle = (severity) => {
    if (severity === 'critical') {
        return 'bg-gradient-to-br from-red-500 to-orange-600 text-white';
    }
    if (severity === 'high') {
        return 'bg-gradient-to-br from-amber-400 to-orange-500 text-white';
    }
    return 'bg-gradient-to-br from-blue-400 to-indigo-600 text-white';
};

const getProtocolAppearance = (protocol) => {
    const mapped = PROTOCOL_APPEARANCE[protocol.titleKey];
    if (mapped) return mapped;
    return {
        icon: ICONS[protocol.category] || AlertTriangle,
        color: getProtocolStyle(protocol.severity)
    };
};

export const EmergencyHub = () => {
    const { t } = useTranslation();
    const [activeProtocol, setActiveProtocol] = useState(null);
    const [sdsSearch, setSdsSearch] = useState('');
    const [copiedContactId, setCopiedContactId] = useState(null);
    const { items } = useInventory();
    const { data: protocols = [] } = useEmergencyProtocolsQuery();
    const { data: contacts = [] } = useEmergencyContactsQuery();

    const orderedProtocols = useMemo(() => (
        [...protocols].sort((a, b) => {
            const aIndex = PROTOCOL_ORDER.indexOf(a.titleKey);
            const bIndex = PROTOCOL_ORDER.indexOf(b.titleKey);
            const safeA = aIndex === -1 ? Number.MAX_SAFE_INTEGER : aIndex;
            const safeB = bIndex === -1 ? Number.MAX_SAFE_INTEGER : bIndex;
            return safeA - safeB;
        })
    ), [protocols]);

    const priorityContacts = useMemo(() => {
        const deduped = new Map();

        [...contacts]
            .filter((contact) => Number(contact.priority || 99) <= 6)
            .sort((a, b) => Number(a.priority || 0) - Number(b.priority || 0))
            .forEach((contact) => {
                const normalizedPhone = normalizePhone(contact.phone);
                const dedupeKey = normalizedPhone || `${contact.labelKey}:${contact.priority || ''}`;
                if (!deduped.has(dedupeKey)) {
                    deduped.set(dedupeKey, contact);
                }
            });

        return Array.from(deduped.values()).slice(0, 5);
    }, [contacts]);

    const filteredItems = useMemo(() => {
        const term = sdsSearch.trim().toLowerCase();
        if (!term) return [];
        return items
            .filter((item) => item.name?.toLowerCase().includes(term))
            .sort((left, right) => {
                const leftName = left.name?.toLowerCase() || '';
                const rightName = right.name?.toLowerCase() || '';
                const leftHasSds = Boolean(left.sds_url || left.sdsUrl);
                const rightHasSds = Boolean(right.sds_url || right.sdsUrl);
                const leftStarts = leftName.startsWith(term);
                const rightStarts = rightName.startsWith(term);

                if (leftStarts !== rightStarts) return leftStarts ? -1 : 1;
                if (leftHasSds !== rightHasSds) return leftHasSds ? -1 : 1;
                return leftName.localeCompare(rightName);
            })
            .slice(0, 8);
    }, [items, sdsSearch]);

    const quickSdsItems = useMemo(() => (
        [...items]
            .filter((item) => item.sds_url || item.sdsUrl)
            .sort((left, right) => {
                const leftHazard = Number(Boolean(left.ghs_pictograms?.length || left.hazard_classes?.length || left.restricted));
                const rightHazard = Number(Boolean(right.ghs_pictograms?.length || right.hazard_classes?.length || right.restricted));
                if (leftHazard !== rightHazard) return rightHazard - leftHazard;
                return (left.name || '').localeCompare(right.name || '');
            })
            .slice(0, 6)
    ), [items]);

    const missingSdsCount = useMemo(
        () => filteredItems.filter((item) => !(item.sds_url || item.sdsUrl)).length,
        [filteredItems]
    );

    const handleCopyContact = async (contact) => {
        try {
            await navigator.clipboard?.writeText(contact.phone || '');
            setCopiedContactId(contact.id);
            window.setTimeout(() => setCopiedContactId(null), 1200);
        } catch {
            setCopiedContactId(null);
        }
    };

    const getContactDisplayLabel = (contact) => {
        const normalizedPhone = normalizePhone(contact.phone);
        if (CONTACT_LABEL_OVERRIDES[normalizedPhone]) {
            return CONTACT_LABEL_OVERRIDES[normalizedPhone];
        }
        return t(contact.labelKey);
    };

    const handleOpenSds = (item) => {
        const sdsUrl = item?.sds_url || item?.sdsUrl;
        if (sdsUrl) {
            window.open(sdsUrl, '_blank', 'noopener,noreferrer');
        }
    };

    const activeProtocolFlow = useMemo(() => {
        if (!activeProtocol) return [];
        const rawSteps = t(activeProtocol.stepsKey, { returnObjects: true, defaultValue: [] });
        const steps = Array.isArray(rawSteps) ? rawSteps : [];
        const flowKey = PROTOCOL_FLOW_KEYS[activeProtocol.titleKey];
        return getFlowDefinition(flowKey, steps, t);
    }, [activeProtocol, t]);

    return (
        <div className="animate-fade-in pb-20 max-w-7xl mx-auto relative">
            <div className="mb-8 flex flex-col md:flex-row md:items-center justify-between gap-4">
                <div>
                    <h1 className="text-h1 flex items-center gap-3 text-red-700">
                        <span className="p-2 bg-red-100 rounded-lg"><FireExtinguisher size={32} /></span>
                        {t('emergency.title')}
                    </h1>
                    <p className="text-sub mt-2">{t('emergency.subtitle')}</p>
                </div>
                <Link to="/incidents?create=1" className="btn btn-primary">
                    {t('emergency.log_incident')}
                </Link>
            </div>

            <section className="mb-12">
                <h2 className="text-lg font-bold text-gray-800 uppercase tracking-widest mb-6 border-b border-gray-200 pb-2">
                    {t('emergency.protocols.title')}
                </h2>
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                    {orderedProtocols.map((protocol) => {
                        const appearance = getProtocolAppearance(protocol);
                        return (
                            <CriticalButton
                                key={protocol.id}
                                title={t(protocol.titleKey)}
                                icon={appearance.icon}
                                color={appearance.color}
                                textColor="text-white"
                                onClick={() => setActiveProtocol(protocol)}
                                desc={protocol.descriptionKey ? t(protocol.descriptionKey) : ''}
                                viewLabel={t('emergency.view_protocol')}
                            />
                        );
                    })}
                </div>
            </section>

            <div className="grid grid-cols-1 xl:grid-cols-[0.72fr_1.28fr] gap-6 mb-10">
                <section className="card p-6">
                    <div className="flex items-center justify-between gap-3 mb-4">
                        <h2 className="text-lg font-bold text-gray-900">
                            {t('emergency.contacts.priority_title', { defaultValue: 'Priority Contacts' })}
                        </h2>
                        <Phone className="text-indigo-500" size={18} />
                    </div>
                    <div className="space-y-3">
                        {priorityContacts.map((contact) => (
                            <div key={contact.id} className="rounded-xl border border-gray-100 bg-gray-50/80 px-4 py-3">
                                <div className="text-xs font-bold uppercase tracking-wider text-gray-400">
                                    {getContactDisplayLabel(contact)}
                                </div>
                                <div className="mt-1 text-lg font-black text-gray-900">{contact.phone}</div>
                                <div className="mt-3 flex flex-wrap gap-2">
                                    <a href={`tel:${contact.phone}`} className="btn btn-secondary btn-sm">
                                        {t('emergency.contacts.call', { defaultValue: 'Call' })}
                                    </a>
                                    <button
                                        type="button"
                                        className="btn btn-ghost btn-sm"
                                        onClick={() => handleCopyContact(contact)}
                                    >
                                        {copiedContactId === contact.id
                                            ? t('common.copied', { defaultValue: 'Copied' })
                                            : t('common.copy', { defaultValue: 'Copy' })}
                                    </button>
                                </div>
                            </div>
                        ))}
                        {priorityContacts.length === 0 && (
                            <div className="text-sm text-gray-400">
                                {t('emergency.contacts.no_priority', { defaultValue: 'No priority contacts listed.' })}
                            </div>
                        )}
                    </div>
                </section>

                <section>
                    <h2 className="text-lg font-bold text-gray-900 mb-4">
                        {t('emergency.sds.title')}
                    </h2>
                    <div className="card p-6">
                        <div className="flex flex-col gap-4">
                            <div>
                                <div className="flex flex-wrap items-center gap-2">
                                    <div className="text-sm font-semibold text-gray-900">{t('emergency.sds.search_title')}</div>
                                    <span className="rounded-full border border-red-200 bg-red-50 px-2.5 py-1 text-[11px] font-bold uppercase tracking-wide text-red-700">
                                        Use exact item or container name
                                    </span>
                                </div>
                                <div className="mt-1 text-xs text-gray-500">{t('emergency.sds.search_hint')}</div>
                            </div>
                            <div className="relative w-full">
                                <input
                                    type="text"
                                    placeholder={t('emergency.sds.search_placeholder')}
                                    value={sdsSearch}
                                    className="input h-12 w-full rounded-2xl border-gray-200 pl-11 text-base font-medium shadow-sm"
                                    onChange={(e) => setSdsSearch(e.target.value)}
                                    onKeyDown={(e) => {
                                        if (e.key === 'Enter') {
                                            e.preventDefault();
                                            const firstWithSds = filteredItems.find((item) => item.sds_url || item.sdsUrl);
                                            if (firstWithSds) handleOpenSds(firstWithSds);
                                        }
                                    }}
                                />
                                <FileText className="absolute left-3.5 top-1/2 -translate-y-1/2 text-gray-400" size={18} />
                            </div>
                        </div>

                        {!sdsSearch ? (
                            <div className="mt-5 space-y-3">
                                <div className="flex items-center justify-between gap-3">
                                    <div className="text-xs font-bold uppercase tracking-[0.16em] text-gray-500">
                                        Fast picks
                                    </div>
                                    <div className="text-xs text-gray-400">
                                        Tap or press Enter after search
                                    </div>
                                </div>
                                <div className="flex flex-wrap gap-2">
                                    {quickSdsItems.map((item) => (
                                        <button
                                            key={item.id}
                                            type="button"
                                            onClick={() => handleOpenSds(item)}
                                            className="rounded-full border border-gray-200 bg-gray-50 px-3 py-2 text-sm font-semibold text-gray-700 transition hover:border-indigo-300 hover:bg-indigo-50 hover:text-indigo-700"
                                        >
                                            {item.name}
                                        </button>
                                    ))}
                                </div>
                            </div>
                        ) : (
                            <div className="mt-5 space-y-3">
                                <div className="flex flex-wrap items-center gap-2 text-xs">
                                    <span className="rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-1 font-bold uppercase tracking-wide text-emerald-700">
                                        {filteredItems.length - missingSdsCount} ready to open
                                    </span>
                                    {missingSdsCount > 0 ? (
                                        <span className="rounded-full border border-amber-200 bg-amber-50 px-2.5 py-1 font-bold uppercase tracking-wide text-amber-700">
                                            {missingSdsCount} missing SDS
                                        </span>
                                    ) : null}
                                </div>
                                {filteredItems.length === 0 && (
                                    <div className="rounded-2xl border border-dashed border-gray-200 bg-gray-50 px-4 py-4 text-sm text-gray-500">
                                        {t('emergency.sds.empty')}
                                    </div>
                                )}
                                {filteredItems.map((item) => {
                                    const hasSds = Boolean(item.sds_url || item.sdsUrl);
                                    const hazardNote = item.ghs_pictograms?.length || item.hazard_classes?.length || item.restricted
                                        ? 'Hazard profile present'
                                        : item.category || 'Inventory item';

                                    return (
                                        <div key={item.id} className="flex items-center justify-between gap-3 rounded-2xl border border-gray-100 bg-gray-50 px-4 py-3">
                                            <div className="min-w-0">
                                                <div className="flex items-center gap-2">
                                                    <div className="truncate text-sm font-semibold text-gray-900">{item.name}</div>
                                                    <span className={hasSds
                                                        ? 'rounded-full border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-emerald-700'
                                                        : 'rounded-full border border-amber-200 bg-amber-50 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-amber-700'}>
                                                        {hasSds ? 'Ready' : t('emergency.sds.missing')}
                                                    </span>
                                                </div>
                                                <div className="mt-1 text-xs text-gray-500">{hazardNote}</div>
                                            </div>
                                            {hasSds ? (
                                                <button
                                                    type="button"
                                                    onClick={() => handleOpenSds(item)}
                                                    className="btn btn-secondary btn-sm shrink-0"
                                                >
                                                    {t('emergency.sds.view')}
                                                </button>
                                            ) : (
                                                <Link to="/incidents?create=1" className="btn btn-ghost btn-sm shrink-0">
                                                    Log missing
                                                </Link>
                                            )}
                                        </div>
                                    );
                                })}
                            </div>
                        )}
                    </div>
                </section>
            </div>

            <div className="card p-4 flex flex-wrap gap-3 mb-6">
                <Link to="/incidents?create=1" className="btn btn-secondary btn-sm">
                    {t('emergency.actions.log_occurrence', { defaultValue: 'Log occurrence' })}
                </Link>
                <Link to="/incidents" className="btn btn-secondary btn-sm">
                    {t('emergency.actions.open_occurrences', { defaultValue: 'Open occurrences' })}
                </Link>
                <Link to="/safety" className="btn btn-secondary btn-sm">
                    {t('emergency.actions.open_safety_program', { defaultValue: 'Open safety program' })}
                </Link>
            </div>

            {activeProtocol && (
                <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-gray-900/60 backdrop-blur-sm animate-in fade-in duration-200">
                    <div className="bg-white w-full max-w-4xl max-h-[90vh] overflow-y-auto rounded-2xl shadow-2xl animate-in zoom-in-95 duration-200">
                        <div className="sticky top-0 bg-white border-b border-gray-100 p-4 flex items-center justify-between z-10">
                            <h2 className="text-2xl font-black text-gray-900 flex items-center gap-3 uppercase tracking-wide">
                                <AlertTriangle className="text-amber-500" /> {t(activeProtocol.titleKey)}
                            </h2>
                            <button onClick={() => setActiveProtocol(null)} className="p-2 hover:bg-gray-100 rounded-full transition-colors">
                                <X size={24} />
                            </button>
                        </div>

                        <div className="p-8">
                            <ProtocolRunner
                                flow={activeProtocolFlow}
                                t={t}
                            />
                        </div>

                        <div className="p-4 border-t border-gray-100 bg-gray-50 flex justify-end">
                            <button onClick={() => setActiveProtocol(null)} className="btn btn-primary px-8">{t('emergency.close_protocol')}</button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
};

const CriticalButton = ({ title, icon: Icon, color, textColor, onClick, desc, viewLabel }) => (
    <button
        onClick={onClick}
        className={`group relative overflow-hidden rounded-2xl p-8 text-left transition-all hover:scale-[1.02] hover:shadow-xl active:scale-95 ${color} shadow-lg`}
    >
        <div className="absolute top-0 right-0 p-8 opacity-10 group-hover:scale-150 transition-transform duration-500 origin-top-right">
            <Icon size={120} />
        </div>
        <div className="relative z-10 flex flex-col h-full justify-between gap-4">
            <div className={`p-3 w-fit rounded-xl bg-white/20 backdrop-blur-md ${textColor}`}>
                <Icon size={32} />
            </div>
            <div>
                <h3 className={`text-2xl font-black leading-none mb-1 ${textColor}`}>{title}</h3>
                <p className={`text-sm font-medium opacity-90 ${textColor}`}>{desc}</p>
            </div>
            <div className={`mt-4 flex items-center gap-2 text-xs font-bold uppercase tracking-wider ${textColor}`}>
                {viewLabel} <ChevronRight size={14} />
            </div>
        </div>
    </button>
);

const ProtocolRunner = ({ flow, t }) => {
    const [cursor, setCursor] = useState(0);
    const [path, setPath] = useState(flow);
    const [history, setHistory] = useState([]);
    const [progressStep, setProgressStep] = useState(flow[0]?.type === 'action' ? 1 : 0);

    React.useEffect(() => {
        setPath(flow);
        setCursor(0);
        setHistory([]);
        setProgressStep(flow[0]?.type === 'action' ? 1 : 0);
    }, [flow]);

    const node = path[cursor];
    const totalSteps = path.length;
    const maxFlowSteps = React.useMemo(() => countProtocolFlowSteps(flow), [flow]);
    const isQuestion = node?.type === 'question';
    const isAction = node?.type === 'action';
    const isLast = cursor >= totalSteps - 1;

    const progressPercent = isLast
        ? 100
        : maxFlowSteps > 0
            ? (Math.min(progressStep, maxFlowSteps) / maxFlowSteps) * 100
            : 0;

    const handleBack = () => {
        const previous = history[history.length - 1];
        if (!previous) {
            setCursor((value) => Math.max(0, value - 1));
            return;
        }
        setPath(previous.path);
        setCursor(previous.cursor);
        setProgressStep(previous.progressStep);
        setHistory((value) => value.slice(0, -1));
    };

    const handleOption = (option) => {
        setHistory((value) => [...value, { path, cursor, progressStep }]);
        const nextPath = [...path.slice(0, cursor + 1), ...option.branch];
        setPath(nextPath);
        setCursor(cursor + 1);
        setProgressStep((value) => Math.min(value + 1, Math.max(maxFlowSteps, 1)));
    };

    const handleNext = () => {
        if (!isLast) {
            const nextNode = path[cursor + 1];
            setCursor((value) => value + 1);
            if (nextNode?.type === 'action') {
                setProgressStep((value) => Math.min(value + 1, Math.max(maxFlowSteps, 1)));
            }
        }
    };

    return (
        <div className="relative overflow-hidden rounded-[2.75rem] border-2 border-slate-900 bg-white min-h-[360px]">
            <div className="absolute inset-x-0 top-0 z-10 h-1 bg-slate-200">
                <div
                    className="h-full bg-emerald-500 transition-all duration-300"
                    style={{ width: `${progressPercent}%` }}
                />
            </div>

            <button
                type="button"
                aria-label={t('common.back', { defaultValue: 'Back' })}
                className="absolute inset-y-0 left-0 z-10 flex w-[6.25rem] items-center justify-center text-slate-800 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:text-slate-300 disabled:hover:bg-transparent"
                onClick={handleBack}
                disabled={cursor === 0 && history.length === 0}
            >
                <ChevronLeft size={52} strokeWidth={1.8} />
            </button>

            {!isQuestion ? (
                <button
                    type="button"
                    aria-label={t('common.continue', { defaultValue: 'Continue' })}
                    className="absolute inset-y-0 right-0 z-10 flex w-[6.25rem] items-center justify-center text-slate-800 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:text-slate-300 disabled:hover:bg-transparent"
                    onClick={handleNext}
                    disabled={isLast}
                >
                    <ChevronRight size={52} strokeWidth={1.8} />
                </button>
            ) : (
                <div className="absolute inset-y-0 right-0 z-10 w-[6.25rem]" />
            )}

            <div className="mx-[6.25rem] flex min-h-[360px] items-center py-10">
                {isQuestion ? (
                    <div className="w-full px-8">
                        {node.description && (
                            <div className="mb-4 text-base text-slate-600">{node.description}</div>
                        )}
                        <div className="text-4xl font-black leading-tight text-slate-950">{node.title}</div>
                        <div className="mt-8 grid grid-cols-1 gap-3">
                            {node.options.map((option) => (
                                <button
                                    key={option.label}
                                    type="button"
                                    onClick={() => handleOption(option)}
                                    className="rounded-2xl border border-slate-300 bg-slate-50 px-5 py-5 text-left hover:border-orange-400 hover:bg-orange-50 transition-colors"
                                >
                                    <div className="text-xl font-bold text-slate-950">{option.label}</div>
                                </button>
                            ))}
                        </div>
                    </div>
                ) : (
                    <div className="w-full px-8">
                        <div className="text-6xl font-black tracking-tight leading-none text-slate-950">
                            {node.step.cmd}
                        </div>
                        <p className="mt-12 max-w-4xl text-[2rem] leading-snug text-slate-800">
                            {node.step.desc}
                        </p>
                    </div>
                )}
            </div>
        </div>
    );
};
