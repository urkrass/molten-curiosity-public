import React, { useState, useEffect, useRef } from 'react';
import { useAuth } from '../context/AuthContext';
import { User, Bell, Shield, Camera } from 'lucide-react';
import { useTranslation } from 'react-i18next';

export const AccountSettings = () => {
    const { t } = useTranslation();
    const { user, updateProfile } = useAuth();
    const [emailNotifications, setEmailNotifications] = useState(true);
    const [pushNotifications, setPushNotifications] = useState(false);
    const fileInputRef = useRef(null);
    const [avatarPreview, setAvatarPreview] = useState(null);
    const roleList = Array.isArray(user?.roles) ? user.roles : [user?.role].filter(Boolean);

    const handleImageUploadClick = () => {
        fileInputRef.current.click();
    };

    const handleFileChange = (event) => {
        const file = event.target.files[0];
        if (file) {
            const reader = new FileReader();
            reader.onloadend = () => {
                const result = reader.result;
                setAvatarPreview(result);
                updateProfile({ avatar: result }); // Persist changes
            };
            reader.readAsDataURL(file);
        }
    };

    if (!user) {
        return <div className="p-8 text-center">{t('settings.login_prompt')}</div>;
    }

    return (
        <div className="max-w-4xl mx-auto p-8 animate-fade-in">
            <h1 className="text-3xl font-bold text-gray-900 mb-8">{t('settings.title')}</h1>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
                {/* Profile Card */}
                <div className="col-span-1">
                    <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-6 flex flex-col items-center text-center">
                        <div className="relative group">
                            <div className="w-24 h-24 rounded-full bg-indigo-100 flex items-center justify-center text-indigo-700 font-bold text-3xl mb-4 overflow-hidden border-4 border-white shadow-md">
                                {avatarPreview || user.avatar ? (
                                    <img src={avatarPreview || user.avatar} alt="Profile" className="w-full h-full object-cover" />
                                ) : (
                                    'U'
                                )}
                            </div>
                            <button
                                onClick={handleImageUploadClick}
                                className="absolute bottom-4 right-0 p-1.5 bg-indigo-600 text-white rounded-full shadow-lg hover:bg-indigo-700 transition-colors"
                                title="Upload Photo"
                            >
                                <Camera size={14} />
                            </button>
                            <input
                                type="file"
                                ref={fileInputRef}
                                onChange={handleFileChange}
                                className="hidden"
                                accept="image/*"
                            />
                        </div>

                        <h2 className="text-xl font-bold text-gray-900">{user.fullName || user.email}</h2>
                        <div className="flex flex-wrap justify-center gap-2 mt-2">
                            {roleList.length > 0 ? roleList.map((role) => (
                                <span key={role} className="badge badge-neutral uppercase">
                                    {t(`roles.${role}`, { defaultValue: role.replace(/_/g, ' ') })}
                                </span>
                            )) : (
                                <span className="text-sm text-gray-500">User</span>
                            )}
                        </div>
                        <div className={`badge mt-3 ${user.accountStatus === 'disabled' ? 'badge-danger' : 'badge-success'}`}>
                            {user.accountStatus === 'disabled' ? 'Disabled' : t('settings.active_status')}
                        </div>
                        {user.mustChangePassword && (
                            <div className="mt-3 text-xs text-amber-700 bg-amber-50 border border-amber-100 rounded-lg px-3 py-2">
                                Password change required before normal access.
                            </div>
                        )}

                        <div className="w-full mt-6 pt-6 border-t border-gray-100 text-left">
                            <div className="flex items-center gap-2 text-sm text-gray-600 mb-2">
                                <User size={16} />
                                <span>{user.email}</span>
                            </div>
                            <div className="flex items-center gap-2 text-sm text-gray-600">
                                <Shield size={16} />
                                <span>ID: {user.id}</span>
                            </div>
                        </div>
                    </div>
                </div>

                {/* Settings & Preferences */}
                <div className="col-span-2 space-y-6">
                    {/* Preferences removed - Notifications only */}
                    <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-6">
                        <h3 className="text-lg font-bold text-gray-900 mb-4 flex items-center gap-2">
                            <Bell size={20} /> {t('settings.notifications')}
                        </h3>

                        <div className="space-y-4">
                            <div className="flex items-center justify-between py-2">
                                <div>
                                    <div className="font-medium text-gray-900 dark:text-gray-200">{t('settings.email_alerts')}</div>
                                    <div className="text-xs text-gray-500 dark:text-gray-400">{t('settings.email_alerts_desc')}</div>
                                </div>
                                <input
                                    type="checkbox"
                                    checked={emailNotifications}
                                    onChange={() => setEmailNotifications(!emailNotifications)}
                                    className="h-4 w-4 text-indigo-600 rounded border-gray-300 focus:ring-indigo-500 dark:bg-gray-700 dark:border-gray-600"
                                />
                            </div>

                            <hr className="border-gray-100 dark:border-gray-700" />

                            <div className="flex items-center justify-between py-2">
                                <div>
                                    <div className="font-medium text-gray-900 dark:text-gray-200">{t('settings.push_notifications')}</div>
                                    <div className="text-xs text-gray-500 dark:text-gray-400">{t('settings.push_notifications_desc')}</div>
                                </div>
                                <input
                                    type="checkbox"
                                    checked={pushNotifications}
                                    onChange={() => setPushNotifications(!pushNotifications)}
                                    className="h-4 w-4 text-indigo-600 rounded border-gray-300 focus:ring-indigo-500 dark:bg-gray-700 dark:border-gray-600"
                                />
                            </div>
                        </div>
                    </div>

                </div>
            </div>
        </div>
    );
};
