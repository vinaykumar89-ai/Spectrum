import React, { useEffect, useState } from 'react';
import { Save, Check } from 'lucide-react';
import { api } from '../api/client';

export default function PlaybookViewer({ onKeyFeedback }) {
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
        onKeyFeedback?.('playbooks');
        setSelectedName(name);
        const found = playbooks.find((p) => p.name === name);
        setEditorContent(found ? found.content : '');
    }

    async function handleSave() {
        onKeyFeedback?.('enter');
        await api.updatePlaybook(selectedName, editorContent);
        setSavedToast(true);
        await loadAll();
        setTimeout(() => setSavedToast(false), 2000);
    }

    return (
        <div className="grid grid-cols-1 xl:grid-cols-3 gap-4">
            <div className="xl:col-span-2 rounded-xl border border-white/12 bg-[#0b0d11]/90 p-4 shadow-[inset_0_1px_0_rgba(255,255,255,0.12)] space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap gap-1.5">
                        {playbooks.map((p) => (
                            <button
                                key={p.name}
                                onClick={() => handleSelectPlaybook(p.name)}
                                className={`px-3 py-1.5 rounded font-mono text-xs transition ${selectedName === p.name
                                    ? 'keycap-btn-accent text-white'
                                    : 'keycap-btn text-[#8f9299] hover:text-[#f4f3f0]'
                                    }`}
                            >
                                {p.name}.md
                            </button>
                        ))}
                    </div>

                    <button
                        onClick={handleSave}
                        className="keycap-btn inline-flex items-center gap-1.5 px-3 py-1.5 rounded font-mono text-xs font-medium text-emerald-300"
                    >
                        {savedToast ? <Check className="w-3.5 h-3.5" /> : <Save className="w-3.5 h-3.5" />}
                        {savedToast ? 'Saved!' : 'Save Playbook'}
                    </button>
                </div>

                <textarea
                    rows={16}
                    value={editorContent}
                    onChange={(e) => setEditorContent(e.target.value)}
                    className="w-full rounded-lg bg-[#070809] border border-white/12 p-3.5 font-mono text-xs text-[#f4f3f0] focus:outline-none focus:border-[#e0231c]"
                />
            </div>

            <div className="rounded-xl border border-white/12 bg-[#0b0d11]/90 p-4 shadow-[inset_0_1px_0_rgba(255,255,255,0.12)] space-y-3">
                <h3 className="font-mono text-xs uppercase tracking-[0.16em] text-[#f4f3f0]">Toolbox Assets</h3>
                <div className="space-y-3 max-h-[420px] overflow-y-auto pr-1">
                    {toolbox.map((t) => (
                        <div
                            key={t.filename}
                            className="rounded-lg bg-[#070809] border border-white/10 p-3 space-y-1.5"
                        >
                            <div className="text-xs font-mono text-[#ff6a3d]">{t.filename}</div>
                            <pre className="text-[11px] text-[#8f9299] whitespace-pre-wrap font-mono">
                                {t.content}
                            </pre>
                        </div>
                    ))}
                </div>
            </div>
        </div>
    );
}