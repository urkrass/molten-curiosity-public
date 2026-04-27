-- Harden receiving RPC authorization.
--
-- Keep existing RPC signatures stable for deployed clients, but stop using
-- caller-supplied actor ids for privilege checks or audit ownership. The
-- authenticated JWT subject is the only authority source.

-- Receiving RPC hardening split into one-statement migrations for local Supabase replay compatibility.
