import React from 'react';
import { BrowserRouter as Router, Routes, Route, Link, Navigate } from 'react-router-dom';
import { Search, Bell, AlertTriangle } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { InventoryProvider, useInventory } from './context/InventoryContext';
import { CurriculumProvider } from './context/CurriculumContext';
import { AuthProvider, useAuth } from './context/AuthContext';
import { SafetyProvider } from './context/SafetyContext';
import { WasteProvider } from './context/WasteContext';
import { useState, useEffect, useRef } from 'react';
import clsx from 'clsx';
import { CurriculumDashboard } from './components/CurriculumDashboard';
import { ModuleDetailView } from './components/ModuleDetailView';
import { ExperimentBuilder } from './components/ExperimentBuilder';
import { Dashboard } from './components/Dashboard';
import { StoreroomShell } from './components/StoreroomShell';
import { Login } from './components/Login';
import { AccountSettings } from './components/AccountSettings';
import { ForcePasswordChange } from './components/ForcePasswordChange';
import { SafetyDashboard } from './components/SafetyDashboard';
import { LearningCentre } from './components/LearningCentre';
import { ScanStation } from './components/ScanStation';
import { WasteDashboard } from './components/WasteDashboard';
import { Sidebar } from './components/Sidebar';
import { EmergencyHub } from './components/EmergencyHub';
import { SimulationsDashboard } from './components/SimulationsDashboard';
import { TrashBin } from './components/TrashBin';
import LabEditor from './components/lab-editor/LabEditor';
import { Receiving } from './components/Receiving';
import { Analytics } from './components/Analytics';
import { TrainingProvider } from './context/TrainingContext';
import { TrainingCenter } from './components/TrainingCenter';
import { OnboardingChecklist } from './components/OnboardingChecklist';
import { IncidentDashboard } from './components/IncidentDashboard';
import { AdminConsole } from './components/admin/AdminConsole';
import { CommandPaletteProvider, useCommandPalette } from './context/CommandPaletteContext';
import { QuickAccessProvider } from './context/QuickAccessContext';
import { InventoryViewProvider } from './context/InventoryViewContext';
import { InventoryShell } from './components/InventoryShell';
import { EnvironmentBadge } from './components/ui/EnvironmentBadge';
import { DemoControls } from './components/demo/DemoControls';
import { RadialOrbitalTimelineDemo } from './components/ui/radial-orbital-timeline-demo';
import { AvatarViewer3D } from './components/AvatarViewer3D';
import { BentoHome } from './components/BentoHome';
import { MaterialsChainBoard } from './components/materials/MaterialsChainBoard';
import { WasteAreasView } from './components/waste/WasteAreasView';

const InventoryRoutes = () => (
    <InventoryViewProvider>
        <Routes>
            <Route index element={<Navigate to="catalog" replace />} />
            <Route path="bench" element={<MaterialsChainBoard />} />
            <Route path="catalog" element={<InventoryShell />} />
            <Route path="catalog/:itemId" element={<InventoryShell />} />
            <Route path=":itemId" element={<InventoryShell />} />
        </Routes>
    </InventoryViewProvider>
);

const CurriculumRoutes = () => (
    <Routes>
        <Route index element={<CurriculumDashboard />} />
        <Route path="builder" element={<ExperimentBuilder />} />
        <Route path=":moduleId" element={<ModuleDetailView />} />
    </Routes>
);

const StoreroomRoutes = () => (
    <Routes>
        <Route index element={<StoreroomShell />} />
        <Route path=":locationId" element={<StoreroomShell />} />
    </Routes>
);

const RequireRoles = ({ roles, fallback = '/home', children }) => {
    const { hasAnyRole } = useAuth();
    if (!hasAnyRole(roles)) {
        return <Navigate to={fallback} replace />;
    }
    return children;
};

