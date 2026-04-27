# Admin Account Policy

## Purpose
Admin accounts control sensitive operations in the Ambar control plane. These accounts require stronger controls and must be auditable.

## Requirements
- Use a dedicated admin account for operational work only.
- Enable MFA on all admin accounts.
- Do not share admin credentials. Every admin action must be attributable to one person.
- Review admin audit logs weekly and after any major change.

## Operational Notes
- Admin console access is restricted by role and enforced by RLS.
- All admin console actions are logged to `admin_audit_logs`.
- If audit logging fails, admin actions should be treated as failed.

## MFA Recommendation
Enable MFA in your account settings and verify a factor before performing any control plane tasks.
