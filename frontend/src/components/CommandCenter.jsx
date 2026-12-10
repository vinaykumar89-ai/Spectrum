import React, { useState } from 'react';
import {
    Send,
    Paperclip,
    Sparkles,
    FileText,
    X,
    DatabaseZap,
} from 'lucide-react';
import { api } from '../api/client';

const QUICK_PROMPTS = [
    {
        label: 'Triage PR #418 Email',
        playbook: 'email',
        text: 'Triage email #1 about PR #418 review and draft a concise reply following our PR review template.',
    },
    {
        label: 'Schedule API Sync',
        playbook: 'meetings',
        text: 'Schedule a 30-min meeting tomorrow at 15:00 with ananya.sharma@company.com titled "Auth Refresh Edge Cases" with agenda on token concurrency and rollback.',
    },
    {
        label: 'Create P0 Bug Task',
        playbook: 'tasks',
        text: 'Create a P0 bug task to add idempotency keys to /webhooks/stripe so duplicate webhook events do not double-charge.',
    },
    {
        label: 'Set Deploy Reminder',
        playbook: 'reminders',
        text: 'Remind me in 30 minutes at 2026-12-10T14:30:00 to check webhook consumer lag and 5xx error rates after deploy.',
    },
    {
        label: 'Summarize Tech Spec',
        playbook: 'docs',
        text: 'Summarize this architecture note and list trade-offs and open questions.',
        sampleDoc:
            'RFC-12: Migrate session store from in-memory node cache to Redis Cluster. Current in-memory cache causes inconsistent auth state across pods during autoscaling. Redis Cluster provides shared state and TTL eviction, but adds network hop (~2ms) and requires sentinel/cluster failover testing. Open question: fallback behavior if Redis is unreachable for >5s.',
    },
];

