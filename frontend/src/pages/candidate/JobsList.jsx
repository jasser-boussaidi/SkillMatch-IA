
import { useState, useEffect } from "react";
import { Link } from "react-router-dom";
import api from "../../services/Api";
import "bootstrap/dist/css/bootstrap.min.css";
import "bootstrap-icons/font/bootstrap-icons.css";

// ── Helper: calcule les jours restants avant expiration ──────────────────────
// Retourne null si le champ date_expiration n'existe pas encore en BDD
function getExpiryInfo(date_expiration) {
    if (!date_expiration) return null;
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const expiry = new Date(date_expiration);
    const daysLeft = Math.ceil((expiry - today) / (1000 * 60 * 60 * 24));

    if (daysLeft < 0) return { daysLeft, label: "Expirée", color: "#6b7280", bg: "#f3f4f6", icon: "bi-x-circle" };
    if (daysLeft === 0) return { daysLeft, label: "Expire aujourd'hui", color: "#dc2626", bg: "rgba(220,38,38,.1)", icon: "bi-exclamation-circle-fill" };
    if (daysLeft <= 3) return { daysLeft, label: `${daysLeft}j restant(s)`, color: "#dc2626", bg: "rgba(220,38,38,.08)", icon: "bi-alarm-fill" };
    if (daysLeft <= 7) return { daysLeft, label: `${daysLeft}j restant(s)`, color: "#d97706", bg: "rgba(245,158,11,.1)", icon: "bi-clock-fill" };
    return { daysLeft, label: `${daysLeft}j restant(s)`, color: "#0369a1", bg: "rgba(14,165,233,.08)", icon: "bi-calendar-check" };
}

