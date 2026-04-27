import React from 'react';
import clsx from 'clsx';
import { useTranslation } from 'react-i18next';
import { useInventory } from '../../context/InventoryContext';
import { useToast } from '../../context/ToastContext';
import { GHS_LABELS } from '../../data/ghsData';

export const AddItemModal = ({ isOpen, onClose }) => {
    const { t } = useTranslation();
    const { locations, addItem } = useInventory();
    const { success, error } = useToast();

    const handleSubmit = async (e) => {
        e.preventDefault();
        const formData = new FormData(e.target);

        try {
            await addItem({
                name: formData.get('name'),
                category: formData.get('category'),
                unit: formData.get('unit'),
                location_id: formData.get('locationId') || null,
                quantity: 0,
                ghs: formData.getAll('ghsIds') || [],
                expiry_date: formData.get('expiryDate') || null
            });
            success(t('inventory.add_success', { name: formData.get('name') }));
            onClose();
        } catch (err) {
            console.error(err);
            error(t('common.error_occurred'));
        }
    };

    if (!isOpen) return null;

    return (
        <div className="fixed inset-0 bg-gray-900/50 backdrop-blur-sm flex items-center justify-center p-4 z-50 animate-in fade-in zoom-in duration-200">
            <div className="card w-full max-w-lg shadow-2xl m-0 overflow-hidden max-h-[90vh] overflow-y-auto custom-scrollbar">
                <div className="bg-gray-50 px-6 py-4 border-b border-gray-100">
                    <h3 className="text-lg font-semibold text-gray-900">{t('inventory.modal.title')}</h3>
                </div>
                <form onSubmit={handleSubmit} className="p-6 flex flex-col gap-6">
                    <div>
                        <label className="text-xs font-bold text-gray-500 uppercase tracking-wide mb-2 block">{t('inventory.modal.name')}</label>
                        <input name="name" type="text" required className="input" placeholder={t('inventory.modal.name_placeholder')} autoFocus />
                    </div>

                    <div className="grid grid-cols-2 gap-4">
                        <div>
                            <label className="text-xs font-bold text-gray-500 uppercase tracking-wide mb-2 block">{t('inventory.modal.category')}</label>
                            <select name="category" className="input">
                                <option value="Reagent">{t('category.reagent')}</option>
                                <option value="Glassware">{t('category.glassware')}</option>
                                <option value="Equipment">{t('category.equipment')}</option>
                                <option value="Disposable">{t('category.disposable')}</option>
                            </select>
                        </div>
                        <div>
                            <label className="text-xs font-bold text-gray-500 uppercase tracking-wide mb-2 block">{t('inventory.modal.unit')}</label>
                            <input name="unit" type="text" required className="input" placeholder="L, g, pcs..." />
                        </div>
                    </div>

                    <div className="grid grid-cols-2 gap-4">
                        <div>
                            <label className="text-xs font-bold text-gray-500 uppercase tracking-wide mb-2 block">{t('inventory.modal.preferred_storage')}</label>
                            <select name="locationId" className="input">
                                <option value="">{t('inventory.modal.select_location')}</option>
                                {locations.map(loc => (
                                    <option key={loc.id} value={loc.id}>
                                        {loc.name}
                                    </option>
                                ))}
                            </select>
                        </div>
                        <div>
                            <label className="text-xs font-bold text-gray-500 uppercase tracking-wide mb-2 block">{t('inventory.modal.expiry_date', { defaultValue: 'Expiry Date' })}</label>
                            <input name="expiryDate" type="date" className="input" />
                        </div>
                    </div>

                    <div>
                        <label className="text-xs font-bold text-gray-500 uppercase tracking-wide mb-2 block">{t('inventory.modal.hazard_tags')}</label>
                        <input name="hazardTags" type="text" className="input" placeholder="Corrosive, Toxic..." />
                    </div>

                    <div>
                        <label className="text-xs font-bold text-gray-500 uppercase tracking-wide mb-3 block">{t('inventory.modal.ghs_classification')}</label>
                        <div className="grid grid-cols-2 gap-2">
                            {GHS_LABELS.map(label => (
                                <label key={label.id} className="flex items-center gap-2 p-2 border border-gray-200 rounded-lg hover:bg-gray-50 cursor-pointer transition-colors has-[:checked]:border-indigo-500 has-[:checked]:bg-indigo-50">
                                    <input type="checkbox" name="ghsIds" value={label.id} className="w-4 h-4 text-indigo-600 rounded focus:ring-indigo-500 border-gray-300" />
                                    <div className="w-6 h-6 flex-shrink-0">
                                        <img src={label.image} alt={label.name} className="w-full h-full object-contain" />
                                    </div>
                                    <span className="text-xs font-medium text-gray-700 leading-tight">{label.name}</span>
                                </label>
                            ))}
                        </div>
                    </div>

                    <div className="flex justify-end gap-3 mt-2 pt-4 border-t border-gray-100">
                        <button type="button" onClick={onClose} className={clsx('btn', 'btn-secondary')}>{t('common.cancel')}</button>
                        <button type="submit" className={clsx('btn', 'btn-primary')} data-testid="item-create-submit">{t('common.create')}</button>
                    </div>
                </form>
            </div>
        </div>
    );
};
