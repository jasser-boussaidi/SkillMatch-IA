
import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import api from "../../services/Api";
import "bootstrap/dist/css/bootstrap.min.css";
import "bootstrap-icons/font/bootstrap-icons.css";

function MyApplications() {
    const [candidatures, setCandidatures] = useState([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");

    const statusOrder = {
        en_attente: 0,
        en_analyse: 1,
        analysee: 2,
        terminee: 2,
        preselectionnee: 2,
        acceptee: 3,
        refusee: 3,
    };

    const timelineSteps = [
        { key: "cv", label: "CV reçu", icon: "bi-file-earmark-check" },
        { key: "analyse", label: "En cours analyse", icon: "bi-hourglass-split" },
        { key: "analyse_done", label: "Analysé", icon: "bi-check2-square" },
        { key: "decision", label: "Décision prise", icon: "bi-flag" },
    ];

    const formatDate = (value) => {
        if (!value) return "-";
        const date = new Date(value);
        return date.toLocaleDateString("fr-FR");
    };

    const getStatusBadge = (statut) => {
        const badges = {
            en_attente: { bg: "rgba(245,158,11,.1)", color: "#f59e0b", text: "En attente" },
            en_analyse: { bg: "rgba(249,115,22,.12)", color: "#f97316", text: "En cours analyse" },
            preselectionnee: { bg: "rgba(59,130,246,.12)", color: "#2563eb", text: "Présélectionnée" },
            acceptee: { bg: "rgba(16,185,129,.1)", color: "#10b981", text: "Acceptée" },
            refusee: { bg: "rgba(239,68,68,.1)", color: "#ef4444", text: "Refusée" },
        };
        const badge = badges[statut] || { bg: "#f1f5f9", color: "#64748b", text: statut };
        return (
            <span style={{
                background: badge.bg,
                color: badge.color,
                padding: ".25rem .75rem",
                borderRadius: 20,
                fontSize: ".75rem",
                fontWeight: 700,
                border: `1px solid ${badge.color}20`
            }}>
                {badge.text}
            </span>
        );
    };

    const getComputedStatusIndex = (c) => {
        let current = statusOrder[c.statut] ?? 0;
        // Si la candidature est 'en_analyse' mais que l'IA a réellement terminé son travail
        if (c.statut === 'en_analyse' && c.analyse_statut === 'terminee') {
            current = 2; // Étape "Analysé"
        }
        return current;
    };

    const getStepState = (c, stepIdx) => {
        const current = getComputedStatusIndex(c);
        if (stepIdx < current) return "done";
        if (stepIdx === current) return "active";
        return "pending";
    };

    const getProgressPercent = (c) => {
        const current = getComputedStatusIndex(c);
        const stepsGap = timelineSteps.length - 1;
        return (current / stepsGap) * 100;
    };

    const getTrackFillWidth = (c) => {
        // The connector track spans from 12.5% to 87.5% (75% of card width).
        const current = getComputedStatusIndex(c);
        const baseWidth = (getProgressPercent(c) / 100) * 75;
        // Keep a tiny visual gap before the last icon for cleaner alignment.
        if (current >= 3) {
            return Math.max(baseWidth - 0.4, 0);
        }
        return baseWidth;
    };

    const getProgressColor = (c) => {
        const current = getComputedStatusIndex(c);
        if (current >= 3) return c.statut === "refusee" ? "#ef4444" : "#22c55e";
        if (current === 2) return "#7c3aed";
        if (current === 1) return "#f97316";
        return "#3b82f6";
    };

    const getStepColors = (c, state, stepIdx) => {
        const decisionColor = c.statut === "refusee" ? "#ef4444" : "#22c55e";

        if (state === "pending") {
            return { bg: "#e2e8f0", color: "#94a3b8", text: "#94a3b8", line: "#dbe4ef" };
        }

        if (stepIdx === 0) {
            return { bg: "#3b82f6", color: "#ffffff", text: "#3b82f6", line: "#93c5fd" };
        }
        if (stepIdx === 1) {
            return { bg: "#f97316", color: "#ffffff", text: "#f97316", line: "#fdba74" };
        }
        if (stepIdx === 2) {
            return { bg: "#7c3aed", color: "#ffffff", text: "#7c3aed", line: "#c4b5fd" };
        }
        return { bg: decisionColor, color: "#ffffff", text: decisionColor, line: decisionColor };
    };

    useEffect(() => {
        const fetchCandidatures = async () => {
            try {
                setLoading(true);
                const res = await api.get("/candidatures/me/");
                setCandidatures(res.data || []);
            } catch (err) {
                setError("Impossible de charger vos candidatures.");
            } finally {
                setLoading(false);
            }
        };
        fetchCandidatures();
    }, []);

    return (
        <>
            <div className="mb-4">
                <h4 style={{ fontWeight: 800, color: "#0f172a", marginBottom: ".25rem" }}>Mes Candidatures</h4>
                <p style={{ color: "#64748b", fontSize: ".88rem", margin: 0 }}>Suivez l'état de vos demandes d'emploi</p>
            </div>

            {error && <div className="alert alert-danger">{error}</div>}

            {loading ? (
                <div style={{ display: "flex", alignItems: "center", justifyContent: "center", height: "50vh" }}>
                    <div className="spinner-border text-primary"></div>
                </div>
            ) : candidatures.length === 0 ? (
                <div style={{ background: "#fff", border: "1px solid #e2e8f0", borderRadius: 16, padding: "4rem 2rem", textAlign: "center" }}>
                    <div style={{ width: 64, height: 64, background: "#f8fafc", borderRadius: "50%", display: "inline-flex", alignItems: "center", justifyContent: "center", marginBottom: "1.5rem" }}>
                        <i className="bi bi-folder-x" style={{ fontSize: "1.5rem", color: "#94a3b8" }}></i>
                    </div>
                    <h5 style={{ fontWeight: 700, color: "#0f172a" }}>Aucune candidature</h5>
                    <p style={{ color: "#64748b", maxWidth: "300px", margin: ".5rem auto 1.5rem" }}>Vous n'avez pas encore postulé à des offres. Explorez les offres pour commencer !</p>
                    <Link to="/candidate/jobs" className="btn btn-primary" style={{ borderRadius: 8, fontWeight: 600, padding: ".5rem 1.5rem" }}>Explorer les offres</Link>
                </div>
            ) : (
                <div className="row g-3">
                    {candidatures.map((c, cardIdx) => (
                        <div key={c.id} className="col-12">
                            <div style={{
                                background: "#fff",
                                border: "1px solid #e2e8f0",
                                borderRadius: 14,
                                padding: "1.1rem 1.2rem",
                                boxShadow: "0 1px 4px rgba(15,23,42,.04)",
                                animation: "applicationCardIn .45s ease both",
                                animationDelay: `${cardIdx * 60}ms`,
                            }}>
                                <div className="d-flex justify-content-between align-items-start flex-wrap gap-2 mb-3">
                                    <div>
                                        <h6 style={{ margin: 0, fontWeight: 800, color: "#0f172a", letterSpacing: ".1px" }}>{c.offre_titre}</h6>
                                        <div style={{ fontSize: ".78rem", color: "#64748b", marginTop: "3px" }}>
                                            {c.offre_entreprise || "Société non renseignée"}
                                        </div>
                                        <div style={{ fontSize: ".75rem", color: "#94a3b8", marginTop: "2px" }}>
                                            Date candidature: {formatDate(c.created_at)}
                                        </div>
                                    </div>

                                    <div className="d-flex align-items-center gap-2">
                                        {getStatusBadge(c.statut)}
                                        <Link to={`/candidate/apply/${c.offre}`} className="btn btn-sm btn-outline-primary" style={{ borderRadius: 8, fontSize: ".78rem", fontWeight: 600 }}>
                                            Voir l'offre
                                        </Link>
                                    </div>
                                </div>

                                <div style={{
                                    display: "grid",
                                    gridTemplateColumns: "repeat(4, minmax(0, 1fr))",
                                    gap: "0.4rem",
                                    alignItems: "start",
                                    position: "relative",
                                }}>
                                    <div style={{
                                        position: "absolute",
                                        left: "12.5%",
                                        right: "12.5%",
                                        top: "16px",
                                        height: 2,
                                        background: "#dbe4ef",
                                        zIndex: 0,
                                    }}></div>

                                    <div style={{
                                        position: "absolute",
                                        left: "12.5%",
                                        top: "16px",
                                        height: 2,
                                        width: `${getTrackFillWidth(c)}%`,
                                        background: getProgressColor(c),
                                        zIndex: 0,
                                        transition: "width .65s ease, background-color .35s ease",
                                    }}></div>

                                    {timelineSteps.map((step, idx) => {
                                        const state = getStepState(c, idx);
                                        const colors = getStepColors(c, state, idx);

                                        return (
                                            <div key={step.key} style={{ textAlign: "center", position: "relative", zIndex: 1 }}>
                                                <div style={{
                                                    width: 30,
                                                    height: 30,
                                                    borderRadius: 8,
                                                    margin: "0 auto 6px",
                                                    display: "flex",
                                                    alignItems: "center",
                                                    justifyContent: "center",
                                                    background: colors.bg,
                                                    color: colors.color,
                                                    boxShadow: state === "active" ? `0 0 0 4px ${colors.bg}33` : "none",
                                                    transition: "all .2s ease",
                                                }}>
                                                    <i className={`bi ${step.icon}`} style={{ fontSize: ".9rem" }}></i>
                                                </div>
                                                <div style={{
                                                    fontSize: ".68rem",
                                                    fontWeight: state === "active" ? 700 : 600,
                                                    color: colors.text,
                                                    lineHeight: 1.2,
                                                }}>
                                                    {step.label}
                                                </div>
                                            </div>
                                        );
                                    })}
                                </div>
                            </div>
                        </div>
                    ))}
                </div>
            )}

            <style>{`
                @keyframes applicationCardIn {
                    from {
                        opacity: 0;
                        transform: translateY(6px);
                    }
                    to {
                        opacity: 1;
                        transform: translateY(0);
                    }
                }

                @media (prefers-reduced-motion: reduce) {
                    * {
                        animation: none !important;
                        transition: none !important;
                    }
                }
            `}</style>
        </>
    );
}

export default MyApplications;