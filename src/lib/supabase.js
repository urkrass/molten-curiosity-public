import { createClient } from '@supabase/supabase-js';

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL;
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY;

const LOCAL_SUPABASE_HOSTS = new Set(['127.0.0.1', 'localhost', '0.0.0.0']);

const getHostname = (value) => {
    try {
        return new URL(value).hostname;
    } catch {
        return null;
    }
};

const browserHostname = typeof window !== 'undefined' ? window.location.hostname : null;
const supabaseHostname = getHostname(supabaseUrl);
const isLocalSupabaseTarget = LOCAL_SUPABASE_HOSTS.has(String(supabaseHostname || '').toLowerCase());
const isRemoteBrowser = Boolean(
    browserHostname &&
    !LOCAL_SUPABASE_HOSTS.has(String(browserHostname || '').toLowerCase())
);

export const supabaseConfigIssue = !supabaseUrl || !supabaseAnonKey
    ? 'Authentication is not configured. Set VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY for this deployment and rebuild.'
    : isLocalSupabaseTarget && isRemoteBrowser
        ? 'Authentication is misconfigured for this deployment. This build is still pointing at local Supabase (127.0.0.1), so remote browsers cannot sign in.'
        : null;

export const isSupabaseEnabled = !supabaseConfigIssue;

if (!supabaseUrl || !supabaseAnonKey) {
    console.warn('Missing Supabase Environment Variables. Check .env file.');
}

if (supabaseConfigIssue) {
    console.warn(supabaseConfigIssue);
}

export const supabase = createClient(
    supabaseUrl || 'https://placeholder.supabase.co',
    supabaseAnonKey || 'placeholder-key'
);
