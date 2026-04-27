import {
    Archive,
    BarChart3,
    BookOpen,
    Boxes,
    CheckCircle2,
    ClipboardList,
    FlaskConical,
    GraduationCap,
    LayoutDashboard,
    PackagePlus,
    Search,
    Settings,
    ShieldAlert,
    Siren,
    Trash2,
    AlertTriangle,
    Layers3
} from 'lucide-react';

const normalizeRole = (value) => {
    const normalized = String(value || '').trim().toLowerCase();
    if (!normalized) return null;
    if (normalized === 'lab_technician') return 'lab_tech';
    return normalized;
};

const normalizeRoles = (roles) => {
    const values = Array.isArray(roles) ? roles : [roles];
    return Array.from(new Set(values.map(normalizeRole).filter(Boolean)));
};

const hasAnyRole = (userRoles, requiredRoles = []) => {
    if (!Array.isArray(requiredRoles) || requiredRoles.length === 0) return true;
    return normalizeRoles(userRoles).some((role) => requiredRoles.includes(role));
};

const matchesRoute = (pathname, route) => pathname === route || pathname.startsWith(`${route}/`);

export const HOME_ROUTE = '/home';

const BASE_ORDER = ['sessions', 'materials', 'safety', 'people', 'oversight'];

const ROLE_PREFERENCE = {
    master_admin: ['oversight', 'sessions', 'materials', 'safety', 'people'],
    admin: ['oversight', 'materials', 'safety', 'sessions', 'people'],
    lab_tech: ['materials', 'safety', 'sessions', 'people', 'oversight'],
    director: ['oversight', 'safety', 'sessions', 'materials', 'people'],
    teacher: ['sessions', 'materials', 'safety', 'people', 'oversight'],
    student: ['people', 'safety', 'sessions', 'materials', 'oversight']
};

const WORKSPACES = [
    {
        id: 'sessions',
        title: 'Sessions & Activities',
        description: 'Plan, prepare, run sessions.',
        badge: 'Instructional Service',
        icon: FlaskConical,
        spans: 'xl:col-span-4',
        theme: {
            shell: 'bg-[linear-gradient(180deg,#f8fbfc_0%,#eef5f6_100%)] text-slate-950 border-slate-200',
            badge: 'border-slate-200 bg-white/85 text-slate-600',
            icon: 'bg-white/85 text-slate-700 border border-slate-200',
            quick: 'bg-white text-slate-700 hover:bg-slate-50 border border-slate-200',
            cta: 'bg-slate-950 text-white hover:bg-slate-800',
            halo: 'bg-cyan-100/45',
            stat: 'text-slate-950',
            detail: 'text-slate-600'
        },
        items: [
            {
                to: '/curriculum',
                label: 'Service Specs',
                icon: BookOpen,
                roles: ['master_admin', 'admin', 'lab_tech', 'teacher']
            },
            {
                to: '/simulations',
                label: 'Simulations',
                icon: FlaskConical
            },
            {
                to: '/lab-editor',
                label: 'Lab Editor',
                icon: Boxes,
                roles: ['master_admin', 'admin', 'lab_tech']
            }
        ]
    },
    {
        id: 'materials',
        title: 'Materials & Waste',
        description: 'Receive, track, store, dispose.',
        badge: 'Operational Control',
        icon: ClipboardList,
        routes: ['/inventory'],
        spans: 'xl:col-span-4',
        theme: {
            shell: 'bg-[linear-gradient(180deg,#fbfaf7_0%,#f4efe6_100%)] text-slate-950 border-stone-200',
            badge: 'border-stone-200 bg-white/88 text-stone-600',
            icon: 'bg-white/88 text-stone-700 border border-stone-200',
            quick: 'bg-white text-stone-700 hover:bg-stone-50 border border-stone-200',
            cta: 'bg-slate-950 text-white hover:bg-slate-800',
            halo: 'bg-amber-100/45',
            stat: 'text-slate-950',
            detail: 'text-stone-600'
        },
        items: [
            {
                to: '/inventory/bench',
                label: 'Bench',
                icon: LayoutDashboard,
                roles: ['master_admin', 'admin', 'lab_tech', 'director', 'teacher']
            },
            {
                to: '/receiving',
                label: 'Receiving',
                icon: PackagePlus,
                roles: ['master_admin', 'admin', 'lab_tech']
            },
            {
                to: '/inventory/catalog',
                label: 'Inventory',
                icon: ClipboardList,
                roles: ['master_admin', 'admin', 'lab_tech', 'director', 'teacher']
            },
            {
                to: '/storeroom',
                label: 'Storeroom',
                icon: Archive,
                roles: ['master_admin', 'admin', 'lab_tech', 'director', 'teacher']
            },
            {
                to: '/waste',
                label: 'Waste Mgmt',
                icon: LayoutDashboard,
                roles: ['master_admin', 'admin', 'lab_tech', 'teacher']
            },
            {
                to: '/waste/areas',
                label: 'Waste Areas',
                icon: Boxes,
                roles: ['master_admin', 'admin', 'lab_tech', 'teacher']
            },
            {
                to: '/waste-station',
                label: 'Scan Station',
                icon: Search,
                roles: ['master_admin', 'admin', 'lab_tech']
            },
            {
                to: '/trash',
                label: 'Trash Bin',
                icon: Trash2,
                roles: ['master_admin', 'admin', 'lab_tech']
            }
        ]
    },
    {
        id: 'safety',
        title: 'Safety & Response',
        description: 'Prevent, report, respond safely.',
        badge: 'Compliance Watch',
        icon: ShieldAlert,
        spans: 'xl:col-span-4',
        theme: {
            shell: 'bg-[linear-gradient(180deg,#fbf8f8_0%,#f5ecec_100%)] text-slate-950 border-rose-200',
            badge: 'border-rose-200 bg-white/88 text-rose-700',
            icon: 'bg-white/88 text-rose-700 border border-rose-200',
            quick: 'bg-white text-rose-700 hover:bg-rose-50 border border-rose-200',
            cta: 'bg-slate-950 text-white hover:bg-slate-800',
            halo: 'bg-rose-100/45',
            stat: 'text-slate-950',
            detail: 'text-rose-700/85'
        },
        items: [
            {
                to: '/emergency',
                label: 'Emergency Hub',
                icon: Siren
            },
            {
                to: '/safety',
                label: 'Safety Program',
                icon: ShieldAlert,
                roles: ['master_admin', 'admin', 'lab_tech', 'director', 'teacher']
            },
            {
                to: '/incidents',
                label: 'Occurrences',
                icon: AlertTriangle
            }
        ]
    },
    {
        id: 'people',
        title: 'People & Learning',
        description: 'Train, onboard, track competence.',
        badge: 'Competence Record',
        icon: GraduationCap,
        spans: 'xl:col-span-4',
        theme: {
            shell: 'bg-[linear-gradient(180deg,#f8fafc_0%,#eef2f6_100%)] text-slate-950 border-sky-200',
            badge: 'border-sky-200 bg-white/88 text-sky-700',
            icon: 'bg-white/88 text-sky-700 border border-sky-200',
            quick: 'bg-white text-sky-700 hover:bg-sky-50 border border-sky-200',
            cta: 'bg-slate-950 text-white hover:bg-slate-800',
            halo: 'bg-sky-100/40',
            stat: 'text-slate-950',
            detail: 'text-sky-800/78'
        },
        items: [
            {
                to: '/onboarding',
                label: 'Onboarding',
                icon: ClipboardList
            },
            {
                to: '/training',
                label: 'Competence',
                icon: CheckCircle2
            },
            {
                to: '/learning',
                label: 'Learning Centre',
                icon: GraduationCap
            }
        ]
    },
    {
        id: 'oversight',
        title: 'Oversight',
        description: 'Review readiness and control.',
        badge: 'Leadership View',
        icon: Layers3,
        spans: 'xl:col-span-4',
        theme: {
            shell: 'bg-[linear-gradient(180deg,#f9fafb_0%,#eef2f4_100%)] text-slate-950 border-slate-200',
            badge: 'border-slate-200 bg-white/88 text-slate-600',
            icon: 'bg-white/88 text-slate-700 border border-slate-200',
            quick: 'bg-white text-slate-700 hover:bg-slate-50 border border-slate-200',
            cta: 'bg-slate-950 text-white hover:bg-slate-800',
            halo: 'bg-slate-100/40',
            stat: 'text-slate-950',
            detail: 'text-slate-600'
        },
        items: [
            {
                to: '/dashboard',
                label: 'Dashboard',
                icon: LayoutDashboard,
                roles: ['master_admin', 'admin', 'lab_tech', 'director', 'teacher']
            },
            {
                to: '/analytics',
                label: 'Reports',
                icon: BarChart3,
                roles: ['master_admin', 'admin', 'lab_tech', 'director', 'teacher']
            },
            {
                to: '/admin',
                label: 'Admin Console',
                icon: Settings,
                roles: ['master_admin']
            }
        ]
    }
];

