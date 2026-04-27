import React, { useState } from 'react';
import { ShieldAlert, Lock } from 'lucide-react';
import { useAuth } from '../context/AuthContext';

export const ForcePasswordChange = () => {
    const { completePasswordChange, user } = useAuth();
    const [password, setPassword] = useState('');
    const [confirmPassword, setConfirmPassword] = useState('');
    const [error, setError] = useState('');
    const [loading, setLoading] = useState(false);

    const handleSubmit = async (event) => {
        event.preventDefault();
        setError('');

        if (password.length < 8) {
            setError('Password must be at least 8 characters long.');
            return;
        }

        if (password !== confirmPassword) {
            setError('Passwords do not match.');
            return;
        }

        setLoading(true);
        const result = await completePasswordChange(password);
        if (!result.success) {
            setError(result.message || 'Unable to update password.');
        }
        setLoading(false);
    };

    return (
        <div className="min-h-screen flex items-center justify-center bg-slate-950 p-4">
            <div className="w-full max-w-md rounded-2xl bg-white shadow-2xl border border-gray-200 p-8 space-y-6">
                <div className="space-y-3 text-center">
                    <div className="mx-auto w-14 h-14 rounded-2xl bg-amber-100 text-amber-700 flex items-center justify-center">
                        <ShieldAlert size={28} />
                    </div>
                    <div>
                        <h1 className="text-2xl font-bold text-gray-900">Change Temporary Password</h1>
                        <p className="text-sm text-gray-500 mt-2">
                            {user?.email || 'Your account'} is using a temporary password. Set a new password before continuing.
                        </p>
                    </div>
                </div>

                {error && (
                    <div className="rounded-lg bg-red-50 border border-red-100 text-red-700 text-sm px-4 py-3">
                        {error}
                    </div>
                )}

                <form onSubmit={handleSubmit} className="space-y-4">
                    <label className="block">
                        <span className="text-sm font-medium text-gray-700 mb-1 block">New password</span>
                        <div className="relative">
                            <Lock size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
                            <input
                                type="password"
                                value={password}
                                onChange={(event) => setPassword(event.target.value)}
                                className="input w-full pl-10"
                                autoComplete="new-password"
                                required
                            />
                        </div>
                    </label>

                    <label className="block">
                        <span className="text-sm font-medium text-gray-700 mb-1 block">Confirm password</span>
                        <div className="relative">
                            <Lock size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
                            <input
                                type="password"
                                value={confirmPassword}
                                onChange={(event) => setConfirmPassword(event.target.value)}
                                className="input w-full pl-10"
                                autoComplete="new-password"
                                required
                            />
                        </div>
                    </label>

                    <button type="submit" className="btn btn-primary w-full" disabled={loading}>
                        {loading ? 'Saving...' : 'Save new password'}
                    </button>
                </form>
            </div>
        </div>
    );
};