const Header = () => {
    const { t } = useTranslation();
    const { items, getTotalQuantity } = useInventory();
    const [showNotifications, setShowNotifications] = useState(false);
    const notificationRef = useRef(null);
    const { openPalette } = useCommandPalette();

    const lowStockItems = items.filter(item => (
        typeof item.low_stock === 'boolean'
            ? item.low_stock
            : (Number(item.min_stock || 0) > 0 && Number(item.quantity || 0) < Number(item.min_stock || 0))
    ));

    // Close notifications and search when clicking outside
    useEffect(() => {
        const handleClickOutside = (event) => {
            if (notificationRef.current && !notificationRef.current.contains(event.target)) {
                setShowNotifications(false);
            }
        };
        document.addEventListener('mousedown', handleClickOutside);
        return () => document.removeEventListener('mousedown', handleClickOutside);
    }, []);

    return (
        <header className="topbar justify-between relative">
            <div className="flex items-center gap-2 text-sm font-medium text-gray-500">
                <span>Ambar Laboratory System v1.0</span>
                <EnvironmentBadge />
            </div>

            <div className="flex items-center gap-4">
                <button
                    type="button"
                    className="hidden md:flex items-center gap-3 border border-gray-200 rounded-md px-3 py-2 text-sm text-gray-500 hover:border-indigo-200 hover:text-indigo-600 transition-colors"
                    onClick={() => openPalette()}
                >
                    <Search size={16} className="text-gray-400" />
                    <span>{t('command_palette.placeholder', { defaultValue: 'Search items, containers, locations, SDS, waste entries' })}</span>
                    <kbd className="ml-6 text-[10px] font-mono bg-gray-100 text-gray-400 px-2 py-0.5 rounded border border-gray-200">Ctrl K</kbd>
                </button>
                <button
                    type="button"
                    className="md:hidden p-2 rounded-full border border-gray-200 text-gray-500 hover:text-indigo-600 hover:border-indigo-200 hover:bg-indigo-50 transition-colors"
                    onClick={() => openPalette()}
                    aria-label={t('command_palette.open', { defaultValue: 'Open command palette' })}
                >
                    <Search size={18} />
                </button>

                <div className="relative" ref={notificationRef}>
                    <button
                        className={clsx("relative p-2 rounded-full hover:bg-gray-100 transition-colors", showNotifications ? "bg-indigo-50 text-indigo-600" : "text-gray-400")}
                        onClick={() => setShowNotifications(!showNotifications)}
                    >
                        <Bell size={20} />
                        {lowStockItems.length > 0 && (
                            <span className="absolute top-1 right-1 w-2.5 h-2.5 bg-red-500 border-2 border-white rounded-full"></span>
                        )}
                    </button>

                    {showNotifications && (
                        <div className="absolute right-0 mt-2 mr-2 w-80 bg-white rounded-lg shadow-xl border border-gray-200 z-50 overflow-hidden animate-fade-in origin-top-right">
                            <div className="p-3 border-b border-gray-100 flex justify-between items-center bg-gray-50">
                                <h3 className="font-semibold text-sm text-gray-900">{t('header.notifications.title')}</h3>
                                <div className="text-xs text-gray-500">{lowStockItems.length} {t('header.notifications.alerts')}</div>
                            </div>
                            <div className="max-h-[300px] overflow-y-auto">
                                        {lowStockItems.length > 0 ? (
                                            lowStockItems.map(item => (
                                                <Link
                                                    key={item.id}
                                                    to={`/inventory/catalog/${item.id}`}
                                                    className="block p-4 border-b border-gray-100 hover:bg-gray-50 transition-colors"
                                                    onClick={() => setShowNotifications(false)}
                                                >
                                            <div className="flex items-start gap-3">
                                                <div className="p-2 bg-amber-50 text-amber-600 rounded-md">
                                                    <AlertTriangle size={16} />
                                                </div>
                                                <div>
                                                    <div className="text-sm font-medium text-gray-900">{item.name}</div>
                                                    <div className="text-xs text-gray-500 mt-1">
                                                        {t('header.notifications.low_stock')} {getTotalQuantity(item.id)} {item.unit} {t('header.notifications.remaining')}
                                                    </div>
                                                </div>
                                            </div>
                                        </Link>
                                    ))
                                ) : (
                                    <div className="p-8 text-center text-gray-400 text-sm">
                                        <Bell size={24} className="mx-auto mb-2 opacity-20" />
                                        {t('header.notifications.empty')}
                                    </div>
                                )}
                            </div>
                            {lowStockItems.length > 0 && (
                                <Link
                                    to="/inventory/catalog"
                                    className="block p-3 text-center text-xs font-medium text-indigo-600 hover:bg-gray-50 transition-colors"
                                    onClick={() => setShowNotifications(false)}
                                >
                                    {t('header.notifications.view_inventory')}
                                </Link>
                            )}
                        </div>
                    )}
                </div>
            </div>
        </header>
    );
};

