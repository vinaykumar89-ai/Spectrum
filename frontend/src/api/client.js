const API_BASE = import.meta.env.VITE_API_BASE_URL || '';

async function request(path, options = {}) {
    const res = await fetch(`${API_BASE}${path}`, {
        headers: {
            'Content-Type': 'application/json',
            ...(options.headers || {}),
        },
        ...options,
    });

    if (!res.ok) {
        let errMsg = `Request failed (${res.status})`;
        try {
            const errData = await res.json();
            errMsg = errData.detail || errMsg;
        } catch {
            // ignore non-JSON error body
        }
        throw new Error(errMsg);
    }

    return res.json();
}

export const api = {
    getHealth: () => request('/health'),
    sendChat: (payload) =>
        request('/api/chat', {
            method: 'POST',
            body: JSON.stringify(payload),
        }),
    uploadDoc: async (file) => {
        const formData = new FormData();
        formData.append('file', file);
        const res = await fetch(`${API_BASE}/api/upload-doc`, {
            method: 'POST',
            body: formData,
        });
        if (!res.ok) {
            const errData = await res.json().catch(() => ({}));
            throw new Error(errData.detail || 'Document upload failed');
        }
        return res.json();
    },
    getEmails: () => request('/api/emails'),
    markEmailRead: (id) => request(`/api/emails/${id}/mark-read`, { method: 'POST' }),
    getTasks: () => request('/api/tasks'),
    createTask: (payload) =>
        request('/api/tasks', { method: 'POST', body: JSON.stringify(payload) }),
    toggleTask: (id) => request(`/api/tasks/${id}/toggle`, { method: 'PATCH' }),
    getMeetings: () => request('/api/meetings'),
    createMeeting: (payload) =>
        request('/api/meetings', { method: 'POST', body: JSON.stringify(payload) }),
    getReminders: () => request('/api/reminders'),
    createReminder: (payload) =>
        request('/api/reminders', { method: 'POST', body: JSON.stringify(payload) }),
    toggleReminder: (id) =>
        request(`/api/reminders/${id}/toggle`, { method: 'PATCH' }),
    getPlaybooks: () => request('/api/playbooks'),
    updatePlaybook: (name, content) =>
        request(`/api/playbooks/${name}`, {
            method: 'PUT',
            body: JSON.stringify({ content }),
        }),
};