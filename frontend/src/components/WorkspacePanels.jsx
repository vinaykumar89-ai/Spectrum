import React, { useState } from 'react';
import {
    Mail,
    Calendar,
    CheckSquare,
    Bell,
    Plus,
    RefreshCw,
} from 'lucide-react';
import { api } from '../api/client';

const PRIORITY_BADGE = {
    P0: 'bg-[#e0231c]/15 text-[#ff6a3d] border-[#e0231c]/45',
    P1: 'bg-amber-500/15 text-amber-300 border-amber-500/35',
    P2: 'bg-white/10 text-[#f4f3f0] border-white/20',
    P3: 'bg-[#070809] text-[#8f9299] border-white/12',
};

export default function WorkspacePanels({
    emails,
    tasks,
    meetings,
    reminders,
    onRefresh,
    onKeyFeedback,
}) {
    const [subTab, setSubTab] = useState('tasks');
    const [newTaskTitle, setNewTaskTitle] = useState('');
    const [newTaskPriority, setNewTaskPriority] = useState('P2');

    async function handleQuickTask(e) {
        e.preventDefault();
        if (!newTaskTitle.trim()) return;
        onKeyFeedback?.('enter');
        await api.createTask({
            title: newTaskTitle.trim(),
            task_type: 'feature',
            priority: newTaskPriority,
            acceptance_criteria: 'Implemented and verified against expected behavior.',
            status: 'todo',
        });
        setNewTaskTitle('');
        onRefresh();
    }

    async function handleToggleTask(id) {
        await api.toggleTask(id);
        onRefresh();
    }

    async function handleToggleReminder(id) {
        await api.toggleReminder(id);
        onRefresh();
    }

    return (
        <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap gap-2">
                    <button
                        onClick={() => {
                            onKeyFeedback?.('t');
                            setSubTab('tasks');
                        }}
                        className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded font-mono text-xs transition ${subTab === 'tasks'
                            ? 'keycap-btn-accent text-white'
                            : 'keycap-btn text-[#8f9299] hover:text-[#f4f3f0]'
                            }`}
                    >
                        <CheckSquare className="w-3.5 h-3.5" /> Tasks ({tasks.length})
                    </button>

                    <button
                        onClick={() => {
                            onKeyFeedback?.('i');
                            setSubTab('emails');
                        }}
                        className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded font-mono text-xs transition ${subTab === 'emails'
                            ? 'keycap-btn-accent text-white'
                            : 'keycap-btn text-[#8f9299] hover:text-[#f4f3f0]'
                            }`}
                    >
                        <Mail className="w-3.5 h-3.5" /> Inbox ({emails.length})
                    </button>

                    <button
                        onClick={() => {
                            onKeyFeedback?.('m');
                            setSubTab('meetings');
                        }}
                        className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded font-mono text-xs transition ${subTab === 'meetings'
                            ? 'keycap-btn-accent text-white'
                            : 'keycap-btn text-[#8f9299] hover:text-[#f4f3f0]'
                            }`}
                    >
                        <Calendar className="w-3.5 h-3.5" /> Meetings ({meetings.length})
                    </button>

                    <button
                        onClick={() => {
                            onKeyFeedback?.('r');
                            setSubTab('reminders');
                        }}
                        className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded font-mono text-xs transition ${subTab === 'reminders'
                            ? 'keycap-btn-accent text-white'
                            : 'keycap-btn text-[#8f9299] hover:text-[#f4f3f0]'
                            }`}
                    >
                        <Bell className="w-3.5 h-3.5" /> Reminders ({reminders.length})
                    </button>
                </div>

                <button
                    onClick={onRefresh}
                    className="keycap-btn inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded font-mono text-xs text-[#f4f3f0]"
                >
                    <RefreshCw className="w-3.5 h-3.5 text-[#e0231c]" /> Refresh
                </button>
            </div>

            {subTab === 'tasks' && (
                <div className="rounded-xl border border-white/12 bg-[#0b0d11]/90 p-4 shadow-[inset_0_1px_0_rgba(255,255,255,0.12)] space-y-4">
                    <form onSubmit={handleQuickTask} className="flex flex-wrap gap-2">
                        <input
                            type="text"
                            value={newTaskTitle}
                            onChange={(e) => setNewTaskTitle(e.target.value)}
                            placeholder="Add an engineering task..."
                            className="flex-1 min-w-[200px] bg-[#070809] border border-white/12 rounded px-3 py-2 text-sm text-[#f4f3f0] focus:outline-none focus:border-[#e0231c]"
                        />
                        <select
                            value={newTaskPriority}
                            onChange={(e) => setNewTaskPriority(e.target.value)}
                            className="bg-[#070809] border border-white/12 rounded px-3 py-2 font-mono text-sm text-[#f4f3f0]"
                        >
                            <option value="P0">P0</option>
                            <option value="P1">P1</option>
                            <option value="P2">P2</option>
                            <option value="P3">P3</option>
                        </select>
                        <button
                            type="submit"
                            className="keycap-btn-accent inline-flex items-center gap-1.5 px-3.5 py-2 rounded font-mono text-xs uppercase tracking-[0.14em] font-medium text-white"
                        >
                            <Plus className="w-4 h-4" /> Add
                        </button>
                    </form>

                    <div className="space-y-2.5">
                        {tasks.map((t) => {
                            const done = t.status === 'done';
                            return (
                                <div
                                    key={t.id}
                                    className="flex items-start justify-between gap-3 rounded-lg bg-[#070809] border border-white/10 p-3"
                                >
                                    <div className="flex items-start gap-3">
                                        <input
                                            type="checkbox"
                                            checked={done}
                                            onChange={() => {
                                                onKeyFeedback?.('t');
                                                handleToggleTask(t.id);
                                            }}
                                            className="mt-1 rounded border-white/25 bg-[#070809] accent-[#e0231c]"
                                        />
                                        <div>
                                            <div
                                                className={`text-sm font-medium ${done ? 'line-through text-[#4e535a]' : 'text-[#f4f3f0]'
                                                    }`}
                                            >
                                                {t.title}
                                            </div>
                                            {t.acceptance_criteria && (
                                                <p className="text-xs text-[#8f9299] mt-0.5">
                                                    AC: {t.acceptance_criteria}
                                                </p>
                                            )}
                                        </div>
                                    </div>
                                    <span
                                        className={`px-2 py-0.5 rounded text-xs font-mono border shrink-0 ${PRIORITY_BADGE[t.priority] || PRIORITY_BADGE.P2
                                            }`}
                                    >
                                        {t.priority}
                                    </span>
                                </div>
                            );
                        })}
                    </div>
                </div>
            )}

            {subTab === 'emails' && (
                <div className="space-y-3">
                    {emails.map((em) => (
                        <div
                            key={em.id}
                            className="rounded-xl border border-white/12 bg-[#0b0d11]/90 p-4 shadow-[inset_0_1px_0_rgba(255,255,255,0.1)] space-y-2"
                        >
                            <div className="flex flex-wrap items-center justify-between gap-2">
                                <span className="text-sm font-semibold text-[#f4f3f0]">
                                    #{em.id} • {em.subject}
                                </span>
                                <span className="px-2 py-0.5 rounded bg-[#070809] border border-white/10 text-xs text-amber-300 font-mono">
                                    {em.urgency} • {em.category}
                                </span>
                            </div>
                            <div className="text-xs text-[#8f9299]">From: {em.sender}</div>
                            <p className="text-sm text-[#f4f3f0]/85">{em.body}</p>
                            {em.draft_reply && (
                                <div className="rounded-lg bg-[#070809] border border-[#e0231c]/35 p-3 text-xs text-[#f4f3f0] whitespace-pre-wrap">
                                    <div className="font-mono font-semibold text-[#ff6a3d] mb-1">
                                        Saved Draft Reply:
                                    </div>
                                    {em.draft_reply}
                                </div>
                            )}
                        </div>
                    ))}
                </div>
            )}

            {subTab === 'meetings' && (
                <div className="space-y-3">
                    {meetings.map((m) => (
                        <div
                            key={m.id}
                            className="rounded-xl border border-white/12 bg-[#0b0d11]/90 p-4 shadow-[inset_0_1px_0_rgba(255,255,255,0.1)] space-y-1.5"
                        >
                            <div className="flex flex-wrap items-center justify-between gap-2">
                                <span className="text-sm font-semibold text-[#f4f3f0]">{m.title}</span>
                                <span className="text-xs font-mono text-[#ff6a3d]">
                                    {m.start_time} ({m.duration_mins}m)
                                </span>
                            </div>
                            <div className="text-xs text-[#8f9299]">Attendees: {m.attendees}</div>
                            <p className="text-xs text-[#f4f3f0]/80 pt-1">Agenda: {m.agenda}</p>
                        </div>
                    ))}
                </div>
            )}

            {subTab === 'reminders' && (
                <div className="space-y-2.5">
                    {reminders.map((r) => (
                        <div
                            key={r.id}
                            className="flex items-start justify-between gap-3 rounded-xl border border-white/12 bg-[#0b0d11]/90 p-3.5 shadow-[inset_0_1px_0_rgba(255,255,255,0.1)]"
                        >
                            <div className="flex items-start gap-3">
                                <input
                                    type="checkbox"
                                    checked={Boolean(r.is_done)}
                                    onChange={() => {
                                        onKeyFeedback?.('r');
                                        handleToggleReminder(r.id);
                                    }}
                                    className="mt-1 rounded border-white/25 bg-[#070809] accent-[#e0231c]"
                                />
                                <div>
                                    <div
                                        className={`text-sm font-medium ${r.is_done ? 'line-through text-[#4e535a]' : 'text-[#f4f3f0]'
                                            }`}
                                    >
                                        {r.message}
                                    </div>
                                    <div className="text-xs text-amber-300/90 font-mono mt-0.5">
                                        {r.remind_at} {r.trigger_rule ? `• ${r.trigger_rule}` : ''}
                                    </div>
                                </div>
                            </div>
                        </div>
                    ))}
                </div>
            )}
        </div>
    );
}