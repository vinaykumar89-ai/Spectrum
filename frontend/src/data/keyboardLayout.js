export const CHAPTERS = [
    {
        id: 'assistant',
        index: '01',
        tag: '01 // PLAYBOOK ORCHESTRATOR',
        title: 'DevPilot AI',
        subtitle:
            'Single-agent engineering orchestration driven by modular Markdown playbooks, reusable toolbox assets, and deterministic proof verification.',
        cta: 'Inspect Delegation Loop',
        targetProgress: 0.34,
        thresholds: [0.0, 0.1, 0.24],
    },
    {
        id: 'command',
        index: '02',
        tag: '02 // COMMAND & PROOF MATRIX',
        title: 'AI Delegation Hub',
        subtitle:
            'Dispatch quick SWE scenarios, attach RFC specs, execute the single-agent loop, and verify every checklist gate before commit.',
        cta: 'Explore Architecture & Workspace',
        targetProgress: 0.62,
        thresholds: [0.23, 0.36, 0.5],
    },
    {
        id: 'workspace',
        index: '03',
        tag: '03 // EXPLODED STACK & STATE',
        title: 'SWE Workspace',
        subtitle:
            'Inspect live SQLite-backed engineering tasks, inbox triage drafts, scheduled syncs, and post-deploy reminders across every layer.',
        cta: 'Open Playbook Studio',
        targetProgress: 0.9,
        thresholds: [0.49, 0.62, 0.75],
    },
    {
        id: 'playbooks',
        index: '04',
        tag: '04 // COMMAND VIEW & SOPS',
        title: 'Playbooks & Toolbox',
        subtitle:
            'Edit modular Markdown SOPs live and inspect reusable templates, meeting rules, and JSON proof checklists directly from the command deck.',
        cta: 'Return to Origin',
        targetProgress: 0.0,
        thresholds: [0.74, 0.9, 1.0],
    },
];

