import api from './Api';

export const registerUser = (data) => api.post('/register/', data);