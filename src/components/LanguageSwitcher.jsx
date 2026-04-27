import React from 'react';
import { useTranslation } from 'react-i18next';
import { Globe } from 'lucide-react';
import clsx from 'clsx';

export const LanguageSwitcher = ({ collapsed = false, direction = 'up' }) => {
    const { i18n } = useTranslation();

    const FlagUK = () => (
        <svg viewBox="0 0 60 30" className="w-6 h-4 shadow-sm rounded-sm" xmlns="http://www.w3.org/2000/svg">
            <clipPath id="t"><path d="M30,15h30v15zv15h-30zh-30v-15zv-15h30z" /></clipPath>
            <path d="M0,0v30h60v-30z" fill="#012169" />
            <path d="M0,0 60,30M60,0 0,30" stroke="#fff" strokeWidth="6" />
            <path d="M0,0 60,30M60,0 0,30" clipPath="url(#t)" stroke="#C8102E" strokeWidth="4" />
            <path d="M30,0v30M0,15h60" stroke="#fff" strokeWidth="10" />
            <path d="M30,0v30M0,15h60" stroke="#C8102E" strokeWidth="6" />
        </svg>
    );

    const FlagUZ = () => (
        <svg viewBox="0 0 60 30" className="w-6 h-4 shadow-sm rounded-sm" xmlns="http://www.w3.org/2000/svg">
            <rect width="60" height="30" fill="#fff" />
            <rect width="60" height="10" y="0" fill="#0099B5" />
            <rect width="60" height="10" y="20" fill="#1EB53A" />
            <rect width="60" height="1" y="10" fill="#CE1126" />
            <rect width="60" height="1" y="19" fill="#CE1126" />
            <circle cx="10" cy="5" r="3" fill="#fff" />
            <circle cx="14" cy="5" r="3" fill="#0099B5" transform="translate(1,0)" />
            {/* Simplified stars for small scale */}
            <g fill="#fff">
                <circle cx="18" cy="5" r="1" />
                <circle cx="21" cy="5" r="1" />
                <circle cx="24" cy="5" r="1" />
            </g>
        </svg>
    );

    const FlagRU = () => (
        <svg viewBox="0 0 60 30" className="w-6 h-4 shadow-sm rounded-sm" xmlns="http://www.w3.org/2000/svg">
            <rect width="60" height="30" fill="#fff" />
            <rect width="60" height="10" y="10" fill="#0039A6" />
            <rect width="60" height="10" y="20" fill="#D52B1E" />
        </svg>
    );

    const languages = [
        { code: 'en', label: 'English', flag: <FlagUK /> },
        { code: 'uz', label: 'O\'zbek', flag: <FlagUZ /> },
        { code: 'ru', label: 'Русский', flag: <FlagRU /> }
    ];

    const currentLang = languages.find(l => l.code === i18n.language) || languages[0];

    return (
        <div className="relative group">
            <button className={clsx(
                "flex items-center gap-2 p-2 rounded-lg hover:bg-gray-800 transition-colors w-full text-gray-400 hover:text-white",
                collapsed ? "justify-center" : "justify-between"
            )}>
                <div className="flex items-center gap-2">
                    {currentLang.flag}
                    {!collapsed && <span className="text-sm font-medium">{currentLang.label}</span>}
                </div>
                {!collapsed && <span className="text-xs text-gray-500 uppercase">{currentLang.code}</span>}
            </button>

            {/* Dropdown Menu */}
            <div className={clsx(
                "absolute left-0 w-full bg-gray-800 rounded-lg shadow-xl border border-gray-700 overflow-hidden opacity-0 invisible group-hover:opacity-100 group-hover:visible transition-all duration-200",
                direction === 'up' ? "bottom-full mb-2" : "top-full mt-2"
            )}>
                {languages.map(lang => (
                    <button
                        key={lang.code}
                        onClick={() => i18n.changeLanguage(lang.code)}
                        className={clsx(
                            "w-full text-left px-4 py-2 text-sm flex items-center justify-between hover:bg-gray-700 transition-colors",
                            i18n.language === lang.code ? "text-white bg-gray-700/50" : "text-gray-400"
                        )}
                    >
                        <span className="flex items-center gap-2">
                            <span>{lang.flag}</span>
                            {!collapsed && <span>{lang.label}</span>}
                        </span>
                        {i18n.language === lang.code && !collapsed && <div className="w-1.5 h-1.5 rounded-full bg-indigo-500"></div>}
                    </button>
                ))}
            </div>
        </div>
    );
};
