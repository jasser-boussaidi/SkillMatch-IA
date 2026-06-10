
import { useState, useEffect } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useAuth } from "../../context/AuthContext";
import api from "../../services/Api";
import "bootstrap/dist/css/bootstrap.min.css";
import "bootstrap-icons/font/bootstrap-icons.css";

function Jobs() {
    const { user, logout } = useAuth();
    const navigate = useNavigate();
    const [jobs, setJobs] = useState([]);
    const [search, setSearch] = useState("");
    const [filterStatut, setFilterStatut] = useState("tous");
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");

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

    const normalizeJob = (job) => ({
        ...job,
        statut: normalizeStatut(job.statut),
        competences_requises: Array.isArray(job.competences_requises) ? job.competences_requises : [],
        displayDate: formatDate(job.created_at || job.date_creation),
    });

    useEffect(() => {
        const fetchJobs = async () => {
            try {
                setLoading(true);
                const response = await api.get("/offres/");
                setJobs((response.data || []).map(normalizeJob));
                setError("");
            } catch (err) {
                setError("Impossible de charger les offres.");
            } finally {
                setLoading(false);
            }
        };

        fetchJobs();
    }, []);

    const filtered = jobs
        .filter(j => filterStatut === "tous" || normalizeStatut(j.statut) === filterStatut)
        .filter(j => j.titre.toLowerCase().includes(search.toLowerCase()));

    const statutBadge = (statut) => {
        const normalized = normalizeStatut(statut);
        const styles = {
            publiee: { background: "rgba(16,185,129,.1)", color: "#10b981", border: "1px solid rgba(16,185,129,.2)" },
            brouillon: { background: "rgba(245,158,11,.1)", color: "#f59e0b", border: "1px solid rgba(245,158,11,.2)" },
            expiree: { background: "rgba(220,38,38,.08)", color: "#b91c1c", border: "1px solid rgba(220,38,38,.2)" },
            archivee: { background: "rgba(100,116,139,.1)", color: "#64748b", border: "1px solid rgba(100,116,139,.2)" },
        };
        return (
            <span style={{ ...styles[normalized], borderRadius: 20, padding: ".2rem .75rem", fontSize: ".72rem", fontWeight: 700 }}>
                {statutLabel[normalized]}
            </span>
        );
    };

    return (
        <div className="fade-in px-2" style={{ paddingBottom: '3rem' }}>
            {/* Header Section */}
            <div className="d-flex justify-content-between align-items-center mb-5 flex-wrap gap-3">
                <div>
                    <div className="d-flex align-items-center gap-3 mb-2">
                        <div style={{ width: 42, height: 42, borderRadius: 12, background: 'linear-gradient(135deg, #137fec, #0b5ed7)', color: '#fff', display: 'flex', alignItems: 'center', justifyContent: 'center', boxShadow: '0 8px 20px rgba(19,127,236,0.2)' }}>
                            <i className="bi bi-briefcase-fill" style={{ fontSize: '1.2rem' }}></i>
                        </div>
                        <h3 style={{ fontWeight: 800, color: "#0f172a", margin: 0, letterSpacing: '-0.02em' }}>Gestion des Offres</h3>
                    </div>
                    <p style={{ color: "#64748b", fontSize: "1rem", fontWeight: 500, margin: 0 }}>
                        Pilotez vos recrutements et suivez la performance de vos annonces.
                    </p>
                </div>
                <button 
                    onClick={() => navigate("/recruiter/create-job")}
                    className="btn px-4 py-2"
                    style={{ background: "#137fec", color: "#fff", borderRadius: 14, fontWeight: 800, border: 'none', boxShadow: '0 10px 25px rgba(19,127,236,0.25)', transition: 'all 0.2s' }}
                >
                    <i className="bi bi-plus-lg me-2"></i>
                    Nouvelle Offre
                </button>
            </div>

            {/* KPI Summary Row */}
            <div className="row g-4 mb-5">
                {[
                    { label: 'Total', count: jobs.length, icon: 'bi-list-ul', color: '#137fec', bg: 'rgba(19,127,236,0.06)' },
                    { label: 'Publiées', count: jobs.filter(j => j.statut === 'publiee').length, icon: 'bi-megaphone-fill', color: '#10b981', bg: 'rgba(16,185,129,0.06)' },
                    { label: 'Brouillons', count: jobs.filter(j => j.statut === 'brouillon').length, icon: 'bi-pencil-square', color: '#f59e0b', bg: 'rgba(245,158,11,0.06)' },
                    { label: 'Expirées', count: jobs.filter(j => j.statut === 'expiree').length, icon: 'bi-calendar-x-fill', color: '#ef4444', bg: 'rgba(239,68,68,0.06)' },
                    { label: 'Archivées', count: jobs.filter(j => j.statut === 'archivee').length, icon: 'bi-archive-fill', color: '#64748b', bg: 'rgba(100,116,139,0.06)' }
                ].map((kpi, idx) => (
                    <div key={idx} className="col-6 col-md-2" style={{ flex: idx === 0 ? '0 0 20%' : '1' }}>
                        <div className="p-3 shadow-sm border-0 glass-card h-100" style={{ background: '#fff', borderRadius: 20 }}>
                            <div className="d-flex flex-column flex-xl-row align-items-center gap-2 gap-xl-3 text-center text-xl-start">
                                <div style={{ width: 40, height: 40, flexShrink: 0, borderRadius: 10, background: kpi.bg, color: kpi.color, display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '1.1rem' }}>
                                    <i className={`bi ${kpi.icon}`}></i>
                                </div>
                                <div style={{ minWidth: 0 }}>
                                    <div style={{ fontWeight: 800, fontSize: '1.1rem', color: '#0f172a', lineHeight: 1 }}>{kpi.count}</div>
                                    <div style={{ color: '#64748b', fontSize: '0.65rem', fontWeight: 800, textTransform: 'uppercase', letterSpacing: '0.02em', marginTop: '4px', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{kpi.label}</div>
                                </div>
                            </div>
                        </div>
                    </div>
                ))}
            </div>

            {/* Search + Tabs Filter */}
            <div className="mb-4" style={{ background: "#fff", borderRadius: 20, padding: "1rem", boxShadow: '0 4px 20px rgba(0,0,0,0.02)', border: '1px solid #f1f5f9' }}>
                <div className="row align-items-center g-3">
                    <div className="col-xl-4">
                        <div className="d-flex align-items-center gap-2 px-3 py-2 border rounded-pill" style={{ borderColor: '#f1f5f9' }}>
                            <i className="bi bi-search" style={{ color: "#137fec" }}></i>
                            <input
                                type="text"
                                placeholder="Rechercher une annonce..."
                                value={search}
                                onChange={(e) => setSearch(e.target.value)}
                                style={{ border: "none", outline: "none", flex: 1, fontSize: "0.9rem", color: '#0f172a', fontWeight: 500, background: 'transparent' }}
                            />
                        </div>
                    </div>
                    <div className="col-xl-8">
                        <div className="d-flex gap-2 justify-content-xl-end overflow-auto pb-1">
                            {[
                                { value: "tous", label: "Toutes", icon: 'bi-grid-fill' },
                                { value: "publiee", label: "Publiées", icon: 'bi-megaphone' },
                                { value: "brouillon", label: "Brouillons", icon: 'bi-pencil' },
                                { value: "expiree", label: "Expirées", icon: 'bi-calendar-x' },
                                { value: "archivee", label: "Archivées", icon: 'bi-archive' },
                            ].map((tab) => (
                                <button 
                                    key={tab.value} 
                                    onClick={() => setFilterStatut(tab.value)}
                                    className="btn d-flex align-items-center gap-2"
                                    style={{
                                        borderRadius: 12, padding: ".5rem 1rem", fontSize: ".85rem", fontWeight: 700, transition: 'all 0.2s',
                                        background: filterStatut === tab.value ? "#137fec" : "#f8fafc",
                                        color: filterStatut === tab.value ? "#fff" : "#64748b",
                                        border: 'none',
                                        boxShadow: filterStatut === tab.value ? '0 8px 16px rgba(19,127,236,0.15)' : 'none',
                                        whiteSpace: 'nowrap'
                                    }}
                                >
                                    <i className={`bi ${tab.icon}`}></i>
                                    {tab.label}
                                </button>
                            ))}
                        </div>
                    </div>
                </div>
            </div>

            {error && <div className="alert alert-danger border-0 shadow-sm mb-4" style={{ borderRadius: 16 }}>{error}</div>}

            {/* Jobs List Section */}
            {loading ? (
                <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', height: '30vh', color: '#94a3b8' }}>
                    <div className="spinner-grow text-primary mb-3" style={{ width: '3rem', height: '3rem' }}></div>
                    <span style={{ fontWeight: 600 }}>Synchronisation des offres...</span>
                </div>
            ) : filtered.length === 0 ? (
                <div className="text-center py-5 glass-card" style={{ borderRadius: 24, border: '1px solid #f1f5f9', background: '#fff' }}>
                    <div style={{ width: 80, height: 80, background: '#f8fafc', borderRadius: '50%', display: 'inline-flex', alignItems: 'center', justifyContent: "center", marginBottom: '1.5rem', margin: '0 auto' }}>
                        <i className="bi bi-inbox text-muted" style={{ fontSize: '2rem', opacity: 0.3 }}></i>
                    </div>
                    <h5 style={{ fontWeight: 800, color: '#0f172a' }}>Aucune offre à afficher</h5>
                    <p className="text-muted mx-auto" style={{ maxWidth: '350px' }}>Créez votre première annonce pour commencer à recevoir des candidatures qualifiées par notre IA.</p>
                </div>
            ) : (
                <div className="d-flex flex-column gap-3 mt-4">
                    {filtered.map((job) => (
                        <div 
                            key={job.id} 
                            className="p-4 job-item-hover glass-card" 
                            style={{ 
                                background: "#fff", 
                                border: "1px solid #f1f5f9", 
                                borderRadius: 24, 
                                display: "flex", 
                                justifyContent: "space-between", 
                                alignItems: "center", 
                                flexWrap: "wrap", 
                                gap: "1.5rem",
                                transition: 'all 0.3s cubic-bezier(0.4, 0, 0.2, 1)',
                                boxShadow: '0 4px 15px rgba(0,0,0,0.01)'
                            }}
                        >
                            <div className="d-flex align-items-center gap-4 flex-grow-1">
                                <div style={{ width: 60, height: 60, background: 'rgba(19,127,236,0.08)', color: '#137fec', borderRadius: 16, display: "flex", alignItems: "center", justifyContent: "center", fontSize: '1.5rem', boxShadow: '0 8px 16px rgba(19,127,236,0.05)' }}>
                                    <i className="bi bi-briefcase-fill"></i>
                                </div>
                                <div style={{ flex: 1 }}>
                                    <div className="d-flex align-items-center gap-3 mb-2 flex-wrap">
                                        <h5 style={{ fontWeight: 800, color: "#0f172a", margin: 0, letterSpacing: '-0.01em' }}>{job.titre}</h5>
                                        {statutBadge(job.statut)}
                                    </div>
                                    <div className="d-flex flex-wrap gap-4" style={{ fontWeight: 600, fontSize: "0.85rem", color: "#64748b" }}>
                                        <span><i className="bi bi-calendar-event me-2" style={{ color: '#137fec' }}></i>{job.displayDate}</span>
                                        <span style={{ color: job.statut === 'expiree' ? '#ef4444' : '#64748b' }}>
                                            <i className="bi bi-calendar-x me-2"></i>Expiration : {formatDate(job.date_expiration)}
                                        </span>
                                        <span style={{ color: '#10b981', fontWeight: 800 }}>
                                            <i className="bi bi-currency-dollar me-1"></i>{job.salaire_min} - {job.salaire_max} TND
                                        </span>
                                    </div>
                                    {/* Competences Tags */}
                                    <div className="mt-3 d-flex gap-2 flex-wrap">
                                        {(job.competences_requises || []).slice(0, 5).map((c) => (
                                            <span 
                                                key={c} 
                                                style={{ background: "#f8fafc", color: "#475569", padding: "4px 12px", borderRadius: 10, fontSize: "0.72rem", fontWeight: 700, border: '1px solid #f1f5f9' }}
                                            >
                                                {c}
                                            </span>
                                        ))}
                                    </div>
                                </div>
                            </div>

                            {/* Actions Grouped */}
                            <div className="d-flex align-items-center gap-2 ms-md-auto">
                                <Link to={`/recruiter/jobs/${job.id}`} className="text-decoration-none">
                                    <button className="btn btn-primary d-flex align-items-center gap-2 px-4" style={{ borderRadius: 14, fontWeight: 800, background: '#137fec', border: 'none', boxShadow: '0 8px 20px rgba(19,127,236,0.2)' }}>
                                        <i className="bi bi-eye-fill"></i>
                                        Voir
                                    </button>
                                </Link>
                               
                            </div>
                        </div>
                    ))}
                </div>
            )}
        </div>
    );
}

export default Jobs;