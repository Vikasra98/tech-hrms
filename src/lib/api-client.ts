import axios, { AxiosInstance } from 'axios';

export const API_BASE_URL = import.meta.env.VITE_API_URL || 'http://localhost:5000/api';

/**
 * Global Axios Instance for Tech Refresh Solution HRMS API
 */
export const apiClient: AxiosInstance = axios.create({
  baseURL: API_BASE_URL,
  timeout: 15000,
  headers: {
    'Content-Type': 'application/json',
  },
});

// Request Interceptor: Attach JWT Token
apiClient.interceptors.request.use(
  (config) => {
    const token = localStorage.getItem('trs_auth_token');
    if (token && config.headers) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
  },
  (error) => Promise.reject(error)
);

// Response Interceptor: Handle Unauthorized / Expiry
apiClient.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response?.status === 401) {
      console.warn('API Authentication expired or invalid (401). Throwing user to login page...');
      if (typeof window !== 'undefined') {
        localStorage.removeItem('trs_auth_token');
        localStorage.removeItem('trs_hrms_auth_user');
        sessionStorage.clear();

        const isLoginRequest = error.config?.url?.includes('/auth/login');
        const isAlreadyOnLoginPage = window.location.pathname === '/login' || window.location.pathname.startsWith('/login');

        if (!isLoginRequest && !isAlreadyOnLoginPage) {
          window.location.href = '/login';
        }
      }
    }
    return Promise.reject(error);
  }
);

// ==================== AUTH API ====================
export const authApi = {
  login: async (email: string, password: string) => {
    const response = await apiClient.post('/auth/login', { email, password });
    return response.data;
  },
  getMe: async () => {
    const response = await apiClient.get('/auth/me');
    return response.data;
  },
  register: async (userData: { email: string; password: string; name: string; role?: string; phone?: string }) => {
    const response = await apiClient.post('/auth/register', userData);
    return response.data;
  },
};

// ==================== CLIENTS API ====================
export const clientsApi = {
  getAll: async (params?: { status?: string; search?: string }) => {
    const response = await apiClient.get('/clients', { params });
    return response.data;
  },
  getById: async (id: string) => {
    const response = await apiClient.get(`/clients/${id}`);
    return response.data;
  },
  create: async (data: any) => {
    const response = await apiClient.post('/clients', data);
    return response.data;
  },
  update: async (id: string, data: any) => {
    const response = await apiClient.put(`/clients/${id}`, data);
    return response.data;
  },
  delete: async (id: string) => {
    const response = await apiClient.delete(`/clients/${id}`);
    return response.data;
  },
  bulkCreate: async (clients: any[]) => {
    const response = await apiClient.post('/clients/bulk', { clients });
    return response.data;
  },
};

// ==================== PROJECTS API ====================
export const projectsApi = {
  getAll: async (params?: { client_id?: string; status?: string; search?: string }) => {
    const response = await apiClient.get('/projects', { params });
    return response.data;
  },
  getById: async (id: string) => {
    const response = await apiClient.get(`/projects/${id}`);
    return response.data;
  },
  create: async (data: any) => {
    const response = await apiClient.post('/projects', data);
    return response.data;
  },
  update: async (id: string, data: any) => {
    const response = await apiClient.put(`/projects/${id}`, data);
    return response.data;
  },
  delete: async (id: string) => {
    const response = await apiClient.delete(`/projects/${id}`);
    return response.data;
  },
  bulkCreate: async (projects: any[]) => {
    const response = await apiClient.post('/projects/bulk', projects);
    return response.data;
  },
};

// ==================== EMPLOYEES API ====================
export const employeesApi = {
  getAll: async (params?: { client_id?: string; project_id?: string; status?: string; department?: string; search?: string }) => {
    const response = await apiClient.get('/employees', { params });
    return response.data;
  },
  getById: async (id: string) => {
    const response = await apiClient.get(`/employees/${id}`);
    return response.data;
  },
  create: async (data: any) => {
    // Strictly omit esic_location
    const cleanData = { ...data };
    delete cleanData.esic_location;
    const response = await apiClient.post('/employees', cleanData);
    return response.data;
  },
  update: async (id: string, data: any) => {
    const cleanData = { ...data };
    delete cleanData.esic_location;
    const response = await apiClient.put(`/employees/${id}`, cleanData);
    return response.data;
  },
  delete: async (id: string) => {
    const response = await apiClient.delete(`/employees/${id}`);
    return response.data;
  },
  bulkCreate: async (employees: any[]) => {
    const sanitized = employees.map(emp => {
      const copy = { ...emp };
      delete copy.esic_location;
      return copy;
    });
    const response = await apiClient.post('/employees/bulk', { employees: sanitized });
    return response.data;
  },
};

// ==================== ATTENDANCE API ====================
export const attendanceApi = {
  getAll: async (params?: { date?: string; start_date?: string; end_date?: string; employee_id?: string; client_id?: string }) => {
    const response = await apiClient.get('/attendance', { params });
    return response.data;
  },
  mark: async (data: any) => {
    const response = await apiClient.post('/attendance', data);
    return response.data;
  },
  bulkMark: async (records: any[]) => {
    const response = await apiClient.post('/attendance/bulk', { records });
    return response.data;
  },
};

