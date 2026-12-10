import React from 'react';
import {
    ArrowDown,
    ArrowUp,
    CheckCircle2,
    Cpu,
    Layers,
    Terminal,
    XCircle,
} from 'lucide-react';
import { CHAPTERS } from '../data/keyboardLayout';
import CommandCenter from './CommandCenter';
import ProofInspector from './ProofInspector';
import WorkspacePanels from './WorkspacePanels';
import PlaybookViewer from './PlaybookViewer';

export default function TactileHud({
    overlayRefs,
    counterRef,
    progressBarRef,
    railBtnRefs,
    onJumpToProgress,
    onKeyFeedback,
    backendStatus,
    activeModelLabel,
    onOpenModelModal,
    counts,
    latestResult,
    setLatestResult,
    emails,
    tasks,
    meetings,
    reminders,
    refreshWorkspace,
    activeOverride,
    presetRequest,
    sceneReady,
}) {
    return (
        <>
            {/* Solid #070709 Curtain Until Fonts, Keycap Textures & Shaders Are Ready */}
            <div
                aria-hidden={sceneReady}
                className={`fixed inset-0 z-40 flex flex-col items-center justify-center bg-[#070709] transition-opacity duration-300 ease-out ${
                    sceneReady ? 'pointer-events-none invisible opacity-0' : 'visible opacity-100'
                }`}
            >
                <div className="space-y-3 text-center">
                    <div className="font-mono text-[11px] uppercase tracking-[0.28em] text-[#8f9299]">
                        DevPilot AI // Initializing Command Matrix
                    </div>
                    <div className="mx-auto h-px w-44 overflow-hidden bg-[#191c20]">
                        <div className="h-full w-1/2 animate-pulse bg-[#e0231c]" />
                    </div>
                </div>
            </div>

            {/* Anodized Hairline 12-Column Grid Backdrop */}
            <div className="kp-grid pointer-events-none fixed inset-0 z-[1]" />

            {/* Left Index Rail (Desktop) */}
            <aside className="pointer-events-auto fixed bottom-0 left-0 top-0 z-30 hidden w-14 flex-col items-center justify-between border-r border-[#191c20] bg-[#070809]/88 py-5 backdrop-blur-md md:flex">
                <span className="font-mono text-[10px] uppercase tracking-[0.3em] text-[#f4f3f0] [writing-mode:vertical-rl]">
                    DEVPILOT
                </span>

                <div className="flex w-full flex-col items-center gap-1">
                    {CHAPTERS.map((ch, idx) => (
                        <button
                            key={ch.id}
                            ref={(el) => {
                                railBtnRefs.current[idx] = el;
                            }}
                            type="button"
                            aria-current={idx === 0 ? 'true' : 'false'}
                            onClick={() => {
                                onKeyFeedback(ch.id);
                                onJumpToProgress(ch.thresholds[1]);
                            }}
                            title={ch.title}
                            className="kp-rail-btn relative flex h-10 w-full items-center justify-center font-mono text-[11px] tracking-[0.14em] text-[#4e535a] transition hover:text-[#f4f3f0]"
                        >
                            {ch.index}
                        </button>
                    ))}
                </div>

                <span className="font-mono text-[9px] uppercase tracking-[0.2em] text-[#4e535a] [writing-mode:vertical-rl]">
                    SOP • 65
                </span>
            </aside>

            {/* Right-Edge Hairline Vertical Progress Indicator */}
            <div
                aria-hidden="true"
                className="pointer-events-none fixed right-3 top-1/2 z-30 hidden h-36 w-px -translate-y-1/2 bg-[#191c20] sm:right-5 sm:block"
            >
                <div
                    ref={progressBarRef}
                    style={{ transform: 'scaleY(0)' }}
                    className="h-full w-full origin-top bg-[#e0231c]"
                />
            </div>

            {/* Fixed Top Anodized Header Bar */}
            <header className="pointer-events-auto fixed left-0 right-0 top-0 z-30 flex h-14 items-center justify-between gap-3 border-b border-[#191c20] bg-[#070809]/85 px-4 backdrop-blur-xl md:left-14 md:px-7">
                <div className="flex items-center gap-3">
                    <span className="text-sm font-semibold tracking-tight text-[#f4f3f0]">
                        DevPilot AI
                    </span>
                    <span className="hidden font-mono text-[10px] uppercase tracking-[0.2em] text-[#4e535a] sm:inline">
                        // Single-Agent Delegation
                    </span>
                </div>

                {/* Mobile Chapter Nav */}
                <div className="flex items-center gap-1 md:hidden">
                    {CHAPTERS.map((ch) => (
                        <button
                            key={ch.id}
                            type="button"
                            onClick={() => {
                                onKeyFeedback(ch.id);
                                onJumpToProgress(ch.thresholds[1]);
                            }}
                            className="keycap-btn rounded px-2 py-1 font-mono text-[10px] text-[#f4f3f0]"
                        >
                            {ch.index}
                        </button>
                    ))}
                </div>

                <div className="flex items-center gap-2.5">
                    <div className="hidden items-center gap-2 rounded border border-white/10 bg-[#0d0f13]/90 px-2.5 py-1 font-mono text-[10px] uppercase tracking-[0.18em] sm:inline-flex">
                        {backendStatus === 'online' ? (
                            <>
                                <CheckCircle2 className="h-3.5 w-3.5 text-emerald-400" />
                                <span className="text-emerald-300">API Online</span>
                            </>
                        ) : (
                            <>
                                <XCircle className="h-3.5 w-3.5 text-[#ff6a3d]" />
                                <span className="text-[#ff6a3d]">
                                    {backendStatus === 'checking' ? 'Syncing' : 'Offline'}
                                </span>
                            </>
                        )}
                    </div>

                    <button
                        type="button"
                        onClick={() => {
                            onKeyFeedback('orchestrator');
                            onOpenModelModal();
                        }}
                        className="keycap-btn inline-flex items-center gap-1.5 rounded px-3 py-1.5 font-mono text-[11px] text-[#f4f3f0]"
                    >
                        <Cpu className="h-3.5 w-3.5 text-[#e0231c]" />
                        <span className="max-w-[130px] truncate">
                            {activeModelLabel || 'Env Default'}
                        </span>
                    </button>

                    <span
                        ref={counterRef}
                        className="hidden rounded border border-white/10 bg-[#0d0f13]/90 px-2.5 py-1 font-mono text-[11px] tabular-nums tracking-[0.2em] text-[#8f9299] sm:inline-block"
                    >
                        01 / 04
                    </span>
                </div>
            </header>

            {/* Fixed Viewport Chapter Overlays */}
            <div className="pointer-events-none fixed inset-0 z-20 pt-14 md:pl-14">
                <div className="relative h-full w-full">
                    {CHAPTERS.map((ch, idx) => {
                        const isFirst = idx === 0;
                        const isLast = idx === CHAPTERS.length - 1;

                        return (
                            <section
                                key={ch.id}
                                ref={(el) => {
                                    overlayRefs.current[idx] = el;
                                }}
                                data-active={isFirst ? 'true' : 'false'}
                                style={{
                                    opacity: isFirst ? 1 : 0,
                                    visibility: isFirst ? 'visible' : 'hidden',
                                    willChange: 'transform, opacity',
                                }}
                                className="chapter-overlay absolute inset-0 flex flex-col justify-between p-4 sm:p-7"
                            >
                                {/* CHAPTER 01: Hero Studio Overview (keeps center-right 3D keyboard clear) */}
                                {ch.id === 'assistant' && (
                                    <>
                                        <div className="chapter-interactive max-w-xl rounded-xl border border-white/12 bg-[#070809]/78 p-5 shadow-[inset_0_1px_0_rgba(255,255,255,0.12)] backdrop-blur-xl sm:p-6">
                                            <div className="flex flex-wrap items-center justify-between gap-2">
                                                <span className="font-mono text-[10px] uppercase tracking-[0.24em] text-[#ff6a3d]">
                                                    {ch.tag}
                                                </span>
                                                <span className="rounded border border-white/10 bg-black/50 px-2 py-0.5 font-mono text-[10px] tabular-nums text-[#8f9299]">
                                                    OPEN TASKS · {counts.openTasks}
                                                </span>
                                            </div>

                                            <h1 className="mt-3 text-3xl font-semibold tracking-[-0.03em] text-[#f4f3f0] sm:text-5xl">
                                                {ch.title}
                                            </h1>
                                            <p className="mt-2.5 text-sm leading-relaxed text-[#8f9299]">
                                                {ch.subtitle}
                                            </p>

                                            <div className="mt-4 flex flex-wrap items-center gap-2">
                                                <button
                                                    type="button"
                                                    onClick={() => {
                                                        onKeyFeedback('enter');
                                                        onJumpToProgress(ch.targetProgress);
                                                    }}
                                                    className="keycap-btn-accent inline-flex items-center gap-2 rounded px-4 py-2 font-mono text-xs uppercase tracking-[0.16em] text-white"
                                                >
                                                    <Terminal className="h-3.5 w-3.5" />
                                                    <span>{ch.cta}</span>
                                                    <ArrowDown className="h-3.5 w-3.5" />
                                                </button>

                                                <button
                                                    type="button"
                                                    onClick={() => {
                                                        onKeyFeedback('workspace');
                                                        onJumpToProgress(0.62);
                                                    }}
                                                    className="keycap-btn rounded px-3.5 py-2 font-mono text-xs uppercase tracking-[0.14em] text-[#f4f3f0]"
                                                >
                                                    Workspace ({counts.openTasks})
                                                </button>

                                                <button
                                                    type="button"
                                                    onClick={() => {
                                                        onKeyFeedback('playbooks');
                                                        onJumpToProgress(0.9);
                                                    }}
                                                    className="keycap-btn rounded px-3.5 py-2 font-mono text-xs uppercase tracking-[0.14em] text-[#8f9299] hover:text-[#f4f3f0]"
                                                >
                                                    Playbooks
                                                </button>
                                            </div>
                                        </div>

                                        <div className="chapter-interactive grid max-w-4xl grid-cols-2 gap-2 sm:grid-cols-4">
                                            <div className="rounded-lg border border-white/10 bg-[#070809]/80 px-3.5 py-2.5 backdrop-blur-md">
                                                <div className="font-mono text-[9px] uppercase tracking-[0.2em] text-[#4e535a]">
                                                    Inbox Queue
                                                </div>
                                                <div className="mt-0.5 font-mono text-base tabular-nums text-[#f4f3f0]">
                                                    {counts.emails}
                                                </div>
                                            </div>
                                            <div className="rounded-lg border border-white/10 bg-[#070809]/80 px-3.5 py-2.5 backdrop-blur-md">
                                                <div className="font-mono text-[9px] uppercase tracking-[0.2em] text-[#4e535a]">
                                                    Active Tasks
                                                </div>
                                                <div className="mt-0.5 font-mono text-base tabular-nums text-[#f4f3f0]">
                                                    {counts.tasks}
                                                </div>
                                            </div>
                                            <div className="rounded-lg border border-white/10 bg-[#070809]/80 px-3.5 py-2.5 backdrop-blur-md">
                                                <div className="font-mono text-[9px] uppercase tracking-[0.2em] text-[#4e535a]">
                                                    Sync Meetings
                                                </div>
                                                <div className="mt-0.5 font-mono text-base tabular-nums text-[#f4f3f0]">
                                                    {counts.meetings}
                                                </div>
                                            </div>
                                            <div className="rounded-lg border border-white/10 bg-[#070809]/80 px-3.5 py-2.5 backdrop-blur-md">
                                                <div className="font-mono text-[9px] uppercase tracking-[0.2em] text-[#4e535a]">
                                                    Reminders
                                                </div>
                                                <div className="mt-0.5 font-mono text-base tabular-nums text-[#f4f3f0]">
                                                    {counts.reminders}
                                                </div>
                                            </div>
                                        </div>
                                    </>
                                )}

                                {/* CHAPTER 02: Command Center & Proof Inspector */}
                                {ch.id === 'command' && (
                                    <div className="chapter-interactive mx-auto my-auto max-h-[calc(100vh-6rem)] w-full max-w-6xl space-y-4 overflow-y-auto rounded-xl border border-white/12 bg-[#070809]/84 p-4 shadow-[inset_0_1px_0_rgba(255,255,255,0.12)] backdrop-blur-xl sm:p-6">
                                        <div className="flex flex-wrap items-end justify-between gap-3 border-b border-[#191c20] pb-3.5">
                                            <div>
                                                <div className="font-mono text-[10px] uppercase tracking-[0.24em] text-[#ff6a3d]">
                                                    {ch.tag}
                                                </div>
                                                <h2 className="mt-1 text-2xl font-semibold tracking-[-0.03em] text-[#f4f3f0] sm:text-3xl">
                                                    {ch.title}
                                                </h2>
                                                <p className="text-xs text-[#8f9299]">{ch.subtitle}</p>
                                            </div>

                                            <button
                                                type="button"
                                                onClick={() => {
                                                    onKeyFeedback('workspace');
                                                    onJumpToProgress(ch.targetProgress);
                                                }}
                                                className="keycap-btn inline-flex items-center gap-1.5 rounded px-3 py-1.5 font-mono text-[11px] uppercase tracking-[0.14em] text-[#f4f3f0]"
                                            >
                                                <span>{ch.cta}</span>
                                                <ArrowDown className="h-3.5 w-3.5 text-[#e0231c]" />
                                            </button>
                                        </div>

                                        <div className="grid grid-cols-1 items-start gap-4 xl:grid-cols-3">
                                            <div className="xl:col-span-2">
                                                <CommandCenter
                                                    onResult={setLatestResult}
                                                    onWorkspaceMutated={refreshWorkspace}
                                                    modelOverride={activeOverride}
                                                    onKeyFeedback={onKeyFeedback}
                                                    presetRequest={presetRequest}
                                                />
                                            </div>
                                            <div className="xl:col-span-1">
                                                <ProofInspector latestResult={latestResult} />
                                            </div>
                                        </div>
                                    </div>
                                )}

                                {/* CHAPTER 03: Exploded Architecture & Live SWE Workspace */}
                                {ch.id === 'workspace' && (
                                    <div className="chapter-interactive mx-auto my-auto max-h-[calc(100vh-6rem)] w-full max-w-6xl space-y-4 overflow-y-auto rounded-xl border border-white/12 bg-[#070809]/82 p-4 shadow-[inset_0_1px_0_rgba(255,255,255,0.12)] backdrop-blur-xl sm:p-6">
                                        <div className="flex flex-wrap items-end justify-between gap-3 border-b border-[#191c20] pb-3.5">
                                            <div>
                                                <div className="inline-flex items-center gap-2 font-mono text-[10px] uppercase tracking-[0.24em] text-[#ff6a3d]">
                                                    <Layers className="h-3.5 w-3.5" />
                                                    <span>{ch.tag}</span>
                                                </div>
                                                <h2 className="mt-1 text-2xl font-semibold tracking-[-0.03em] text-[#f4f3f0] sm:text-3xl">
                                                    {ch.title}
                                                </h2>
                                                <p className="text-xs text-[#8f9299]">{ch.subtitle}</p>
                                            </div>

                                            <button
                                                type="button"
                                                onClick={() => {
                                                    onKeyFeedback('playbooks');
                                                    onJumpToProgress(ch.targetProgress);
                                                }}
                                                className="keycap-btn inline-flex items-center gap-1.5 rounded px-3 py-1.5 font-mono text-[11px] uppercase tracking-[0.14em] text-[#f4f3f0]"
                                            >
                                                <span>{ch.cta}</span>
                                                <ArrowDown className="h-3.5 w-3.5 text-[#e0231c]" />
                                            </button>
                                        </div>

                                        <WorkspacePanels
                                            emails={emails}
                                            tasks={tasks}
                                            meetings={meetings}
                                            reminders={reminders}
                                            onRefresh={() => {
                                                onKeyFeedback('del');
                                                refreshWorkspace();
                                            }}
                                            onKeyFeedback={onKeyFeedback}
                                        />
                                    </div>
                                )}

                                {/* CHAPTER 04: Command View & Playbooks Editor */}
                                {ch.id === 'playbooks' && (
                                    <div className="chapter-interactive mx-auto my-auto max-h-[calc(100vh-6rem)] w-full max-w-6xl space-y-4 overflow-y-auto rounded-xl border border-white/12 bg-[#070809]/84 p-4 shadow-[inset_0_1px_0_rgba(255,255,255,0.12)] backdrop-blur-xl sm:p-6">
                                        <div className="flex flex-wrap items-end justify-between gap-3 border-b border-[#191c20] pb-3.5">
                                            <div>
                                                <div className="font-mono text-[10px] uppercase tracking-[0.24em] text-[#ff6a3d]">
                                                    {ch.tag}
                                                </div>
                                                <h2 className="mt-1 text-2xl font-semibold tracking-[-0.03em] text-[#f4f3f0] sm:text-3xl">
                                                    {ch.title}
                                                </h2>
                                                <p className="text-xs text-[#8f9299]">{ch.subtitle}</p>
                                            </div>

                                            <button
                                                type="button"
                                                onClick={() => {
                                                    onKeyFeedback('esc');
                                                    onJumpToProgress(ch.targetProgress);
                                                }}
                                                className="keycap-btn inline-flex items-center gap-1.5 rounded px-3 py-1.5 font-mono text-[11px] uppercase tracking-[0.14em] text-[#f4f3f0]"
                                            >
                                                {isLast ? (
                                                    <ArrowUp className="h-3.5 w-3.5 text-[#e0231c]" />
                                                ) : (
                                                    <ArrowDown className="h-3.5 w-3.5 text-[#e0231c]" />
                                                )}
                                                <span>{ch.cta}</span>
                                            </button>
                                        </div>

                                        <PlaybookViewer onKeyFeedback={onKeyFeedback} />
                                    </div>
                                )}
                            </section>
                        );
                    })}
                </div>
            </div>
        </>
    );
}
