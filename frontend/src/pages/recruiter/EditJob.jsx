
import { useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import api from "../../services/Api";
import "bootstrap/dist/css/bootstrap.min.css";
import "bootstrap-icons/font/bootstrap-icons.css";

function EditJob() {
    const { id } = useParams();
    const navigate = useNavigate();

    const [formData, setFormData] = useState({
        titre: "",
        description: "",
        competences_requises: "",
        experience_requise: "",
        salaire_min: "",
        salaire_max: "",
        localisation: "",
        date_expiration: "",
    });
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");
    const [showSuccess, setShowSuccess] = useState(false);

    useEffect(() => {
        const fetchJob = async () => {
            try {
                setLoading(true);
                const { data } = await api.get(`/offres/${id}/`);
                setFormData({
                    titre: data.titre || "",
                    description: data.description || "",
                    competences_requises: Array.isArray(data.competences_requises)
                        ? data.competences_requises.join(", ")
                        : "",
                    experience_requise: data.experience ?? "",
                    salaire_min: data.salaire_min ?? "",
                    salaire_max: data.salaire_max ?? "",
                    localisation: data.localisation || "",
                    date_expiration: data.date_expiration || "",
                });
            } catch (err) {
                setError("Impossible de charger l'offre.");
            } finally {
                setLoading(false);
            }
        };
        fetchJob();
    }, [id]);

    const handleChange = (e) => {
        setFormData({ ...formData, [e.target.name]: e.target.value });
    };

    const toNullableNumber = (value) => {
        if (value === "" || value === null || value === undefined) return null;
        const num = Number(value);
        return Number.isNaN(num) ? null : num;
    };

    const handleSubmit = async (e) => {
        e.preventDefault();
        setError("");

        const payload = {
            titre: formData.titre,
            description: formData.description,
            localisation: formData.localisation,
            experience: toNullableNumber(formData.experience_requise),
            salaire_min: toNullableNumber(formData.salaire_min),
            salaire_max: toNullableNumber(formData.salaire_max),
            competences_requises: formData.competences_requises
                .split(",")
                .map((c) => c.trim())
                .filter((c) => c !== ""),
            // date_expiration envoyé si renseigné
            ...(formData.date_expiration ? { date_expiration: formData.date_expiration } : {}),
        };

        try {
            await api.put(`/offres/${id}/`, payload);
            setShowSuccess(true);
            setTimeout(() => navigate(`/recruiter/jobs/${id}`), 1200);
        } catch (err) {
            setError("Erreur lors de la mise à jour.");
        }
    };

    const inputStyle = { background: "#f8fafc", border: "1px solid #e2e8f0", borderRadius: 8 };

    if (loading) return <div className="text-center py-5"><div className="spinner-border text-primary"></div></div>;

    return (
        <div style={{ maxWidth: "800px" }}>
            <div className="d-flex align-items-center gap-3 mb-4">
                <Link to={`/recruiter/jobs/${id}`} className="text-muted"><i className="bi bi-arrow-left fs-5"></i></Link>
                <h4 className="fw-bold mb-0">Modifier l'offre</h4>
            </div>

            {showSuccess && <div className="alert alert-success py-2 mb-4" style={{ borderRadius: 10 }}>Offre mise à jour avec succès !</div>}
            {error && <div className="alert alert-danger py-2 mb-4" style={{ borderRadius: 10 }}>{error}</div>}

            <div style={{ background: "#fff", border: "1px solid #e2e8f0", borderRadius: 14, padding: "2rem" }}>
                <form onSubmit={handleSubmit}>
                    <div className="row g-3">
                        <div className="col-12">
                            <label className="form-label small fw-bold text-muted text-uppercase">Titre du poste *</label>
                            <input name="titre" className="form-control" value={formData.titre} onChange={handleChange} style={inputStyle} required />
                        </div>
                        <div className="col-12">
                            <label className="form-label small fw-bold text-muted text-uppercase">Description *</label>
                            <textarea name="description" className="form-control" value={formData.description} onChange={handleChange} style={{ ...inputStyle, minHeight: 120 }} required />
                        </div>
                        <div className="col-12">
                            <label className="form-label small fw-bold text-muted text-uppercase">Compétences (virgules)</label>
                            <input name="competences_requises" className="form-control" value={formData.competences_requises} onChange={handleChange} style={inputStyle} />
                        </div>
                        <div className="col-md-6">
                            <label className="form-label small fw-bold text-muted text-uppercase">Expérience (années)</label>
                            <input type="number" name="experience_requise" className="form-control" value={formData.experience_requise} onChange={handleChange} style={inputStyle} />
                        </div>
                        <div className="col-md-6">
                            <label className="form-label small fw-bold text-muted text-uppercase">Localisation</label>
                            <input name="localisation" className="form-control" value={formData.localisation} onChange={handleChange} style={inputStyle} />
                        </div>
                        <div className="col-md-6">
                            <label className="form-label small fw-bold text-muted text-uppercase">Salaire Min (TND)</label>
                            <input type="number" name="salaire_min" className="form-control" value={formData.salaire_min} onChange={handleChange} style={inputStyle} />
                        </div>
                        <div className="col-md-6">
                            <label className="form-label small fw-bold text-muted text-uppercase">Salaire Max (TND)</label>
                            <input type="number" name="salaire_max" className="form-control" value={formData.salaire_max} onChange={handleChange} style={inputStyle} />
                        </div>

                        {/* Date d'expiration */}
                        <div className="col-12">
                            <label className="form-label small fw-bold text-muted text-uppercase">
                                <i className="bi bi-calendar-x me-1 text-warning"></i>
                                Date d'expiration
                                <span className="text-muted fw-normal ms-1" style={{ textTransform: "none" }}>(optionnel)</span>
                            </label>
                            <input
                                type="date"
                                name="date_expiration"
                                className="form-control"
                                value={formData.date_expiration}
                                onChange={handleChange}
                                style={inputStyle}
                                min={new Date().toISOString().split("T")[0]}
                            />
                            {formData.date_expiration && (
                                <small className="text-warning">
                                    <i className="bi bi-info-circle me-1"></i>
                                    Les candidats verront un badge indiquant les jours restants.
                                </small>
                            )}
                        </div>
                    </div>

                    <div className="d-flex justify-content-between mt-4 pt-3 border-top">
                        <Link to={`/recruiter/jobs/${id}`} className="btn btn-light" style={{ borderRadius: 8, fontWeight: 600 }}>Annuler</Link>
                        <button type="submit" className="btn btn-primary" style={{ borderRadius: 8, fontWeight: 700, padding: ".5rem 1.5rem" }}>Enregistrer les modifications</button>
                    </div>
                </form>
            </div>
        </div>
    );
}

export default EditJob;