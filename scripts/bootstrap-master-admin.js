import { createClient } from '@supabase/supabase-js';
import dotenv from 'dotenv';
import { fileURLToPath } from 'url';
import { dirname, join } from 'path';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);
dotenv.config({ path: join(__dirname, '../.env') });

const supabaseUrl = process.env.VITE_SUPABASE_URL || 'http://127.0.0.1:54321';
const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.SUPABASE_SERVICE_KEY;

if (!serviceRoleKey) {
    console.error('Missing SUPABASE_SERVICE_ROLE_KEY or SUPABASE_SERVICE_KEY in environment.');
    process.exit(1);
}

const [, , emailArg, passwordArg, ...nameParts] = process.argv;
const email = (emailArg || process.env.MASTER_ADMIN_EMAIL || 'master-admin@example.com').trim().toLowerCase();
const password = (passwordArg || process.env.MASTER_ADMIN_PASSWORD || 'ChangeMe123!').trim();
const fullName = (nameParts.join(' ').trim() || process.env.MASTER_ADMIN_FULL_NAME || 'Master Admin').trim();

const supabase = createClient(supabaseUrl, serviceRoleKey, {
    auth: {
        autoRefreshToken: false,
        persistSession: false
    }
});

const normalizeRoles = (roles) => Array.from(new Set((roles || []).map((role) => String(role || '').trim().toLowerCase()).filter(Boolean)));

async function listAllUsers() {
    const users = [];
    let page = 1;
    const perPage = 200;

    while (true) {
        const { data, error } = await supabase.auth.admin.listUsers({ page, perPage });
        if (error) throw error;
        const chunk = data?.users || [];
        users.push(...chunk);
        if (chunk.length < perPage) break;
        page += 1;
    }

    return users;
}

async function ensureUser(emailValue) {
    const users = await listAllUsers();
    const existing = users.find((user) => String(user.email || '').toLowerCase() === emailValue);

    if (existing) {
        const { error } = await supabase.auth.admin.updateUserById(existing.id, {
            password,
            user_metadata: {
                full_name: fullName,
                display_name: fullName,
                role: 'master_admin',
                roles: ['master_admin', 'admin'],
                account_status: 'active',
                must_change_password: false
            },
            app_metadata: {
                role: 'master_admin',
                roles: ['master_admin', 'admin'],
                account_status: 'active',
                must_change_password: false
            }
        });

        if (error) throw error;
        return existing.id;
    }

    const { data, error } = await supabase.auth.admin.createUser({
        email: emailValue,
        password,
        email_confirm: true,
        user_metadata: {
            full_name: fullName,
            display_name: fullName,
            role: 'master_admin',
            roles: ['master_admin', 'admin'],
            account_status: 'active',
            must_change_password: false
        },
        app_metadata: {
            role: 'master_admin',
            roles: ['master_admin', 'admin'],
            account_status: 'active',
            must_change_password: false
        }
    });

    if (error || !data?.user?.id) {
        throw error || new Error('Failed to create master admin');
    }

    return data.user.id;
}

async function ensureProfileAndRoles(userId) {
    const roles = normalizeRoles(['master_admin', 'admin']);

    const { error: profileError } = await supabase.from('profiles').upsert({
        id: userId,
        email,
        full_name: fullName,
        display_name: fullName,
        role: 'master_admin',
        account_status: 'active',
        must_change_password: false,
        updated_at: new Date().toISOString()
    }, { onConflict: 'id' });

    if (profileError) throw profileError;

    const { error: deleteError } = await supabase
        .from('user_roles')
        .delete()
        .eq('user_id', userId);

    if (deleteError) throw deleteError;

    const { error: rolesError } = await supabase.from('user_roles').upsert(
        roles.map((role) => ({
            user_id: userId,
            role
        })),
        { onConflict: 'user_id,role' }
    );

    if (rolesError) throw rolesError;
}

async function main() {
    console.log(`Bootstrapping master admin for ${email} on ${supabaseUrl}`);
    const userId = await ensureUser(email);
    await ensureProfileAndRoles(userId);
    console.log(`Master admin ready.\nEmail: ${email}\nPassword: ${password}\nUser ID: ${userId}`);
}

main().catch((error) => {
    console.error('Failed to bootstrap master admin:', error.message || error);
    process.exit(1);
});
