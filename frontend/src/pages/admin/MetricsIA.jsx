import React, { useState, useEffect } from "react";
import {
  LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer,
  BarChart, Bar, AreaChart, Area, Cell
} from "recharts";
import api from "../../services/Api";

const MetricsIA = () => {
    const [stats, setStats] = useState({
        total_analyses: 0,
        total_reussies: 0,
        total_echecs: 0,
        taux_reussite: 0,
        taux_incoherences: 0,
        temps_moyen_analyse: 0,
        score_matching_moyen: 0,
        score_credibilite_moyen: 0,
        score_distribution: [],
        top_competences: [],
        performance_data: [],
        alertes: []
    });
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        const fetchMetrics = async () => {
            try {
                setLoading(true);
                const response = await api.get("/metrics/ia/");
                setStats(response.data);
            } catch (err) {
                console.error("Erreur métriques:", err);
            } finally {
                setLoading(false);
            }
        };
        fetchMetrics();
    }, []);

    // Calcul des tendances (comparaison avec le point précédent)
    const getTrend = (key) => {
        const data = stats.performance_data;
        if (!data || data.length < 2) return null;
        const current = data[data.length - 1][key] || 0;
        const previous = data[data.length - 2][key] || 0;
        if (previous === 0) return { val: 0, up: true };
        const diff = current - previous;
        const pct = Math.round((diff / previous) * 100);
        return { val: Math.abs(pct), up: diff >= 0 };
    };

    const scoreTrend = getTrend('avgScore');
    const volTrend = getTrend('analyses');

    const KPI_CARDS = [
        { 
            title: "Taux de Réussite IA", 
            value: stats.taux_reussite, 
            unit: "%", 
            icon: "bi-check-circle-fill", 
            color: "#10b981", 
            sub: `${stats.total_reussies} analyses réussies`,
            trend: null // Taux global
        },
        { 
            title: "Score de Matching", 
            value: stats.score_matching_moyen, 
            unit: "%", 
            icon: "bi-graph-up-arrow", 
            color: "#6366f1", 
            sub: "Moyenne globale",
            trend: scoreTrend
        },
        { 
            title: "Volume d'activité", 
            value: stats.total_analyses, 
            unit: "", 
            icon: "bi-bar-chart-line", 
            color: "#06b6d4", 
            sub: "Total analyses",
            trend: volTrend
        },
        { 
            title: "Temps d'Analyse", 
            value: stats.temps_moyen_analyse, 
            unit: "s", 
            icon: "bi-lightning-charge", 
            color: "#f59e0b", 
            sub: "Performance par CV",
            trend: null
        }
    ];

    if (loading) {
        return (
            <div className="d-flex justify-content-center align-items-center" style={{ height: "60vh" }}>
                <div className="spinner-border text-primary" role="status"></div>
            </div>
        );
    }

    return (
        <div style={{ padding: "0.5rem 0", background: "#f8fafc", minHeight: "100vh" }}>
            {/* Header */}
            <div className="mb-5 d-flex justify-content-between align-items-center">
                <div>
                    <h2 style={{ fontWeight: 800, color: "#0f172a", fontSize: "2rem", letterSpacing: "-0.04em" }}>
                        Tableau de bord IA
                    </h2>
                    <p style={{ color: "#64748b", margin: 0, fontSize: "1.05rem" }}>Supervision en temps réel des algorithmes d'analyse et de scoring.</p>
                </div>
                <div className="bg-white p-2 px-3 rounded-pill shadow-sm border" style={{ fontSize: "0.85rem", fontWeight: 700, color: "#475569" }}>
                    <span className="text-primary mr-2">●</span> Live Monitoring
                </div>
            </div>

            {/* Alertes Critique */}
            {stats.alertes && stats.alertes.length > 0 && (
                <div className="mb-5">
                    {stats.alertes.map((alerte, idx) => (
                        <div key={idx} className="alert border-0 shadow-sm d-flex align-items-center p-3 mb-3" style={{ borderRadius: "16px", background: "#fff", borderLeft: "6px solid #ef4444" }}>
                            <div className="bg-danger-subtle p-2 rounded-circle me-3">
                                <i className="bi bi-exclamation-octagon text-danger"></i>
                            </div>
                            <div>
                                <div style={{ fontWeight: 800, fontSize: "0.9rem", color: "#991b1b" }}>Alerte de Performance</div>
                                <div style={{ fontSize: "0.85rem", color: "#b91c1c" }}>{alerte.message}</div>
                            </div>
                        </div>
                    ))}
                </div>
            )}

            {/* KPI Section */}
            <div className="row g-4 mb-5">
                {KPI_CARDS.map((kpi, i) => (
                    <div key={i} className="col-md-3">
                        <div className="card border-0 shadow-sm p-4 h-100" style={{ borderRadius: "24px", background: "#fff", transition: "transform 0.2s" }}>
                            <div className="d-flex justify-content-between align-items-start mb-3">
                                <div style={{ width: "42px", height: "42px", background: `${kpi.color}15`, borderRadius: "12px", display: "flex", alignItems: "center", justifyContent: "center" }}>
                                    <i className={`bi ${kpi.icon}`} style={{ color: kpi.color, fontSize: "1.2rem" }}></i>
                                </div>
                                {kpi.trend && (
                                    <div style={{ 
                                        padding: "4px 8px", 
                                        borderRadius: "8px", 
                                        fontSize: "0.75rem", 
                                        fontWeight: 700,
                                        background: kpi.trend.up ? "#dcfce7" : "#fee2e2",
                                        color: kpi.trend.up ? "#166534" : "#991b1b",
                                        display: "flex",
                                        alignItems: "center",
                                        gap: "2px"
                                    }}>
                                        <i className={`bi ${kpi.trend.up ? 'bi-arrow-up-short' : 'bi-arrow-down-short'}`}></i>
                                        {kpi.trend.val}%
                                    </div>
                                )}
                            </div>
                            <div style={{ fontSize: "0.85rem", fontWeight: 700, color: "#94a3b8", textTransform: "uppercase", letterSpacing: "0.05em" }}>{kpi.title}</div>
                            <div className="d-flex align-items-baseline gap-1 my-1">
                                <span style={{ fontSize: "2.2rem", fontWeight: 900, color: "#0f172a" }}>{kpi.value}</span>
                                <span style={{ fontSize: "1rem", fontWeight: 700, color: "#94a3b8" }}>{kpi.unit}</span>
                            </div>
                            <div style={{ fontSize: "0.8rem", color: "#64748b", fontWeight: 500 }}>{kpi.sub}</div>
                        </div>
                    </div>
                ))}
            </div>

            {/* Main Charts */}
            <div className="row g-4">
                {/* Real-time Events Over Time */}
                <div className="col-lg-8">
                    <div className="card border-0 shadow-sm p-4" style={{ borderRadius: "24px", height: "100%" }}>
                        <div className="d-flex justify-content-between align-items-center mb-4">
                            <h6 style={{ fontWeight: 800, color: "#0f172a", margin: 0 }}>Volume d'Analyses IA (30 jours)</h6>
                        </div>
                        <div style={{ height: "300px" }}>
                            <ResponsiveContainer width="100%" height="100%">
                                <AreaChart data={stats.performance_data}>
                                    <defs>
                                        <linearGradient id="colorAnalyses" x1="0" y1="0" x2="0" y2="1">
                                            <stop offset="5%" stopColor="#6366f1" stopOpacity={0.1}/>
                                            <stop offset="95%" stopColor="#6366f1" stopOpacity={0}/>
                                        </linearGradient>
                                    </defs>
                                    <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />
                                    <XAxis 
                                        dataKey="date" 
                                        axisLine={false} 
                                        tickLine={false} 
                                        tick={{fill: '#94a3b8', fontSize: 11}} 
                                        dy={10} 
                                        padding={{ left: 30, right: 30 }}
                                    />
                                    <YAxis axisLine={false} tickLine={false} tick={{fill: '#94a3b8', fontSize: 11}} />
                                    <Tooltip 
                                        contentStyle={{ borderRadius: "12px", border: "none", boxShadow: "0 10px 15px -3px rgba(0,0,0,0.1)" }}
                                    />
                                    <Area 
                                        type="monotone" 
                                        dataKey="analyses" 
                                        stroke="#6366f1" 
                                        strokeWidth={3} 
                                        fillOpacity={1} 
                                        fill="url(#colorAnalyses)" 
                                        dot={{ r: 5, fill: "#6366f1", strokeWidth: 2, stroke: "#fff" }}
                                        activeDot={{ r: 8, strokeWidth: 0 }}
                                    />
                                </AreaChart>
                            </ResponsiveContainer>
                        </div>
                    </div>
                </div>

                {/* Score Distribution (Vertical Bars) */}
                <div className="col-lg-4">
                    <div className="card border-0 shadow-sm p-4" style={{ borderRadius: "24px", height: "100%" }}>
                        <h6 style={{ fontWeight: 800, color: "#0f172a", marginBottom: "1.5rem" }}>Répartition de la Qualité</h6>
                        <div style={{ height: "300px" }}>
                            <ResponsiveContainer width="100%" height="100%">
                                <BarChart data={stats.score_distribution} margin={{ top: 20 }}>
                                    <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />
                                    <XAxis dataKey="category" axisLine={false} tickLine={false} tick={{fill: '#94a3b8', fontSize: 10}} />
                                    <Tooltip cursor={{fill: '#f8fafc'}} />
                                    <Bar dataKey="value" radius={[10, 10, 0, 0]}>
                                        {stats.score_distribution.map((entry, index) => (
                                            <Cell key={`cell-${index}`} fill={index === 0 ? '#10b981' : index === 1 ? '#6366f1' : '#f43f5e'} />
                                        ))}
                                    </Bar>
                                </BarChart>
                            </ResponsiveContainer>
                        </div>
                    </div>
                </div>

                {/* Top Competences (Horizontal Bar Chart) */}
                <div className="col-lg-6">
                    <div className="card border-0 shadow-sm p-4" style={{ borderRadius: "24px" }}>
                        <h6 style={{ fontWeight: 800, color: "#0f172a", marginBottom: "1.5rem" }}>Compétences les plus détectées</h6>
                        <div style={{ height: "300px" }}>
                            <ResponsiveContainer width="100%" height="100%">
                                <BarChart layout="vertical" data={stats.top_competences} margin={{ left: 40 }}>
                                    <CartesianGrid strokeDasharray="3 3" horizontal={false} stroke="#f1f5f9" />
                                    <XAxis type="number" hide />
                                    <YAxis dataKey="name" type="category" axisLine={false} tickLine={false} tick={{fill: '#475569', fontSize: 12, fontWeight: 600}} />
                                    <Tooltip cursor={{fill: '#f8fafc'}} />
                                    <Bar dataKey="count" fill="#6366f1" radius={[0, 10, 10, 0]} barSize={20} />
                                </BarChart>
                            </ResponsiveContainer>
                        </div>
                    </div>
                </div>

                {/* Avg Score Trend */}
                <div className="col-lg-6">
                    <div className="card border-0 shadow-sm p-4" style={{ borderRadius: "24px", background: "linear-gradient(135deg, #0f172a 0%, #1e293b 100%)" }}>
                        <h6 style={{ fontWeight: 800, color: "#fff", marginBottom: "1.5rem" }}>Évolution du Score Moyen</h6>
                        <div style={{ height: "300px" }}>
                            <ResponsiveContainer width="100%" height="100%">
                                <LineChart data={stats.performance_data}>
                                    <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="rgba(255,255,255,0.05)" />
                                    <XAxis 
                                        dataKey="date" 
                                        axisLine={false} 
                                        tickLine={false} 
                                        tick={{fill: 'rgba(255,255,255,0.4)', fontSize: 11}} 
                                        padding={{ left: 30, right: 30 }}
                                    />
                                    <Tooltip contentStyle={{ background: "#0f172a", border: "none", color: "#fff" }} />
                                    <Line 
                                        type="monotone" 
                                        dataKey="avgScore" 
                                        stroke="#10b981" 
                                        strokeWidth={4} 
                                        dot={{ r: 6, fill: "#10b981", strokeWidth: 2, stroke: "#0f172a" }} 
                                        activeDot={{ r: 9, strokeWidth: 0 }}
                                    />
                                </LineChart>
                            </ResponsiveContainer>
                        </div>
                        <div className="mt-3 text-center" style={{ color: "rgba(255,255,255,0.5)", fontSize: "0.85rem" }}>
                            Le score de matching moyen se maintient à <span style={{ color: "#10b981", fontWeight: 800 }}>{stats.score_matching_moyen}%</span> sur l'ensemble des CV.
                        </div>
                    </div>
                </div>
            </div>
        </div>
    );
};

export default MetricsIA;