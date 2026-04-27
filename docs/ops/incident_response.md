# Incident Response Playbook

## 1. Service Outage

**Triggers**: 5xx Error Spike, Synthetic Probe Failures.

### Service Outage Steps

1. **Check Status Page**: Verify Supabase/Vercel status.
2. **Check Error Logs**: Look at `system_errors` table in Admin Console.
3. **Restart Services**: Redeploy Vercel project or Restart Supabase Database (last resort).
4. **Communicate**: Post banner on Login page (if possible).

## 2. Data Corruption / Accidental Deletion

**Triggers**: User Report, Integrity Check Failure.

### Data Recovery Steps

1. **Stop Writes**: Enable "Maintenance Mode" (RLS Policy or Pause Project).
2. **Identify Scope**: Determine affected rows/tables.
3. **Recover**:
    - *Small Scale*: Use `pg_audit` or logs to reconstruct data manually.
    - *Large Scale*: Initiate PITR restore to clone project, export missing data, import to prod.

## 3. Security Breach

**Triggers**: Suspicious Login Activity, Unusual API Volume.

### Security Breach Steps

1. **Rotate Secrets**: `SUPABASE_SERVICE_ROLE_KEY`, Database Password.
2. **Revoke Sessions**: Execute "Sign out all users".
3. **Patch**: Apply hotfix for vulnerability.
