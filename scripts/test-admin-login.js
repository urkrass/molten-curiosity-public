import { createClient } from '@supabase/supabase-js';

const supabaseUrl = 'http://127.0.0.1:54321';
const anonKey = "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZS1kZW1vIiwicm9sZSI6ImFub24iLCJleHAiOjE5ODM4MTI5OTZ9.CRXP1A7WOeoJeXxjNni43kdQwgnWNReilDMblYTn_I0";

const supabase = createClient(supabaseUrl, anonKey);
const localTestPassword = process.env.LOCAL_TEST_PASSWORD;

if (!localTestPassword) {
    console.error('Missing LOCAL_TEST_PASSWORD. Set it to the local admin test account password before running this script.');
    process.exit(1);
}

async function testLogin() {
    console.log('\n=== Testing Admin Login ===\n');

    // Step 1: Login
    const { data: authData, error: loginError } = await supabase.auth.signInWithPassword({
        email: 'admin@example.com',
        password: localTestPassword
    });

    if (loginError) {
        console.error('❌ Login failed:', loginError.message);
        return;
    }

    console.log('✅ Login successful');
    console.log('   User ID:', authData.user.id);

    // Step 2: Fetch Profile
    const { data: profile, error: profileError } = await supabase
        .from('profiles')
        .select('*')
        .eq('id', authData.user.id)
        .single();

    if (profileError) {
        console.error('❌ Profile fetch failed:', profileError.message);
        console.error('   Details:', profileError);
    } else {
        console.log('✅ Profile fetched successfully');
        console.log('   Profile data:', JSON.stringify(profile, null, 2));
        console.log('\n   Role:', profile.role);
        console.log('   Full Name:', profile.full_name);
    }

    // Step 3: Check what the merged user object would look like
    const mergedUser = { ...authData.user, ...profile };
    console.log('\n=== Merged User Object (what AuthContext should have) ===');
    console.log('   Has role field?', 'role' in mergedUser);
    console.log('   Role value:', mergedUser.role);
    console.log('   hasRole("admin") would return:', mergedUser.role === 'admin');

    // Cleanup
    await supabase.auth.signOut();
}

testLogin();
