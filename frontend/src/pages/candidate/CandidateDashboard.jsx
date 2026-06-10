import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { useAuth } from "../../context/AuthContext";
import api from "../../services/Api";
import "bootstrap/dist/css/bootstrap.min.css";
import "bootstrap-icons/font/bootstrap-icons.css";

import { PieChart, Pie, Cell, ResponsiveContainer, Tooltip as RechartsTooltip } from 'recharts';

function CandidateDashboard() {
    const { user } = useAuth();

    const [offres, setOffres] = useState([]);
    const [candidatures, setCandidatures] = useState([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");

    const formatDate = (value) => {
        if (!value) return "-";
        const date = new Date(value);
        if (Number.isNaN(date.getTime())) return value;
        return date.toLocaleDateString("fr-FR", { day: 'numeric', month: 'short' });
    };

    useEffect(() => {
        const fetchData = async () => {
            try {
                setLoading(true);
                const [offresRes, candidaturesRes] = await Promise.all([
                    api.get("/offres/public/"),
                    api.get("/candidatures/me/"),
                ]);
                setOffres(offresRes.data || []);
                setCandidatures(candidaturesRes.data || []);
                setError("");
            } catch (err) {
                setError("Impossible de charger le tableau de bord candidat.");
            } finally {
                setLoading(false);
            }
        };
        fetchData();
    }, []);

    const stats = useMemo(() => {
        const totalCandidatures = candidatures.length;
        const enAttente = candidatures.filter((c) => c.statut === "en_attente" || c.statut === "en_analyse" || c.statut === "preselectionnee").length;
        const acceptees = candidatures.filter((c) => c.statut === "acceptee").length;
        const refusees = candidatures.filter((c) => c.statut === "refusee").length;

        return {
            offresDisponibles: offres.length,
            totalCandidatures,
            enAttente,
            acceptees,
            refusees,
            chartData: [
                { name: 'Acceptées', value: acceptees, color: '#10b981' },
                { name: 'En attente', value: enAttente, color: '#f59e0b' },
                { name: 'Refusées', value: refusees, color: '#ef4444' },
            ].filter(d => d.value > 0)
        };
    }, [offres, candidatures]);

    const recentJobs = useMemo(
        () => [...offres].sort((a, b) => new Date(b.created_at) - new Date(a.created_at)).slice(0, 5),
        [offres]
    );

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
            <div className="d-flex flex-column flex-md-row justify-content-between align-items-md-end mb-4 gap-3">
                <div>
                    <h2 style={{ fontWeight: 800, color: "#0f172a", marginBottom: "0.2rem", letterSpacing: "-0.02em" }}>
                        Tableau de bord <span style={{ color: "#137fec" }}>Candidat</span>
                    </h2>
                    <p style={{ color: "#475569", fontSize: "1rem", fontWeight: 500, margin: 0 }}>
                        Bienvenue, {user?.first_name}. Suivez vos opportunités et votre progression.
                    </p>
                </div>
                <div className="d-flex flex-wrap gap-2">
                    <Link to="/candidate/jobs" className="btn btn-primary shadow-sm" style={{ borderRadius: '10px', fontWeight: 700, padding: "0.6rem 1.2rem" }}>
                        <i className="bi bi-search me-2"></i>Explorer offres
                    </Link>
                    <Link to="/candidate/applications" className="btn btn-outline-primary shadow-sm bg-white" style={{ borderRadius: '10px', fontWeight: 700, padding: "0.6rem 1.2rem", border: "1px solid #137fec" }}>
                        <i className="bi bi-journal-text me-2"></i>Suivi candidatures
                    </Link>
                </div>
            </div>

            {error && <div className="alert alert-danger shadow-sm border-0">{error}</div>}

            <div className="row g-4 mb-4">
                {[
                    { label: "Offres", value: stats.offresDisponibles, icon: "bi-search", color: "#137fec", bg: "#eef2ff" },
                    { label: "Candidatures", value: stats.totalCandidatures, icon: "bi-send-fill", color: "#8b5cf6", bg: "#f5f3ff" },
                    { label: "En attente", value: stats.enAttente, icon: "bi-hourglass-split", color: "#f59e0b", bg: "#fffbeb" },
                    { label: "Acceptées", value: stats.acceptees, icon: "bi-check-circle-fill", color: "#10b981", bg: "#ecfdf5" },
                ].map((card) => (
                    <div className="col-12 col-md-6 col-xl-3" key={card.label}>
                        <div className="glass-card hover-premium p-4" style={{ borderRadius: '16px', background: '#fff', borderBottom: `4px solid ${card.color}`, boxShadow: '0 10px 25px -5px rgba(0,0,0,0.05)' }}>
                            <div className="d-flex justify-content-between align-items-center">
                                <div>
                                    <p style={{ margin: 0, fontSize: "0.8rem", fontWeight: 700, color: "#64748b", textTransform: 'uppercase' }}>{card.label}</p>
                                    <h3 style={{ margin: "0.3rem 0 0 0", color: "#0f172a", fontWeight: 800, fontSize: '1.8rem' }}>{card.value}</h3>
                                </div>
                                <div style={{ width: 48, height: 48, borderRadius: 12, background: card.bg, color: card.color, display: "flex", alignItems: "center", justifyContent: "center", fontSize: '1.4rem' }}>
                                    <i className={`bi ${card.icon}`}></i>
                                </div>
                            </div>
                        </div>
                    </div>
                ))}
            </div>

            <div className="row g-4">
                <div className="col-12 col-xl-8">
                    <div className="glass-card p-4" style={{ borderRadius: '20px', background: '#fff', boxShadow: '0 10px 30px rgba(0,0,0,0.04)' }}>
                        <div className="d-flex justify-content-between align-items-center mb-4">
                            <h5 style={{ fontWeight: 800, color: "#0f172a", margin: 0 }}>Dernières opportunités</h5>
                            <Link to="/candidate/jobs" style={{ fontSize: "0.9rem", fontWeight: 700, color: "#137fec", textDecoration: 'none' }}>Explorer tout <i className="bi bi-arrow-right ms-1"></i></Link>
                        </div>
                        <div className="d-flex flex-column gap-3">
                            {recentJobs.length === 0 ? (
                                <div className="text-center py-5">
                                    <i className="bi bi-briefcase text-muted" style={{ fontSize: '2rem', opacity: 0.3 }}></i>
                                    <p className="mt-2 text-muted small">Aucune offre disponible pour le moment</p>
                                </div>
                            ) : (
                                recentJobs.map((job) => (
                                    <div key={job.id} className="p-3 hover-premium glass-card" style={{ borderRadius: 16, border: '1px solid #f1f5f9', background: '#fff', transition: 'all 0.3s ease' }}>
                                        <div className="row align-items-center">
                                            <div className="col-md-8">
                                                <div className="d-flex align-items-center gap-3 mb-2">
                                                    <div style={{ width: 40, height: 40, borderRadius: 10, background: '#eef2ff', color: '#137fec', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                                                        <i className="bi bi-briefcase-fill"></i>
                                                    </div>
                                                    <div>
                                                        <div style={{ fontWeight: 800, color: "#0f172a", fontSize: "1.05rem", lineHeight: 1.2 }}>{job.titre}</div>
                                                       
                                                    </div>
                                                </div>
                                                <div className="d-flex gap-3 mt-1" style={{ fontSize: "0.85rem", color: "#64748b" }}>
                                                    <span><i className="bi bi-building me-1" style={{ color: '#137fec' }}></i> {job.recruteur_nom || "Entreprise Partenaire"}</span>
                                                    <span><i className="bi bi-calendar3 me-1"></i> {formatDate(job.created_at)}</span>
                                                </div>
                                            </div>
                                            <div className="col-md-4 text-md-end mt-3 mt-md-0">
                                                <Link to={`/candidate/apply/${job.id}`} className="btn btn-primary px-4 py-2" style={{ borderRadius: 12, fontWeight: 800, background: '#137fec', border: 'none', boxShadow: '0 4px 15px rgba(19,127,236,0.25)' }}>
                                                    Postuler <i className="bi bi-chevron-right ms-1"></i>
                                                </Link>
                                            </div>
                                        </div>
                                    </div>
                                ))
                            )}
                        </div>
                    </div>
                </div>

                <div className="col-12 col-xl-4">
                    <div className="glass-card p-4 h-100" style={{ borderRadius: '20px', background: '#fff', boxShadow: '0 10px 30px rgba(0,0,0,0.04)' }}>
                        <h5 style={{ fontWeight: 800, color: "#0f172a", marginBottom: '1.5rem' }}>État des candidatures</h5>
                        {stats.totalCandidatures > 0 ? (
                            <div>
                                <div style={{ width: '100%', height: 250 }}>
                                    <ResponsiveContainer width="100%" height="100%">
                                        <PieChart>
                                            <Pie
                                                data={stats.chartData}
                                                innerRadius={60}
                                                outerRadius={90}
                                                paddingAngle={8}
                                                dataKey="value"
                                            >
                                                {stats.chartData.map((entry, index) => (
                                                    <Cell key={`cell-${index}`} fill={entry.color} strokeWidth={0} />
                                                ))}
                                            </Pie>
                                            <RechartsTooltip 
                                                contentStyle={{ borderRadius: 12, border: 'none', boxShadow: '0 10px 15px -3px rgba(0,0,0,0.1)', background: '#1e293b', color: '#fff' }}
                                                itemStyle={{ fontWeight: 700, color: '#fff' }}
                                            />
                                        </PieChart>
                                    </ResponsiveContainer>
                                </div>
                                <div className="mt-2 d-flex flex-column gap-2">
                                    {stats.chartData.map(d => (
                                        <div key={d.name} className="p-2 d-flex align-items-center justify-content-between" style={{ borderRadius: 10, background: '#f8fafc' }}>
                                            <span style={{ color: "#334155", fontWeight: 700, fontSize: '0.9rem' }}><i className="bi bi-circle-fill me-2" style={{ color: d.color, fontSize: '0.65rem' }}></i> {d.name}</span>
                                            <span style={{ fontWeight: 800, color: '#0f172a' }}>{d.value}</span>
                                        </div>
                                    ))}
                                </div>
                            </div>
                        ) : (
                            <div className="text-center py-5 text-muted small">Aucune donnée à afficher</div>
                        )}
                    </div>
                </div>
            </div>
        </div>
    );
}

export default CandidateDashboard;