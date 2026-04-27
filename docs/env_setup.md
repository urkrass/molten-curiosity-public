# Environment Setup & Guardrails

## Supported Environments

We use `VITE_APP_ENV` to define the runtime environment.

| Environment | Key | Description | Destructive Actions |
| :--- | :--- | :--- | :--- |
| **Production** | `production` | Live system. Real user data. | **Restricted** |
| **Staging** | `staging` | Pre-prod testing. Replica of prod. | Allowed |
| **Development** | `development` | Local dev or shared dev server. | Allowed |
| **Test** | `test` | Automated E2E tests (CI/CD). | Allowed |

## Environment Variables

### Core

- `VITE_SUPABASE_URL`: Supabase project URL.
- `VITE_SUPABASE_ANON_KEY`: Public API key.
- `VITE_APP_ENV`: Defines current environment (see above).

### Safety Overrides

- `VITE_ALLOW_PROD_DESTRUCTIVE`: Set to `true` to enable "Seed" and "Reset" buttons in Production. **Use with extreme caution.**

## Test Isolation

Automated tests should run with `VITE_APP_ENV=test` to ensure they use distinct test users or tenants if configured.
