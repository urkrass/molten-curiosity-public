import React, { useMemo } from 'react';
import { useInventory } from '../context/InventoryContext';
import { useCurriculum } from '../context/CurriculumContext';
import { Link } from 'react-router-dom';
import {
    Activity, AlertTriangle, Box, CheckCircle2,
    TrendingUp, ArrowRight, AlertOctagon, Layers, Calendar,
    Clock, Droplets, Flame, Archive, ScrollText, ShieldAlert,
    Beaker, Plus, Search, Trash2, RotateCcw, PackagePlus, Printer, ArrowRightLeft, Minus
} from 'lucide-react';
import clsx from 'clsx';
import { parseISO, differenceInDays, formatDistanceToNow } from 'date-fns';
import { useTranslation } from 'react-i18next';
import {
    ResponsiveContainer, LineChart, Line
} from 'recharts';

// --- Sub-Components ---

const StatCard = ({ title, value, subtext, trend, isDanger, icon: Icon, color = "#475569" }) => {
    // Mock Trend Data
    const data = [
        { v: 10 }, { v: 25 }, { v: 15 }, { v: 30 }, { v: 22 }, { v: 45 }, { v: 30 }, { v: 60 }
    ];

    return (
        <div className={clsx(
            "relative overflow-hidden rounded-2xl p-6 border transition-all duration-300 group h-[160px] flex flex-col justify-between shadow-sm",
            isDanger
                ? "bg-white border-rose-200 hover:border-rose-300"
                : "bg-white border-indigo-100 hover:border-indigo-200 hover:shadow-md"
        )}>
            <div className="flex justify-between items-start z-10">
                <div>
                    <h3 className={clsx(
                        "text-xs font-bold uppercase tracking-wider mb-1",
                        isDanger ? "text-rose-600" : "text-slate-500"
                    )}>
                        {title}
                    </h3>
                    <div className={clsx(
                        "text-3xl font-black tracking-tight",
                        isDanger ? "text-rose-600" : "text-slate-800"
                    )}>
                        {value}
                    </div>
                </div>
                <div className={clsx(
                    "p-2.5 rounded-xl transition-colors",
                    isDanger ? "bg-rose-50 text-rose-600" : "bg-indigo-50 text-indigo-600 group-hover:bg-indigo-100"
                )}>
                    <Icon size={20} />
                </div>
            </div>

            <div className={clsx("relative z-10 flex items-center gap-2 text-xs font-bold", isDanger ? "text-rose-700" : "text-slate-400")}>
                {trend && (
                    <span className={clsx(
                        "flex items-center gap-1 px-1.5 py-0.5 rounded",
                        isDanger ? "bg-rose-50 text-rose-700" : "bg-emerald-50 text-emerald-600"
                    )}>
                        <TrendingUp size={10} /> +{trend}%
                    </span>
                )}
                <span>{subtext}</span>
            </div>

            {/* Simple Sparkline Background */}
            <div className="absolute bottom-2 right-2 w-24 h-12 opacity-20 pointer-events-none">
                <ResponsiveContainer width="100%" height="100%">
                    <LineChart data={data}>
                        <Line
                            type="monotone"
                            dataKey="v"
                            stroke={isDanger ? "#be123c" : color}
                            strokeWidth={2}
                            dot={false}
                        />
                    </LineChart>
                </ResponsiveContainer>
            </div>
        </div>
    );
};



