import React, { useEffect, useRef, useState } from 'react';
import {
    Send,
    Play,
    FileText,
    Sparkles,
    CheckCircle2,
    Database,
    Loader2,
    Mic,
    MicOff,
} from 'lucide-react';
import { api } from '../api/client';

const QUICK_PRESETS = [
    {
        label: 'Triage Inbox & Draft Reply',
        playbook: 'email',
        prompt:
            'Triage my latest unread inbox email, extract any action items, and draft a concise, professional reply.',
    },
    {
        label: 'Schedule Architecture Sync',
        playbook: 'meetings',
        prompt:
            'Schedule a 30-min architecture sync tomorrow at 11:00 AM with agenda API rate limiting and Redis fallback.',
    },
    {
        label: 'Create P1 Bug Task',
        playbook: 'tasks',
        prompt:
            'Create a P1 bug task for retry backoff on the webhook worker when downstream returns 503.',
    },
    {
        label: 'Set Deploy Reminder',
        playbook: 'reminders',
        prompt:
            'Remind me in 1 minute to check webhook worker logs and 5xx error rates.',
    },
    {
        label: 'Summarize Technical Spec',
        playbook: 'docs',
        prompt:
            'Summarize this technical spec into key takeaways, engineering trade-offs, and open questions.',
    },
];

