import React, { useState } from 'react';
import { ShoppingCart, Plus, Check, AlertCircle } from 'lucide-react';
import { supabase } from '../lib/supabase';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import clsx from 'clsx';
import { formatQuantity } from '../utils/formatQuantity';

export const RestockButton = ({ item, requiredAmount, unit, normalizedStock }) => {
    const { user } = useAuth();
    const { success, error } = useToast();

    // UI State
    const [isOpen, setIsOpen] = useState(false);
    const [isSubmitting, setIsSubmitting] = useState(false);
    const [added, setAdded] = useState(false);

    // Form State
    // Default: (Required - Stock) * 1.1 (Buffer)
    const shortage = Math.max(0, requiredAmount - (normalizedStock || 0));
    const defaultQty = parseFloat((shortage * 1.1).toFixed(2)) || 0;

    const [quantity, setQuantity] = useState(defaultQty);
    const [orderUnit, setOrderUnit] = useState(unit || item.unit || '');
    const [urgency, setUrgency] = useState('normal');
    const [notes, setNotes] = useState('');

    const handleSubmit = async (e) => {
        e.preventDefault();
        setIsSubmitting(true);

        try {
            const { error: insertError } = await supabase
                .from('shopping_list')
                .insert({
                    item_id: item.id,
                    quantity_requested: quantity,
                    unit: orderUnit,
                    urgency,
                    notes,
                    created_by: user?.id,
                    status: 'pending'
                });

            if (insertError) throw insertError;

            success(`Added ${item.name} to shopping list`);
            setAdded(true);
            setIsOpen(false);
        } catch (err) {
            console.error('Failed to add to shopping list:', err);
            error('Failed to add to shopping list');
        } finally {
            setIsSubmitting(false);
        }
    };

    if (added) {
        return (
            <span className="w-8 h-8 flex items-center justify-center rounded-full bg-green-100 text-green-600 border border-green-200 shadow-sm animate-in zoom-in spin-in-180 duration-300">
                <Check size={16} strokeWidth={3} />
            </span>
        );
    }

    return (
        <div className="relative inline-block">
            <button
                onClick={() => {
                    setQuantity(defaultQty); // Reset to recalc on open
                    setIsOpen(!isOpen);
                }}
                className={clsx(
                    "w-8 h-8 flex items-center justify-center rounded-full transition-all duration-300 shadow-sm border",
                    isOpen ? "bg-red-100 border-red-200 text-red-600 rotate-90" : "bg-white border-red-200 text-red-500 hover:bg-red-50 hover:text-red-700 hover:border-red-300"
                )}
                title="Add to Shopping List"
            >
                <ShoppingCart size={14} className={clsx("transition-transform duration-300", isOpen && "-rotate-90")} />
            </button>

            {isOpen && (
                <>
                    {/* Backdrop */}
                    <div
                        className="fixed inset-0 z-[40]"
                        onClick={() => setIsOpen(false)}
                    />

                    {/* Popover */}
                    <div className="absolute right-0 bottom-full mb-2 z-[50] w-64 bg-white rounded-lg shadow-xl border border-gray-200 animate-fade-in p-4">
                        <div className="flex items-center justify-between mb-3 border-b border-gray-100 pb-2">
                            <h4 className="font-bold text-xs text-gray-900 flex items-center gap-1">
                                <ShoppingCart size={12} className="text-gray-500" />
                                Restock {item.name}
                            </h4>
                            <button onClick={() => setIsOpen(false)} className="text-gray-400 hover:text-gray-600">
                                <Plus size={14} className="rotate-45" />
                            </button>
                        </div>

                        <form onSubmit={handleSubmit} className="space-y-3">
                            <div>
                                <label className="block text-[10px] text-gray-500 uppercase font-bold mb-1">
                                    Quantity (+10% Buffer)
                                </label>
                                <div className="flex gap-2">
                                    <input
                                        type="number"
                                        step="0.01"
                                        min="0"
                                        className="input w-full h-8 text-xs font-bold"
                                        value={quantity}
                                        onChange={e => setQuantity(e.target.value)}
                                        autoFocus
                                    />
                                    <input
                                        type="text"
                                        className="input w-16 h-8 text-xs bg-gray-50 text-center"
                                        value={orderUnit}
                                        onChange={e => setOrderUnit(e.target.value)}
                                    />
                                </div>
                            </div>

                            <div className="flex gap-2">
                                <button
                                    type="button"
                                    onClick={() => setUrgency(u => u === 'normal' ? 'critical' : 'normal')}
                                    className={clsx(
                                        "flex-1 btn btn-xs h-7 border",
                                        urgency === 'critical'
                                            ? "bg-red-50 text-red-700 border-red-200"
                                            : "bg-white text-gray-500 border-gray-200 hover:bg-gray-50"
                                    )}
                                >
                                    {urgency === 'critical' ? 'Critical' : 'Normal Priority'}
                                </button>
                            </div>

                            <button
                                type="submit"
                                disabled={isSubmitting}
                                className="btn btn-primary btn-sm w-full gap-2"
                            >
                                {isSubmitting ? 'Adding...' : (
                                    <>
                                        <Plus size={14} /> Add to List
                                    </>
                                )}
                            </button>
                        </form>
                    </div>
                </>
            )}
        </div>
    );
};
