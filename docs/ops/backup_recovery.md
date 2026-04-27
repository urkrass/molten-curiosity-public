# Backup & Recovery Procedures

> [!IMPORTANT]
> This project uses Supabase (Managed PostgreSQL). Primary backups are handled automatically by the platform.

## 1. Automated Backups (Point-in-Time Recovery)

Supabase provides daily backups and Point-in-Time Recovery (PITR) depending on the plan.

- **Frequency**: Daily (Midnight UTC)
- **Retention**: 7 days (Free Plan) / 30 days (Pro)
- **Restoration**: Performed via Supabase Dashboard -> Database -> Backups.

## 2. Manual Logical Backups (`pg_dump`)

For off-site archiving or local development seeding, use `pg_dump`.

### Command

```bash
# Requires Supabase CLI or standard Postgres tools
pg_dump -h db.ref.supabase.co -u postgres -W -d postgres > backup_$(date +%F).sql
```

### Restoration

```bash
psql -h localhost -U postgres -d postgres < backup_2023-10-27.sql
```

## 3. Disaster Recovery (DR)

In case of total project deletion or region failure:

1. Initialize new Supabase project.
2. Apply migrations: `supabase db push`.
3. Restore data from latest `.sql` dump.
4. Update secrets in `.env` and Vercel/Netlify.