const filterWorkspaceItems = (workspace, userRoles) => ({
    ...workspace,
    items: workspace.items.filter((item) => hasAnyRole(userRoles, item.roles))
});

const getWorkspaceScore = (workspaceId, userRoles) => {
    const roles = normalizeRoles(userRoles);
    let bestScore = Number.POSITIVE_INFINITY;

    roles.forEach((role) => {
        const order = ROLE_PREFERENCE[role];
        if (!Array.isArray(order)) return;
        const index = order.indexOf(workspaceId);
        if (index >= 0 && index < bestScore) {
            bestScore = index;
        }
    });

    if (Number.isFinite(bestScore)) return bestScore;
    const baseIndex = BASE_ORDER.indexOf(workspaceId);
    return baseIndex >= 0 ? baseIndex + 20 : 999;
};

export const getVisibleWorkspaceCategories = (roles) => {
    const userRoles = normalizeRoles(roles);

    return WORKSPACES
        .map((workspace) => filterWorkspaceItems(workspace, userRoles))
        .filter((workspace) => workspace.items.length > 0)
        .sort((left, right) => {
            const scoreDiff = getWorkspaceScore(left.id, userRoles) - getWorkspaceScore(right.id, userRoles);
            if (scoreDiff !== 0) return scoreDiff;
            return BASE_ORDER.indexOf(left.id) - BASE_ORDER.indexOf(right.id);
        });
};

export const getActiveWorkspaceCategory = (pathname, roles) => {
    const workspaces = getVisibleWorkspaceCategories(roles);
    return workspaces.find((workspace) => {
        if (workspace.items.some((item) => matchesRoute(pathname, item.to))) {
            return true;
        }

        return Array.isArray(workspace.routes)
            ? workspace.routes.some((route) => matchesRoute(pathname, route))
            : false;
    }) || null;
};

export const getWorkspacePrimaryRoute = (workspace) => workspace?.items?.[0]?.to || HOME_ROUTE;

export const isWorkspaceRouteActive = (pathname, route) => matchesRoute(pathname, route);
