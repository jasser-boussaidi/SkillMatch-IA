
import { useState, useEffect } from "react";
import { Link, useParams, useNavigate } from "react-router-dom";
import { useAuth } from "../../context/AuthContext";
import api from "../../services/Api";
import "bootstrap/dist/css/bootstrap.min.css";
import "bootstrap-icons/font/bootstrap-icons.css";

function JobDetail() {
    const { user, logout } = useAuth();
    const { id } = useParams();
    const navigate = useNavigate();

    const [job, setJob] = useState(null);
    const [msg, setMsg] = useState({ text: "", type: "" });
    const [loading, setLoading] = useState(true);

    const normalizeStatut = (statut) => {
        const value = (statut || "").toLowerCase();
        if (value === "publiee" || value === "publiée") return "publiee";
        if (value === "expiree" || value === "expirée") return "expiree";
        if (value === "archivee" || value === "archivée") return "archivee";
        return "brouillon";
    };

    const statutLabel = {
        brouillon: "brouillon",
        publiee: "publiée",
        expiree: "expirée",
        archivee: "archivée",
    };

    const formatDate = (value) => {
        if (!value) return "-";
        const date = new Date(value);
        if (Number.isNaN(date.getTime())) return value;
        return date.toLocaleDateString("fr-FR");
    };

    const normalizeJob = (data) => ({
        ...data,
        statut: normalizeStatut(data.statut),
        competences_requises: Array.isArray(data.competences_requises) ? data.competences_requises : [],
        experience_requise: data.experience ?? data.experience_requise ?? 0,
        date_creation: formatDate(data.created_at || data.date_creation),
    });

    useEffect(() => {
        const fetchJob = async () => {
            try {
                setLoading(true);
                const response = await api.get(`/offres/${id}/`);
                setJob(normalizeJob(response.data));
            } catch (err) {
                setMsg({ text: "Impossible de charger cette offre.", type: "danger" });
            } finally {
                setLoading(false);
            }
        };

        fetchJob();
    }, [id]);

    const handleStatut = async (newStatut) => {
        try {
            await api.patch(`/offres/${id}/status/`, { statut: newStatut });
            setJob({ ...job, statut: normalizeStatut(newStatut) });

            const msgs = {
                publiee: { text: "L'offre est maintenant en ligne ! Redirection...", type: "success" },
                expiree: { text: "L'offre est expirée. Redirection...", type: "warning" },
                archivee: { text: "L'offre a été retirée et archivée. Redirection...", type: "warning" },
            };
            setMsg(msgs[newStatut] || { text: "Mise à jour réussie. Redirection...", type: "success" });
            
            
            setTimeout(() => {
                setMsg({ text: "", type: "" });
                navigate("/recruiter/jobs");
            }, 1500);
        } catch (err) {
            setMsg({ text: "Erreur lors de la mise à jour.", type: "danger" });
        }
    };

    const handleDelete = async () => {
        if (window.confirm("Voulez-vous vraiment supprimer ce brouillon ?")) {
            try {
                await api.delete(`/offres/${id}/`);
                navigate("/recruiter/jobs");
            } catch (err) {
                const detail = err?.response?.data?.detail;
                setMsg({ text: detail || "Erreur lors de la suppression.", type: "danger" });
            }
        }
    };

    const statutBadge = (statut) => {
        const normalized = normalizeStatut(statut);
        const styles = {
            publiee: { background: "rgba(16,185,129,.1)", color: "#10b981", border: "1px solid rgba(16,185,129,.2)" },
            brouillon: { background: "rgba(245,158,11,.1)", color: "#f59e0b", border: "1px solid rgba(245,158,11,.2)" },
            expiree: { background: "rgba(220,38,38,.08)", color: "#b91c1c", border: "1px solid rgba(220,38,38,.2)" },
            archivee: { background: "rgba(100,116,139,.1)", color: "#64748b", border: "1px solid rgba(100,116,139,.2)" },
        };
        return (
            <span style={{ ...styles[normalized], borderRadius: 20, padding: ".25rem .9rem", fontSize: ".78rem", fontWeight: 700 }}>
                {statutLabel[normalized]}
            </span>
        );
    };

    if (loading) return (
        <div style={{ display: "flex", alignItems: "center", justifyContent: "center", height: "400px" }}>
            <div className="spinner-border text-primary"></div>
        </div>
    );

    if (!job) return (
        <div style={{ display: "flex", alignItems: "center", justifyContent: "center", height: "400px" }}>
            <p style={{ color: "#64748b" }}>Offre introuvable.</p>
        </div>
    );

    return (
        <div>
            {/* Header Section */}
            <div className="d-flex align-items-center gap-3 mb-4">
                <Link to="/recruiter/jobs" style={{ color: "#64748b", textDecoration: "none" }}>
                    <i className="bi bi-arrow-left fs-5"></i>
                </Link>
                <div style={{ flex: 1 }}>
                    <div className="d-flex align-items-center gap-2">
                        <h4 style={{ fontWeight: 800, color: "#0f172a", margin: 0 }}>{job.titre}</h4>
                        {statutBadge(job.statut)}
                    </div>
                    <p style={{ color: "#64748b", fontSize: ".88rem", margin: 0 }}>Créée le {job.date_creation}</p>
                    <p style={{ color: "#dc2626", fontSize: ".84rem", margin: "2px 0 0" }}>
                        Expiration: {formatDate(job.date_expiration)}
                    </p>
                </div>

                <div style={{ display: "flex", gap: ".5rem" }}>
                    {normalizeStatut(job.statut) === "brouillon" && (
                        <>
                            <button onClick={() => handleStatut("publiee")} className="btn btn-success btn-sm px-3 shadow-sm" style={{ borderRadius: 8, fontWeight: 600 }}>
                                <i className="bi bi-send me-1"></i> Publier
                            </button>
                            <Link to={`/recruiter/jobs/${id}/edit`} className="btn btn-primary btn-sm px-3 shadow-sm" style={{ borderRadius: 8, fontWeight: 600 }}>
                                <i className="bi bi-pencil me-1"></i> Modifier
                            </Link>
                            <button onClick={handleDelete} className="btn btn-outline-danger btn-sm px-3" style={{ borderRadius: 8, fontWeight: 600 }}>
                                <i className="bi bi-trash me-1"></i> Supprimer
                            </button>
                        </>
                    )}

                    {normalizeStatut(job.statut) === "publiee" && (
                        <>
                            <button onClick={() => handleStatut("archivee")} className="btn btn-secondary btn-sm px-3" style={{ borderRadius: 8, fontWeight: 600 }}>
                                <i className="bi bi-archive me-1"></i> Archiver
                            </button>
                            <Link to={`/recruiter/jobs/${id}/edit`} className="btn btn-primary btn-sm px-3 shadow-sm" style={{ borderRadius: 8, fontWeight: 600 }}>
                                <i className="bi bi-pencil me-1"></i> Modifier
                            </Link>
                        </>
                    )}

                    {normalizeStatut(job.statut) === "archivee" && (
                        <div className="badge bg-light text-secondary border p-2 px-3" style={{ borderRadius: 8, fontWeight: 600 }}>
                            <i className="bi bi-lock-fill me-1"></i> Archivée (lecture seule)
                        </div>
                    )}

                    {normalizeStatut(job.statut) === "expiree" && (
                        <button onClick={() => handleStatut("archivee")} className="btn btn-secondary btn-sm px-3" style={{ borderRadius: 8, fontWeight: 600 }}>
                            <i className="bi bi-archive me-1"></i> Archiver
                        </button>
                    )}
                </div>
            </div>

            {msg.text && (
                <div className={`alert alert-${msg.type} d-flex align-items-center gap-2`} style={{ borderRadius: 10, fontSize: ".9rem" }}>
                    <i className="bi bi-info-circle-fill"></i> {msg.text}
                </div>
            )}

            <div className="row g-4">
                <div className="col-md-8">
                    <div style={{ background: "#fff", border: "1px solid #e2e8f0", borderRadius: 14, padding: "2rem" }}>
                        <h6 style={{ fontWeight: 700, color: "#0f172a" }}>
                            <i className="bi bi-file-text me-2 text-primary"></i>Description
                        </h6>
                        <p style={{ color: "#475569", fontSize: ".95rem", lineHeight: 1.7 }}>{job.description}</p>
                        <hr style={{ margin: "2rem 0", opacity: 0.1 }} />
                        <h6 style={{ fontWeight: 700, color: "#0f172a" }}>
                            <i className="bi bi-code-slash me-2 text-primary"></i>Compétences
                        </h6>
                        <div className="d-flex flex-wrap gap-2 mt-3">
                            {(job.competences_requises || []).map(c => (
                                <span key={c} className="badge bg-light text-primary border" style={{ borderRadius: 20, padding: ".4rem .8rem", fontWeight: 600 }}>
                                    {c}
                                </span>
                            ))}
                        </div>
                    </div>
                </div>

                <div className="col-md-4">
                    <div style={{ background: "#fff", border: "1px solid #e2e8f0", borderRadius: 14, padding: "1.5rem" }}>
                        <h6 style={{ fontWeight: 700, color: "#0f172a", marginBottom: "1.2rem" }}>
                            <i className="bi bi-info-circle me-2 text-primary"></i>Informations clés
                        </h6>
                        <div className="d-flex flex-column gap-3">
                            <div className="d-flex justify-content-between">
                                <span className="text-muted small">Lieu</span>
                                <span className="fw-bold small text-dark">
                                    <i className="bi bi-geo-alt me-1"></i>{job.localisation}
                                </span>
                            </div>
                            <div className="d-flex justify-content-between">
                                <span className="text-muted small">Expérience</span>
                                <span className="fw-bold small text-dark">{job.experience_requise} ans</span>
                            </div>
                            <div className="d-flex justify-content-between">
                                <span className="text-muted small">Fourchette salariale</span>
                                <span className="fw-bold small text-dark">{job.salaire_min} - {job.salaire_max} TND</span>
                            </div>
                            <div className="d-flex justify-content-between">
                                <span className="text-muted small">Date d'expiration</span>
                                <span className="fw-bold small text-dark">{formatDate(job.date_expiration)}</span>
                            </div>
                        </div>
                    </div>
                </div>
            </div>
        </div>
    );
}

export default JobDetail;