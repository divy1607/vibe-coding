const BASE = '/api';

class ApiClient {
  constructor() {
    this.token = localStorage.getItem('pulse_token');
  }

  setToken(token) {
    this.token = token;
    if (token) localStorage.setItem('pulse_token', token);
    else localStorage.removeItem('pulse_token');
  }

  async request(path, options = {}) {
    const headers = { 'Content-Type': 'application/json', ...options.headers };
    if (this.token) headers['Authorization'] = `Bearer ${this.token}`;

    const res = await fetch(`${BASE}${path}`, { ...options, headers });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || 'Request failed');
    return data;
  }

  // Auth
  login(email, password) { return this.request('/auth/login', { method: 'POST', body: JSON.stringify({ email, password }) }); }
  register(email, name, password) { return this.request('/auth/register', { method: 'POST', body: JSON.stringify({ email, name, password }) }); }
  getMe() { return this.request('/auth/me'); }
  logout() { this.setToken(null); return this.request('/auth/logout', { method: 'POST' }); }

  // Projects
  getProjects() { return this.request('/projects'); }
  createProject(name, domain) { return this.request('/projects', { method: 'POST', body: JSON.stringify({ name, domain }) }); }
  deleteProject(id) { return this.request(`/projects/${id}`, { method: 'DELETE' }); }

  // Analytics
  getOverview(pid, period) { return this.request(`/analytics/${pid}/overview?period=${period}`); }
  getTimeseries(pid, period, gran) { return this.request(`/analytics/${pid}/timeseries?period=${period}&granularity=${gran}`); }
  getPages(pid, period) { return this.request(`/analytics/${pid}/pages?period=${period}`); }
  getReferrers(pid, period) { return this.request(`/analytics/${pid}/referrers?period=${period}`); }
  getDevices(pid, period) { return this.request(`/analytics/${pid}/devices?period=${period}`); }
  getGeo(pid, period) { return this.request(`/analytics/${pid}/geo?period=${period}`); }
  getCampaigns(pid, period) { return this.request(`/analytics/${pid}/campaigns?period=${period}`); }
  getLive(pid) { return this.request(`/analytics/${pid}/live`); }
  getHealth() { return this.request('/analytics/system/health'); }
}

export const api = new ApiClient();
export default api;