const RecentActivity = () => {
    const { recentLogs } = useInventory();

    // Map logs to UI
    const activities = recentLogs.map(log => {
        let icon = Activity;
        let color = 'slate';

        if (log.action === 'Added') {
            icon = Plus;
            color = 'indigo';
        } else if (log.action === 'Received') {
            icon = PackagePlus;
            color = 'emerald';
        } else if (log.action === 'Archived') {
            icon = Archive;
            color = 'slate';
        } else if (log.action === 'Disposed') {
            icon = Trash2;
            color = 'rose';
        } else if (log.action === 'Trashed' || log.action === 'Moved to Trash') {
            icon = Trash2;
            color = 'purple';
        } else if (log.action === 'Consumed') {
            icon = Droplets;
            color = 'amber';
        } else if (log.action === 'Deleted') {
            icon = Archive;
            color = 'rose';
        } else if (log.action === 'Restored') {
            icon = RotateCcw;
            color = 'emerald';
        } else if (log.action === 'Permanently Deleted') {
            icon = Trash2;
            color = 'red';
        } else if (log.action === 'Emptied Trash') {
            icon = Trash2;
            color = 'red';
        } else if (log.action === 'Audit') {
            icon = CheckCircle2;
            color = 'emerald';
        } else if (log.action === 'Quantity Adjusted') {
            icon = Activity;
            color = 'amber';
        } else if (log.action === 'Label Printed') {
            icon = Printer;
            color = 'indigo';
        } else if (log.action === 'Moved') {
            icon = ArrowRightLeft;
            color = 'blue';
        } else if (log.action === 'Consumed') {
            icon = Minus;
            color = 'amber';
        }

        return {
            id: log.id,
            user: log.user_name || 'System',
            action: log.action,
            item: log.item_name,
            qty: log.reason || log.details,
            time: formatDistanceToNow(new Date(log.timestamp), { addSuffix: true }).replace('about ', ''),
            icon,
            color
        };
    });

    return (
        <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm h-full flex flex-col">
            <div className="flex items-center justify-between mb-5">
                <div>
                    <h3 className="font-bold text-slate-800 text-sm uppercase tracking-wide flex items-center gap-2">
                        <Activity size={16} className="text-indigo-500" /> Recent Operations
                    </h3>
                </div>
                <button className="text-xs font-bold text-indigo-600 bg-indigo-50 px-3 py-1 rounded-full hover:bg-indigo-100 transition-colors">
                    View Logs
                </button>
            </div>
            <div className="space-y-4 flex-1 overflow-y-auto pr-1 custom-scrollbar">
                {activities.length > 0 ? (
                    activities.map(act => (
                        <div key={act.id} className="flex items-start gap-3 group">
                            <div className={clsx(
                                "w-8 h-8 rounded-lg flex items-center justify-center flex-shrink-0 mt-0.5",
                                `bg-${act.color}-50 text-${act.color}-600 border border-${act.color}-100`
                            )}>
                                <act.icon size={14} />
                            </div>
                            <div className="flex-1 min-w-0 pb-3 border-b border-slate-50 last:border-0 group-last:pb-0">
                                <div className="flex justify-between items-baseline mb-0.5">
                                    <span className="text-sm font-bold text-slate-700">{act.item}</span>
                                    <span className="text-xs font-mono text-slate-400">{act.time}</span>
                                </div>
                                <div className="flex justify-between items-center text-xs">
                                    <span className="text-slate-500">
                                        <span className="font-semibold text-slate-900">{act.user}</span> • {act.action}
                                    </span>
                                    <span className={clsx(
                                        "font-mono font-bold px-1.5 py-0.5 rounded",
                                        `bg-${act.color}-50 text-${act.color}-700`
                                    )}>
                                        {act.qty}
                                    </span>
                                </div>
                            </div>
                        </div>
                    ))
                ) : (
                    <div className="text-center py-12 text-slate-400 text-sm font-medium">
                        No recent activity recorded.
                    </div>
                )}
            </div>
        </div>
    );
};

const ExpiryMonitor = ({ items }) => {
    const expiringItems = useMemo(() => {
        return items
            .filter(i => i.expiry_date)
            .map(i => {
                const date = parseISO(i.expiry_date);
                const days = differenceInDays(date, new Date());
                return { ...i, days, risk: days < 14 ? 'Crit' : days < 30 ? 'High' : 'Med' };
            })
            .filter(i => i.days <= 90) // Show items expiring in next 3 months
            .sort((a, b) => a.days - b.days)
            .slice(0, 3);
    }, [items]);

    return (
        <div className="bg-white p-6 rounded-2xl border border-rose-100 shadow-sm h-full flex flex-col relative overflow-hidden">
            <div className="absolute top-0 right-0 w-20 h-20 bg-rose-50 rounded-bl-full -z-0 opacity-50"></div>

            <div className="flex items-center justify-between mb-5 relative z-10">
                <h3 className="font-bold text-slate-800 text-sm uppercase tracking-wide flex items-center gap-2">
                    <Clock size={16} className="text-rose-500" /> Critical Expiry
                </h3>
            </div>

            <div className="space-y-3 flex-1 relative z-10">
                {expiringItems.length > 0 ? (
                    expiringItems.map(item => (
                        <div key={item.id} className="flex items-center justify-between p-3 rounded-xl bg-white border border-rose-100 shadow-sm group hover:border-rose-300 transition-colors">
                            <div>
                                <div className="font-bold text-slate-800 text-sm mb-0.5">{item.name}</div>
                                <div className="text-[10px] font-bold uppercase tracking-wider text-rose-600 flex items-center gap-1">
                                    <AlertOctagon size={10} /> {item.days < 0 ? 'EXPIRED' : `${item.risk.toUpperCase()} RISK`}
                                </div>
                            </div>
                            <div className="text-right">
                                <div className={clsx(
                                    "text-xl font-black leading-none",
                                    item.days < 0 ? "text-slate-500" : "text-rose-600"
                                )}>
                                    {Math.abs(item.days)}
                                </div>
                                <div className="text-[9px] font-bold text-rose-400 uppercase">
                                    {item.days < 0 ? 'Days Ago' : 'Days Left'}
                                </div>
                            </div>
                        </div>
                    ))
                ) : (
                    <div className="text-center py-8 text-slate-400 text-sm font-medium">
                        No critical items expiring soon.
                    </div>
                )}
            </div>
            <div className="mt-4 pt-4 border-t border-rose-50 text-center relative z-10">
                <Link to="/inventory?filter=expired" className="text-xs font-bold text-rose-600 hover:text-rose-800 flex items-center justify-center gap-1">
                    Review All <ArrowRight size={12} />
                </Link>
            </div>
        </div>
    );
};

