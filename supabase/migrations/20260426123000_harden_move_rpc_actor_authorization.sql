-- Harden inventory move RPC authorization.
--
-- Keep the deployed RPC signature stable, but do not trust p_actor_user_id for
-- privilege checks or audit ownership. The authenticated JWT subject is the
-- only authoritative actor for moving active stock containers.

-- Inventory move RPC hardening split into one-statement migrations for local Supabase replay compatibility.