// ==================== LEAVES API ====================
export const leavesApi = {
  getAll: async (params?: { status?: string; employee_id?: string }) => {
    const response = await apiClient.get('/leaves', { params });
    return response.data;
  },
  request: async (data: any) => {
    const response = await apiClient.post('/leaves', data);
    return response.data;
  },
  updateStatus: async (id: string, status: string, rejection_reason?: string) => {
    const response = await apiClient.patch(`/leaves/${id}/status`, { status, rejection_reason });
    return response.data;
  },
  bulkCreate: async (leaves: any[]) => {
    const response = await apiClient.post('/leaves/bulk', leaves);
    return response.data;
  },
};

// ==================== PAYROLL API ====================
export const payrollApi = {
  getAll: async (params?: { month?: number; year?: number; client_id?: string; status?: string }) => {
    const response = await apiClient.get('/payroll', { params });
    return response.data;
  },
  generate: async (data: { month: number; year: number; client_id?: string }) => {
    const response = await apiClient.post('/payroll/generate', data);
    return response.data;
  },
  updateStatus: async (id: string, status: string) => {
    const response = await apiClient.patch(`/payroll/${id}/status`, { status });
    return response.data;
  },
  updateItemDisbursement: async (
    id: string,
    data: {
      payment_status: string;
      payment_mode?: string;
      payment_date?: string;
      payment_reference?: string;
      payment_remarks?: string;
    }
  ) => {
    const response = await apiClient.patch(`/payroll/items/${id}/disbursement`, data);
    return response.data;
  },
  bulkCreate: async (items: any[]) => {
    const response = await apiClient.post('/payroll/bulk', items);
    return response.data;
  },
};

// ==================== MONTHLY P&L API ====================
export const pnlApi = {
  getAll: async (params?: { month?: string; client_id?: string; project_id?: string; search?: string }) => {
    const response = await apiClient.get('/pnl', { params });
    return response.data;
  },
  getById: async (id: string) => {
    const response = await apiClient.get(`/pnl/${id}`);
    return response.data;
  },
  create: async (data: any) => {
    const response = await apiClient.post('/pnl', data);
    return response.data;
  },
  update: async (id: string, data: any) => {
    const response = await apiClient.put(`/pnl/${id}`, data);
    return response.data;
  },
  delete: async (id: string) => {
    const response = await apiClient.delete(`/pnl/${id}`);
    return response.data;
  },
  bulkCreate: async (records: any[]) => {
    const response = await apiClient.post('/pnl/bulk', records);
    return response.data;
  },
  getExportUrl: () => `${API_BASE_URL}/pnl/export/csv`,
};

// ==================== NOTIFICATIONS API ====================
export const notificationsApi = {
  getAll: async () => {
    const response = await apiClient.get('/notifications');
    return response.data;
  },
  getUnreadCount: async () => {
    const response = await apiClient.get('/notifications/unread-count');
    return response.data;
  },
  markAsRead: async (id: string) => {
    const response = await apiClient.patch(`/notifications/${id}/read`);
    return response.data;
  },
  markAllAsRead: async () => {
    const response = await apiClient.patch('/notifications/mark-all-read');
    return response.data;
  },
};

// ==================== DASHBOARD API ====================
export const dashboardApi = {
  getStats: async (params?: { date?: string }) => {
    const response = await apiClient.get('/dashboard/stats', { params });
    return response.data;
  },
};



// ==================== VENDORS API ====================
export const vendorsApi = clientsApi;

// ==================== SALARY API ====================
export const salaryApi = {
  getAll: async (params?: { vendor_id?: string; employee_id?: string; client_id?: string }) => {
    const response = await apiClient.get('/salary', { params });
    return response.data;
  },
  upsert: async (data: any) => {
    const response = await apiClient.post('/salary', data);
    return response.data;
  },
};

// ==================== INVENTORY API ====================
export const inventoryApi = {
  getAll: async (params?: { vendor_id?: string; client_id?: string; status?: string }) => {
    const response = await apiClient.get('/inventory', { params });
    return response.data;
  },
  create: async (data: any) => {
    const response = await apiClient.post('/inventory', data);
    return response.data;
  },
  update: async (id: string, data: any) => {
    const response = await apiClient.put(`/inventory/${id}`, data);
    return response.data;
  },
  getAssignments: async (params?: { employee_id?: string; vendor_id?: string; client_id?: string; status?: string }) => {
    const response = await apiClient.get('/inventory/assignments', { params });
    return response.data;
  },
  getMy: async () => {
    const response = await apiClient.get('/inventory/my');
    return response.data;
  },
  assign: async (data: any) => {
    const response = await apiClient.post('/inventory/assignments', data);
    return response.data;
  },
  returnItem: async (id: string, data?: any) => {
    const response = await apiClient.patch(`/inventory/assignments/${id}/return`, data || {});
    return response.data;
  },
};

