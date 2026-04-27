import React from 'react';
import clsx from 'clsx';
import { Beaker, Archive, TestTube2, LayoutGrid } from 'lucide-react';
import { useTranslation } from 'react-i18next';

const categories = [
    { id: 'all', icon: LayoutGrid },
    { id: 'Reagent', icon: TestTube2 },
    { id: 'Glassware', icon: Beaker },
    { id: 'Equipment', icon: Archive },
];

export const CategoryTabs = ({ activeCategory, onCategoryChange }) => {
    const { t } = useTranslation();

    return (
        <div className="flex gap-6 border-b border-gray-200 overflow-x-auto">
            {categories.map((cat) => {
                const isActive = activeCategory === cat.id;

                return (
                    <button
                        key={cat.id}
                        onClick={() => onCategoryChange(cat.id)}
                        className={clsx(
                            "flex items-center gap-2 pb-3 text-sm font-medium transition-all whitespace-nowrap relative",
                            isActive
                                ? "text-indigo-600"
                                : "text-gray-500 hover:text-gray-900"
                        )}
                    >
                        <cat.icon size={16} />
                        <span>{t(`category.${cat.id.toLowerCase()}`)}</span>
                        {isActive && (
                            <span className="absolute bottom-0 left-0 right-0 h-0.5 bg-indigo-600"></span>
                        )}
                    </button>
                );
            })}
        </div>
    );
};
