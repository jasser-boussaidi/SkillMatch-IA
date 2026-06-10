
import api from './Api';

const JobService = {
    // GET /api/offres/ (Recruiter's offers)
    getJobs: async () => {
        const response = await api.get('/offres/');
        return response.data;
    },

    // GET /api/offres/public/ (All published offers)
    getPublicJobs: async () => {
        const response = await api.get('/offres/public/');
        return response.data;
    },

    // GET /api/offres/{id}/
    getJobById: async (id) => {
        const response = await api.get(`/offres/${id}/`);
        return response.data;
    },

    // POST /api/offres/
    createJob: async (jobData) => {
        const response = await api.post('/offres/', jobData);
        return response.data;
    },

    // PUT /api/offres/{id}/
    updateJob: async (id, jobData) => {
        const response = await api.put(`/offres/${id}/`, jobData);
        return response.data;
    },

    // PATCH /api/offres/{id}/status/
    updateJobStatus: async (id, status) => {
        const response = await api.patch(`/offres/${id}/status/`, { statut: status });
        return response.data;
    },

    // DELETE /api/offres/{id}/
    deleteJob: async (id) => {
        const response = await api.delete(`/offres/${id}/`);
        return response.data;
    }
};

export default JobService;