// ==================== DOCUMENTS API ====================
export const documentsApi = {
  getAll: async (params?: { employee_id?: string; verification_status?: string }) => {
    const response = await apiClient.get('/documents', { params });
    return response.data;
  },
  getMy: async () => {
    const response = await apiClient.get('/documents/my');
    return response.data;
  },
  upload: async (data: any) => {
    const response = await apiClient.post('/documents', data);
    return response.data;
  },
  verify: async (id: string, data: { verification_status: string; remarks?: string }) => {
    const response = await apiClient.patch(`/documents/${id}/verify`, data);
    return response.data;
  },
};

// ==================== RECRUITMENT API ====================
export const recruitmentApi = {
  getJobs: async (params?: { vendor_id?: string; client_id?: string; status?: string }) => {
    const response = await apiClient.get('/recruitment/jobs', { params });
    return response.data;
  },
  createJob: async (data: any) => {
    const response = await apiClient.post('/recruitment/jobs', data);
    return response.data;
  },
  updateJobStatus: async (id: string, data: { approval_status?: string; publication_status?: string }) => {
    const response = await apiClient.patch(`/recruitment/jobs/${id}/status`, data);
    return response.data;
  },
  getCandidates: async (params?: { job_id?: string; status?: string }) => {
    const response = await apiClient.get('/recruitment/candidates', { params });
    return response.data;
  },
  createCandidate: async (data: any) => {
    const response = await apiClient.post('/recruitment/candidates', data);
    return response.data;
  },
  updateCandidateStatus: async (id: string, status: string) => {
    const response = await apiClient.patch(`/recruitment/candidates/${id}/status`, { status });
    return response.data;
  },
  convertToEmployee: async (id: string) => {
    const response = await apiClient.post(`/recruitment/candidates/${id}/convert`);
    return response.data;
  },
};

// ==================== SETTINGS API ====================
export const settingsApi = {
  getLeavePolicies: async () => {
    const response = await apiClient.get('/settings/leave-policies');
    return response.data;
  },
  getHolidays: async () => {
    const response = await apiClient.get('/settings/holidays');
    return response.data;
  },
  createHoliday: async (data: { holiday_date: string; name: string }) => {
    const response = await apiClient.post('/settings/holidays', data);
    return response.data;
  },
  deleteHoliday: async (id: string) => {
    const response = await apiClient.delete(`/settings/holidays/${id}`);
    return response.data;
  },
};

// ==================== AUDIT LOGS API ====================
export const auditLogsApi = {
  getAll: async (params?: { entity_type?: string; limit?: number }) => {
    const response = await apiClient.get('/audit-logs', { params });
    return response.data;
  },
};

// ==================== ATTENDANCE LOCKS & CORRECTIONS ====================
export const attendanceLocksApi = {
  getStatus: async (params: { vendor_id?: string; client_id?: string; month?: string }) => {
    const response = await apiClient.get('/attendance/locks', { params });
    return response.data;
  },
  lock: async (data: { vendor_id?: string; client_id?: string; month_date: string }) => {
    const response = await apiClient.post('/attendance/lock', data);
    return response.data;
  },
  unlock: async (data: { vendor_id?: string; client_id?: string; month_date: string; unlock_reason: string }) => {
    const response = await apiClient.post('/attendance/unlock', data);
    return response.data;
  },
};

export const correctionsApi = {
  getAll: async (params?: { employee_id?: string; status?: string }) => {
    const response = await apiClient.get('/attendance/corrections', { params });
    return response.data;
  },
  create: async (data: any) => {
    const response = await apiClient.post('/attendance/corrections', data);
    return response.data;
  },
  review: async (id: string, data: { status: string; remarks?: string }) => {
    const response = await apiClient.patch(`/attendance/corrections/${id}`, data);
    return response.data;
  },
};

// ==================== USERS API ====================
export const usersApi = {
  getAll: async () => {
    const response = await apiClient.get('/users');
    return response.data;
  },
  create: async (userData: any) => {
    const response = await apiClient.post('/users', userData);
    return response.data;
  },
  update: async (id: string, data: any) => {
    const response = await apiClient.put(`/users/${id}`, data);
    return response.data;
  },
  delete: async (id: string) => {
    const response = await apiClient.delete(`/users/${id}`);
    return response.data;
  },
};

// ==================== PROFILE API ====================
export const profileApi = {
  changePassword: async (data: { old_password?: string; new_password: string }) => {
    const response = await apiClient.patch('/auth/change-password', data);
    return response.data;
  },
};


// ==================== REPORTS API ====================
export const reportsApi = {
  get: async (params?: { type?: string; vendor_id?: string; client_id?: string; month?: string }) => {
    const response = await apiClient.get('/reports', { params });
    return response.data;
  },
  getSummary: async (params?: { from?: string; to?: string; client_id?: string; project_id?: string }) => {
    const response = await apiClient.get('/reports/summary', { params });
    return response.data;
  },
};
