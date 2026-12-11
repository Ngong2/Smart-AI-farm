import axios from "axios";
import * as authService from "./auth";
import { FARMER_DONATE_PATH } from "./session";

/*
================ BASE API CONFIG ================
*/
const apiBaseUrl = import.meta.env.VITE_API_URL?.trim() || (import.meta.env.DEV ? "http://localhost:5000/api" : "/api");
const backendOrigin = apiBaseUrl.match(/^((?:https?:)?\/\/[^/?#]+)\/*$/i)?.[1];

const API = axios.create({
  baseURL: backendOrigin ? `${backendOrigin}/api` : apiBaseUrl,
  headers: {
    "Content-Type": "application/json",
  },
  withCredentials: true,
});

/*
================ ATTACH JWT TOKEN ================
*/
API.interceptors.request.use(
  (config) => {
    const token = localStorage.getItem("token");
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
  },
  (error) => Promise.reject(error)
);

/*
================ GLOBAL ERROR HANDLER ================
*/
API.interceptors.response.use(
  (response) => response,
  (error) => {
    const authEndpoints = ["/auth/login", "/auth/admin-login", "/auth/register", "/auth/forgot-password", "/auth/reset-password", "/auth/verify-email", "/auth/resend-verification"];
    const isAuthEndpoint = authEndpoints.some((endpoint) =>
      error.config?.url?.includes(endpoint)
    );

    if (error.response?.status === 401 && !isAuthEndpoint) {
      let isAdmin = false;
      try {
        isAdmin = JSON.parse(localStorage.getItem("user") || "{}")?.role === "admin";
      } catch {
        // Use the regular sign-in page if the profile cannot be read.
      }
      localStorage.removeItem("token");
      localStorage.removeItem("user");
      const { pathname, search } = window.location;
      const next = new URLSearchParams({ next: pathname + search });
      window.location.href = isAdmin ? "/Admin" : pathname === FARMER_DONATE_PATH ? "/login?" + next : "/login";
    }
    return Promise.reject(error);
  }
);

/*
================ AUTH API ================
*/
export const authAPI = {
  login: authService.login,
  adminLogin: authService.adminLogin,
  forgotPassword: authService.forgotPassword,
  resetPassword: authService.resetPassword,
  register: authService.register,
  verifyEmail: authService.verifyEmail,
  resendVerification: authService.resendVerification,
  getProfile: authService.getProfile,
  updateProfile: authService.updateProfile,
  logout: authService.logout,
};

/*
================ CROP API ================
*/
export const cropAPI = {
  analyze: async (formData) => {
    const res = await API.post("/crop/analyze", formData, {
      headers: { "Content-Type": "multipart/form-data" },
    });
    return res.data;
  },

  getHistory: async () => {
    const res = await API.get("/crop/history");
    return res.data;
  },

  getAnalysis: async (id) => {
    const res = await API.get(`/crop/${id}`);
    return res.data;
  },

  update: async (id, data) => {
    const res = await API.put(`/crop/${id}`, data);
    return res.data;
  },

  delete: async (id) => {
    const res = await API.delete(`/crop/${id}`);
    return res.data;
  },
};

/*
================ SOIL API ================
*/
export const soilAPI = {
  // Accepts a raw File object and builds FormData here
  analyzeImage: async (imageFile) => {
    const formData = new FormData();
    // Field name MUST match backend: upload.single('soilImage')
    formData.append("soilImage", imageFile);

    const res = await API.post("/soil/analyze-image", formData, {
      headers: { "Content-Type": "multipart/form-data" },
    });
    return res.data;
  },

  getAdvice: async (data) => {
    const res = await API.post("/soil/advice", data);
    return res.data;
  },

  getHistory: async () => {
    const res = await API.get("/soil/history");
    return res.data;
  },

  getReport: async (id) => {
    const res = await API.get(`/soil/${id}`);
    return res.data;
  },

  update: async (id, data) => {
    const res = await API.put(`/soil/${id}`, data);
    return res.data;
  },

  delete: async (id) => {
    const res = await API.delete(`/soil/${id}`);
    return res.data;
  },
};

/*
================ WEATHER API ================
*/
export const weatherAPI = {
  getForecast: async (locationParams, signal) => {
    const res = await API.get("/weather/forecast", { params: locationParams, signal, timeout: 12000 });
    return res.data;
  },

  getAdvice: async (locationParams, signal) => {
    const res = await API.get("/weather/advice", { params: locationParams, signal, timeout: 12000 });
    return res.data;
  },

  getAlerts: async () => {
    const res = await API.get("/weather/alerts");
    return res.data;
  },

  update: async (id, data) => {
    const res = await API.put(`/weather/advice/${id}`, data);
    return res.data;
  },

  delete: async (id) => {
    const res = await API.delete(`/weather/advice/${id}`);
    return res.data;
  },
};

/*
================ ADMIN API ================
*/
export const adminAPI = {
  getWeather: async (signal) => {
    const res = await API.get("/admin/weather", { signal, timeout: 12000 });
    return res.data;
  },

  getOverview: async () => {
    const res = await API.get("/admin/overview");
    return res.data;
  },

  getPaymentReadiness: async () => (await API.get('/admin/payments/readiness')).data,

  getUsers: async () => {
    const res = await API.get("/admin/users");
    return res.data;
  },

  getReports: async (params) => {
    const res = await API.get('/admin/reports', { params });
    return res.data;
  },

  importReports: async (category, records) => {
    const res = await API.post('/admin/reports/import', { category, records });
    return res.data;
  },

  deleteReport: async (category, id) => {
    const res = await API.delete('/admin/reports/' + category + '/' + id);
    return res.data;
  },

  sendMessage: async (data) => {
    const res = await API.post("/admin/messages", data);
    return res.data;
  },

  getSupportRequests: async (status, page = 1, topic) => {
    const res = await API.get("/admin/support", { params: { status, page, topic } });
    return res.data;
  },

  updateSupportRequest: async (id, status) => {
    const res = await API.put(`/admin/support/${id}`, { status });
    return res.data;
  },
};

/*
================ FARMER API ================
*/
export const farmerAPI = {
  getOverview: async () => {
    const res = await API.get("/farmer/overview");
    return res.data;
  },

  getReports: async (params) => {
    const res = await API.get('/farmer/reports', { params });
    return res.data;
  },

  importReports: async (category, records) => {
    const res = await API.post('/farmer/reports/import', { category, records });
    return res.data;
  },

  markMessageRead: async (id) => {
    await API.put(`/farmer/messages/${id}/read`);
  },
};

export const donationAPI = {
  getOptions: async () => (await API.get('/donations/options')).data,
  getExchangeRate: async () => (await API.get('/donations/exchange-rate')).data,
  start: async (details) => (await API.post('/donations', details)).data,
  getStatus: async (reference, token, signal) => (await API.get('/donations/' + encodeURIComponent(reference), {
    signal, headers: { 'X-Donation-Token': token }
  })).data,
};

export const contactAPI = {
  submit: async (data) => (await API.post("/contact", data)).data,
  getPartnershipTerms: async () => (await API.get('/partnerships/terms')).data,
  submitPartnership: async (data) => (await API.post('/partnerships', data)).data,
};

export const partnerAPI = {
  list: async () => (await API.get('/partners')).data,
  publish: async (data) => (await API.post('/admin/partners', data)).data,
};

export default API;
