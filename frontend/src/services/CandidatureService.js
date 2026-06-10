
import api from './Api';

const CandidatureService = {

    // GET /api/candidatures/ (Recruiter's applications with pagination/filters)
    getCandidatures: async (params = {}) => {
        const { page = 1, page_size = 10, search = "" } = params;

        const query =
            `?page=${page}` +
            `&page_size=${page_size}` +
            `&search=${encodeURIComponent(search)}`;

        const response = await api.get(`/candidatures/${query}`);

        return response.data;
    },

    // GET /api/candidatures/me/ (Candidate's applications)
    getMesCandidatures: async () => {
        const response = await api.get('/candidatures/me/');
        return response.data;
    },

    // POST /api/upload/ (Candidate uploads CV & applies)
    // Returns { data, status } — 201 = new application, 200 = CV update
    uploadCV: async (offreId, cvFile) => {
        const formData = new FormData();
        formData.append('cv', cvFile);
        formData.append('offre_id', offreId);

        const response = await api.post('/upload/', formData, {
            headers: {
                'Content-Type': 'multipart/form-data',
            },
        });

        return {
            data: response.data,
            status: response.status
        };
    },

    // GET /api/candidatures/{id}/analyse/ (Trigger/Get Analysis)
    getCandidatureAnalyse: async (id, force = false) => {
        const url = `/candidatures/${id}/analyse/${force ? '?force=true' : ''}`;
        const response = await api.get(url);
        return response.data;
    },

    // GET /api/candidatures/{id}/score/ (Trigger/Get Scoring)
    getCandidatureScore: async (id) => {
        const response = await api.get(`/candidatures/${id}/score/`);
        return response.data;
    },

    // GET /api/candidatures/{id}/profil/ (Detailed profile with credibility)
    getCandidatureProfile: async (id) => {
        const response = await api.get(`/candidatures/${id}/profil/`);
        return response.data;
    },

    // GET /api/offres/{id}/candidatures/tableau/
    getBatchScoring: async (offreId, params = {}) => {
        const {
            page = 1,
            page_size = 10,
            search = "",
            sort_by = "score",
            order = "desc"
        } = params;

        const query =
            `?page=${page}` +
            `&page_size=${page_size}` +
            `&q=${encodeURIComponent(search)}` +
            `&sort_by=${sort_by}` +
            `&order=${order}`;

        const response = await api.get(`/offres/${offreId}/scoring/${query}`);
        return response.data;
    },

    // GET /api/offres/{id}/candidatures/tableau/
    getComparativeTable: async (offreId, params = {}) => {
        const {
            page = 1,
            page_size = 10,
            search = "",
            sort_by = "score",
            order = "desc"
        } = params;

        const query =
            `?page=${page}` +
            `&page_size=${page_size}` +
            `&q=${encodeURIComponent(search)}` +
            `&sort_by=${sort_by}` +
            `&order=${order}`;

        const response = await api.get(
            `/offres/${offreId}/candidatures/tableau/${query}`
        );

        return response.data;
    },

    // GET /api/offres/{id}/candidatures/export/?export_format=csv|excel|pdf
    exportCandidatures: async (offreId, format = "csv") => {
        const response = await api.get(
            `/offres/${offreId}/candidatures/export/?export_format=${encodeURIComponent(format)}`,
            { responseType: 'blob' }
        );

        return {
            blob: response.data,
            contentType: response.headers['content-type'] || '',
            contentDisposition: response.headers['content-disposition'] || '',
        };
    },

    // PATCH /api/candidatures/{id}/status/
    updateStatus: async (id, status) => {
        const response = await api.patch(
            `/candidatures/${id}/status/`,
            { statut: status }
        );

        return response.data;
    }
};

export default CandidatureService;