export default function CommandCenter({ onResult, onWorkspaceMutated, modelOverride }) {
    const [message, setMessage] = useState('');
    const [playbookHint, setPlaybookHint] = useState('auto');
    const [documentText, setDocumentText] = useState('');
    const [showDocInput, setShowDocInput] = useState(false);
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState('');
    const [result, setResult] = useState(null);

    // Voice-to-text state (Web Speech API)
    const [isListening, setIsListening] = useState(false);
    const [speechSupported, setSpeechSupported] = useState(false);
    const recognitionRef = useRef(null);
    const baseTextRef = useRef('');

    useEffect(() => {
        const SpeechRecognition =
            window.SpeechRecognition || window.webkitSpeechRecognition;
        if (!SpeechRecognition) return;

        setSpeechSupported(true);
        const recognition = new SpeechRecognition();
        recognition.lang = 'en-IN';
        recognition.continuous = false;
        recognition.interimResults = true;

        recognition.onstart = () => {
            setIsListening(true);
            baseTextRef.current = message.trim();
        };

        recognition.onresult = (event) => {
            let transcript = '';
            for (let i = 0; i < event.results.length; i += 1) {
                transcript += event.results[i][0].transcript;
            }
            const cleanTranscript = transcript.trim();
            const combined = baseTextRef.current
                ? `${baseTextRef.current} ${cleanTranscript}`
                : cleanTranscript;
            setMessage(combined);
        };

        recognition.onerror = () => {
            setIsListening(false);
        };

        recognition.onend = () => {
            setIsListening(false);
        };

        recognitionRef.current = recognition;

        return () => {
            try {
                recognition.stop();
            } catch {
                // ignore cleanup stop errors
            }
        };
    }, []);

    function toggleVoiceInput() {
        if (!recognitionRef.current) return;
        if (isListening) {
            recognitionRef.current.stop();
            setIsListening(false);
        } else {
            baseTextRef.current = message.trim();
            try {
                recognitionRef.current.start();
            } catch {
                setIsListening(false);
            }
        }
    }

    async function handleSubmit(e) {
        e.preventDefault();
        if (!message.trim() || loading) return;

        if (isListening && recognitionRef.current) {
            recognitionRef.current.stop();
            setIsListening(false);
        }

        setLoading(true);
        setError('');

        try {
            const res = await api.sendChat({
                message: message.trim(),
                playbook_hint: playbookHint,
                document_text: documentText,
                model_override: modelOverride || null,
            });
            setResult(res);
            if (onResult) onResult(res);
            if (res.actions_taken && res.actions_taken.length > 0 && onWorkspaceMutated) {
                onWorkspaceMutated();
            }
        } catch (err) {
            setError(err.message || 'Failed to run delegation loop');
        } finally {
            setLoading(false);
        }
    }

    function applyPreset(preset) {
        setPlaybookHint(preset.playbook);
        setMessage(preset.prompt);
        if (preset.playbook === 'docs') {
            setShowDocInput(true);
        }
    }

    return (
        <div className="space-y-4">
            <div className="rounded-2xl bg-slate-900/90 border border-slate-800 p-4 space-y-3">
                <div className="flex items-center justify-between gap-2 flex-wrap">
                    <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-300">
                        <Sparkles className="w-3.5 h-3.5 text-indigo-400" />
                        Quick Engineering Presets
                    </span>
                    <span className="text-[11px] text-slate-400">
                        Click a preset or speak/type your command
                    </span>
                </div>

                <div className="flex flex-wrap gap-2">
                    {QUICK_PRESETS.map((preset) => (
                        <button
                            key={preset.label}
                            type="button"
                            onClick={() => applyPreset(preset)}
                            className="px-3 py-1.5 rounded-lg bg-slate-800/90 hover:bg-slate-700 text-xs font-medium text-slate-200 border border-slate-700/80 transition"
                        >
                            {preset.label}
                        </button>
                    ))}
                </div>
            </div>

            <form
                onSubmit={handleSubmit}
                className="rounded-2xl bg-slate-900 border border-slate-800 p-4 space-y-3"
            >
                <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                        <label htmlFor="playbook-select" className="text-xs text-slate-400">
                            Playbook Route:
                        </label>
                        <select
                            id="playbook-select"
                            value={playbookHint}
                            onChange={(e) => setPlaybookHint(e.target.value)}
                            className="rounded-lg bg-slate-950 border border-slate-800 px-2.5 py-1.5 text-xs font-medium text-slate-200"
                        >
                            <option value="auto">Auto-Route (Smart)</option>
                            <option value="email">Email Triage & Drafts</option>
                            <option value="meetings">Meetings & Calendar</option>
                            <option value="tasks">Tasks & Trello</option>
                            <option value="reminders">Reminders & Alerts</option>
                            <option value="docs">Document Summarizer</option>
                        </select>
                    </div>

                    <button
                        type="button"
                        onClick={() => setShowDocInput((prev) => !prev)}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs font-medium text-slate-300 border border-slate-700"
                    >
                        <FileText className="w-3.5 h-3.5 text-indigo-400" />
                        {showDocInput ? 'Hide Spec / Doc Input' : 'Attach Spec / Doc'}
                    </button>
                </div>

                <textarea
                    rows={4}
                    value={message}
                    onChange={(e) => setMessage(e.target.value)}
                    placeholder="Ask DevPilot AI to triage emails, schedule a Google Calendar meeting, create a Trello task, set a reminder, or summarize a spec..."
                    className="w-full rounded-xl bg-slate-950 border border-slate-800 focus:border-indigo-500 focus:outline-none p-3 text-sm text-slate-100 placeholder-slate-500"
                />

                {showDocInput && (
                    <div>
                        <label className="block text-xs text-slate-400 mb-1">
                            Technical Spec / RFC / Document Text
                        </label>
                        <textarea
                            rows={5}
                            value={documentText}
                            onChange={(e) => setDocumentText(e.target.value)}
                            placeholder="Paste an RFC, design doc, incident postmortem, or release notes here..."
                            className="w-full rounded-xl bg-slate-950 border border-slate-800 focus:border-indigo-500 focus:outline-none p-3 text-xs font-mono text-slate-200 placeholder-slate-500"
                        />
                    </div>
                )}

                {error && (
                    <div className="rounded-xl bg-rose-950/60 border border-rose-800/80 px-3 py-2 text-xs text-rose-300">
                        {error}
                    </div>
                )}

                <div className="flex items-center justify-between gap-2 flex-wrap pt-1">
                    <div className="flex items-center gap-2">
                        {speechSupported && (
                            <button
                                type="button"
                                onClick={toggleVoiceInput}
                                title={isListening ? 'Stop voice input' : 'Speak your prompt'}
                                className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-medium border transition ${isListening
                                    ? 'bg-rose-600/20 border-rose-500 text-rose-300 animate-pulse'
                                    : 'bg-slate-800 hover:bg-slate-700 border-slate-700 text-slate-200'
                                    }`}
                            >
                                {isListening ? (
                                    <MicOff className="w-4 h-4 text-rose-400" />
                                ) : (
                                    <Mic className="w-4 h-4 text-indigo-400" />
                                )}
                                {isListening ? 'Listening...' : 'Voice Input'}
                            </button>
                        )}
                    </div>

                    <button
                        type="submit"
                        disabled={loading || !message.trim()}
                        className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 text-xs font-semibold text-white transition"
                    >
                        {loading ? (
                            <>
                                <Loader2 className="w-4 h-4 animate-spin" />
                                Running Loop...
                            </>
                        ) : (
                            <>
                                <Play className="w-3.5 h-3.5 fill-current" />
                                Run Delegation Loop
                                <Send className="w-3.5 h-3.5" />
                            </>
                        )}
                    </button>
                </div>
            </form>

            {result && (
                <div className="rounded-2xl bg-slate-900 border border-slate-800 p-4 space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-slate-800">
                        <div className="flex flex-wrap items-center gap-2">
                            <span className="px-2.5 py-1 rounded-md bg-indigo-500/15 border border-indigo-500/30 text-[11px] font-mono font-semibold text-indigo-300">
                                playbook: {result.playbook_used}
                            </span>
                            {result.model_used && (
                                <span className="px-2.5 py-1 rounded-md bg-slate-800 text-[11px] font-mono text-slate-300">
                                    model: {result.model_used}
                                </span>
                            )}
                            {result.proof_passed !== undefined && (
                                <span
                                    className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-[11px] font-medium border ${result.proof_passed
                                        ? 'bg-emerald-500/15 border-emerald-500/30 text-emerald-300'
                                        : 'bg-amber-500/15 border-amber-500/30 text-amber-300'
                                        }`}
                                >
                                    <CheckCircle2 className="w-3 h-3" />
                                    {result.proof_passed ? 'Proof Passed' : 'Proof Needs Review'}
                                </span>
                            )}
                        </div>

                        {Array.isArray(result.toolbox_loaded) && result.toolbox_loaded.length > 0 && (
                            <div className="text-[11px] font-mono text-slate-400">
                                toolbox: {result.toolbox_loaded.join(', ')}
                            </div>
                        )}
                    </div>

                    {Array.isArray(result.actions_taken) && result.actions_taken.length > 0 && (
                        <div className="flex flex-wrap gap-2">
                            {result.actions_taken.map((act, idx) => (
                                <div
                                    key={idx}
                                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-950/60 border border-emerald-700/60 text-xs text-emerald-200"
                                >
                                    <Database className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                                    <span>{act.summary}</span>
                                </div>
                            ))}
                        </div>
                    )}

                    <div className="rounded-xl bg-slate-950 border border-slate-800/90 p-3.5 text-sm text-slate-200 whitespace-pre-wrap leading-relaxed">
                        {result.response_text}
                    </div>
                </div>
            )}
        </div>
    );
}