const StorageStatus = () => {
    const storerooms = [
        { name: 'Flammable Cabinet', filled: 85, color: 'rose', icon: Flame },
        { name: 'Acid Store', filled: 45, color: 'amber', icon: AlertTriangle },
        { name: 'General Shelves', filled: 60, color: 'emerald', icon: Box },
        { name: 'Cold Storage', filled: 20, color: 'blue', icon: Droplets },
    ];

    return (
        <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm h-full flex flex-col">
            <div className="flex items-center justify-between mb-5">
                <h3 className="font-bold text-slate-800 text-sm uppercase tracking-wide flex items-center gap-2">
                    <Archive size={16} className="text-slate-500" /> Storage Capacity
                </h3>
            </div>
            <div className="space-y-4 flex-1">
                {storerooms.map((room, i) => (
                    <div key={i}>
                        <div className="flex justify-between items-center mb-1.5">
                            <span className="text-xs font-bold text-slate-600 flex items-center gap-2">
                                <room.icon size={12} className={`text-${room.color}-500`} />
                                {room.name}
                            </span>
                            <span className="text-xs font-bold text-slate-400">{room.filled}%</span>
                        </div>
                        <div className="w-full h-2 bg-slate-100 rounded-full overflow-hidden">
                            <div
                                className={`h-full rounded-full bg-${room.color}-500 transition-all duration-1000`}
                                style={{ width: `${room.filled}%` }}
                            ></div>
                        </div>
                    </div>
                ))}
            </div>
        </div>
    );
};

// --- Main Component ---

export const Dashboard = () => {
    const { items, getTotalQuantity } = useInventory();
    const { modules, calculateReadiness } = useCurriculum();
    const { t } = useTranslation();

    // Data Transformation
    const lowStockCount = items.filter(item => (
        typeof item.low_stock === 'boolean'
            ? item.low_stock
            : (Number(item.min_stock || 0) > 0 && Number(item.quantity || 0) < Number(item.min_stock || 0))
    )).length;
    const readyCount = modules.filter(m => calculateReadiness(m.id).isReady).length;
    const safetyScore = 98;

    return (
        <div className="animate-fade-in p-6 max-w-[1600px] mx-auto min-h-screen bg-slate-50/50">
            <div className="flex justify-between items-end mb-8">
                <div>
                    <h1 className="text-3xl font-black text-slate-900 tracking-tight mb-2 uppercase">{t('nav.dashboard')}</h1>
                    <p className="text-slate-500 font-medium text-lg">{t('dashboard.welcome')}</p>
                </div>
                <div className="flex gap-3">
                    <Link to="/learning" className="btn btn-white border-slate-200 text-slate-600 hover:text-indigo-600 hover:border-indigo-200 font-bold shadow-sm gap-2">
                        <ScrollText size={18} /> SDS Guide
                    </Link>
                    <Link to="/inventory" className="btn btn-primary bg-indigo-600 hover:bg-indigo-700 text-white shadow-indigo-200 gap-2">
                        <Plus size={18} /> Add Item
                    </Link>
                </div>
            </div>

            {/* BENTO GRID */}
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 mb-8">

                {/* ROW 1: Metrics */}
                <StatCard
                    title={t('dashboard.total_items')}
                    value={items.length}
                    subtext="SKUs Managed"
                    trend={12}
                    icon={Box}
                    color="#6366f1"
                />
                <StatCard
                    title={t('dashboard.replenish')}
                    value={lowStockCount}
                    subtext="Critical Alerts"
                    isDanger={lowStockCount > 0}
                    icon={AlertTriangle}
                />
                <StatCard
                    title={t('dashboard.ready_modules')}
                    value={readyCount}
                    subtext="Labs Prepared"
                    trend={5}
                    icon={CheckCircle2}
                    color="#10b981"
                />
                <StatCard
                    title="Safety Score"
                    value={`${safetyScore}%`}
                    subtext="Audit Ready"
                    icon={ShieldAlert}
                    color="#f59e0b"
                />

                {/* ROW 2: Actionable Widgets */}

                {/* 1. Recent Activity (2 Cols) */}
                <div className="lg:col-span-2 h-[380px]">
                    <RecentActivity />
                </div>

                {/* 2. Expiry Monitor (1 Col) */}
                <div className="lg:col-span-1 h-[380px]">
                    <ExpiryMonitor items={items} />
                </div>

                {/* 3. Storage Status (1 Col) */}
                <div className="lg:col-span-1 h-[380px]">
                    <StorageStatus />
                </div>

            </div>
        </div>
    );
};
