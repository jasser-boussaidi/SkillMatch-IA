
import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useAuth } from "../../context/AuthContext";
import api from "../../services/Api";
import "bootstrap/dist/css/bootstrap.min.css";
import "bootstrap-icons/font/bootstrap-icons.css";

function CreateJob() {
    const { user, logout } = useAuth();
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

    const [error, setError] = useState("");
    const [showSuccess, setShowSuccess] = useState(false);

    const handleChange = (e) => {
        setFormData({ ...formData, [e.target.name]: e.target.value });
    };

    const handleSubmit = async (e) => {
        e.preventDefault();
        setError("");

        const toNullableNumber = (value) => {
            if (value === "" || value === null || value === undefined) return null;
            const num = Number(value);
            return Number.isNaN(num) ? null : num;
        };

        const payload = {
            titre: formData.titre,
            description: formData.description,
            localisation: formData.localisation,
            experience: toNullableNumber(formData.experience_requise),
            salaire_min: toNullableNumber(formData.salaire_min),
            salaire_max: toNullableNumber(formData.salaire_max),
            competences_requises: formData.competences_requises
                .split(",")
                .map(c => c.trim())
                .filter(c => c !== ""),
            // date_expiration envoyé si renseigné — backend l'ignorera jusqu'à ce que le champ existe
            ...(formData.date_expiration ? { date_expiration: formData.date_expiration } : {}),
        };

        try {
            await api.post("/offres/", payload);
            setShowSuccess(true);
            setTimeout(() => navigate("/recruiter/jobs"), 2000);
        } catch (err) {
            const detail = err?.response?.data;
            const firstError =
                (detail && typeof detail === "object" && Object.values(detail)?.[0]?.[0]) ||
                "Erreur lors de la création de l'offre";
            setError(firstError);
        }
    };

    const inputStyle = {
        background: "#f8fafc",
        border: "1px solid #e2e8f0",
        color: "#0f172a",
        borderRadius: 8,
    };

    return (
        <div>
            {/* Header */}
            <div className="d-flex align-items-center gap-3 mb-4">
                <Link to="/recruiter/jobs" style={{ color: "#64748b", textDecoration: "none" }}>
                    <i className="bi bi-arrow-left"></i>
                </Link>
                <div>
                    <h4 style={{ fontWeight: 800, color: "#0f172a", marginBottom: ".25rem" }}>Créer une offre</h4>
                    <p style={{ color: "#64748b", fontSize: ".88rem", margin: 0 }}>
                        L'offre sera sauvegardée en brouillon
                    </p>
                </div>
            </div>

            {/* Success */}
            {showSuccess && (
                <div style={{ background: "rgba(16,185,129,.1)", border: "1px solid rgba(16,185,129,.2)", borderRadius: 10, padding: ".75rem 1rem", marginBottom: "1.5rem", display: "flex", alignItems: "center", gap: ".5rem", color: "#10b981", fontSize: ".88rem" }}>
                    <i className="bi bi-check-circle-fill"></i>
                    Offre sauvegardée en brouillon ! Redirection...
                </div>
            )}

            {/* Error */}
            {error && (
                <div style={{ background: "rgba(239,68,68,.08)", border: "1px solid rgba(239,68,68,.2)", borderRadius: 10, padding: ".75rem 1rem", marginBottom: "1.5rem", display: "flex", alignItems: "center", gap: ".5rem", color: "#ef4444", fontSize: ".88rem" }}>
                    <i className="bi bi-exclamation-circle-fill"></i>
                    {error}
                </div>
            )}

            {/* Form */}
            <div style={{ background: "#fff", border: "1px solid #e2e8f0", borderRadius: 14, padding: "2rem" }}>
                <form onSubmit={handleSubmit}>
                    <div className="row g-3">
                        {/* Titre */}
                        <div className="col-12">
                            <label style={{ fontSize: ".78rem", fontWeight: 600, color: "#64748b" }}>
                                Titre du poste *
                            </label>
                            <input name="titre" className="form-control mt-1"
                                placeholder="Ex: Développeur React Senior"
                                value={formData.titre} onChange={handleChange}
                                style={inputStyle} required />
                        </div>

                        {/* Description */}
                        <div className="col-12">
                            <label style={{ fontSize: ".78rem", fontWeight: 600, color: "#64748b" }}>
                                Description *
                            </label>
                            <textarea name="description" className="form-control mt-1"
                                placeholder="Décrivez le poste, les missions..."
                                value={formData.description} onChange={handleChange}
                                style={{ ...inputStyle, minHeight: 120, resize: "vertical" }}
                                required />
                        </div>

                        {/* Compétences */}
                        <div className="col-12">
                            <label style={{ fontSize: ".78rem", fontWeight: 600, color: "#64748b" }}>
                                Compétences requises
                                <span style={{ color: "#94a3b8", fontWeight: 400, marginLeft: ".5rem" }}>
                                    (séparées par des virgules)
                                </span>
                            </label>
                            <input name="competences_requises" className="form-control mt-1"
                                placeholder="Ex: React, Django, PostgreSQL"
                                value={formData.competences_requises} onChange={handleChange}
                                style={inputStyle} />
                        </div>

                        {/* Expérience */}
                        <div className="col-6">
                            <label style={{ fontSize: ".78rem", fontWeight: 600, color: "#64748b" }}>
                                Expérience requise (années)
                            </label>
                            <input type="number" name="experience_requise" className="form-control mt-1"
                                placeholder="Ex: 2"
                                value={formData.experience_requise} onChange={handleChange}
                                style={inputStyle} min="0" />
                        </div>

                        {/* Localisation */}
                        <div className="col-6">
                            <label style={{ fontSize: ".78rem", fontWeight: 600, color: "#64748b" }}>
                                Localisation
                            </label>
                            <input name="localisation" className="form-control mt-1"
                                placeholder="Ex: Tunis, Sfax..."
                                value={formData.localisation} onChange={handleChange}
                                style={inputStyle} />
                        </div>

                        {/* Salaire */}
                        <div className="col-6">
                            <label style={{ fontSize: ".78rem", fontWeight: 600, color: "#64748b" }}>
                                Salaire minimum (TND)
                            </label>
                            <input type="number" name="salaire_min" className="form-control mt-1"
                                placeholder="Ex: 1500"
                                value={formData.salaire_min} onChange={handleChange}
                                style={inputStyle} min="0" />
                        </div>

                        <div className="col-6">
                            <label style={{ fontSize: ".78rem", fontWeight: 600, color: "#64748b" }}>
                                Salaire maximum (TND)
                            </label>
                            <input type="number" name="salaire_max" className="form-control mt-1"
                                placeholder="Ex: 3000"
                                value={formData.salaire_max} onChange={handleChange}
                                style={inputStyle} min="0" />
                        </div>

                        {/* Date d'expiration */}
                        <div className="col-12">
                            <label style={{ fontSize: ".78rem", fontWeight: 600, color: "#64748b" }}>
                                <i className="bi bi-calendar-x me-1 text-warning"></i>
                                Date d'expiration de l'offre
                                <span style={{ color: "#94a3b8", fontWeight: 400, marginLeft: ".5rem" }}>
                                    (optionnel)
                                </span>
                            </label>
                            <input
                                type="date"
                                name="date_expiration"
                                className="form-control mt-1"
                                value={formData.date_expiration}
                                onChange={handleChange}
                                style={inputStyle}
                                min={new Date().toISOString().split("T")[0]}
                            />
                            {formData.date_expiration && (
                                <small style={{ color: "#f59e0b", fontSize: ".75rem" }}>
                                    <i className="bi bi-info-circle me-1"></i>
                                    Les candidats verront un badge indiquant les jours restants.
                                </small>
                            )}
                        </div>
                    </div>

                    {/* Brouillon badge */}
                    <div style={{ marginTop: "1.5rem", padding: ".75rem 1rem", background: "rgba(245,158,11,.08)", border: "1px solid rgba(245,158,11,.2)", borderRadius: 10, display: "flex", alignItems: "center", gap: ".5rem" }}>
                        <i className="bi bi-info-circle" style={{ color: "#f59e0b" }}></i>
                        <span style={{ fontSize: ".82rem", color: "#92400e" }}>
                            L'offre sera créée en <strong>brouillon</strong> — vous pourrez la publier depuis "Mes Offres"
                        </span>
                    </div>

                    {/* Buttons */}
                    <div className="d-flex justify-content-between mt-4">
                        <Link to="/recruiter/jobs">
                            <button type="button" className="btn btn-sm"
                                style={{ background: "#f1f5f9", color: "#64748b", borderRadius: 8, fontWeight: 600 }}>
                                <i className="bi bi-x me-1"></i>Annuler
                            </button>
                        </Link>
                        <button type="submit" className="btn btn-sm"
                            style={{ background: "#137fec", color: "#fff", borderRadius: 8, fontWeight: 600, padding: ".5rem 1.5rem" }}>
                            <i className="bi bi-save me-1"></i>
                            Sauvegarder en brouillon
                        </button>
                    </div>
                </form>
            </div>
        </div>
    );
}

export default CreateJob;