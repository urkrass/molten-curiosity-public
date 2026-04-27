import React, { createContext, useContext, useEffect, useState } from 'react';
import { isSupabaseEnabled, supabase, supabaseConfigIssue } from '../lib/supabase';
import { SplashScreen } from '../components/ui/SplashScreen';

const AuthContext = createContext();

const normalizeRole = (value) => {
    const normalized = String(value || '').trim().toLowerCase();
    if (!normalized) return null;
    if (normalized === 'lab_technician') return 'lab_tech';
    return normalized;
};

const normalizeRoles = (values) => {
    const list = Array.isArray(values) ? values : [values];
    const seen = new Set();

    list.forEach((value) => {
        const normalized = normalizeRole(value);
        if (normalized) seen.add(normalized);
    });

    return Array.from(seen);
};

const mergeUserState = (sessionUser, profile, roles) => {
    const normalizedRoles = normalizeRoles([
        ...(roles || []),
        ...(Array.isArray(sessionUser?.app_metadata?.roles) ? sessionUser.app_metadata.roles : []),
        sessionUser?.app_metadata?.role,
        profile?.role
    ]);

    return {
        ...sessionUser,
        ...profile,
        fullName: profile?.full_name || profile?.fullName || sessionUser?.user_metadata?.full_name || null,
        displayName: profile?.display_name || profile?.displayName || sessionUser?.user_metadata?.display_name || sessionUser?.user_metadata?.full_name || null,
        accountStatus: profile?.account_status || profile?.accountStatus || 'active',
        mustChangePassword: Boolean(profile?.must_change_password ?? profile?.mustChangePassword),
        roles: normalizedRoles,
        role: profile?.role || normalizedRoles[0] || null
    };
};

export const useAuth = () => useContext(AuthContext);

