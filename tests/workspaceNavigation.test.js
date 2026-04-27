import { describe, expect, it } from 'vitest';
import {
    getActiveWorkspaceCategory,
    getVisibleWorkspaceCategories
} from '../src/lib/navigation/workspaceNavigation';

describe('workspace navigation', () => {
    it('shows only student-safe workspaces for student accounts', () => {
        const workspaces = getVisibleWorkspaceCategories(['student']);

        expect(workspaces.map((workspace) => workspace.id)).toEqual(['people', 'safety', 'sessions']);
        expect(workspaces.find((workspace) => workspace.id === 'sessions')?.items.map((item) => item.to)).toEqual(['/simulations']);
    });

    it('keeps oversight first for master admins and includes the admin console only there', () => {
        const workspaces = getVisibleWorkspaceCategories(['master_admin']);
        const oversight = workspaces.find((workspace) => workspace.id === 'oversight');
        const materials = workspaces.find((workspace) => workspace.id === 'materials');

        expect(workspaces.map((workspace) => workspace.id)).toEqual(['oversight', 'sessions', 'materials', 'safety', 'people']);
        expect(oversight?.items.some((item) => item.to === '/admin')).toBe(true);
        expect(materials?.items.some((item) => item.to === '/inventory/bench')).toBe(true);
        expect(materials?.items.some((item) => item.to === '/inventory/catalog')).toBe(true);
    });

    it('does not expose the admin console to plain admin users', () => {
        const workspaces = getVisibleWorkspaceCategories(['admin']);
        const oversight = workspaces.find((workspace) => workspace.id === 'oversight');

        expect(oversight?.items.some((item) => item.to === '/admin')).toBe(false);
    });

    it('maps nested material routes to the materials workspace', () => {
        const workspace = getActiveWorkspaceCategory('/inventory/abc-123', ['teacher']);

        expect(workspace?.id).toBe('materials');
    });
});
