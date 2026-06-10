
import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { useAuth } from "../../context/AuthContext";
import api from "../../services/Api";
import "bootstrap/dist/css/bootstrap.min.css";
import "bootstrap-icons/font/bootstrap-icons.css";

import { AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from 'recharts';

function RecruiterDashboard() {
    const { user } = useAuth();
    const [offres, setOffres] = useState([]);
    const [candidatures, setCandidatures] = useState([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");

    // Dynamic data for the activity chart derived from real candidatures
    const chartData = useMemo(() => {
        const last7Days = [...Array(7)].map((_, i) => {
            const d = new Date();
            d.setDate(d.getDate() - (6 - i));
            return d;
        });

        const daysMap = ['Dim', 'Lun', 'Mar', 'Mer', 'Jeu', 'Ven', 'Sam'];

        return last7Days.map(date => {
            const count = candidatures.filter(c => {
                const cDate = new Date(c.created_at);
                return cDate.getDate() === date.getDate() &&
                       cDate.getMonth() === date.getMonth() &&
                       cDate.getFullYear() === date.getFullYear();
            }).length;

            return {
                name: daysMap[date.getDay()],
                qty: count
            };
        });
    }, [candidatures]);

    const normalizeStatut = (statut) => {
        const value = (statut || "").toLowerCase();
        if (value === "publiee" || value === "publiée") return "publiee";
        if (value === "archivee" || value === "archivée") return "archivee";
        return "brouillon";
    };

    const formatDate = (value) => {
        if (!value) return "-";
        const date = new Date(value);
        if (Number.isNaN(date.getTime())) return value;
        return date.toLocaleDateString("fr-FR", { day: 'numeric', month: 'short' });
    };

    useEffect(() => {
        const fetchDashboardData = async () => {
            try {
                setLoading(true);
                const [offresRes, candidaturesRes] = await Promise.all([
                    api.get("/offres/"),
                    api.get("/candidatures/?page_size=500"),
                ]);
                setOffres(offresRes.data || []);
                const candidaturesData = candidaturesRes.data;
                setCandidatures(
                    Array.isArray(candidaturesData)
                        ? candidaturesData
                        : (candidaturesData?.results || [])
                );
                setError("");
            } catch (err) {
                setError("Impossible de charger les données du tableau de bord.");
            } finally {
                setLoading(false);
            }
        };
        fetchDashboardData();
    }, []);

    const stats = useMemo(() => {
        const total = offres.length;
        const publiees = offres.filter((o) => normalizeStatut(o.statut) === "publiee").length;
        const analysesTerminees = candidatures.filter(c => c.statut !== "en_attente").length;
        const analysesEnAttente = candidatures.filter(
            (c) => c.analyse_statut === "en_attente" || c.analyse_statut === "en_cours"
        ).length;
        return {
            total,
            publiees,
            candidatures: candidatures.length,
            analysesTerminees,
            analysesEnAttente,
        };
    }, [offres, candidatures]);

    const recentCandidatures = useMemo(
        () => [...candidatures].sort((a, b) => new Date(b.created_at) - new Date(a.created_at)).slice(0, 5),
        [candidatures]
    );

    if (loading) {
        return (
            <div style={{ display: "flex", alignItems: "center", justifyContent: "center", height: "70vh" }}>
                <div className="spinner-border text-primary" style={{ width: '3rem', height: '3rem' }}></div>
            </div>
        );
    }

    return (
        <div className="fade-in" style={{ paddingBottom: '2rem' }}>
            {/* Header Section - Sharp & Professional */}
            <div className="mb-4">
                <h2 style={{ fontWeight: 800, color: "#0f172a", marginBottom: "0.2rem", letterSpacing: "-0.02em" }}>
                    Tableau de bord <span style={{ color: "#137fec" }}>Recruteur</span>
                </h2>
                <p style={{ color: "#475569", fontSize: "1rem", fontWeight: 500, margin: 0 }}>
                    Analyse en temps réel de votre activité de recrutement.
                </p>
            </div>

            {error && <div className="alert alert-danger shadow-sm border-0">{error}</div>}

            {stats.analysesEnAttente > 0 && (
                <div className="alert alert-warning shadow-sm border-0 mb-4" style={{ borderRadius: 12 }}>
                    <i className="bi bi-hourglass-split me-2"></i>
                    <strong>{stats.analysesEnAttente}</strong> analyse(s) en cours ou en attente.
                    Assurez-vous que le worker IA est lancé : <code>python manage.py qcluster</code>
                </div>
            )}

            {/* Quick Actions Section - More Visible */}
            <div className="mb-5">
                <h6 style={{ fontWeight: 800, color: "#64748b", textTransform: 'uppercase', letterSpacing: '0.1em', marginBottom: "1.2rem", fontSize: '0.8rem' }}>
                    Actions Prioritires
                </h6>
                <div className="row g-3">
                    {[
                        { label: "Mes Offres", path: "/recruiter/jobs", icon: "bi-plus-circle-fill", color: "#137fec", bg: "#eef2ff" },
                        { label: "Analyse Comparatif", path: "/recruiter/comparative", icon: "bi-grid-3x3-gap-fill", color: "#4f46e5", bg: "#f5f3ff" },
                        { label: "Liste des Candidats", path: "/recruiter/applications", icon: "bi-person-lines-fill", color: "#059669", bg: "#ecfdf5" },
                        { label: "Historique Notifications", path: "/recruiter/notifications", icon: "bi-bell-fill", color: "#4f46e5", bg: "#ecfdf5" },

                    ].map((action) => (
                        <div className="col-12 col-md-4" key={action.label}>
                            <Link to={action.path} className="text-decoration-none">
                                <div className="glass-card hover-premium p-3 d-flex align-items-center gap-3" style={{ borderRadius: '12px', border: `1px solid ${action.color}20`, background: action.bg }}>
                                    <div style={{ width: 44, height: 44, borderRadius: 10, background: action.color, color: 'white', display: "flex", alignItems: "center", justifyContent: "center", fontSize: '1.3rem' }}>
                                        <i className={`bi ${action.icon}`}></i>
                                    </div>
                                    <span style={{ fontWeight: 700, color: action.color, fontSize: '0.95rem' }}>{action.label}</span>
                                    <i className="bi bi-chevron-right ms-auto" style={{ color: action.color, opacity: 0.6 }}></i>
                                </div>
                            </Link>
                        </div>
                    ))}
                </div>
            </div>

            {/* KPI Grid - Vivid Icons & Labels */}
            <div className="row g-4 mb-4">
                {[
                    { label: "Offres Actives", value: stats.publiees, icon: "bi-layers-fill", color: "#137fec" },
                    { label: "Total Candidats", value: stats.candidatures, icon: "bi-people-fill", color: "#8b5cf6" },
                    { label: "Analyses Terminées", value: stats.analysesTerminees, icon: "bi-cpu-fill", color: "#10b981" },
                    { label: "Total Offres", value: stats.total, icon: "bi-archive-fill", color: "#64748b" },
                ].map((card) => (
                    <div className="col-12 col-md-6 col-xl-3" key={card.label}>
                        <div className="glass-card p-4" style={{ borderRadius: '16px', background: '#fff', borderBottom: `4px solid ${card.color}`, boxShadow: '0 10px 25px -5px rgba(0,0,0,0.05)' }}>
                            <p style={{ margin: 0, fontSize: "0.8rem", fontWeight: 700, color: "#64748b", textTransform: 'uppercase', letterSpacing: '0.05em' }}>{card.label}</p>
                            <div className="d-flex justify-content-between align-items-center mt-2">
                                <h3 style={{ margin: 0, color: "#0f172a", fontWeight: 800, fontSize: '2rem' }}>{card.value}</h3>
                                <div style={{ width: 44, height: 44, borderRadius: 12, background: `${card.color}10`, color: card.color, display: "flex", alignItems: "center", justifyContent: "center", fontSize: '1.4rem' }}>
                                    <i className={`bi ${card.icon}`}></i>
                                </div>
                            </div>
                        </div>
                    </div>
                ))}
            </div>

            <div className="row g-4">
                {/* Activity Chart Area - Intense Blue colors */}
                <div className="col-12 col-xl-8">
                    <div className="glass-card p-4 h-100" style={{ borderRadius: '20px', background: '#fff', boxShadow: '0 10px 30px rgba(0,0,0,0.04)' }}>
                        <div className="d-flex justify-content-between align-items-center mb-4">
                            <h6 style={{ fontWeight: 800, color: "#0f172a", margin: 0, fontSize: '1rem' }}>Flux des Candidatures</h6>
                            <span className="badge" style={{ background: '#e0f2fe', color: '#0369a1', fontWeight: 700 }}>Semaine en cours</span>
                        </div>
                        <div style={{ width: '100%', height: 320 }}>
                            <ResponsiveContainer width="100%" height="100%">
                                <AreaChart data={chartData}>
                                    <defs>
                                        <linearGradient id="chartBlue" x1="0" y1="0" x2="0" y2="1">
                                            <stop offset="5%" stopColor="#137fec" stopOpacity={0.3}/>
                                            <stop offset="95%" stopColor="#137fec" stopOpacity={0.01}/>
                                        </linearGradient>
                                    </defs>
                                    <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />
                                    <XAxis dataKey="name" axisLine={false} tickLine={false} tick={{fill: '#64748b', fontSize: 12, fontWeight: 700}} dy={10} />
                                    <YAxis axisLine={false} tickLine={false} tick={{fill: '#64748b', fontSize: 12, fontWeight: 700}} />
                                    <Tooltip 
                                        contentStyle={{ borderRadius: 12, border: 'none', boxShadow: '0 20px 25px -5px rgba(0,0,0,0.1)', background: '#1e293b', color: '#fff' }}
                                        itemStyle={{ color: '#38bdf8', fontWeight: 800 }}
                                        labelStyle={{ color: '#fff', marginBottom: 4 }}
                                        cursor={{ stroke: '#137fec', strokeWidth: 2 }}
                                    />
                                    <Area type="monotone" dataKey="qty" stroke="#137fec" strokeWidth={4} fillOpacity={1} fill="url(#chartBlue)" dot={{ r: 6, fill: '#137fec', strokeWidth: 3, stroke: '#fff' }} activeDot={{ r: 8, strokeWidth: 0 }} />
                                </AreaChart>
                            </ResponsiveContainer>
                        </div>
                    </div>
                </div>

                {/* Quick Actions / Recent Side */}
                <div className="col-12 col-xl-4">
                    <div className="glass-card p-4 h-100" style={{ borderRadius: 'var(--radius-lg)' }}>
                        <div className="d-flex justify-content-between align-items-center mb-4">
                            <h5 style={{ fontWeight: 700, color: "var(--slate-900)", margin: 0 }}>Candidats Récents</h5>
                            <Link to="/recruiter/applications" style={{ fontSize: "0.85rem", fontWeight: 600, color: "var(--primary)", textDecoration: 'none' }}>Explorer</Link>
                        </div>
                        <div className="d-flex flex-column gap-3">
                            {recentCandidatures.length === 0 ? (
                                <p className="text-center py-4 text-muted small">Aucune candidature</p>
                            ) : (
                                recentCandidatures.map((c) => (
                                    <div key={c.id} className="d-flex align-items-center justify-content-between p-2 hover-premium" style={{ borderRadius: 12 }}>
                                        <div className="d-flex align-items-center gap-3">
                                            <div style={{ width: 38, height: 38, borderRadius: '50%', background: 'var(--primary-light)', color: 'var(--primary)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontWeight: 700, fontSize: '0.8rem' }}>
                                                {c.candidat_nom?.[0] || 'C'}
                                            </div>
                                            <div style={{ minWidth: 0 }}>
                                                <div style={{ fontWeight: 700, fontSize: "0.9rem", color: "var(--slate-900)", whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{c.candidat_nom}</div>
                                                <div style={{ fontSize: "0.75rem", color: "var(--slate-400)" }}>Score IA: <span style={{ fontWeight: 700, color: 'var(--primary)' }}>{c.score_ia != null ? `${Math.round(c.score_ia)}%` : '--'}</span></div>
                                            </div>
                                        </div>
                                        <Link to={`/recruiter/candidates/${c.id}`} className="btn btn-sm btn-light" style={{ borderRadius: 8, fontSize: '0.7rem', fontWeight: 700 }}>Profil</Link>
                                    </div>
                                ))
                            )}
                        </div>
                    </div>
                </div>
            </div>
        </div>
    );
}

export default RecruiterDashboard;