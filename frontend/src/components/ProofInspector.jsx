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
            <div className="rounded-xl border border-white/12 bg-[#0b0d11]/90 p-4 shadow-[inset_0_1px_0_rgba(255,255,255,0.12)] space-y-3">
                <div className="flex items-center gap-2 font-mono text-xs uppercase tracking-[0.16em] text-[#f4f3f0]">
                    <ShieldCheck className="w-4 h-4 text-emerald-400" />
                    <span>Proof & Context Inspector</span>
                </div>
                <p className="text-xs text-[#8f9299] leading-relaxed">
                    Run a prompt to inspect which <strong className="text-[#f4f3f0]">Playbook</strong> was loaded, which <strong className="text-[#f4f3f0]">Toolbox</strong> templates were applied, and whether every item in the <strong className="text-[#f4f3f0]">Proof Checklist</strong> passed before returning the output.
                </p>
            </div>
        );
    }

    return (
        <div className="rounded-xl border border-white/12 bg-[#0b0d11]/90 p-4 shadow-[inset_0_1px_0_rgba(255,255,255,0.12)] space-y-4">
            <div className="flex items-center justify-between">
                <div className="flex items-center gap-2 font-mono text-xs uppercase tracking-[0.16em] text-[#f4f3f0]">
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

            <div className="rounded-lg bg-[#070809] border border-white/10 p-3 space-y-2">
                <div className="flex items-center gap-1.5 text-xs font-mono text-[#ff6a3d]">
                    <FileCode2 className="w-3.5 h-3.5" />
                    <span>Active Playbook: {latestResult.playbook_used}.md</span>
                </div>
                <div className="text-[11px] text-[#8f9299] font-mono">
                    Model: {latestResult.model_used}
                </div>
            </div>

            <div className="space-y-1.5">
                <div className="flex items-center gap-1.5 text-xs font-mono text-[#f4f3f0]">
                    <Wrench className="w-3.5 h-3.5 text-amber-400" />
                    <span>Toolbox Files Loaded</span>
                </div>
                <div className="flex flex-wrap gap-1.5">
                    {(latestResult.toolbox_loaded || []).map((file) => (
                        <span
                            key={file}
                            className="px-2 py-1 rounded bg-[#070809] border border-white/12 text-[11px] font-mono text-[#f4f3f0]"
                        >
                            {file}
                        </span>
                    ))}
                </div>
            </div>

            <div className="space-y-2">
                <div className="font-mono text-xs text-[#8f9299]">
                    Proof Checklist Verification
                </div>
                <div className="space-y-2">
                    {(latestResult.proof_checklist || []).map((item, idx) => (
                        <div
                            key={idx}
                            className="rounded-lg bg-[#070809] border border-white/10 p-2.5 text-xs space-y-1"
                        >
                            <div className="flex items-start gap-2">
                                {item.passed ? (
                                    <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
                                ) : (
                                    <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
                                )}
                                <span className="font-medium text-[#f4f3f0]">{item.check}</span>
                            </div>
                            {item.note && (
                                <p className="pl-6 text-[11px] text-[#8f9299]">{item.note}</p>
                            )}
                        </div>
                    ))}
                </div>
            </div>
        </div>
    );
}