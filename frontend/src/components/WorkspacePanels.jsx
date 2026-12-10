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
    P0: 'bg-rose-500/15 text-rose-300 border-rose-500/30',
    P1: 'bg-amber-500/15 text-amber-300 border-amber-500/30',
    P2: 'bg-indigo-500/15 text-indigo-300 border-indigo-500/30',
    P3: 'bg-slate-700/60 text-slate-300 border-slate-600',
};

export default function WorkspacePanels({
    emails,
    tasks,
    meetings,
    reminders,
    onRefresh,
}) {
    const [subTab, setSubTab] = useState('tasks');
    const [newTaskTitle, setNewTaskTitle] = useState('');
    const [newTaskPriority, setNewTaskPriority] = useState('P2');

    async function handleQuickTask(e) {
        e.preventDefault();
        if (!newTaskTitle.trim()) return;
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
                        onClick={() => setSubTab('tasks')}
                        className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium border transition ${subTab === 'tasks'
                            ? 'bg-indigo-600 text-white border-indigo-500'
                            : 'bg-slate-900 text-slate-300 border-slate-800 hover:bg-slate-800'
                            }`}
                    >
                        <CheckSquare className="w-3.5 h-3.5" /> Tasks ({tasks.length})
                    </button>

                    <button
                        onClick={() => setSubTab('emails')}
                        className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium border transition ${subTab === 'emails'
                            ? 'bg-indigo-600 text-white border-indigo-500'
                            : 'bg-slate-900 text-slate-300 border-slate-800 hover:bg-slate-800'
                            }`}
                    >
                        <Mail className="w-3.5 h-3.5" /> Inbox ({emails.length})
                    </button>

                    <button
                        onClick={() => setSubTab('meetings')}
                        className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium border transition ${subTab === 'meetings'
                            ? 'bg-indigo-600 text-white border-indigo-500'
                            : 'bg-slate-900 text-slate-300 border-slate-800 hover:bg-slate-800'
                            }`}
                    >
                        <Calendar className="w-3.5 h-3.5" /> Meetings ({meetings.length})
                    </button>

                    <button
                        onClick={() => setSubTab('reminders')}
                        className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium border transition ${subTab === 'reminders'
                            ? 'bg-indigo-600 text-white border-indigo-500'
                            : 'bg-slate-900 text-slate-300 border-slate-800 hover:bg-slate-800'
                            }`}
                    >
                        <Bell className="w-3.5 h-3.5" /> Reminders ({reminders.length})
                    </button>
                </div>

                <button
                    onClick={onRefresh}
                    className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 border border-slate-800 text-xs text-slate-300"
                >
                    <RefreshCw className="w-3.5 h-3.5" /> Refresh
                </button>
            </div>

            {subTab === 'tasks' && (
                <div className="rounded-xl bg-slate-900 border border-slate-800 p-4 space-y-4">
                    <form onSubmit={handleQuickTask} className="flex flex-wrap gap-2">
                        <input
                            type="text"
                            value={newTaskTitle}
                            onChange={(e) => setNewTaskTitle(e.target.value)}
                            placeholder="Add an engineering task..."
                            className="flex-1 min-w-[200px] bg-slate-950 border border-slate-800 rounded-lg px-3 py-2 text-sm text-slate-100 focus:outline-none focus:border-indigo-500"
                        />
                        <select
                            value={newTaskPriority}
                            onChange={(e) => setNewTaskPriority(e.target.value)}
                            className="bg-slate-950 border border-slate-800 rounded-lg px-3 py-2 text-sm text-slate-200"
                        >
                            <option value="P0">P0</option>
                            <option value="P1">P1</option>
                            <option value="P2">P2</option>
                            <option value="P3">P3</option>
                        </select>
                        <button
                            type="submit"
                            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-sm font-medium text-white"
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
                                    className="flex items-start justify-between gap-3 rounded-lg bg-slate-950/70 border border-slate-800 p-3"
                                >
                                    <div className="flex items-start gap-3">
                                        <input
                                            type="checkbox"
                                            checked={done}
                                            onChange={() => handleToggleTask(t.id)}
                                            className="mt-1 rounded border-slate-600 bg-slate-900 text-indigo-600"
                                        />
                                        <div>
                                            <div
                                                className={`text-sm font-medium ${done ? 'line-through text-slate-500' : 'text-slate-100'
                                                    }`}
                                            >
                                                {t.title}
                                            </div>
                                            {t.acceptance_criteria && (
                                                <p className="text-xs text-slate-400 mt-0.5">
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
                            className="rounded-xl bg-slate-900 border border-slate-800 p-4 space-y-2"
                        >
                            <div className="flex flex-wrap items-center justify-between gap-2">
                                <span className="text-sm font-semibold text-white">
                                    #{em.id} • {em.subject}
                                </span>
                                <span className="px-2 py-0.5 rounded bg-slate-800 text-xs text-amber-300 font-mono">
                                    {em.urgency} • {em.category}
                                </span>
                            </div>
                            <div className="text-xs text-slate-400">From: {em.sender}</div>
                            <p className="text-sm text-slate-200">{em.body}</p>
                            {em.draft_reply && (
                                <div className="rounded-lg bg-slate-950 border border-indigo-500/30 p-3 text-xs text-indigo-200 whitespace-pre-wrap">
                                    <div className="font-semibold text-indigo-300 mb-1">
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
                            className="rounded-xl bg-slate-900 border border-slate-800 p-4 space-y-1.5"
                        >
                            <div className="flex flex-wrap items-center justify-between gap-2">
                                <span className="text-sm font-semibold text-white">{m.title}</span>
                                <span className="text-xs font-mono text-indigo-300">
                                    {m.start_time} ({m.duration_mins}m)
                                </span>
                            </div>
                            <div className="text-xs text-slate-400">Attendees: {m.attendees}</div>
                            <p className="text-xs text-slate-300 pt-1">Agenda: {m.agenda}</p>
                        </div>
                    ))}
                </div>
            )}

            {subTab === 'reminders' && (
                <div className="space-y-2.5">
                    {reminders.map((r) => (
                        <div
                            key={r.id}
                            className="flex items-start justify-between gap-3 rounded-xl bg-slate-900 border border-slate-800 p-3.5"
                        >
                            <div className="flex items-start gap-3">
                                <input
                                    type="checkbox"
                                    checked={Boolean(r.is_done)}
                                    onChange={() => handleToggleReminder(r.id)}
                                    className="mt-1 rounded border-slate-600 bg-slate-900 text-indigo-600"
                                />
                                <div>
                                    <div
                                        className={`text-sm font-medium ${r.is_done ? 'line-through text-slate-500' : 'text-slate-100'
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