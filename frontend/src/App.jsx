import React, { useCallback, useEffect, useRef, useState } from 'react';
import { X, BellRing, CheckCircle2, Clock } from 'lucide-react';
import KeyboardStageCanvas from './components/KeyboardStageCanvas';
import TactileHud from './components/TactileHud';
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
    const targetProgress = useRef(0);
    const currentProgress = useRef(0);
    const overlayRefs = useRef([]);
    const counterRef = useRef(null);
    const progressBarRef = useRef(null);
    const railBtnRefs = useRef([]);
    const triggerKeyPressRef = useRef(null);

    const [sceneReady, setSceneReady] = useState(false);
    const [backendStatus, setBackendStatus] = useState('checking');
    const [defaultModel, setDefaultModel] = useState('');
    const [latestResult, setLatestResult] = useState(null);
    const [presetRequest, setPresetRequest] = useState(null);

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

    const handleSceneReady = useCallback(() => {
        requestAnimationFrame(() => setSceneReady(true));
    }, []);

    useEffect(() => {
        const safety = setTimeout(() => setSceneReady(true), 1200);
        return () => clearTimeout(safety);
    }, []);

    const refreshWorkspace = useCallback(async () => {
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
    }, []);

    const checkHealth = useCallback(async () => {
        try {
            const h = await api.getHealth();
            setBackendStatus('online');
            setDefaultModel(h.default_model || '');
        } catch {
            setBackendStatus('offline');
        }
    }, []);

    useEffect(() => {
        checkHealth();
        refreshWorkspace();

        if ('Notification' in window && Notification.permission === 'default') {
            Notification.requestPermission().catch(() => { });
        }
    }, [checkHealth, refreshWorkspace]);

    // Passive window scroll tracking via mutable ref (zero React state updates on scroll)
    useEffect(() => {
        const onScroll = () => {
            const maxScroll =
                document.documentElement.scrollHeight - window.innerHeight;
            if (maxScroll <= 0) {
                targetProgress.current = 0;
                return;
            }
            targetProgress.current = Math.min(
                1,
                Math.max(0, window.scrollY / maxScroll)
            );
        };

        onScroll();
        window.addEventListener('scroll', onScroll, { passive: true });
        window.addEventListener('resize', onScroll, { passive: true });
        return () => {
            window.removeEventListener('scroll', onScroll);
            window.removeEventListener('resize', onScroll);
        };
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

    const jumpToProgress = useCallback((progress) => {
        const maxScroll =
            document.documentElement.scrollHeight - window.innerHeight;
        if (maxScroll <= 0) return;
        window.scrollTo({
            top: Math.min(1, Math.max(0, progress)) * maxScroll,
            behavior: 'smooth',
        });
    }, []);

    const handleKeyFeedback = useCallback((selector) => {
        triggerKeyPressRef.current?.(selector);
    }, []);

    const handleKeyAction = useCallback(
        (action) => {
            if (!action) return;
            if (action.type === 'scroll') {
                jumpToProgress(action.progress);
            } else if (action.type === 'modal') {
                setModelModalOpen(true);
            } else if (action.type === 'refresh') {
                checkHealth();
                refreshWorkspace();
            } else if (action.type === 'preset') {
                setPresetRequest({ index: action.index, nonce: Date.now() });
                jumpToProgress(0.36);
            }
        },
        [jumpToProgress, checkHealth, refreshWorkspace]
    );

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
        handleKeyFeedback('enter');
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
        handleKeyFeedback('bspc');
        setOverrideBaseUrl('');
        setOverrideModel('');
        setOverrideApiKey('');
        setActiveOverride(null);
        setModelModalOpen(false);
    }

    const openTasksCount = tasks.filter((t) => t.status !== 'done').length;

    return (
        <div className="relative h-[520vh] bg-[#070809] text-[#f4f3f0] selection:bg-[#e0231c] selection:text-white">
            <div className="fixed inset-0 h-[100dvh] w-screen overflow-hidden">
                <div
                    className={`h-full w-full transition-opacity duration-300 ease-out ${
                        sceneReady ? 'opacity-100' : 'opacity-0'
                    }`}
                >
                    <KeyboardStageCanvas
                        targetProgress={targetProgress}
                        currentProgress={currentProgress}
                        overlayRefs={overlayRefs}
                        counterRef={counterRef}
                        progressBarRef={progressBarRef}
                        railBtnRefs={railBtnRefs}
                        triggerKeyPressRef={triggerKeyPressRef}
                        onKeyAction={handleKeyAction}
                        onReady={handleSceneReady}
                    />
                </div>

                <TactileHud
                    overlayRefs={overlayRefs}
                    counterRef={counterRef}
                    progressBarRef={progressBarRef}
                    railBtnRefs={railBtnRefs}
                    onJumpToProgress={jumpToProgress}
                    onKeyFeedback={handleKeyFeedback}
                    backendStatus={backendStatus}
                    activeModelLabel={activeOverride?.model || defaultModel}
                    onOpenModelModal={() => setModelModalOpen(true)}
                    counts={{
                        openTasks: openTasksCount,
                        emails: emails.length,
                        tasks: tasks.length,
                        meetings: meetings.length,
                        reminders: reminders.length,
                    }}
                    latestResult={latestResult}
                    setLatestResult={setLatestResult}
                    emails={emails}
                    tasks={tasks}
                    meetings={meetings}
                    reminders={reminders}
                    refreshWorkspace={refreshWorkspace}
                    activeOverride={activeOverride}
                    presetRequest={presetRequest}
                    sceneReady={sceneReady}
                />
            </div>

            {/* LIVE REMINDER POP-UP MODAL */}
            {activePopupReminder && (
                <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-md">
                    <div className="w-full max-w-md space-y-4 rounded-xl border border-[#e0231c]/60 bg-[#0b0d11] p-5 shadow-[inset_0_1px_0_rgba(255,255,255,0.12)]">
                        <div className="flex items-start justify-between gap-3">
                            <div className="flex items-center gap-2.5">
                                <div className="rounded-lg border border-[#e0231c]/40 bg-[#e0231c]/15 p-2 text-[#ff6a3d]">
                                    <BellRing className="h-5 w-5" />
                                </div>
                                <div>
                                    <span className="font-mono text-[10px] uppercase tracking-[0.2em] text-[#ff6a3d]">
                                        Reminder Due Now
                                    </span>
                                    <h3 className="text-base font-semibold text-[#f4f3f0]">
                                        DevPilot Alert
                                    </h3>
                                </div>
                            </div>
                            <button
                                type="button"
                                onClick={() => handleSnoozePopupReminder(1)}
                                className="text-[#8f9299] hover:text-[#f4f3f0]"
                                title="Snooze 1 minute"
                            >
                                <X className="h-5 w-5" />
                            </button>
                        </div>

                        <div className="space-y-1.5 rounded-lg border border-white/10 bg-[#070809] p-3.5">
                            <p className="text-sm font-medium text-[#f4f3f0]">
                                {activePopupReminder.message}
                            </p>
                            <div className="flex items-center gap-1.5 font-mono text-xs text-[#ff6a3d]">
                                <Clock className="h-3.5 w-3.5" />
                                <span>Scheduled: {activePopupReminder.remind_at}</span>
                            </div>
                            {activePopupReminder.trigger_rule && (
                                <div className="text-[11px] text-[#8f9299]">
                                    Rule: {activePopupReminder.trigger_rule}
                                </div>
                            )}
                        </div>

                        <div className="flex items-center justify-end gap-2 pt-1">
                            <button
                                type="button"
                                onClick={() => handleSnoozePopupReminder(1)}
                                className="keycap-btn rounded px-3.5 py-2 font-mono text-xs text-[#f4f3f0]"
                            >
                                Snooze 1 min
                            </button>
                            <button
                                type="button"
                                onClick={handleCompletePopupReminder}
                                className="keycap-btn-accent inline-flex items-center gap-1.5 rounded px-4 py-2 font-mono text-xs font-medium text-white"
                            >
                                <CheckCircle2 className="h-4 w-4" />
                                Mark Done
                            </button>
                        </div>
                    </div>
                </div>
            )}

            {modelModalOpen && (
                <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-md">
                    <div className="w-full max-w-md space-y-4 rounded-xl border border-white/12 bg-[#0b0d11] p-5 shadow-[inset_0_1px_0_rgba(255,255,255,0.12)]">
                        <div className="flex items-center justify-between">
                            <h3 className="text-base font-semibold tracking-tight text-[#f4f3f0]">
                                Hot-Swap OpenAI-Compatible Endpoint
                            </h3>
                            <button
                                type="button"
                                onClick={() => setModelModalOpen(false)}
                                className="text-[#8f9299] hover:text-[#f4f3f0]"
                            >
                                <X className="h-5 w-5" />
                            </button>
                        </div>

                        <div className="flex flex-wrap gap-1.5">
                            {PROVIDER_PRESETS.map((p) => (
                                <button
                                    key={p.label}
                                    type="button"
                                    onClick={() => {
                                        handleKeyFeedback('lshift');
                                        setOverrideBaseUrl(p.baseUrl);
                                        setOverrideModel(p.model);
                                    }}
                                    className="keycap-btn rounded px-2.5 py-1 font-mono text-[11px] text-[#f4f3f0]"
                                >
                                    {p.label}
                                </button>
                            ))}
                        </div>

                        <form onSubmit={applyModelOverride} className="space-y-3">
                            <div>
                                <label className="mb-1 block font-mono text-[10px] uppercase tracking-[0.18em] text-[#8f9299]">
                                    Base URL
                                </label>
                                <input
                                    type="text"
                                    value={overrideBaseUrl}
                                    onChange={(e) => setOverrideBaseUrl(e.target.value)}
                                    placeholder="Leave blank to use .env default"
                                    className="w-full rounded border border-white/12 bg-[#070809] px-3 py-2 font-mono text-xs text-[#f4f3f0] focus:border-[#e0231c] focus:outline-none"
                                />
                            </div>

                            <div>
                                <label className="mb-1 block font-mono text-[10px] uppercase tracking-[0.18em] text-[#8f9299]">
                                    Model ID
                                </label>
                                <input
                                    type="text"
                                    value={overrideModel}
                                    onChange={(e) => setOverrideModel(e.target.value)}
                                    placeholder="e.g. gpt-4o-mini, llama-3.3-70b-versatile"
                                    className="w-full rounded border border-white/12 bg-[#070809] px-3 py-2 font-mono text-xs text-[#f4f3f0] focus:border-[#e0231c] focus:outline-none"
                                />
                            </div>

                            <div>
                                <label className="mb-1 block font-mono text-[10px] uppercase tracking-[0.18em] text-[#8f9299]">
                                    API Key
                                </label>
                                <input
                                    type="password"
                                    value={overrideApiKey}
                                    onChange={(e) => setOverrideApiKey(e.target.value)}
                                    placeholder="Leave blank to use .env LLM_API_KEY"
                                    className="w-full rounded border border-white/12 bg-[#070809] px-3 py-2 font-mono text-xs text-[#f4f3f0] focus:border-[#e0231c] focus:outline-none"
                                />
                            </div>

                            <div className="flex items-center justify-between pt-2">
                                <button
                                    type="button"
                                    onClick={clearModelOverride}
                                    className="keycap-btn rounded px-3 py-2 font-mono text-xs text-[#8f9299]"
                                >
                                    Reset to .env
                                </button>
                                <button
                                    type="submit"
                                    className="keycap-btn-accent rounded px-4 py-2 font-mono text-xs font-medium text-white"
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
