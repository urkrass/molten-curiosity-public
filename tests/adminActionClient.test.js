import { describe, expect, it } from 'vitest';
import { classifyAdminActionFailure } from '../src/lib/adminActionClient';

describe('classifyAdminActionFailure', () => {
    it('maps a 503 edge response to runtime_unavailable', async () => {
        const result = await classifyAdminActionFailure({
            message: 'Edge Function returned a non-2xx status code',
            context: {
                response: new Response(JSON.stringify({ error: 'Service unavailable' }), {
                    status: 503,
                    headers: { 'Content-Type': 'application/json' }
                })
            }
        });

        expect(result.code).toBe('runtime_unavailable');
        expect(result.message).toBe('Control plane runtime is unavailable.');
        expect(result.hint).toContain('Start the local Supabase edge functions');
    });

    it('maps a 403 edge response to forbidden', async () => {
        const result = await classifyAdminActionFailure({
            message: 'Edge Function returned a non-2xx status code',
            context: {
                response: new Response(JSON.stringify({
                    error: 'Forbidden: master-admin role required.',
                    hint: 'Only master_admin can access the control plane.'
                }), {
                    status: 403,
                    headers: { 'Content-Type': 'application/json' }
                })
            }
        });

        expect(result.code).toBe('forbidden');
        expect(result.message).toContain('master-admin');
        expect(result.hint).toContain('master_admin');
    });

    it('maps a 401 edge response to session_invalid', async () => {
        const result = await classifyAdminActionFailure({
            message: 'Edge Function returned a non-2xx status code',
            context: {
                response: new Response(JSON.stringify({ error: 'Invalid token' }), {
                    status: 401,
                    headers: { 'Content-Type': 'application/json' }
                })
            }
        });

        expect(result.code).toBe('session_invalid');
        expect(result.message).toContain('session');
        expect(result.hint).toContain('Sign in again');
    });
});
