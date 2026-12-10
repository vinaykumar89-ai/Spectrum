import React, { useEffect, useRef, useState } from 'react';
import {
    Send,
    Play,
    FileText,
    Paperclip,
    Sparkles,
    CheckCircle2,
    Database,
    Loader2,
    Mic,
    MicOff,
    X,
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

export default function CommandCenter({
    onResult,
    onWorkspaceMutated,
    modelOverride,
    onKeyFeedback,
    presetRequest,
}) {
    const [message, setMessage] = useState('');
    const [playbookHint, setPlaybookHint] = useState('auto');
    const [documentText, setDocumentText] = useState('');
    const [documentName, setDocumentName] = useState('');
    const [showDocInput, setShowDocInput] = useState(false);
    const [loading, setLoading] = useState(false);
    const [uploading, setUploading] = useState(false);
    const [error, setError] = useState('');
    const [result, setResult] = useState(null);

    // Voice-to-text state (Web Speech API)
    const [isListening, setIsListening] = useState(false);
    const [speechSupported, setSpeechSupported] = useState(false);
    const recognitionRef = useRef(null);
    const baseTextRef = useRef('');
    const messageRef = useRef(message);
    const isMountedRef = useRef(true);

    messageRef.current = message;

    useEffect(() => {
        isMountedRef.current = true;
        return () => {
            isMountedRef.current = false;
        };
    }, []);

    useEffect(() => {
        if (!presetRequest) return;
        const preset = QUICK_PRESETS[presetRequest.index];
        if (preset) {
            setError('');
            setPlaybookHint(preset.playbook);
            setMessage(preset.prompt);
            if (preset.playbook === 'docs') {
                setShowDocInput(true);
            }
        }
    }, [presetRequest]);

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
            if (!isMountedRef.current) return;
            setIsListening(true);
            baseTextRef.current = messageRef.current.trim();
        };

        recognition.onresult = (event) => {
            if (!isMountedRef.current) return;
            const segments = [];
            for (let i = 0; i < event.results.length; i += 1) {
                const text = event.results[i]?.[0]?.transcript;
                if (text) segments.push(text.trim());
            }
            const cleanTranscript = segments.join(' ').replace(/\s+/g, ' ').trim();
            const combined = baseTextRef.current
                ? cleanTranscript
                    ? `${baseTextRef.current} ${cleanTranscript}`
                    : baseTextRef.current
                : cleanTranscript;
            setMessage(combined);
        };

        recognition.onerror = (event) => {
            if (!isMountedRef.current) return;
            setIsListening(false);
            if (event?.error === 'not-allowed' || event?.error === 'service-not-allowed') {
                setError('Microphone permission denied. Allow mic access or type your prompt.');
            } else if (event?.error === 'audio-capture') {
                setError('No microphone detected for voice input.');
            }
        };

        recognition.onend = () => {
            if (!isMountedRef.current) return;
            setIsListening(false);
        };

        recognitionRef.current = recognition;

        return () => {
            recognition.onstart = null;
            recognition.onresult = null;
            recognition.onerror = null;
            recognition.onend = null;
            recognitionRef.current = null;
            try {
                recognition.stop();
            } catch {
                // ignore cleanup stop errors
            }
        };
    }, []);

    function toggleVoiceInput() {
        if (!recognitionRef.current) return;
        setError('');
        if (isListening) {
            try {
                recognitionRef.current.stop();
            } catch {
                // ignore stop error
            }
            setIsListening(false);
        } else {
            baseTextRef.current = messageRef.current.trim();
            try {
                recognitionRef.current.start();
            } catch {
                setIsListening(false);
            }
        }
    }

    async function handleDocUpload(e) {
        const file = e.target.files?.[0];
        if (!file || uploading) return;
        setUploading(true);
        setError('');
        try {
            const res = await api.uploadDoc(file);
            if (!isMountedRef.current) return;
            setDocumentText(res.text || '');
            setDocumentName(res.filename || file.name);
            setShowDocInput(true);
            if (playbookHint === 'auto') {
                setPlaybookHint('docs');
            }
        } catch (err) {
            if (!isMountedRef.current) return;
            setError(err?.message || 'Document upload failed');
        } finally {
            if (isMountedRef.current) {
                setUploading(false);
            }
            e.target.value = '';
        }
    }

    async function submitPrompt() {
        const trimmedMessage = messageRef.current.trim();
        if (!trimmedMessage || loading) return;
        onKeyFeedback?.('enter');

        if (isListening && recognitionRef.current) {
            try {
                recognitionRef.current.stop();
            } catch {
                // ignore stop error
            }
            setIsListening(false);
        }

        setLoading(true);
        setError('');

        try {
            const res = await api.sendChat({
                message: trimmedMessage,
                playbook_hint: playbookHint,
                document_text: showDocInput ? documentText : '',
                model_override: modelOverride || null,
            });
            if (!isMountedRef.current) return;
            setResult(res);
            if (onResult) onResult(res);
            if (Array.isArray(res.actions_taken) && res.actions_taken.length > 0 && onWorkspaceMutated) {
                onWorkspaceMutated();
            }
        } catch (err) {
            if (!isMountedRef.current) return;
            setError(err?.message || 'Failed to run delegation loop');
        } finally {
            if (isMountedRef.current) {
                setLoading(false);
            }
        }
    }

    function handleSubmit(e) {
        e.preventDefault();
        submitPrompt();
    }

    function applyPreset(preset) {
        onKeyFeedback?.('command');
        setError('');
        setPlaybookHint(preset.playbook);
        setMessage(preset.prompt);
        if (preset.playbook === 'docs') {
            setShowDocInput(true);
        }
    }

    return (
        <div className="space-y-4">
            <div className="rounded-xl border border-white/12 bg-[#0b0d11]/90 p-4 shadow-[inset_0_1px_0_rgba(255,255,255,0.12)] space-y-3">
                <div className="flex items-center justify-between gap-2 flex-wrap">
                    <span className="inline-flex items-center gap-1.5 font-mono text-xs uppercase tracking-[0.16em] text-[#f4f3f0]">
                        <Sparkles className="w-3.5 h-3.5 text-[#e0231c]" />
                        Quick Engineering Presets
                    </span>
                    <span className="font-mono text-[10px] uppercase tracking-wider text-[#8f9299]">
                        Click a preset or speak/type your command
                    </span>
                </div>

                <div className="flex flex-wrap gap-2">
                    {QUICK_PRESETS.map((preset) => (
                        <button
                            key={preset.label}
                            type="button"
                            onClick={() => applyPreset(preset)}
                            className="keycap-btn px-3 py-1.5 rounded font-mono text-[11px] font-medium text-[#f4f3f0]"
                        >
                            {preset.label}
                        </button>
                    ))}
                </div>
            </div>

            <form
                onSubmit={handleSubmit}
                className="rounded-xl border border-white/12 bg-[#0b0d11]/90 p-4 shadow-[inset_0_1px_0_rgba(255,255,255,0.12)] space-y-3"
            >
                <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                        <label htmlFor="playbook-select" className="font-mono text-[11px] uppercase tracking-wider text-[#8f9299]">
                            Playbook Route:
                        </label>
                        <select
                            id="playbook-select"
                            value={playbookHint}
                            onChange={(e) => setPlaybookHint(e.target.value)}
                            className="rounded bg-[#070809] border border-white/12 px-2.5 py-1.5 font-mono text-xs font-medium text-[#f4f3f0] focus:border-[#e0231c] focus:outline-none"
                        >
                            <option value="auto">Auto-Route (Smart)</option>
                            <option value="email">Email Triage & Drafts</option>
                            <option value="meetings">Meetings & Calendar</option>
                            <option value="tasks">Tasks & Trello</option>
                            <option value="reminders">Reminders & Alerts</option>
                            <option value="docs">Document Summarizer</option>
                        </select>
                    </div>

                    <div className="flex items-center gap-2">
                        <label className="keycap-btn inline-flex items-center gap-1.5 px-3 py-1.5 rounded font-mono text-xs font-medium text-[#f4f3f0] cursor-pointer">
                            <Paperclip className="w-3.5 h-3.5 text-[#e0231c]" />
                            <span>{uploading ? 'Parsing...' : 'Upload Doc'}</span>
                            <input
                                type="file"
                                accept=".txt,.md,.pdf,.json,.log"
                                onChange={handleDocUpload}
                                disabled={uploading}
                                className="hidden"
                            />
                        </label>

                        <button
                            type="button"
                            onClick={() => {
                                onKeyFeedback?.('d');
                                setShowDocInput((prev) => !prev);
                            }}
                            className="keycap-btn inline-flex items-center gap-1.5 px-3 py-1.5 rounded font-mono text-xs font-medium text-[#f4f3f0]"
                        >
                            <FileText className="w-3.5 h-3.5 text-[#e0231c]" />
                            {showDocInput ? 'Hide Spec / Doc Input' : 'Attach Spec / Doc'}
                        </button>
                    </div>
                </div>

                <textarea
                    rows={4}
                    value={message}
                    onChange={(e) => {
                        if (error) setError('');
                        setMessage(e.target.value);
                    }}
                    onKeyDown={(e) => {
                        if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
                            e.preventDefault();
                            submitPrompt();
                        }
                    }}
                    placeholder="Ask DevPilot AI to triage emails, schedule a Google Calendar meeting, create a Trello task, set a reminder, or summarize a spec..."
                    className="w-full rounded-lg bg-[#070809] border border-white/12 focus:border-[#e0231c] focus:outline-none p-3 text-sm text-[#f4f3f0] placeholder-[#4e535a]"
                />

                {showDocInput && (
                    <div className="space-y-1.5">
                        <div className="flex items-center justify-between gap-2">
                            <label className="block font-mono text-[10px] uppercase tracking-wider text-[#8f9299]">
                                Technical Spec / RFC / Document Text
                                {documentName ? ` (${documentName})` : ''}
                            </label>
                            {(documentText || documentName) && (
                                <button
                                    type="button"
                                    onClick={() => {
                                        setDocumentText('');
                                        setDocumentName('');
                                    }}
                                    className="inline-flex items-center gap-1 font-mono text-[10px] uppercase tracking-wider text-[#8f9299] hover:text-[#f4f3f0]"
                                >
                                    <X className="w-3 h-3" />
                                    Clear
                                </button>
                            )}
                        </div>
                        <textarea
                            rows={5}
                            value={documentText}
                            onChange={(e) => setDocumentText(e.target.value)}
                            placeholder="Paste an RFC, design doc, incident postmortem, or release notes here..."
                            className="w-full rounded-lg bg-[#070809] border border-white/12 focus:border-[#e0231c] focus:outline-none p-3 text-xs font-mono text-[#f4f3f0] placeholder-[#4e535a]"
                        />
                    </div>
                )}

                {error && (
                    <div
                        role="alert"
                        className="rounded-lg bg-[#e0231c]/15 border border-[#e0231c]/45 px-3 py-2 text-xs text-[#ff6a3d]"
                    >
                        {error}
                    </div>
                )}

                <div className="flex items-center justify-between gap-2 flex-wrap pt-1">
                    <div className="flex items-center gap-2">
                        {speechSupported && (
                            <button
                                type="button"
                                onClick={() => {
                                    onKeyFeedback?.('a');
                                    toggleVoiceInput();
                                }}
                                title={isListening ? 'Stop voice input' : 'Speak your prompt'}
                                className={`inline-flex items-center gap-1.5 px-3 py-2 rounded font-mono text-xs font-medium transition ${isListening
                                    ? 'keycap-btn-accent text-white animate-pulse'
                                    : 'keycap-btn text-[#f4f3f0]'
                                    }`}
                            >
                                {isListening ? (
                                    <MicOff className="w-4 h-4 text-white" />
                                ) : (
                                    <Mic className="w-4 h-4 text-[#e0231c]" />
                                )}
                                {isListening ? 'Listening...' : 'Voice Input'}
                            </button>
                        )}
                    </div>

                    <button
                        type="submit"
                        disabled={loading || !message.trim()}
                        className="keycap-btn-accent inline-flex items-center gap-2 px-4 py-2 rounded font-mono text-xs uppercase tracking-[0.14em] font-semibold text-white disabled:opacity-45"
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
                <div
                    aria-live="polite"
                    className="rounded-xl border border-white/12 bg-[#0b0d11]/90 p-4 shadow-[inset_0_1px_0_rgba(255,255,255,0.12)] space-y-3"
                >
                    <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-[#191c20]">
                        <div className="flex flex-wrap items-center gap-2">
                            <span className="px-2.5 py-1 rounded bg-[#e0231c]/15 border border-[#e0231c]/40 text-[11px] font-mono font-semibold text-[#ff6a3d]">
                                playbook: {result.playbook_used}
                            </span>
                            {result.model_used && (
                                <span className="px-2.5 py-1 rounded bg-[#070809] border border-white/10 text-[11px] font-mono text-[#f4f3f0]">
                                    model: {result.model_used}
                                </span>
                            )}
                            {result.proof_passed !== undefined && (
                                <span
                                    className={`inline-flex items-center gap-1 px-2.5 py-1 rounded text-[11px] font-mono font-medium border ${result.proof_passed
                                        ? 'bg-emerald-500/15 border-emerald-500/35 text-emerald-300'
                                        : 'bg-amber-500/15 border-amber-500/35 text-amber-300'
                                        }`}
                                >
                                    <CheckCircle2 className="w-3 h-3" />
                                    {result.proof_passed ? 'Proof Passed' : 'Proof Needs Review'}
                                </span>
                            )}
                        </div>

                        {Array.isArray(result.toolbox_loaded) && result.toolbox_loaded.length > 0 && (
                            <div className="text-[11px] font-mono text-[#8f9299]">
                                toolbox: {result.toolbox_loaded.join(', ')}
                            </div>
                        )}
                    </div>

                    {Array.isArray(result.actions_taken) && result.actions_taken.length > 0 && (
                        <div className="flex flex-wrap gap-2">
                            {result.actions_taken.map((act, idx) => (
                                <div
                                    key={idx}
                                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded bg-emerald-950/60 border border-emerald-700/60 text-xs text-emerald-200"
                                >
                                    <Database className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                                    <span>{act.summary}</span>
                                </div>
                            ))}
                        </div>
                    )}

                    <div className="rounded-lg bg-[#070809] border border-white/10 p-3.5 text-sm text-[#f4f3f0] whitespace-pre-wrap leading-relaxed">
                        {result.response_text}
                    </div>
                </div>
            )}
        </div>
    );
}
