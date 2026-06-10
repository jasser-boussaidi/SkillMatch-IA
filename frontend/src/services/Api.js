
import axios from 'axios';

const api = axios.create({
    baseURL: 'http://localhost:8000/api',
});

const refreshClient = axios.create({
    baseURL: 'http://localhost:8000/api',
});

let isRefreshing = false;
let pendingRequests = [];

const notifyPendingRequests = (error, token = null) => {
    pendingRequests.forEach(({ resolve, reject }) => {
        if (error) {
            reject(error);
        } else {
            resolve(token);
        }
    });
    pendingRequests = [];
};

//......................
api.interceptors.request.use((config) => {
    const token = localStorage.getItem('token');
    if (token) {
        config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
});
//.......

api.interceptors.response.use(
    (response) => response,
    async (error) => {
        const originalRequest = error.config;
        const status = error?.response?.status;

        if (!originalRequest || status !== 401 || originalRequest._retry) {
            return Promise.reject(error);
        }

        const refreshToken = localStorage.getItem('refresh');
        if (!refreshToken || originalRequest.url?.includes('/token/refresh/')) {
            localStorage.removeItem('token');
            localStorage.removeItem('refresh');
            localStorage.removeItem('user');
            window.location.href = '/login';
            return Promise.reject(error);
        }

        originalRequest._retry = true;

        if (isRefreshing) {
            return new Promise((resolve, reject) => {
                pendingRequests.push({
                    resolve: (newToken) => {
                        originalRequest.headers.Authorization = `Bearer ${newToken}`;
                        resolve(api(originalRequest));
                    },
                    reject,
                });
            });
        }

        isRefreshing = true;

        try {
            const response = await refreshClient.post('/token/refresh/', { refresh: refreshToken });
            const newAccessToken = response.data.access;
            const newRefreshToken = response.data.refresh || refreshToken;

            localStorage.setItem('token', newAccessToken);
            localStorage.setItem('refresh', newRefreshToken);

            originalRequest.headers.Authorization = `Bearer ${newAccessToken}`;
            notifyPendingRequests(null, newAccessToken);

            return api(originalRequest);
        } catch (refreshError) {
            notifyPendingRequests(refreshError, null);
            localStorage.removeItem('token');
            localStorage.removeItem('refresh');
            localStorage.removeItem('user');
            window.location.href = '/login';
            return Promise.reject(refreshError);
        } finally {
            isRefreshing = false;
        }
    }
);

export default api;