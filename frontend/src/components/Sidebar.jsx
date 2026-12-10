import React from 'react';
import {
    Bot,
    FolderKanban,
    BookOpen,
    Cpu,
    CheckCircle2,
    XCircle,
} from 'lucide-react';

const NAV_ITEMS = [
    { id: 'assistant', label: 'Delegation Hub', icon: Bot },
    { id: 'workspace', label: 'SWE Workspace', icon: FolderKanban },
    { id: 'playbooks', label: 'Playbooks & Toolbox', icon: BookOpen },
];

export default function Sidebar({
    activeTab,
    setActiveTab,
    backendStatus,
    activeModelLabel,
    onOpenModelModal,
    counts,
}) {
    return (
        <aside className="w-full lg:w-64 shrink-0 bg-slate-900/90 border-b lg:border-b-0 lg:border-r border-slate-800 flex flex-col justify-between p-4">
            <div className="space-y-6">
                <div className="flex items-center justify-between lg:block">
                    <div>
                        <div className="inline-flex items-center gap-2 px-2.5 py-1 rounded-full bg-indigo-500/10 border border-indigo-500/30 text-indigo-300 text-xs font-medium">
                            <span>AI Delegation Loop</span>
                        </div>
                        <h1 className="mt-2 text-lg font-bold tracking-tight text-white">
                            DevPilot AI
                        </h1>
                        <p className="text-xs text-slate-400">
                            Playbook + Toolbox + Proof SWE Assistant
                        </p>
                    </div>
                </div>

                <nav className="flex lg:flex-col gap-1.5 overflow-x-auto pb-1 lg:pb-0">
                    {NAV_ITEMS.map((item) => {
                        const Icon = item.icon;
                        const active = activeTab === item.id;
                        return (
                            <button
                                key={item.id}
                                onClick={() => setActiveTab(item.id)}
                                className={`flex items-center justify-between gap-2.5 px-3 py-2.5 rounded-lg text-sm font-medium transition whitespace-nowrap ${active
                                        ? 'bg-indigo-600 text-white shadow-sm shadow-indigo-600/30'
                                        : 'text-slate-300 hover:bg-slate-800 hover:text-white'
                                    }`}
                            >
                                <span className="flex items-center gap-2.5">
                                    <Icon className="w-4 h-4 shrink-0" />
                                    {item.label}
                                </span>
                                {item.id === 'workspace' && counts?.openTasks > 0 && (
                                    <span className="text-xs px-1.5 py-0.5 rounded bg-slate-950/60 text-indigo-200">
                                        {counts.openTasks}
                                    </span>
                                )}
                            </button>
                        );
                    })}
                </nav>

                <div className="hidden lg:block rounded-xl bg-slate-950/70 border border-slate-800 p-3 space-y-2.5">
                    <div className="flex items-center justify-between text-xs">
                        <span className="text-slate-400">Backend API</span>
                        {backendStatus === 'online' ? (
                            <span className="inline-flex items-center gap-1 text-emerald-400 font-medium">
                                <CheckCircle2 className="w-3.5 h-3.5" /> Online
                            </span>
                        ) : (
                            <span className="inline-flex items-center gap-1 text-rose-400 font-medium">
                                <XCircle className="w-3.5 h-3.5" /> Offline
                            </span>
                        )}
                    </div>

                    <div className="pt-1 border-t border-slate-800/80">
                        <div className="text-[11px] uppercase tracking-wider text-slate-500">
                            Active Model
                        </div>
                        <div className="mt-0.5 text-xs font-mono text-slate-200 truncate">
                            {activeModelLabel || 'Env Default'}
                        </div>
                    </div>

                    <button
                        onClick={onOpenModelModal}
                        className="w-full mt-1 inline-flex items-center justify-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs font-medium text-slate-200 border border-slate-700 transition"
                    >
                        <Cpu className="w-3.5 h-3.5 text-indigo-400" />
                        Switch Model / Key
                    </button>
                </div>
            </div>

            <div className="hidden lg:block text-[11px] text-slate-500 space-y-1 pt-4 border-t border-slate-800/80">
                <div>Single-agent architecture</div>
                <div>SQLite state • Dynamic SOPs</div>
            </div>
        </aside>
    );
}