const MainLayout = () => {
    const { user, hasAnyRole, canAccessAdminConsole } = useAuth();

    if (!user) {
        return <Login />;
    }

    if (user.mustChangePassword) {
        return <ForcePasswordChange />;
    }

    const canViewDashboard = hasAnyRole(['master_admin', 'admin', 'lab_tech', 'director', 'teacher']);
    const defaultLanding = '/home';

    return (
        <div className="app-shell">
            <Sidebar />
            <div className="main-wrapper">
                <Header />
                <div className="content-area">
                    <Routes>
                        <Route path="/" element={<Navigate to={defaultLanding} replace />} />
                        <Route path="/home" element={<BentoHome />} />
                        <Route path="/dashboard" element={canViewDashboard ? <Dashboard /> : <Navigate to={defaultLanding} replace />} />
                        <Route path="/analytics" element={canViewDashboard ? <Analytics /> : <Navigate to={defaultLanding} replace />} />
                        <Route path="/training" element={<TrainingCenter />} />
                        <Route path="/onboarding" element={<OnboardingChecklist />} />
                        <Route path="/inventory/*" element={<RequireRoles roles={['master_admin', 'admin', 'lab_tech', 'director', 'teacher']} fallback={defaultLanding}><InventoryRoutes /></RequireRoles>} />
                        <Route path="/incidents" element={<IncidentDashboard />} />
                        <Route path="/receiving" element={<RequireRoles roles={['master_admin', 'admin', 'lab_tech']} fallback={defaultLanding}><Receiving /></RequireRoles>} />
                        <Route path="/trash" element={<RequireRoles roles={['master_admin', 'admin', 'lab_tech']} fallback={defaultLanding}><TrashBin /></RequireRoles>} />
                        <Route path="/storeroom/*" element={<RequireRoles roles={['master_admin', 'admin', 'lab_tech', 'director', 'teacher']} fallback={defaultLanding}><StoreroomRoutes /></RequireRoles>} />
                        <Route path="/curriculum/*" element={<RequireRoles roles={['master_admin', 'admin', 'lab_tech', 'teacher']} fallback={defaultLanding}><CurriculumRoutes /></RequireRoles>} />
                        <Route path="/safety" element={<RequireRoles roles={['master_admin', 'admin', 'lab_tech', 'director', 'teacher']} fallback={defaultLanding}><SafetyDashboard /></RequireRoles>} />
                        <Route path="/emergency" element={<EmergencyHub />} />
                        <Route path="/learning" element={<LearningCentre />} />
                        <Route path="/waste-station" element={<RequireRoles roles={['master_admin', 'admin', 'lab_tech']} fallback={defaultLanding}><ScanStation /></RequireRoles>} />
                        <Route path="/waste" element={<RequireRoles roles={['master_admin', 'admin', 'lab_tech', 'teacher']} fallback={defaultLanding}><WasteDashboard /></RequireRoles>} />
                        <Route path="/waste/areas" element={<RequireRoles roles={['master_admin', 'admin', 'lab_tech', 'teacher']} fallback={defaultLanding}><WasteAreasView /></RequireRoles>} />
                        <Route path="/simulations" element={<SimulationsDashboard />} />
                        <Route path="/lab-editor" element={<RequireRoles roles={['master_admin', 'admin', 'lab_tech']} fallback={defaultLanding}><LabEditor /></RequireRoles>} />
                        <Route path="/account" element={<AccountSettings />} />
                        <Route path="/admin" element={canAccessAdminConsole() ? <AdminConsole /> : <Navigate to={defaultLanding} replace />} />
                        <Route path="/ui/radial-timeline" element={<RadialOrbitalTimelineDemo />} />
                    </Routes>
                </div>
            </div>
        </div>
    );
};

const App = () => {
    return (
        <Router>
            <AuthProvider>
                <TrainingProvider>
                    <InventoryProvider>
                        <CurriculumProvider>
                            <SafetyProvider>
                                <WasteProvider>
                                    <QuickAccessProvider>
                                        <CommandPaletteProvider>
                                            <MainLayout />
                                        </CommandPaletteProvider>
                                    </QuickAccessProvider>
                                </WasteProvider>
                            </SafetyProvider>
                        </CurriculumProvider>
                    </InventoryProvider>
                </TrainingProvider>
            </AuthProvider>
        </Router>
    );
};

export default App;
