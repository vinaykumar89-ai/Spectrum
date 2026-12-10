import React from 'react';
import {
    ShieldCheck,
    Wrench,
    FileCode2,
    CheckCircle2,
    AlertTriangle,
} from 'lucide-react';

export default function ProofInspector({ latestResult }) {
    if (!latestResult) {
        return (
            <div className="rounded-xl bg-slate-900 border border-slate-800 p-4 space-y-3">
                <div className="flex items-center gap-2 text-sm font-semibold text-white">
                    <ShieldCheck className="w-4 h-4 text-emerald-400" />
                    <span>Proof & Context Inspector</span>
                </div>
                <p className="text-xs text-slate-400 leading-relaxed">
                    Run a prompt to inspect which <strong className="text-slate-200">Playbook</strong> was loaded, which <strong className="text-slate-200">Toolbox</strong> templates were applied, and whether every item in the <strong className="text-slate-200">Proof Checklist</strong> passed before returning the output.
                </p>
            </div>
        );
    }

    return (
        <div className="rounded-xl bg-slate-900 border border-slate-800 p-4 space-y-4">
            <div className="flex items-center justify-between">
                <div className="flex items-center gap-2 text-sm font-semibold text-white">
                    <ShieldCheck className="w-4 h-4 text-emerald-400" />
                    <span>Proof & Context Inspector</span>
                </div>
                {latestResult.proof_passed ? (
                    <span className="px-2 py-0.5 rounded-full bg-emerald-500/15 border border-emerald-500/30 text-emerald-300 text-xs font-medium">
                        Proof Passed
                    </span>
                ) : (
                    <span className="px-2 py-0.5 rounded-full bg-amber-500/15 border border-amber-500/30 text-amber-300 text-xs font-medium">
                        Check Notes
                    </span>
                )}
            </div>

            <div className="rounded-lg bg-slate-950/80 border border-slate-800 p-3 space-y-2">
                <div className="flex items-center gap-1.5 text-xs font-medium text-indigo-300">
                    <FileCode2 className="w-3.5 h-3.5" />
                    <span>Active Playbook: {latestResult.playbook_used}.md</span>
                </div>
                <div className="text-[11px] text-slate-400 font-mono">
                    Model: {latestResult.model_used}
                </div>
            </div>

            <div className="space-y-1.5">
                <div className="flex items-center gap-1.5 text-xs font-medium text-slate-300">
                    <Wrench className="w-3.5 h-3.5 text-amber-400" />
                    <span>Toolbox Files Loaded</span>
                </div>
                <div className="flex flex-wrap gap-1.5">
                    {(latestResult.toolbox_loaded || []).map((file) => (
                        <span
                            key={file}
                            className="px-2 py-1 rounded bg-slate-800 border border-slate-700 text-[11px] font-mono text-slate-200"
                        >
                            {file}
                        </span>
                    ))}
                </div>
            </div>

            <div className="space-y-2">
                <div className="text-xs font-medium text-slate-300">
                    Proof Checklist Verification
                </div>
                <div className="space-y-2">
                    {(latestResult.proof_checklist || []).map((item, idx) => (
                        <div
                            key={idx}
                            className="rounded-lg bg-slate-950/70 border border-slate-800/90 p-2.5 text-xs space-y-1"
                        >
                            <div className="flex items-start gap-2">
                                {item.passed ? (
                                    <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
                                ) : (
                                    <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
                                )}
                                <span className="font-medium text-slate-200">{item.check}</span>
                            </div>
                            {item.note && (
                                <p className="pl-6 text-[11px] text-slate-400">{item.note}</p>
                            )}
                        </div>
                    ))}
                </div>
            </div>
        </div>
    );
}