export default function CommandCenter({
    onResult,
    onWorkspaceMutated,
    modelOverride,
}) {
    const [message, setMessage] = useState('');
    const [playbookHint, setPlaybookHint] = useState('auto');
    const [docText, setDocText] = useState('');
    const [docName, setDocName] = useState('');
    const [loading, setLoading] = useState(false);
    const [uploading, setUploading] = useState(false);
    const [error, setError] = useState('');
    const [history, setHistory] = useState([]);

    async function handleFileChange(e) {
        const file = e.target.files?.[0];
        if (!file) return;
        setUploading(true);
        setError('');
        try {
            const res = await api.uploadDoc(file);
            setDocText(res.text);
            setDocName(res.filename);
            if (playbookHint === 'auto') {
                setPlaybookHint('docs');
            }
        } catch (err) {
            setError(err.message || 'Upload failed');
        } finally {
            setUploading(false);
            e.target.value = '';
        }
    }

    function applyPreset(preset) {
        setMessage(preset.text);
        setPlaybookHint(preset.playbook);
        if (preset.sampleDoc) {
            setDocText(preset.sampleDoc);
            setDocName('sample-rfc-12.md');
        }
    }

    async function handleSubmit(e) {
        e.preventDefault();
        if (!message.trim() || loading) return;
        setLoading(true);
        setError('');

        const currentPrompt = message.trim();

        try {
            const res = await api.sendChat({
                message: currentPrompt,
                playbook_hint: playbookHint,
                document_text: docText,
                model_override: modelOverride,
            });

            onResult(res);
            setHistory((prev) => [
                {
                    id: Date.now(),
                    prompt: currentPrompt,
                    reply: res.response_text,
                    playbook: res.playbook_used,
                    model: res.model_used,
                    actions: res.actions_taken || [],
                },
                ...prev,
            ]);
            setMessage('');
            if (res.actions_taken && res.actions_taken.length > 0) {
                onWorkspaceMutated();
            }
        } catch (err) {
            setError(err.message || 'Failed to run delegation loop');
        } finally {
            setLoading(false);
        }
    }

    return (
        <div className="space-y-4">
            <div className="rounded-xl bg-slate-900 border border-slate-800 p-4 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2 text-xs font-medium text-slate-300">
                        <Sparkles className="w-4 h-4 text-indigo-400" />
                        <span>Quick SWE Scenarios</span>
                    </div>

                    <div className="flex items-center gap-2">
                        <label className="text-xs text-slate-400" htmlFor="playbook-select">
                            Playbook:
                        </label>
                        <select
                            id="playbook-select"
                            value={playbookHint}
                            onChange={(e) => setPlaybookHint(e.target.value)}
                            className="bg-slate-950 border border-slate-700 rounded-lg px-2.5 py-1 text-xs text-slate-200 focus:outline-none focus:border-indigo-500"
                        >
                            <option value="auto">Auto-Route</option>
                            <option value="email">Email Triage</option>
                            <option value="meetings">Meetings</option>
                            <option value="tasks">Tasks / Tickets</option>
                            <option value="reminders">Reminders</option>
                            <option value="docs">Doc Summary</option>
                        </select>
                    </div>
                </div>

                <div className="flex flex-wrap gap-2">
                    {QUICK_PROMPTS.map((qp) => (
                        <button
                            key={qp.label}
                            type="button"
                            onClick={() => applyPreset(qp)}
                            className="px-2.5 py-1.5 rounded-lg bg-slate-800/90 hover:bg-slate-800 border border-slate-700/80 text-xs text-slate-200 transition"
                        >
                            {qp.label}
                        </button>
                    ))}
                </div>

                <form onSubmit={handleSubmit} className="space-y-3 pt-1">
                    <textarea
                        rows={3}
                        value={message}
                        onChange={(e) => setMessage(e.target.value)}
                        placeholder="Ask DevPilot to triage a PR email, schedule a sync, create a P0 ticket, set a reminder, or summarize an RFC..."
                        className="w-full rounded-xl bg-slate-950 border border-slate-800 focus:border-indigo-500 focus:outline-none p-3 text-sm text-slate-100 placeholder:text-slate-500 resize-none"
                    />

                    {(docText || docName) && (
                        <div className="flex items-center justify-between px-3 py-2 rounded-lg bg-indigo-500/10 border border-indigo-500/30 text-xs text-indigo-200">
                            <span className="flex items-center gap-2 truncate">
                                <FileText className="w-4 h-4 text-indigo-400 shrink-0" />
                                <span className="truncate">
                                    Attached context: <strong>{docName || 'Pasted Doc'}</strong> ({docText.length} chars)
                                </span>
                            </span>
                            <button
                                type="button"
                                onClick={() => {
                                    setDocText('');
                                    setDocName('');
                                }}
                                className="text-indigo-300 hover:text-white ml-2"
                            >
                                <X className="w-4 h-4" />
                            </button>
                        </div>
                    )}

                    {error && (
                        <div className="rounded-lg bg-rose-500/10 border border-rose-500/40 px-3 py-2 text-xs text-rose-300">
                            {error}
                        </div>
                    )}

                    <div className="flex items-center justify-between gap-3">
                        <label className="inline-flex items-center gap-2 px-3 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-xs font-medium text-slate-200 cursor-pointer transition">
                            <Paperclip className="w-3.5 h-3.5 text-indigo-400" />
                            <span>{uploading ? 'Parsing...' : 'Attach RFC / PDF / MD'}</span>
                            <input
                                type="file"
                                accept=".txt,.md,.pdf,.json,.log"
                                onChange={handleFileChange}
                                className="hidden"
                            />
                        </label>

                        <button
                            type="submit"
                            disabled={loading || !message.trim()}
                            className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 text-sm font-medium text-white transition"
                        >
                            <Send className="w-4 h-4" />
                            <span>{loading ? 'Running Loop...' : 'Run Delegation Loop'}</span>
                        </button>
                    </div>
                </form>
            </div>

            <div className="space-y-3">
                {history.length === 0 ? (
                    <div className="rounded-xl bg-slate-900/60 border border-dashed border-slate-800 p-6 text-center text-sm text-slate-400">
                        Select a quick SWE scenario above or type a request to see the single-agent Playbook + Toolbox + Proof loop in action.
                    </div>
                ) : (
                    history.map((item) => (
                        <div
                            key={item.id}
                            className="rounded-xl bg-slate-900 border border-slate-800 p-4 space-y-3"
                        >
                            <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                                <span className="font-medium text-slate-300">You: {item.prompt}</span>
                                <span className="px-2 py-0.5 rounded bg-slate-800 text-indigo-300 font-mono">
                                    {item.playbook}.md • {item.model}
                                </span>
                            </div>

                            <div className="whitespace-pre-wrap text-sm leading-relaxed text-slate-100 bg-slate-950/70 rounded-lg p-3.5 border border-slate-800/80">
                                {item.reply}
                            </div>

                            {item.actions.length > 0 && (
                                <div className="flex flex-wrap gap-2">
                                    {item.actions.map((act, i) => (
                                        <span
                                            key={i}
                                            className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-emerald-500/10 border border-emerald-500/30 text-xs text-emerald-300"
                                        >
                                            <DatabaseZap className="w-3.5 h-3.5" />
                                            {act.summary}
                                        </span>
                                    ))}
                                </div>
                            )}
                        </div>
                    ))
                )}
            </div>
        </div>
    );
}