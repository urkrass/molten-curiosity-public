import React, { useEffect, useMemo, useState } from 'react';
import clsx from 'clsx';
import { KeyRound, ShieldCheck, UserPlus, Users } from 'lucide-react';
import { useAdminAction } from '../../../hooks/useAdminAction';
import { ControlPlaneStatusBanner } from './ControlPlaneStatusBanner';

const AVAILABLE_ROLES = ['master_admin', 'admin', 'lab_tech', 'director', 'teacher', 'student'];

const emptyCreateForm = {
    email: '',
    fullName: '',
    displayName: '',
    roles: ['student']
};

const toRoleSet = (roles = []) => Array.from(new Set((roles || []).filter(Boolean)));

export const UserManagementPanel = ({ controlPlaneStatus }) => {
    const { invoke, loading } = useAdminAction();
    const [users, setUsers] = useState([]);
    const [isLoadingUsers, setIsLoadingUsers] = useState(true);
    const [selectedUserId, setSelectedUserId] = useState(null);
    const [createForm, setCreateForm] = useState(emptyCreateForm);
    const [editForm, setEditForm] = useState({ fullName: '', displayName: '', roles: [], accountStatus: 'active' });
    const [credentialNotice, setCredentialNotice] = useState(null);
    const canRunControlPlaneActions = controlPlaneStatus?.canRunActions ?? true;

    const loadUsers = async () => {
        if (!canRunControlPlaneActions) {
            setIsLoadingUsers(false);
            return;
        }

        setIsLoadingUsers(true);
        try {
            const data = await invoke('list_users');
            const nextUsers = Array.isArray(data?.users) ? data.users : [];
            setUsers(nextUsers);

            if (!selectedUserId && nextUsers.length > 0) {
                setSelectedUserId(nextUsers[0].id);
            } else if (selectedUserId && !nextUsers.some((user) => user.id === selectedUserId)) {
                setSelectedUserId(nextUsers[0]?.id || null);
            }
        } finally {
            setIsLoadingUsers(false);
        }
    };

    useEffect(() => {
        if (!canRunControlPlaneActions) {
            setIsLoadingUsers(false);
            return;
        }
        loadUsers();
    }, [canRunControlPlaneActions]);

    const selectedUser = useMemo(
        () => users.find((user) => user.id === selectedUserId) || null,
        [users, selectedUserId]
    );

    useEffect(() => {
        if (!selectedUser) {
            setEditForm({ fullName: '', displayName: '', roles: [], accountStatus: 'active' });
            return;
        }

        setEditForm({
            fullName: selectedUser.fullName || '',
            displayName: selectedUser.displayName || '',
            roles: toRoleSet(selectedUser.roles),
            accountStatus: selectedUser.accountStatus || 'active'
        });
    }, [selectedUser]);

    const toggleRole = (role, formKey) => {
        const updater = formKey === 'create' ? setCreateForm : setEditForm;
        updater((current) => {
            const nextRoles = current.roles.includes(role)
                ? current.roles.filter((entry) => entry !== role)
                : [...current.roles, role];

            return {
                ...current,
                roles: nextRoles.length > 0 ? nextRoles : ['student']
            };
        });
    };

    const handleCreateUser = async (event) => {
        event.preventDefault();
        if (!canRunControlPlaneActions) return;
        const response = await invoke('create_user', {
            email: createForm.email,
            fullName: createForm.fullName,
            displayName: createForm.displayName || createForm.fullName,
            roles: createForm.roles
        });

        setCredentialNotice({
            email: response?.user?.email || createForm.email,
            temporaryPassword: response?.temporaryPassword || null,
            title: 'Temporary password generated'
        });
        setCreateForm(emptyCreateForm);
        await loadUsers();
        if (response?.user?.id) {
            setSelectedUserId(response.user.id);
        }
    };

    const handleUpdateProfile = async () => {
        if (!selectedUser || !canRunControlPlaneActions) return;
        await invoke('update_user_profile', {
            userId: selectedUser.id,
            fullName: editForm.fullName,
            displayName: editForm.displayName || editForm.fullName
        });
        await loadUsers();
    };

    const handleSaveRoles = async () => {
        if (!selectedUser || !canRunControlPlaneActions) return;
        await invoke('set_user_roles', {
            userId: selectedUser.id,
            roles: editForm.roles
        });
        await loadUsers();
    };

    const handleToggleStatus = async () => {
        if (!selectedUser || !canRunControlPlaneActions) return;
        const nextStatus = selectedUser.accountStatus === 'disabled' ? 'active' : 'disabled';
        await invoke('set_user_status', {
            userId: selectedUser.id,
            status: nextStatus
        });
        await loadUsers();
    };

    const handleResetPassword = async () => {
        if (!selectedUser || !canRunControlPlaneActions) return;
        const response = await invoke('reset_user_password', {
            userId: selectedUser.id
        });

        setCredentialNotice({
            email: selectedUser.email,
            temporaryPassword: response?.temporaryPassword || null,
            title: 'Temporary password reset'
        });
        await loadUsers();
    };

    return (
        <div className="grid grid-cols-1 xl:grid-cols-[360px_minmax(0,1fr)] gap-6 animate-fade-in">
            <div className="space-y-6">
                <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-6 space-y-4">
                    <div className="flex items-center gap-2 text-lg font-semibold text-gray-900">
                        <UserPlus size={20} />
                        <h3>Create User</h3>
                    </div>

                    <ControlPlaneStatusBanner status={controlPlaneStatus} compact />

                    <form onSubmit={handleCreateUser} className="space-y-4">
                        <input
                            className="input w-full"
                            type="email"
                            placeholder="Email"
                            value={createForm.email}
                            onChange={(event) => setCreateForm((current) => ({ ...current, email: event.target.value }))}
                            required
                        />
                        <input
                            className="input w-full"
                            type="text"
                            placeholder="Full name"
                            value={createForm.fullName}
                            onChange={(event) => setCreateForm((current) => ({ ...current, fullName: event.target.value }))}
                            required
                        />
                        <input
                            className="input w-full"
                            type="text"
                            placeholder="Display name (optional)"
                            value={createForm.displayName}
                            onChange={(event) => setCreateForm((current) => ({ ...current, displayName: event.target.value }))}
                        />

                        <div>
                            <div className="text-xs font-bold text-gray-500 uppercase tracking-wide mb-2">Roles</div>
                            <div className="flex flex-wrap gap-2">
                                {AVAILABLE_ROLES.map((role) => (
                                    <button
                                        key={role}
                                        type="button"
                                        className={clsx(
                                            'px-3 py-1.5 rounded-full text-xs font-semibold border transition-colors',
                                            createForm.roles.includes(role)
                                                ? 'bg-indigo-50 text-indigo-700 border-indigo-200'
                                                : 'bg-white text-gray-500 border-gray-200 hover:border-gray-300'
                                        )}
                                        onClick={() => toggleRole(role, 'create')}
                                    >
                                        {role}
                                    </button>
                                ))}
                            </div>
                        </div>

                        <button type="submit" className="btn btn-primary w-full" disabled={loading || !canRunControlPlaneActions}>
                            {loading ? 'Creating...' : 'Create user'}
                        </button>
                    </form>
                </div>

                <div className="bg-white rounded-xl shadow-sm border border-gray-200 overflow-hidden">
                    <div className="px-6 py-4 border-b border-gray-100 flex items-center gap-2 text-lg font-semibold text-gray-900">
                        <Users size={20} />
                        <h3>School Accounts</h3>
                    </div>

                    <div className="max-h-[540px] overflow-y-auto divide-y divide-gray-100">
                        {isLoadingUsers ? (
                            <div className="p-6 text-sm text-gray-400">Loading users...</div>
                        ) : !canRunControlPlaneActions ? (
                            <div className="p-6 text-sm text-gray-400">Control plane runtime is unavailable. User management actions are disabled until edge functions are running.</div>
                        ) : users.length === 0 ? (
                            <div className="p-6 text-sm text-gray-400">No users found.</div>
                        ) : users.map((user) => (
                            <button
                                key={user.id}
                                type="button"
                                onClick={() => setSelectedUserId(user.id)}
                                className={clsx(
                                    'w-full text-left px-6 py-4 transition-colors',
                                    selectedUserId === user.id ? 'bg-indigo-50/70' : 'hover:bg-gray-50'
                                )}
                            >
                                <div className="flex items-center justify-between gap-3">
                                    <div className="min-w-0">
                                        <div className="font-semibold text-gray-900 truncate">{user.fullName || user.email}</div>
                                        <div className="text-xs text-gray-500 truncate">{user.email}</div>
                                    </div>
                                    <span className={clsx(
                                        'badge uppercase',
                                        user.accountStatus === 'disabled' ? 'badge-danger' : 'badge-success'
                                    )}>
                                        {user.accountStatus}
                                    </span>
                                </div>
                                <div className="flex flex-wrap gap-1 mt-3">
                                    {toRoleSet(user.roles).map((role) => (
                                        <span key={role} className="badge badge-neutral text-[10px] uppercase">{role}</span>
                                    ))}
                                </div>
                            </button>
                        ))}
                    </div>
                </div>
            </div>

            <div className="space-y-6">
                {credentialNotice && (
                    <div className="bg-amber-50 border border-amber-100 rounded-xl p-5">
                        <div className="flex items-center gap-2 text-amber-900 font-semibold">
                            <KeyRound size={18} />
                            <span>{credentialNotice.title}</span>
                        </div>
                        <p className="text-sm text-amber-800 mt-2">
                            Share these credentials securely. This password is shown once.
                        </p>
                        <div className="mt-4 grid grid-cols-1 md:grid-cols-2 gap-3 text-sm">
                            <div className="rounded-lg bg-white border border-amber-100 px-4 py-3">
                                <div className="text-xs uppercase tracking-wide text-amber-700">Email</div>
                                <div className="font-semibold text-gray-900 mt-1 break-all">{credentialNotice.email}</div>
                            </div>
                            <div className="rounded-lg bg-white border border-amber-100 px-4 py-3">
                                <div className="text-xs uppercase tracking-wide text-amber-700">Temporary password</div>
                                <div className="font-semibold text-gray-900 mt-1 break-all">{credentialNotice.temporaryPassword || 'Unavailable'}</div>
                            </div>
                        </div>
                    </div>
                )}

                <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-6 space-y-6">
                    <div className="flex items-center gap-2 text-lg font-semibold text-gray-900">
                        <ShieldCheck size={20} />
                        <h3>User Details</h3>
                    </div>

                    {!selectedUser ? (
                        <div className="text-sm text-gray-400">Select an account to manage it.</div>
                    ) : (
                        <>
                            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                <label className="block">
                                    <span className="text-xs font-bold text-gray-500 uppercase tracking-wide mb-2 block">Email</span>
                                    <input className="input w-full bg-gray-50" value={selectedUser.email || ''} disabled />
                                </label>
                                <label className="block">
                                    <span className="text-xs font-bold text-gray-500 uppercase tracking-wide mb-2 block">Status</span>
                                    <input className="input w-full bg-gray-50" value={selectedUser.accountStatus || 'active'} disabled />
                                </label>
                            </div>

                            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                <label className="block">
                                    <span className="text-xs font-bold text-gray-500 uppercase tracking-wide mb-2 block">Full name</span>
                                    <input
                                        className="input w-full"
                                        value={editForm.fullName}
                                        onChange={(event) => setEditForm((current) => ({ ...current, fullName: event.target.value }))}
                                    />
                                </label>
                                <label className="block">
                                    <span className="text-xs font-bold text-gray-500 uppercase tracking-wide mb-2 block">Display name</span>
                                    <input
                                        className="input w-full"
                                        value={editForm.displayName}
                                        onChange={(event) => setEditForm((current) => ({ ...current, displayName: event.target.value }))}
                                    />
                                </label>
                            </div>

                            <div>
                                <div className="text-xs font-bold text-gray-500 uppercase tracking-wide mb-2">Assigned roles</div>
                                <div className="flex flex-wrap gap-2">
                                    {AVAILABLE_ROLES.map((role) => (
                                        <button
                                            key={role}
                                            type="button"
                                            className={clsx(
                                                'px-3 py-1.5 rounded-full text-xs font-semibold border transition-colors',
                                                editForm.roles.includes(role)
                                                    ? 'bg-indigo-50 text-indigo-700 border-indigo-200'
                                                    : 'bg-white text-gray-500 border-gray-200 hover:border-gray-300'
                                            )}
                                            onClick={() => toggleRole(role, 'edit')}
                                        >
                                            {role}
                                        </button>
                                    ))}
                                </div>
                            </div>

                            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-3">
                                <button type="button" className="btn btn-secondary" onClick={handleUpdateProfile} disabled={loading || !canRunControlPlaneActions}>
                                    Save profile
                                </button>
                                <button type="button" className="btn btn-secondary" onClick={handleSaveRoles} disabled={loading || !canRunControlPlaneActions}>
                                    Save roles
                                </button>
                                <button type="button" className="btn btn-secondary" onClick={handleResetPassword} disabled={loading || !canRunControlPlaneActions}>
                                    Reset password
                                </button>
                                <button
                                    type="button"
                                    className={clsx('btn', selectedUser.accountStatus === 'disabled' ? 'btn-primary' : 'btn-secondary')}
                                    onClick={handleToggleStatus}
                                    disabled={loading || !canRunControlPlaneActions}
                                >
                                    {selectedUser.accountStatus === 'disabled' ? 'Enable account' : 'Disable account'}
                                </button>
                            </div>
                        </>
                    )}
                </div>
            </div>
        </div>
    );
};