export const AuthProvider = ({ children }) => {
    const [user, setUser] = useState(null);
    const [session, setSession] = useState(null);
    const [loading, setLoading] = useState(true);
    const [authReady, setAuthReady] = useState(false);

    useEffect(() => {
        if (!isSupabaseEnabled) {
            setAuthReady(true);
            setLoading(false);
            setUser(null);
            setSession(null);
            return undefined;
        }

        let isMounted = true;
        const fallbackTimer = setTimeout(() => {
            if (!isMounted) return;
            setAuthReady(true);
            setLoading(false);
        }, 12000);

        const withTimeout = (promise, ms = 3000, label = 'Auth session') => (
            Promise.race([
                promise,
                new Promise((_, reject) => setTimeout(() => reject(new Error(`${label} timed out`)), ms))
            ])
        );

        const clearAuthState = () => {
            if (!isMounted) return;
            setUser(null);
            setSession(null);
        };

        const setUserFromSession = async (nextSession) => {
            if (!isMounted) return;

            if (!nextSession?.user) {
                clearAuthState();
                return;
            }

            try {
                const { data: authUser, error: authError } = await withTimeout(
                    supabase.auth.getUser(nextSession.access_token),
                    5000,
                    'Session Validation'
                );

                if (authError || !authUser?.user) {
                    await supabase.auth.signOut({ scope: 'local' });
                    clearAuthState();
                    return;
                }
            } catch {
                await supabase.auth.signOut({ scope: 'local' });
                clearAuthState();
                return;
            }

            setSession(nextSession);

            try {
                const [{ data: profile, error: profileError }, { data: roleRows, error: rolesError }] = await Promise.all([
                    withTimeout(
                        supabase.from('profiles').select('*').eq('id', nextSession.user.id).single(),
                        5000,
                        'Profile Fetch'
                    ),
                    withTimeout(
                        supabase.from('user_roles').select('role').eq('user_id', nextSession.user.id),
                        5000,
                        'Role Fetch'
                    )
                ]);

                if (profileError && profileError.code !== 'PGRST116') {
                    throw profileError;
                }

                if (rolesError) {
                    throw rolesError;
                }

                const mergedUser = mergeUserState(
                    nextSession.user,
                    profile,
                    (roleRows || []).map((row) => row.role)
                );

                if (mergedUser.accountStatus !== 'active') {
                    await supabase.auth.signOut({ scope: 'local' });
                    clearAuthState();
                    return;
                }

                if (isMounted) {
                    setUser(mergedUser);
                }
            } catch (err) {
                console.warn('Profile fetch failed during auth init:', err);
                if (isMounted) {
                    const fallbackUser = mergeUserState(nextSession.user, null, []);
                    setUser(fallbackUser);
                }
            }
        };

        const initAuth = async () => {
            try {
                const { data: { session: existingSession } } = await withTimeout(supabase.auth.getSession(), 10000);
                await setUserFromSession(existingSession);
            } catch (err) {
                console.warn('Auth initialization failed:', err);
            } finally {
                if (isMounted) {
                    clearTimeout(fallbackTimer);
                    setAuthReady(true);
                    setLoading(false);
                }
            }
        };

        const authChange = supabase.auth.onAuthStateChange(async (_event, nextSession) => {
            await setUserFromSession(nextSession);
            if (!isMounted) return;
            clearTimeout(fallbackTimer);
            setAuthReady(true);
            setLoading(false);
        });

        initAuth();

        return () => {
            isMounted = false;
            clearTimeout(fallbackTimer);
            authChange?.data?.subscription?.unsubscribe();
        };
    }, []);

    const login = async (email, password) => {
        if (!isSupabaseEnabled) {
            return {
                success: false,
                message: supabaseConfigIssue
            };
        }

        const normalizedEmail = String(email || '').trim().toLowerCase();

        const { error } = await supabase.auth.signInWithPassword({
            email: normalizedEmail,
            password
        });

        if (error) {
            return { success: false, message: error.message };
        }

        return { success: true };
    };

    const signup = async () => {
        return { success: false, message: 'Self-registration is disabled. Contact the master administrator.' };
    };

    const logout = async () => {
        if (!isSupabaseEnabled) return;
        await supabase.auth.signOut();
    };

    const updateProfile = async (updates) => {
        if (!isSupabaseEnabled || !user) return;

        const { error } = await supabase
            .from('profiles')
            .update(updates)
            .eq('id', user.id);

        if (!error) {
            setUser((currentUser) => currentUser ? mergeUserState(
                currentUser,
                {
                    ...currentUser,
                    ...updates
                },
                currentUser.roles || []
            ) : currentUser);
        }
    };

    const completePasswordChange = async (password) => {
        if (!isSupabaseEnabled) {
            return { success: false, message: supabaseConfigIssue };
        }

        if (!user) return { success: false, message: 'User not authenticated' };

        const { error: authError } = await supabase.auth.updateUser({
            password,
            data: {
                ...user.user_metadata,
                must_change_password: false
            }
        });

        if (authError) {
            return { success: false, message: authError.message };
        }

        const { error: profileError } = await supabase
            .from('profiles')
            .update({ must_change_password: false })
            .eq('id', user.id);

        if (profileError) {
            return { success: false, message: profileError.message };
        }

        setUser((currentUser) => currentUser ? { ...currentUser, mustChangePassword: false, must_change_password: false } : currentUser);
        return { success: true };
    };

    const getUserRoles = () => normalizeRoles(user?.roles || user?.role || []);

    const hasRole = (roles) => {
        const requiredRoles = normalizeRoles(roles);
        const userRoles = getUserRoles();
        return requiredRoles.some((role) => userRoles.includes(role));
    };

    const hasAnyRole = (roles) => hasRole(roles);

    const hasAllRoles = (roles) => {
        const requiredRoles = normalizeRoles(roles);
        const userRoles = getUserRoles();
        return requiredRoles.every((role) => userRoles.includes(role));
    };

    const isMasterAdmin = () => hasRole('master_admin');
    const canManageAccounts = () => hasRole('master_admin');
    const canAccessAdminConsole = () => isMasterAdmin();

    const value = {
        user,
        login,
        signup,
        logout,
        updateProfile,
        completePasswordChange,
        loading,
        authReady,
        hasRole,
        hasAnyRole,
        hasAllRoles,
        isMasterAdmin,
        canManageAccounts,
        canAccessAdminConsole,
        token: session?.access_token
    };

    return (
        <AuthContext.Provider value={value}>
            {loading ? <SplashScreen /> : children}
        </AuthContext.Provider>
    );
};
