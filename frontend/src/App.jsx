import React, { useEffect, useRef, useState } from 'react';
import { X, Cpu, BellRing, CheckCircle2, Clock } from 'lucide-react';
import Sidebar from './components/Sidebar';
import CommandCenter from './components/CommandCenter';
import ProofInspector from './components/ProofInspector';
import WorkspacePanels from './components/WorkspacePanels';
import PlaybookViewer from './components/PlaybookViewer';
import { api } from './api/client';

const PROVIDER_PRESETS = [
    { label: 'OpenAI', baseUrl: 'https://api.openai.com/v1', model: 'gpt-4o-mini' },
    { label: 'OpenRouter', baseUrl: 'https://openrouter.ai/api/v1', model: 'openai/gpt-4o-mini' },
    { label: 'Groq', baseUrl: 'https://api.groq.com/openai/v1', model: 'llama-3.3-70b-versatile' },
    { label: 'Gemini (OpenAI-compat)', baseUrl: 'https://generativelanguage.googleapis.com/v1beta/openai/', model: 'gemini-3.8-flash' },
];

function playAlertBeep() {
    try {
        const AudioCtx = window.AudioContext || window.webkitAudioContext;
        if (!AudioCtx) return;
        const ctx = new AudioCtx();
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(880, ctx.currentTime);
        gain.gain.setValueAtTime(0.15, ctx.currentTime);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start();
        osc.stop(ctx.currentTime + 0.25);
    } catch {
        // ignore if browser blocks autoplay audio before interaction
    }
}