// 65% staggered mechanical layout (Row 0..4) mapped to DevPilot AI modules & shortcuts
const RAW_ROWS = [
    [
        { id: 'esc', legend: 'ESC', sub: 'TOP', w: 1, variant: 'accent', action: { type: 'scroll', progress: 0.0 } },
        { id: '1', legend: '01', sub: 'HUB', w: 1, cluster: 'orchestrator', action: { type: 'scroll', progress: 0.08 } },
        { id: '2', legend: '02', sub: 'LOOP', w: 1, cluster: 'command', action: { type: 'scroll', progress: 0.36 } },
        { id: '3', legend: '03', sub: 'STATE', w: 1, cluster: 'workspace', action: { type: 'scroll', progress: 0.62 } },
        { id: '4', legend: '04', sub: 'SOPS', w: 1, cluster: 'playbooks', action: { type: 'scroll', progress: 0.9 } },
        { id: '5', legend: '5', w: 1 },
        { id: '6', legend: '6', w: 1 },
        { id: '7', legend: '7', w: 1 },
        { id: '8', legend: '8', w: 1 },
        { id: '9', legend: '9', w: 1 },
        { id: '0', legend: '0', w: 1 },
        { id: 'minus', legend: '-', w: 1 },
        { id: 'eq', legend: '=', w: 1 },
        { id: 'bspc', legend: 'CLR', sub: 'RESET', w: 2, variant: 'mod', cluster: 'command' },
        { id: 'del', legend: 'API', sub: 'HLTH', w: 1, variant: 'mod', cluster: 'orchestrator', action: { type: 'refresh' } },
    ],
    [
        { id: 'tab', legend: 'AUTO', sub: 'ROUTE', w: 1.5, variant: 'mod', cluster: 'orchestrator' },
        { id: 'q', legend: 'Q', w: 1 },
        { id: 'w', legend: 'W', w: 1 },
        { id: 'e', legend: 'EMAIL', sub: 'PR418', w: 1, cluster: 'command', action: { type: 'preset', index: 0 } },
        { id: 'r', legend: 'REM', sub: 'ALERT', w: 1, cluster: 'workspace', action: { type: 'preset', index: 3 } },
        { id: 't', legend: 'TASK', sub: 'P0', w: 1, cluster: 'workspace', action: { type: 'preset', index: 2 } },
        { id: 'y', legend: 'Y', w: 1 },
        { id: 'u', legend: 'U', w: 1 },
        { id: 'i', legend: 'INBOX', w: 1, cluster: 'workspace', action: { type: 'scroll', progress: 0.62 } },
        { id: 'o', legend: 'O', w: 1 },
        { id: 'p', legend: 'PROOF', w: 1, cluster: 'command', action: { type: 'scroll', progress: 0.36 } },
        { id: 'lb', legend: '[', w: 1 },
        { id: 'rb', legend: ']', w: 1 },
        { id: 'bsl', legend: 'MD', sub: 'SOP', w: 1.5, variant: 'mod', cluster: 'playbooks', action: { type: 'scroll', progress: 0.9 } },
        { id: 'pgup', legend: 'UP', w: 1, variant: 'mod', action: { type: 'scroll', progress: 0.0 } },
    ],
    [
        { id: 'caps', legend: 'SOP', sub: 'LOCK', w: 1.75, variant: 'mod', cluster: 'playbooks', action: { type: 'scroll', progress: 0.9 } },
        { id: 'a', legend: 'AGENT', w: 1, cluster: 'orchestrator' },
        { id: 's', legend: 'SYNC', sub: 'MEET', w: 1, cluster: 'workspace', action: { type: 'preset', index: 1 } },
        { id: 'd', legend: 'DOCS', sub: 'RFC', w: 1, cluster: 'command', action: { type: 'preset', index: 4 } },
        { id: 'f', legend: 'F', w: 1 },
        { id: 'g', legend: 'G', w: 1 },
        { id: 'h', legend: 'H', w: 1 },
        { id: 'j', legend: 'JSON', w: 1, cluster: 'playbooks' },
        { id: 'k', legend: 'K', w: 1 },
        { id: 'l', legend: 'LOGS', w: 1, cluster: 'command' },
        { id: 'semi', legend: ';', w: 1 },
        { id: 'quot', legend: "'", w: 1 },
        { id: 'enter', legend: 'EXEC', sub: 'LOOP', w: 2.25, variant: 'accent', cluster: 'command', action: { type: 'scroll', progress: 0.36 } },
        { id: 'pgdn', legend: 'DN', w: 1, variant: 'mod', action: { type: 'scroll', progress: 0.9 } },
    ],
    [
        { id: 'lshift', legend: 'SHIFT', sub: 'MODEL', w: 2.25, variant: 'mod', cluster: 'orchestrator', action: { type: 'modal' } },
        { id: 'z', legend: 'Z', w: 1 },
        { id: 'x', legend: 'X', w: 1 },
        { id: 'c', legend: 'CTX', w: 1, cluster: 'command' },
        { id: 'v', legend: 'V', w: 1 },
        { id: 'b', legend: 'B', w: 1 },
        { id: 'n', legend: 'N', w: 1 },
        { id: 'm', legend: 'MEET', w: 1, cluster: 'workspace', action: { type: 'scroll', progress: 0.62 } },
        { id: 'comma', legend: ',', w: 1 },
        { id: 'dot', legend: '.', w: 1 },
        { id: 'slash', legend: '/', w: 1 },
        { id: 'rshift', legend: 'TOOL', sub: 'BOX', w: 1.75, variant: 'mod', cluster: 'playbooks', action: { type: 'scroll', progress: 0.9 } },
        { id: 'up', legend: '▲', w: 1, variant: 'mod', action: { type: 'scroll', progress: 0.08 } },
        { id: 'end', legend: 'DB', sub: 'SQL', w: 1, variant: 'mod', cluster: 'workspace', action: { type: 'refresh' } },
    ],
    [
        { id: 'lctrl', legend: 'CTRL', w: 1.25, variant: 'mod' },
        { id: 'lwin', legend: 'LLM', w: 1.25, variant: 'mod', cluster: 'orchestrator', action: { type: 'modal' } },
        { id: 'lalt', legend: 'ALT', w: 1.25, variant: 'mod' },
        { id: 'space', legend: 'DEVPILOT // ORCHESTRATOR', w: 6.25, variant: 'space', cluster: 'orchestrator', action: { type: 'scroll', progress: 0.36 } },
        { id: 'ralt', legend: 'SOP', w: 1, variant: 'mod', cluster: 'playbooks', action: { type: 'scroll', progress: 0.9 } },
        { id: 'fn', legend: 'FN', w: 1, variant: 'mod' },
        { id: 'left', legend: '◀', w: 1, variant: 'mod', action: { type: 'scroll', progress: 0.36 } },
        { id: 'down', legend: '▼', w: 1, variant: 'mod', action: { type: 'scroll', progress: 0.62 } },
        { id: 'right', legend: '▶', w: 1, variant: 'mod', action: { type: 'scroll', progress: 0.9 } },
    ],
];

export const UNIT = 0.56;
export const KEY_GAP = 0.045;
export const BOARD_COLS = 16;

export const KEY_MATRIX = (() => {
    const keys = [];
    const totalW = BOARD_COLS * UNIT;
    const totalH = RAW_ROWS.length * UNIT;
    let index = 0;

    RAW_ROWS.forEach((row, rowIdx) => {
        let cursorU = 0;
        const z = (rowIdx - (RAW_ROWS.length - 1) / 2) * UNIT;

        row.forEach((def) => {
            const centerU = cursorU + def.w / 2;
            const x = centerU * UNIT - totalW / 2;
            keys.push({
                ...def,
                index,
                row: rowIdx,
                x,
                z,
                width: def.w * UNIT - KEY_GAP,
                depth: UNIT - KEY_GAP,
            });
            cursorU += def.w;
            index++;
        });
    });

    return {
        keys,
        totalW,
        totalH,
    };
})();