function Jobs() {
    const [jobs, setJobs] = useState([]);
    const [appliedOfferIds, setAppliedOfferIds] = useState(new Set());
    const [search, setSearch] = useState("");
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");

    useEffect(() => {
        const fetchData = async () => {
            try {
                setLoading(true);

                // Load public job offers AND the candidate's applications in parallel
                const [jobsRes, myAppsRes] = await Promise.all([
                    api.get("/offres/public/"),
                    api.get("/candidatures/me/").catch(() => ({ data: [] })) // don't crash if it fails
                ]);

                const normalizedJobs = (jobsRes.data || []).map((item) => ({
                    ...item,
                    entreprise: item.recruteur_entreprise || "Société non renseignée",
                    competences: Array.isArray(item.competences_requises) ? item.competences_requises : [],
                    localisation: item.localisation || "Non précisée",
                }));
                setJobs(normalizedJobs);

                // Build a Set of offer IDs the candidate already applied to
                const appliedIds = new Set(
                    (myAppsRes.data || []).map(c => String(c.offre || c.offre_id))
                );
                setAppliedOfferIds(appliedIds);
                setError("");
            } catch (err) {
                setError("Impossible de charger les offres disponibles.");
            } finally {
                setLoading(false);
            }
        };
        fetchData();
    }, []);

    const filteredJobs = jobs.filter(j =>
        j.titre.toLowerCase().includes(search.toLowerCase()) ||
        (j.entreprise || "").toLowerCase().includes(search.toLowerCase())
    );

    return (
        <div className="fade-in px-2" style={{ paddingBottom: '4rem' }}>
            {/* Premium Header Section */}
            <div className="mb-5">
                <div className="d-flex align-items-center gap-3 mb-2">
                    <div style={{ width: 42, height: 42, borderRadius: 12, background: 'linear-gradient(135deg, #137fec, #0b5ed7)', color: '#fff', display: 'flex', alignItems: 'center', justifyContent: 'center', boxShadow: '0 8px 20px rgba(19,127,236,0.2)' }}>
                        <i className="bi bi-compass-fill" style={{ fontSize: '1.2rem' }}></i>
                    </div>
                    <h3 style={{ fontWeight: 800, color: "#0f172a", margin: 0, letterSpacing: '-0.02em' }}>Explorer les opportunités</h3>
                </div>
                <p style={{ color: "#64748b", fontSize: "1rem", fontWeight: 500, margin: 0 }}>
                    Découvrez les postes qui correspondent le mieux à vos compétences IA.
                </p>
            </div>

            {/* Premium Search Box */}
            <div className="mb-4" style={{ position: 'relative' }}>
                <div style={{
                    background: "#fff", padding: ".75rem 1.5rem", borderRadius: 20,
                    boxShadow: '0 10px 40px rgba(0,0,0,0.04)', border: "1px solid #f1f5f9",
                    display: "flex", alignItems: "center", gap: "15px", transition: 'all 0.3s ease'
                }} className="search-container focus-within-shadow">
                    <i className="bi bi-search" style={{ color: "#137fec", fontSize: '1.1rem' }}></i>
                    <input
                        type="text"
                        placeholder="Rechercher par poste, entreprise ou technologie..."
                        value={search}
                        onChange={(e) => setSearch(e.target.value)}
                        style={{ border: "none", outline: "none", flex: 1, padding: ".6rem 0", fontSize: "1rem", fontWeight: 500, color: '#0f172a' }}
                    />
                    {search && (
                        <button onClick={() => setSearch("")} style={{ border: "none", background: "none", cursor: "pointer", color: "#94a3b8" }}>
                            <i className="bi bi-x-circle-fill"></i>
                        </button>
                    )}
                    <div className="d-none d-md-block px-3 py-1" style={{ borderLeft: '1px solid #f1f5f9', color: '#94a3b8', fontSize: '0.85rem' }}>
                        {filteredJobs.length} résultats
                    </div>
                </div>
            </div>

            {/* Applied count banner - More subtle & professional */}
            {appliedOfferIds.size > 0 && (
                <div className="mb-4 d-inline-flex" style={{ background: "rgba(16,185,129,0.08)", borderRadius: 12, padding: "0.75rem 1.25rem", color: "#059669", fontWeight: 700, fontSize: "0.85rem", border: '1px solid rgba(16,185,129,0.1)' }}>
                    <i className="bi bi-bookmark-check-fill me-2"></i>
                    Suivi : Vous avez déjà postulé à {appliedOfferIds.size} offres.
                    <Link to="/candidate/applications" className="ms-3 text-decoration-none" style={{ color: "#059669", textDecoration: 'underline', textUnderlineOffset: '3px' }}>Suivi mes candidatures</Link>
                </div>
            )}

            {error && <div className="alert alert-danger border-0 shadow-sm" style={{ borderRadius: 16 }}>{error}</div>}

            {loading ? (
                <div style={{ display: "flex", alignItems: "center", justifyContent: "center", height: "40vh" }}>
                    <div className="spinner-grow text-primary" role="status" style={{ width: '3rem', height: '3rem' }}></div>
                </div>
            ) : filteredJobs.length === 0 ? (
                <div className="text-center py-5 glass-card mt-4" style={{ borderRadius: 24, border: '1px solid #f1f5f9' }}>
                    <div style={{ width: 80, height: 80, background: '#f8fafc', borderRadius: '50%', display: 'inline-flex', alignItems: 'center', justifyContent: "center", marginBottom: '1.5rem', margin: '0 auto' }}>
                        <i className="bi bi-search text-muted" style={{ fontSize: '2rem', opacity: 0.3 }}></i>
                    </div>
                    <h5 style={{ fontWeight: 800, color: '#0f172a' }}>Aucun résultat trouvé</h5>
                    <p className="text-muted mx-auto" style={{ maxWidth: '300px' }}>Essayez d'ajuster vos critères de recherche pour trouver l'offre idéale.</p>
                </div>
            ) : (
                <div className="row g-4 mt-2">
                    {filteredJobs.map((job) => {
                        const hasApplied = appliedOfferIds.has(String(job.id));
                        const expiry = getExpiryInfo(job.date_expiration);
                        
                        return (
                            <div key={job.id} className="col-12">
                                <div className="job-card-hover" style={{
                                    background: "#fff",
                                    border: `1px solid ${hasApplied ? "#10b98130" : "#f1f5f9"}`,
                                    borderRadius: 24,
                                    padding: "2rem",
                                    display: "flex",
                                    flexWrap: "wrap",
                                    justifyContent: "space-between",
                                    alignItems: "center",
                                    transition: "all 0.3s cubic-bezier(0.4, 0, 0.2, 1)",
                                    boxShadow: hasApplied ? 'none' : '0 10px 40px rgba(0,0,0,0.02)',
                                    position: 'relative'
                                }}>
                                    {hasApplied && (
                                        <div style={{ position: 'absolute', top: 0, left: 0, width: 6, height: '100%', background: '#10b981', borderRadius: '24px 0 0 24px' }}></div>
                                    )}
                                    
                                    <div className="d-flex gap-4 align-items-center flex-wrap flex-grow-1">
                                        {/* Icon / Logo Placeholder */}
                                        <div style={{
                                            width: 64, height: 64,
                                            background: hasApplied ? "rgba(16,185,129,0.06)" : "#eef2ff",
                                            borderRadius: 18, display: "flex", alignItems: "center", justifyContent: "center",
                                            fontSize: '1.5rem', color: hasApplied ? "#10b981" : "#137fec",
                                            boxShadow: hasApplied ? 'none' : '0 8px 16px rgba(19,127,236,0.08)'
                                        }}>
                                            <i className={`bi ${hasApplied ? "bi-check-circle-fill" : "bi-briefcase-fill"}`}></i>
                                        </div>
                                        
                                        <div style={{ minWidth: '250px' }}>
                                            <div className="d-flex align-items-center gap-2 mb-2 flex-wrap">
                                                <h5 style={{ margin: 0, fontWeight: 800, color: "#0f172a", letterSpacing: '-0.01em' }}>{job.titre}</h5>
                                                {hasApplied && (
                                                    <span style={{ background: "#ecfdf5", color: "#059669", padding: "4px 12px", borderRadius: 10, fontSize: "0.75rem", fontWeight: 800 }}>
                                                        Candidature active
                                                    </span>
                                                )}
                                                {expiry && (
                                                    <span style={{ background: expiry.bg, color: expiry.color, padding: "4px 12px", borderRadius: 10, fontSize: "0.75rem", fontWeight: 800 }}>
                                                        <i className={`bi ${expiry.icon} me-1`}></i>{expiry.label}
                                                    </span>
                                                )}
                                            </div>
                                            
                                            <div className="d-flex flex-wrap gap-4" style={{ fontSize: "0.9rem", color: "#64748b", fontWeight: 600 }}>
                                                <span><i className="bi bi-building me-2" style={{ color: '#137fec' }}></i>{job.entreprise}</span>
                                                <span><i className="bi bi-geo-alt me-2" style={{ color: '#137fec' }}></i>{job.localisation}</span>
                                                <span className="d-none d-md-inline" style={{ color: '#10b981', fontWeight: 700 }}>
                                                    <i className="bi bi-currency-dollar me-1"></i>
                                                    {(job.salaire_min || job.salaire_max) ? `${job.salaire_min ?? "N.A"} - ${job.salaire_max ?? "N.A"} TND` : "Salaire à négocier"}
                                                </span>
                                            </div>
                                            
                                            {/* Competences */}
                                            <div className="mt-3 d-flex gap-2 flex-wrap">
                                                {job.competences.slice(0, 4).map(s => (
                                                    <span key={s} style={{ background: "#f8fafc", color: "#475569", padding: "6px 14px", borderRadius: 10, fontSize: "0.75rem", fontWeight: 800, border: '1px solid #f1f5f9' }}>{s}</span>
                                                ))}
                                                {job.competences.length > 4 && (
                                                    <span key="more" style={{ color: "#94a3b8", padding: "6px", fontSize: "0.75rem", fontWeight: 800 }}>+{job.competences.length - 4} plus</span>
                                                )}
                                            </div>
                                        </div>
                                    </div>

                                    {/* Action Button */}
                                    <div className="ms-md-auto mt-4 mt-md-0 d-flex flex-column align-items-md-end gap-2">
                                        <div className="d-md-none mb-3" style={{ color: '#10b981', fontWeight: 800, fontSize: "1.1rem" }}>
                                            <i className="bi bi-currency-dollar"></i> {(job.salaire_min || job.salaire_max) ? `${job.salaire_min ?? "N.A"} - ${job.salaire_max ?? "N.A"} TND` : "Salaire N.A"}
                                        </div>
                                        <Link to={`/candidate/apply/${job.id}`} className="text-decoration-none">
                                            <button 
                                                className="btn px-4 py-2" 
                                                style={{ 
                                                    background: hasApplied ? "#fff" : "#137fec", 
                                                    color: hasApplied ? "#059669" : "#fff", 
                                                    borderRadius: 14, 
                                                    fontWeight: 800, 
                                                    border: hasApplied ? '2px solid #ecfdf5' : 'none',
                                                    boxShadow: hasApplied ? 'none' : '0 10px 20px rgba(19,127,236,0.2)',
                                                    transition: 'all 0.2s'
                                                }}
                                            >
                                                {hasApplied ? <><i className="bi bi-eye-fill me-2"></i>Consulter</> : <><i className="bi bi-send-fill me-2"></i>Postuler</>}
                                            </button>
                                        </Link>
                                    </div>
                                </div>
                            </div>
                        );
                    })}
                </div>
            )}
        </div>
    );
}

export default Jobs;