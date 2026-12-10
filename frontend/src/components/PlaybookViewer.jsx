import React, { useEffect, useState } from 'react';
import { Save, Check } from 'lucide-react';
import { api } from '../api/client';

export default function PlaybookViewer() {
    const [playbooks, setPlaybooks] = useState([]);
    const [toolbox, setToolbox] = useState([]);
    const [selectedName, setSelectedName] = useState('email');
    const [editorContent, setEditorContent] = useState('');
    const [savedToast, setSavedToast] = useState(false);

    async function loadAll() {
        const data = await api.getPlaybooks();
        setPlaybooks(data.playbooks || []);
        setToolbox(data.toolbox || []);
        const active = (data.playbooks || []).find((p) => p.name === selectedName);
        if (active) setEditorContent(active.content);
    }

    useEffect(() => {
        loadAll();
    }, []);

    function handleSelectPlaybook(name) {
        setSelectedName(name);
        const found = playbooks.find((p) => p.name === name);
        setEditorContent(found ? found.content : '');
    }

    async function handleSave() {
        await api.updatePlaybook(selectedName, editorContent);
        setSavedToast(true);
        await loadAll();
        setTimeout(() => setSavedToast(false), 2000);
    }

    return (
        <div className="grid grid-cols-1 xl:grid-cols-3 gap-4">
            <div className="xl:col-span-2 rounded-xl bg-slate-900 border border-slate-800 p-4 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap gap-1.5">
                        {playbooks.map((p) => (
                            <button
                                key={p.name}
                                onClick={() => handleSelectPlaybook(p.name)}
                                className={`px-3 py-1.5 rounded-lg text-xs font-mono transition ${selectedName === p.name
                                    ? 'bg-indigo-600 text-white'
                                    : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
                                    }`}
                            >
                                {p.name}.md
                            </button>
                        ))}
                    </div>

                    <button
                        onClick={handleSave}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-xs font-medium text-white"
                    >
                        {savedToast ? <Check className="w-3.5 h-3.5" /> : <Save className="w-3.5 h-3.5" />}
                        {savedToast ? 'Saved!' : 'Save Playbook'}
                    </button>
                </div>

                <textarea
                    rows={18}
                    value={editorContent}
                    onChange={(e) => setEditorContent(e.target.value)}
                    className="w-full rounded-xl bg-slate-950 border border-slate-800 p-3.5 font-mono text-xs text-slate-200 focus:outline-none focus:border-indigo-500"
                />
            </div>

            <div className="rounded-xl bg-slate-900 border border-slate-800 p-4 space-y-3">
                <h3 className="text-sm font-semibold text-white">Toolbox Assets</h3>
                <div className="space-y-3 max-h-[480px] overflow-y-auto pr-1">
                    {toolbox.map((t) => (
                        <div
                            key={t.filename}
                            className="rounded-lg bg-slate-950 border border-slate-800 p-3 space-y-1.5"
                        >
                            <div className="text-xs font-mono text-indigo-300">{t.filename}</div>
                            <pre className="text-[11px] text-slate-300 whitespace-pre-wrap font-mono">
                                {t.content}
                            </pre>
                        </div>
                    ))}
                </div>
            </div>
        </div>
    );
}