export default function App() {
    const [activeTab, setActiveTab] = useState('assistant');
    const [backendStatus, setBackendStatus] = useState('checking');
    const [defaultModel, setDefaultModel] = useState('');
    const [latestResult, setLatestResult] = useState(null);

    const [emails, setEmails] = useState([]);
    const [tasks, setTasks] = useState([]);
    const [meetings, setMeetings] = useState([]);
    const [reminders, setReminders] = useState([]);

    // Live Reminder Pop-Up State
    const [activePopupReminder, setActivePopupReminder] = useState(null);
    const snoozedUntilRef = useRef({});
    const notifiedIdsRef = useRef(new Set());

    const [modelModalOpen, setModelModalOpen] = useState(false);
    const [overrideBaseUrl, setOverrideBaseUrl] = useState('');
    const [overrideModel, setOverrideModel] = useState('');
    const [overrideApiKey, setOverrideApiKey] = useState('');
    const [activeOverride, setActiveOverride] = useState(null);

    async function refreshWorkspace() {
        try {
            const [eRes, tRes, mRes, rRes] = await Promise.all([
                api.getEmails(),
                api.getTasks(),
                api.getMeetings(),
                api.getReminders(),
            ]);
            setEmails(eRes.emails || []);
            setTasks(tRes.tasks || []);
            setMeetings(mRes.meetings || []);
            setReminders(rRes.reminders || []);
        } catch {
            // handled via health check
        }
    }

    async function checkHealth() {
        try {
            const h = await api.getHealth();
            setBackendStatus('online');
            setDefaultModel(h.default_model || '');
        } catch {
            setBackendStatus('offline');
        }
    }

    useEffect(() => {
        checkHealth();
        refreshWorkspace();

        if ('Notification' in window && Notification.permission === 'default') {
            Notification.requestPermission().catch(() => { });
        }
    }, []);

    // Poll every 5 seconds to pop up any reminder whose remind_at time has arrived
    useEffect(() => {
        function checkDueReminders() {
            const now = Date.now();
            for (const rem of reminders) {
                if (rem.is_done) continue;

                const snoozeExpiry = snoozedUntilRef.current[rem.id] || 0;
                if (now < snoozeExpiry) continue;

                const dueMs = new Date(rem.remind_at).getTime();
                if (!Number.isNaN(dueMs) && dueMs <= now) {
                    setActivePopupReminder(rem);

                    if (!notifiedIdsRef.current.has(rem.id)) {
                        notifiedIdsRef.current.add(rem.id);
                        playAlertBeep();
                        if ('Notification' in window && Notification.permission === 'granted') {
                            new Notification('DevPilot AI Reminder', {
                                body: rem.message,
                            });
                        }
                    }
                    break;
                }
            }
        }

        checkDueReminders();
        const timer = setInterval(checkDueReminders, 5000);
        return () => clearInterval(timer);
    }, [reminders]);

    async function handleCompletePopupReminder() {
        if (!activePopupReminder) return;
        const targetId = activePopupReminder.id;
        setActivePopupReminder(null);
        await api.toggleReminder(targetId);
        await refreshWorkspace();
    }

    function handleSnoozePopupReminder(minutes = 1) {
        if (!activePopupReminder) return;
        const targetId = activePopupReminder.id;
        snoozedUntilRef.current[targetId] = Date.now() + minutes * 60 * 1000;
        notifiedIdsRef.current.delete(targetId);
        setActivePopupReminder(null);
    }

    function applyModelOverride(e) {
        e.preventDefault();
        const cleaned = {
            base_url: overrideBaseUrl.trim() || null,
            model: overrideModel.trim() || null,
            api_key: overrideApiKey.trim() || null,
        };
        const hasAny = cleaned.base_url || cleaned.model || cleaned.api_key;
        setActiveOverride(hasAny ? cleaned : null);
        setModelModalOpen(false);
    }

    function clearModelOverride() {
        setOverrideBaseUrl('');
        setOverrideModel('');
        setOverrideApiKey('');
        setActiveOverride(null);
        setModelModalOpen(false);
    }

    const openTasksCount = tasks.filter((t) => t.status !== 'done').length;

    return (
        <div className="min-h-screen bg-surface-950 text-slate-100 flex flex-col lg:flex-row">
            <Sidebar
                activeTab={activeTab}
                setActiveTab={setActiveTab}
                backendStatus={backendStatus}
                activeModelLabel={activeOverride?.model || defaultModel}
                onOpenModelModal={() => setModelModalOpen(true)}
                counts={{ openTasks: openTasksCount }}
            />

            <main className="flex-1 p-4 lg:p-6 max-w-7xl w-full mx-auto space-y-5">
                <header className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-slate-800/90">
                    <div>
                        <h2 className="text-xl font-bold text-white">
                            {activeTab === 'assistant' && 'AI Delegation Hub'}
                            {activeTab === 'workspace' && 'Software Engineer Workspace'}
                            {activeTab === 'playbooks' && 'Playbooks & Toolbox Editor'}
                        </h2>
                        <p className="text-xs text-slate-400">
                            Single orchestrator + modular Markdown playbooks + reusable templates + proof verification
                        </p>
                    </div>

                    <button
                        onClick={() => setModelModalOpen(true)}
                        className="lg:hidden inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-800 text-xs font-medium text-slate-200 border border-slate-700"
                    >
                        <Cpu className="w-3.5 h-3.5 text-indigo-400" />
                        {activeOverride?.model || defaultModel || 'Model Config'}
                    </button>
                </header>

                {activeTab === 'assistant' && (
                    <div className="grid grid-cols-1 xl:grid-cols-3 gap-5 items-start">
                        <div className="xl:col-span-2">
                            <CommandCenter
                                onResult={setLatestResult}
                                onWorkspaceMutated={refreshWorkspace}
                                modelOverride={activeOverride}
                            />
                        </div>
                        <div className="xl:col-span-1">
                            <ProofInspector latestResult={latestResult} />
                        </div>
                    </div>
                )}

                {activeTab === 'workspace' && (
                    <WorkspacePanels
                        emails={emails}
                        tasks={tasks}
                        meetings={meetings}
                        reminders={reminders}
                        onRefresh={refreshWorkspace}
                    />
                )}

                {activeTab === 'playbooks' && <PlaybookViewer />}
            </main>

            {/* LIVE REMINDER POP-UP MODAL */}
            {activePopupReminder && (
                <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4">
                    <div className="w-full max-w-md rounded-2xl bg-slate-900 border-2 border-amber-500/70 shadow-2xl shadow-amber-500/20 p-5 space-y-4 animate-bounce-once">
                        <div className="flex items-start justify-between gap-3">
                            <div className="flex items-center gap-2.5">
                                <div className="p-2 rounded-xl bg-amber-500/20 text-amber-400">
                                    <BellRing className="w-5 h-5" />
                                </div>
                                <div>
                                    <span className="text-[11px] font-mono uppercase tracking-wider text-amber-400">
                                        Reminder Due Now
                                    </span>
                                    <h3 className="text-base font-bold text-white">
                                        DevPilot Alert
                                    </h3>
                                </div>
                            </div>
                            <button
                                onClick={() => handleSnoozePopupReminder(1)}
                                className="text-slate-400 hover:text-white"
                                title="Snooze 1 minute"
                            >
                                <X className="w-5 h-5" />
                            </button>
                        </div>

                        <div className="rounded-xl bg-slate-950 border border-slate-800 p-3.5 space-y-1.5">
                            <p className="text-sm font-medium text-white">
                                {activePopupReminder.message}
                            </p>
                            <div className="flex items-center gap-1.5 text-xs font-mono text-amber-300">
                                <Clock className="w-3.5 h-3.5" />
                                <span>Scheduled: {activePopupReminder.remind_at}</span>
                            </div>
                            {activePopupReminder.trigger_rule && (
                                <div className="text-[11px] text-slate-400">
                                    Rule: {activePopupReminder.trigger_rule}
                                </div>
                            )}
                        </div>

                        <div className="flex items-center justify-end gap-2 pt-1">
                            <button
                                type="button"
                                onClick={() => handleSnoozePopupReminder(1)}
                                className="px-3.5 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs font-medium text-slate-200 border border-slate-700"
                            >
                                Snooze 1 min
                            </button>
                            <button
                                type="button"
                                onClick={handleCompletePopupReminder}
                                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-xs font-semibold text-white"
                            >
                                <CheckCircle2 className="w-4 h-4" />
                                Mark Done
                            </button>
                        </div>
                    </div>
                </div>
            )}

            {modelModalOpen && (
                <div className="fixed inset-0 z-50 bg-black/70 flex items-center justify-center p-4">
                    <div className="w-full max-w-md rounded-2xl bg-slate-900 border border-slate-700 p-5 space-y-4">
                        <div className="flex items-center justify-between">
                            <h3 className="text-base font-semibold text-white">
                                Hot-Swap OpenAI-Compatible Endpoint
                            </h3>
                            <button
                                onClick={() => setModelModalOpen(false)}
                                className="text-slate-400 hover:text-white"
                            >
                                <X className="w-5 h-5" />
                            </button>
                        </div>

                        <div className="flex flex-wrap gap-1.5">
                            {PROVIDER_PRESETS.map((p) => (
                                <button
                                    key={p.label}
                                    type="button"
                                    onClick={() => {
                                        setOverrideBaseUrl(p.baseUrl);
                                        setOverrideModel(p.model);
                                    }}
                                    className="px-2.5 py-1 rounded bg-slate-800 hover:bg-slate-700 text-xs text-slate-200 border border-slate-700"
                                >
                                    {p.label}
                                </button>
                            ))}
                        </div>

                        <form onSubmit={applyModelOverride} className="space-y-3">
                            <div>
                                <label className="block text-xs text-slate-400 mb-1">Base URL</label>
                                <input
                                    type="text"
                                    value={overrideBaseUrl}
                                    onChange={(e) => setOverrideBaseUrl(e.target.value)}
                                    placeholder="Leave blank to use .env default"
                                    className="w-full rounded-lg bg-slate-950 border border-slate-800 px-3 py-2 text-xs font-mono text-slate-100"
                                />
                            </div>

                            <div>
                                <label className="block text-xs text-slate-400 mb-1">Model ID</label>
                                <input
                                    type="text"
                                    value={overrideModel}
                                    onChange={(e) => setOverrideModel(e.target.value)}
                                    placeholder="e.g. gpt-4o-mini, llama-3.3-70b-versatile"
                                    className="w-full rounded-lg bg-slate-950 border border-slate-800 px-3 py-2 text-xs font-mono text-slate-100"
                                />
                            </div>

                            <div>
                                <label className="block text-xs text-slate-400 mb-1">API Key</label>
                                <input
                                    type="password"
                                    value={overrideApiKey}
                                    onChange={(e) => setOverrideApiKey(e.target.value)}
                                    placeholder="Leave blank to use .env LLM_API_KEY"
                                    className="w-full rounded-lg bg-slate-950 border border-slate-800 px-3 py-2 text-xs font-mono text-slate-100"
                                />
                            </div>

                            <div className="flex items-center justify-between pt-2">
                                <button
                                    type="button"
                                    onClick={clearModelOverride}
                                    className="px-3 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs text-slate-300"
                                >
                                    Reset to .env
                                </button>
                                <button
                                    type="submit"
                                    className="px-4 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-xs font-medium text-white"
                                >
                                    Apply Endpoint
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}
        </div>
    );
}