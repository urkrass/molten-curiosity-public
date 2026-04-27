import React, { useMemo, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Home, LogOut, X } from 'lucide-react';
import clsx from 'clsx';
import { useAuth } from '../context/AuthContext';
import { LanguageSwitcher } from './LanguageSwitcher';
import { MorphingText } from './ui/LiquidText';
import { AccountSettings } from './AccountSettings';
import {
    getActiveWorkspaceCategory,
    getVisibleWorkspaceCategories,
    HOME_ROUTE,
    isWorkspaceRouteActive
} from '../lib/navigation/workspaceNavigation';

const NavItem = ({ to, icon: Icon, label, isActive }) => (
    <Link
        to={to}
        className={clsx(
            'flex items-center gap-3 rounded-2xl px-4 py-3 text-sm font-medium transition-colors border',
            isActive
                ? 'border-indigo-200 bg-indigo-50 text-indigo-700'
                : 'border-transparent text-gray-500 hover:border-gray-200 hover:bg-gray-50 hover:text-gray-900'
        )}
    >
        <Icon size={18} className={isActive ? 'text-indigo-600' : 'text-gray-400'} />
        <span>{label}</span>
    </Link>
);

const formatRoleLabel = (value) => String(value || '').replace(/_/g, ' ');

export const Sidebar = () => {
    const { user, logout } = useAuth();
    const { t } = useTranslation();
    const location = useLocation();
    const [showAccountModal, setShowAccountModal] = useState(false);
    const roles = Array.isArray(user?.roles) ? user.roles : (user?.role ? [user.role] : []);
    const workspaces = useMemo(() => getVisibleWorkspaceCategories(roles), [roles]);
    const activeWorkspace = useMemo(() => getActiveWorkspaceCategory(location.pathname, roles), [location.pathname, roles]);

    const roleLabels = roles.length > 0
        ? roles.map((role) => t(`roles.${role}`, { defaultValue: formatRoleLabel(role) })).join(', ')
        : 'Guest';

    return (
        <aside className="sidebar">
            <div className="relative z-10 flex h-16 shrink-0 items-center justify-center border-b border-gray-200 px-6">
                <MorphingText
                    texts={['Ambar', 'Lab', 'System']}
                    className="!h-10 text-2xl font-black text-indigo-700 md:text-2xl lg:text-2xl"
                />
            </div>

            <div className="flex flex-col gap-4 px-4 py-5">
                <NavItem
                    to={HOME_ROUTE}
                    icon={Home}
                    label="Workspace Home"
                    isActive={location.pathname === HOME_ROUTE || location.pathname === '/'}
                />

                {activeWorkspace ? (
                    <>
                        <div className="overflow-hidden rounded-[26px] border border-gray-200 bg-[linear-gradient(180deg,#ffffff_0%,#f8fafc_100%)] p-4 shadow-[0_20px_45px_-42px_rgba(15,23,42,0.6)]">
                            <div className="text-[10px] font-bold uppercase tracking-[0.26em] text-gray-400">
                                Current Workspace
                            </div>
                            <div className="mt-4 flex items-start justify-between gap-3">
                                <div>
                                    <span className="inline-flex rounded-full border border-gray-200 bg-gray-100 px-3 py-1 text-[10px] font-semibold uppercase tracking-[0.2em] text-gray-600">
                                        {activeWorkspace.badge}
                                    </span>
                                    <h2 className="mt-3 text-lg font-black leading-tight tracking-[-0.03em] text-gray-900">
                                        {activeWorkspace.title}
                                    </h2>
                                    <p className="mt-2 text-sm leading-6 text-gray-500">
                                        {activeWorkspace.description}
                                    </p>
                                </div>
                                <div className={clsx('flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl', activeWorkspace.theme.icon)}>
                                    <activeWorkspace.icon size={20} strokeWidth={2.2} />
                                </div>
                            </div>
                        </div>

                        <div className="flex flex-col gap-2">
                            {activeWorkspace.items.map((item) => (
                                <NavItem
                                    key={item.to}
                                    to={item.to}
                                    icon={item.icon}
                                    label={item.label}
                                    isActive={isWorkspaceRouteActive(location.pathname, item.to)}
                                />
                            ))}
                        </div>
                    </>
                ) : (
                    <div className="rounded-[26px] border border-gray-200 bg-[linear-gradient(180deg,#ffffff_0%,#f8fafc_100%)] p-4 shadow-[0_20px_45px_-42px_rgba(15,23,42,0.6)]">
                        <div className="text-[10px] font-bold uppercase tracking-[0.26em] text-gray-400">
                            Workflow First
                        </div>
                        <h2 className="mt-3 text-lg font-black leading-tight tracking-[-0.03em] text-gray-900">
                            Pick a workspace from the home hub.
                        </h2>
                        <p className="mt-2 text-sm leading-6 text-gray-500">
                            The sidebar now stays narrow on purpose. Choose a big category first, then work inside that focused route set.
                        </p>
                        <div className="mt-4 flex flex-wrap gap-2">
                            {workspaces.map((workspace) => (
                                <span
                                    key={workspace.id}
                                    className="rounded-full border border-gray-200 bg-white px-3 py-1 text-[11px] font-semibold text-gray-600"
                                >
                                    {workspace.title}
                                </span>
                            ))}
                        </div>
                    </div>
                )}
            </div>

            <div className="mt-auto px-6 pb-4">
                <LanguageSwitcher />
            </div>

            <div className="border-t border-[#E5E7EB] p-6">
                <button
                    onClick={() => setShowAccountModal(true)}
                    className="mx-[-0.5rem] mb-4 flex w-full items-center gap-3 rounded-lg p-2 text-left transition-colors hover:bg-gray-50"
                >
                    <div className="flex h-9 w-9 items-center justify-center rounded-full bg-indigo-100 text-sm font-bold text-indigo-700">
                        {user?.avatar ? (
                            <img src={user.avatar} alt="Profile" className="h-full w-full rounded-full object-cover" />
                        ) : (
                            'U'
                        )}
                    </div>
                    <div>
                        <div className="text-sm font-medium text-gray-900">{user?.fullName || 'User'}</div>
                        <div className="text-xs text-gray-500">{roleLabels}</div>
                    </div>
                </button>
                <button
                    onClick={logout}
                    className="flex w-full items-center gap-2 text-sm text-gray-500 transition-colors hover:text-red-600"
                >
                    <LogOut size={16} />
                    <span>{t('nav.logout')}</span>
                </button>
            </div>

            {showAccountModal && (
                <div
                    className="fixed inset-0 z-[100] flex items-center justify-center bg-gray-900/50 p-4 backdrop-blur-sm"
                    onClick={() => setShowAccountModal(false)}
                >
                    <div
                        className="max-h-[90vh] w-full max-w-4xl overflow-y-auto rounded-xl bg-white shadow-2xl"
                        onClick={(event) => event.stopPropagation()}
                    >
                        <div className="sticky top-0 z-10 flex items-center justify-between border-b border-gray-200 bg-white px-6 py-4">
                            <h2 className="text-xl font-bold text-gray-900">Account Settings</h2>
                            <button
                                onClick={() => setShowAccountModal(false)}
                                className="rounded-full p-2 transition-colors hover:bg-gray-100"
                            >
                                <X size={20} />
                            </button>
                        </div>
                        <AccountSettings />
                    </div>
                </div>
            )}
        </aside>
    );
};
