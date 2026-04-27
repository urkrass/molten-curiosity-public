import pg from 'pg';
const { Client } = pg;

const client = new Client({
    connectionString: 'postgresql://labapp:labapp@localhost:5432/labapp',
    ssl: false
});

async function bootstrap() {
    try {
        await client.connect();
        console.log('🔧 Bootstrapping labapp_db with Supabase roles/schemas...');

        // 1. Create Roles (idempotent-ish)
        // Note: Creating roles usually requires superuser. 'labapp' user might be superuser if it's the init user of postgres:16 image.
        // If not, this might fail, but let's try.
        // We use DO blocks to avoid errors if roles exist.

        await client.query(`
      DO $$
      BEGIN
        IF NOT EXISTS (SELECT FROM pg_catalog.pg_roles WHERE rolname = 'anon') THEN
          CREATE ROLE anon NOLOGIN NOINHERIT;
        END IF;
        IF NOT EXISTS (SELECT FROM pg_catalog.pg_roles WHERE rolname = 'authenticated') THEN
          CREATE ROLE authenticated NOLOGIN NOINHERIT;
        END IF;
        IF NOT EXISTS (SELECT FROM pg_catalog.pg_roles WHERE rolname = 'service_role') THEN
          CREATE ROLE service_role NOLOGIN NOINHERIT BYPASSRLS;
        END IF;
      END
      $$;
    `);
        console.log('✅ Roles created');

        // 2. Grant usage to roles (to allow migrations to apply grants)
        await client.query(`
      GRANT USAGE ON SCHEMA public TO anon, authenticated, service_role;
      ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT ALL ON TABLES TO anon, authenticated, service_role;
    `);
        console.log('✅ Grants applied');

        // 3. Create Schemas
        await client.query(`CREATE SCHEMA IF NOT EXISTS auth`);
        await client.query(`CREATE SCHEMA IF NOT EXISTS storage`);
        console.log('✅ Schemas created');

        // 4. Create Mock Auth Functions
        await client.query(`
        CREATE OR REPLACE FUNCTION auth.uid() RETURNS uuid AS $$
        SELECT '00000000-0000-0000-0000-000000000000'::uuid
        $$ LANGUAGE sql STABLE;

        CREATE OR REPLACE FUNCTION auth.role() RETURNS text AS $$
        SELECT 'service_role'::text
        $$ LANGUAGE sql STABLE;

        CREATE OR REPLACE FUNCTION auth.email() RETURNS text AS $$
        SELECT 'admin@example.com'::text
        $$ LANGUAGE sql STABLE;
    `);
        console.log('✅ Mock auth functions created');

        // 5. Create Mock Storage Tables
        await client.query(`
        CREATE TABLE IF NOT EXISTS storage.buckets (
            id text PRIMARY KEY,
            name text NOT NULL,
            public boolean DEFAULT false,
            created_at timestamptz DEFAULT now(),
            updated_at timestamptz DEFAULT now()
        );
        CREATE TABLE IF NOT EXISTS storage.objects (
             id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
             bucket_id text REFERENCES storage.buckets(id),
             name text,
             owner uuid,
             created_at timestamptz DEFAULT now(),
             updated_at timestamptz DEFAULT now(),
             last_accessed_at timestamptz DEFAULT now(),
             metadata jsonb
        );
    `);
        console.log('✅ Mock storage tables created');

        // 6. Create Profiles (Core dependency)
        await client.query(`
        CREATE TABLE IF NOT EXISTS public.profiles (
            id uuid PRIMARY KEY, -- references auth.users
            email text,
            full_name text,
            role text DEFAULT 'user',
            created_at timestamptz DEFAULT now()
        );
    `);
        console.log('✅ Mock profiles table created');

        // 7. Create minimal auth tables if needed by migrations (users, etc)
        // Some migrations ref auth.users. We might need a mock auth.users table.
        await client.query(`
        CREATE TABLE IF NOT EXISTS auth.users (
            id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
            email text,
            created_at timestamptz DEFAULT now()
        );
    `);
        console.log('✅ Mock auth.users created');

    } catch (err) {
        console.error('❌ Bootstrap failed:', err);
    } finally {
        await client.end();
    }
}

bootstrap();
