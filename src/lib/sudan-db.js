/**
 * SUDAN DATABASE SDK — copied from the user-provided official SDK.
 * Project credentials are read from Vite environment variables.
 */
export class SudanDatabaseClient {
  constructor({ baseUrl, projectId, apiKey }) {
    if (!baseUrl || !projectId || !apiKey) throw new Error('Missing SUDAN DATABASE configuration');
    this.baseUrl = baseUrl.replace(/\/$/, '');
    this.projectId = projectId;
    this.apiKey = apiKey;
    this.accessToken = null;
    this.refreshToken = null;
    this._ws = null;
    this._listeners = new Map();
  }
  _headers(extra = {}) {
    const h = { 'x-api-key': this.apiKey, ...extra };
    if (this.accessToken) h.Authorization = 'Bearer ' + this.accessToken;
    return h;
  }
  async _request(path, options = {}) {
    const isForm = typeof FormData !== 'undefined' && options.body instanceof FormData;
    const res = await fetch(this.baseUrl + '/api/v1/projects/' + this.projectId + path, {
      ...options,
      headers: this._headers(isForm ? (options.headers || {}) : { 'Content-Type': 'application/json', ...(options.headers || {}) })
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) { const err = new Error(data.error || ('Request failed: ' + res.status)); err.status = res.status; throw err; }
    return data;
  }
  auth = {
    register: async (email, password, displayName = '') => {
      const res = await this._request('/auth/register', { method: 'POST', body: JSON.stringify({ email, password, displayName }) });
      this.accessToken = res.accessToken; this.refreshToken = res.refreshToken; return res;
    },
    login: async (email, password) => {
      const res = await this._request('/auth/login', { method: 'POST', body: JSON.stringify({ email, password }) });
      this.accessToken = res.accessToken; this.refreshToken = res.refreshToken; return res;
    },
    refresh: async () => {
      const res = await this._request('/auth/refresh', { method: 'POST', body: JSON.stringify({ refreshToken: this.refreshToken }) });
      this.accessToken = res.accessToken; return res;
    },
    logout: async () => {
      await this._request('/auth/logout', { method: 'POST', body: JSON.stringify({ refreshToken: this.refreshToken }) });
      this.accessToken = null; this.refreshToken = null;
    },
    me: () => this._request('/auth/me'),
    requestPasswordReset: email => this._request('/auth/reset-password', { method: 'POST', body: JSON.stringify({ email }) })
  };
  collection(name) {
    return {
      list: (params = {}) => {
        const qs = new URLSearchParams();
        if (params.where) (Array.isArray(params.where) ? params.where : [params.where]).forEach(w => qs.append('where', w));
        if (params.search) qs.set('search', params.search);
        if (params.orderBy) qs.set('orderBy', params.orderBy);
        if (params.select) qs.set('select', Array.isArray(params.select) ? params.select.join(',') : params.select);
        if (params.cursor) qs.set('cursor', params.cursor);
        if (params.limit) qs.set('limit', String(params.limit));
        if (params.offset) qs.set('offset', String(params.offset));
        if (params.nocache) qs.set('nocache', '1');
        return this._request('/db/' + encodeURIComponent(name) + (qs.toString() ? '?' + qs : ''));
      },
      get: id => this._request('/db/' + encodeURIComponent(name) + '/' + encodeURIComponent(id)),
      add: (data, id) => this._request('/db/' + encodeURIComponent(name), { method: 'POST', body: JSON.stringify({ id, data }) }),
      update: (id, data) => this._request('/db/' + encodeURIComponent(name) + '/' + encodeURIComponent(id), { method: 'PATCH', body: JSON.stringify({ data }) }),
      delete: id => this._request('/db/' + encodeURIComponent(name) + '/' + encodeURIComponent(id), { method: 'DELETE' })
    };
  }
  chat = {
    createConversation: ({ type = 'direct', title = '', participantIds = [] }) => this._request('/chat/conversations', { method: 'POST', body: JSON.stringify({ type, title, participantIds }) }),
    listConversations: () => this._request('/chat/conversations'),
    getMessages: (id, { before, limit = 50 } = {}) => { const q = new URLSearchParams({ limit: String(limit) }); if (before) q.set('before', before); return this._request('/chat/conversations/' + encodeURIComponent(id) + '/messages?' + q); },
    sendMessage: (id, payload) => this._request('/chat/conversations/' + encodeURIComponent(id) + '/messages', { method: 'POST', body: JSON.stringify(typeof payload === 'string' ? { text: payload } : payload) }),
    markRead: id => this._request('/chat/conversations/' + encodeURIComponent(id) + '/read', { method: 'POST' }),
    subscribeConversation: (id, cb) => this.realtime.subscribe('chat:' + id, cb)
  };
  storage = {
    upload: async (file, { folder = '/', access = 'private' } = {}) => { const form = new FormData(); form.append('file', file); form.append('folder', folder); form.append('access', access); return this._request('/storage/upload', { method: 'POST', body: form }); },
    getSignedUrl: (fileId, expiresInSec = 3600) => this._request('/storage/sign', { method: 'POST', body: JSON.stringify({ fileId, expiresInSec }) }),
    delete: fileId => this._request('/storage/' + encodeURIComponent(fileId), { method: 'DELETE' })
  };
  realtime = {
    connect: () => {
      if (this._ws && this._ws.readyState <= 1) return this._ws;
      const ws = new WebSocket(this.baseUrl.replace(/^http/, 'ws') + '/ws'); this._ws = ws;
      ws.onmessage = evt => { try { const msg = JSON.parse(evt.data); (this._listeners.get(msg.channel || '*') || []).forEach(fn => fn(msg)); (this._listeners.get('*') || []).forEach(fn => fn(msg)); } catch {} };
      return ws;
    },
    subscribe: (channel, callback) => {
      const ws = this.realtime.connect(), arr = this._listeners.get(channel) || []; arr.push(callback); this._listeners.set(channel, arr);
      const sub = () => ws.send(JSON.stringify({ type: 'subscribe', projectId: this.projectId, channel, apiKey: this.apiKey }));
      if (ws.readyState === 1) sub(); else ws.addEventListener('open', sub, { once: true });
      return () => { this._listeners.set(channel, (this._listeners.get(channel) || []).filter(fn => fn !== callback)); if (ws.readyState === 1) ws.send(JSON.stringify({ type: 'unsubscribe', projectId: this.projectId, channel })); };
    }
  };
}
export function createClient(config) { return new SudanDatabaseClient(config); }
