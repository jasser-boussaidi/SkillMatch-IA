
import React, { useState, useEffect, useMemo } from 'react';
import { useNavigate } from "react-router-dom";
import { useAuth } from "../../context/AuthContext";
import CandidatureService from "../../services/CandidatureService";
import "bootstrap/dist/css/bootstrap.min.css";
import "bootstrap-icons/font/bootstrap-icons.css";

function Candidates() {
    const { user } = useAuth();
    const navigate = useNavigate();
    const [candidatures, setCandidatures] = useState([]);
    const [scoresByCandidature, setScoresByCandidature] = useState({});
    const [loading, setLoading] = useState(true);

    // States for Filtering & Pagination
    const [page, setPage] = useState(1);
    const [pageSize] = useState(10);
    const [totalCount, setTotalCount] = useState(0);
    const [filterStatus, setFilterStatus] = useState("all");
    const [searchTerm, setSearchTerm] = useState("");
    const [debouncedSearch, setDebouncedSearch] = useState("");

    useEffect(() => {
        const timer = setTimeout(() => {
            setDebouncedSearch(searchTerm.trim());
            setPage(1);
        }, 300);
        return () => clearTimeout(timer);
    }, [searchTerm]);

    useEffect(() => {
        fetchCandidatures();
    }, [page, debouncedSearch]);

    const fetchCandidatures = async () => {
        try {
            setLoading(true);
            const response = await CandidatureService.getCandidatures({
                page,
                page_size: pageSize,
                search: debouncedSearch
            });

            let results = [];
            let count = 0;

            if (Array.isArray(response)) {
                results = response;
                count = response.length;
            } else {
                results = response.results || [];
                count = response.count || 0;
            }

            setCandidatures(results);
            setTotalCount(count);

            const offerIds = [...new Set(results.map(c => c.offre).filter(Boolean))];
            const scoreMap = {};

            const batchResults = await Promise.allSettled(
                offerIds.map((offreId) =>
                    CandidatureService.getComparativeTable(offreId, {
                        page: 1,
                        page_size: 200,
                        sort_by: "score",
                        order: "desc",
                    })
                )
            );

            batchResults.forEach((result) => {
                if (result.status !== "fulfilled") return;
                const rows = Array.isArray(result.value)
                    ? result.value
                    : (result.value?.results || []);

                rows.forEach((row) => {
                    if (row?.id != null && row?.score_ia != null) {
                        scoreMap[row.id] = Number(row.score_ia);
                    }
                });
            });

            setScoresByCandidature(scoreMap);
        } catch (error) {
            console.error("Erreur lors du chargement des candidatures:", error);
        } finally {
            setLoading(false);
        }
    };

    const formatDate = (value) => {
        if (!value) return "-";
        const date = new Date(value);
        return date.toLocaleDateString("fr-FR", { day: '2-digit', month: 'short', year: 'numeric' });
    };

    const getStatusInfo = (statut) => {
        const styles = {
            en_attente: { bg: "#fff7ed", color: "#f59e0b", label: "En attente", icon: "bi-clock-history" },
            en_analyse: { bg: "#f0fdf4", color: "#16a34a", label: "Analysée", icon: "bi-cpu" },
            preselectionnee: { bg: "#eff6ff", color: "#2563eb", label: "Présélectionnée", icon: "bi-journal-text" },
            acceptee: { bg: "#f0f9ff", color: "#0284c7", label: "Acceptée", icon: "bi-check-circle" },
            refusee: { bg: "#fef2f2", color: "#dc2626", label: "Refusée", icon: "bi-x-circle" },
        };
        return styles[statut] || { bg: "#f8fafc", color: "#64748b", label: statut, icon: "bi-info-circle" };
    };

    const filteredCandidatures = filterStatus === "all" 
        ? candidatures 
        : candidatures.filter(c => c.statut === filterStatus);

    const averageIaScore = useMemo(() => {
        const scores = candidatures
            .map((c) => scoresByCandidature[c.id])
            .filter((score) => score != null && !Number.isNaN(Number(score)));

        if (scores.length === 0) return null;
        const total = scores.reduce((sum, score) => sum + Number(score), 0);
        return Math.round(total / scores.length);
    }, [candidatures, scoresByCandidature]);

    const renderScoreBadge = (score) => {
        if (score == null || Number.isNaN(score)) return <span className="text-muted small">N/A</span>;
        
        const numScore = Number(score);
        let color = "#ef4444"; 
        let bg = "rgba(239, 68, 68, 0.1)";
        
        if (numScore >= 80) {
            color = "#10b981"; 
            bg = "rgba(16, 185, 129, 0.1)";
        } else if (numScore >= 50) {
            color = "#f59e0b"; 
            bg = "rgba(245, 158, 11, 0.1)";
        }

        return (
            <div className="d-flex align-items-center gap-2">
                <div style={{ width: "40px", height: "6px", background: "#e2e8f0", borderRadius: "10px", overflow: "hidden" }}>
                    <div style={{ width: `${numScore}%`, height: "100%", background: color }}></div>
                </div>
                <span style={{ color, fontWeight: 700, fontSize: "0.8rem", background: bg, padding: "2px 8px", borderRadius: "6px" }}>
                    {Math.floor(numScore)}%
                </span>
            </div>
        );
    };

    if (loading && candidatures.length === 0) {
        return (
            <div className="d-flex justify-content-center align-items-center" style={{ height: "400px" }}>
                <div className="spinner-border text-primary" role="status">
                    <span className="visually-hidden">Chargement...</span>
                </div>
            </div>
        );
    }

    return (
        <div className="pb-5">
            <div className="d-flex justify-content-between align-items-end mb-4">
                <div>
                    <h2 style={{ fontWeight: 800, color: "#0f172a", margin: 0, letterSpacing: '-0.02em' }}>Suivi des Talents</h2>
                    <p style={{ color: "#64748b", fontSize: "0.95rem", margin: 0 }}>
                        Gérez et analysez les candidatures reçues pour vos offres.
                    </p>
                </div>
                <div className="d-flex gap-2">
                    <div className="input-group" style={{ maxWidth: '300px' }}>
                        <span className="input-group-text bg-white border-end-0" style={{ borderRadius: '10px 0 0 10px' }}>
                            <i className="bi bi-search text-muted"></i>
                        </span>
                        <input
                            type="text"
                            className="form-control border-start-0"
                            placeholder="Rechercher un candidat ou un poste..."
                            value={searchTerm}
                            onChange={(e) => setSearchTerm(e.target.value)}
                            style={{ borderRadius: '0 10px 10px 0', fontSize: '0.9rem' }}
                        />
                    </div>
                    <button className="btn btn-outline-primary shadow-sm px-3" style={{ borderRadius: '10px', fontWeight: 700 }} onClick={() => navigate('/recruiter/comparative')}>
                        <i className="bi bi-grid-3x3-gap me-2"></i>Comparer
                    </button>
                </div>
            </div>

            <div className="row g-3 mb-4">
                {[
                    { label: "Total Reçues", value: totalCount, sub: "Toutes offres", icon: "bi-inbox", color: "#137fec", bg: "linear-gradient(135deg, #eff6ff 0%, #dbeafe 100%)" },
                    { label: "À Analyser", value: candidatures.filter(c => c.statut === "en_attente").length, sub: "Attente IA", icon: "bi-hourglass-split", color: "#f59e0b", bg: "linear-gradient(135deg, #fffbeb 0%, #fef3c7 100%)" },
                    { label: "Sélectionnés", value: candidatures.filter(c => c.statut === "acceptee").length, sub: "Profils validés", icon: "bi-star-fill", color: "#10b981", bg: "linear-gradient(135deg, #f0fdf4 0%, #dcfce7 100%)" },
                    { label: "Performance", value: averageIaScore != null ? `${averageIaScore}%` : "N/A", sub: "Moyenne IA", icon: "bi-graph-up-arrow", color: "#8b5cf6", bg: "linear-gradient(135deg, #f5f3ff 0%, #ede9fe 100%)" },
                ].map((card, idx) => (
                    <div className="col-md-3" key={idx}>
                        <div className="card border-0 shadow-sm transition-hover" style={{ borderRadius: '16px', background: card.bg }}>
                            <div className="card-body p-4">
                                <div className="d-flex justify-content-between align-items-center mb-3">
                                    <div style={{ width: '40px', height: '40px', background: '#fff', borderRadius: '10px', display: 'flex', alignItems: 'center', justifyContent: 'center', color: card.color }}>
                                        <i className={`bi ${card.icon} fs-5`}></i>
                                    </div>
                                    <span style={{ fontSize: '0.75rem', fontWeight: 700, color: card.color, textTransform: 'uppercase' }}>{card.label}</span>
                                </div>
                                <h3 className="mb-1" style={{ fontWeight: 800, color: '#0f172a' }}>{card.value}</h3>
                                <p className="text-muted mb-0 small fw-500">{card.sub}</p>
                            </div>
                        </div>
                    </div>
                ))}
            </div>

            <div className="card border-0 shadow-sm" style={{ borderRadius: '16px' }}>
                <div className="card-header bg-white border-0 p-4 pb-0">
                    <ul className="nav nav-tabs border-0 gap-4" style={{ fontSize: '0.9rem', fontWeight: 600 }}>
                        {[
                            { id: 'all', label: 'Toutes', icon: 'bi-grid' },
                            { id: 'en_attente', label: 'En attente', icon: 'bi-clock-history' },
                            { id: 'en_analyse', label: 'Analysées', icon: 'bi-cpu' },
                            { id: 'preselectionnee', label: 'Présélectionnées', icon: 'bi-journal-text' },
                            { id: 'acceptee', label: 'Acceptées', icon: 'bi-check-circle' },
                            { id: 'refusee', label: 'Refusées', icon: 'bi-x-circle' },
                        ].map(tab => (
                            <li className="nav-item" key={tab.id}>
                                <button className={`nav-link border-0 p-0 pb-3 position-relative ${filterStatus === tab.id ? 'active text-primary' : 'text-muted'}`} onClick={() => setFilterStatus(tab.id)} style={{ background: 'none' }}>
                                    <i className={`bi ${tab.icon} me-2`}></i>{tab.label}
                                    {filterStatus === tab.id && <div className="position-absolute bottom-0 start-0 w-100 bg-primary" style={{ height: '3px', borderRadius: '3px 3px 0 0' }}></div>}
                                </button>
                            </li>
                        ))}
                    </ul>
                </div>

                <div className="card-body p-0">
                    <div className="table-responsive">
                        <table className="table table-hover align-middle mb-0">
                            <thead className="bg-light/50">
                                <tr style={{ borderBottom: '1px solid #f1f5f9' }}>
                                    <th className="ps-4 py-3 border-0 text-uppercase small text-muted fw-800" style={{ letterSpacing: '0.05em' }}>Candidat</th>
                                    <th className="py-3 border-0 text-uppercase small text-muted fw-800" style={{ letterSpacing: '0.05em' }}>Poste Visé</th>
                                    <th className="py-3 border-0 text-uppercase small text-muted fw-800" style={{ letterSpacing: '0.05em' }}>Score IA</th>
                                    <th className="py-3 border-0 text-uppercase small text-muted fw-800" style={{ letterSpacing: '0.05em' }}>Statut</th>
                                    <th className="pe-4 py-3 border-0 text-end text-uppercase small text-muted fw-800" style={{ letterSpacing: '0.05em' }}>Actions</th>
                                </tr>
                            </thead>
                            <tbody>
                                {filteredCandidatures.length === 0 ? (
                                    <tr>
                                        <td colSpan="5" className="text-center py-5">
                                            <p className="text-muted fw-500">Aucun candidat trouvé.</p>
                                        </td>
                                    </tr>
                                ) : filteredCandidatures.map((c) => {
                                    const status = getStatusInfo(c.statut);
                                    const score = scoresByCandidature[c.id];
                                    return (
                                        <tr key={c.id}>
                                            <td className="ps-4 py-3">
                                                <div className="d-flex align-items-center gap-3">
                                                    <div style={{ width: '42px', height: '42px', borderRadius: '12px', background: 'linear-gradient(135deg, #137fec 0%, #0b5ed7 100%)', color: '#fff', display: 'flex', alignItems: 'center', justifyContent: 'center', fontWeight: 800 }}>
                                                        {c.candidat_nom ? c.candidat_nom.charAt(0) : '?'}
                                                    </div>
                                                    <div>
                                                        <div className="fw-bold text-dark mb-0">{c.candidat_nom}</div>
                                                        <div className="text-muted small">Postulé le {formatDate(c.created_at)}</div>
                                                    </div>
                                                </div>
                                            </td>
                                            <td className="py-3">
                                                <span className="badge bg-light text-dark border fw-600 px-2 py-1" style={{ borderRadius: '6px' }}>{c.offre_titre}</span>
                                                {c.offre_statut === 'archivee' && <span className="ms-2" style={{ background: '#f1f5f9', color: '#64748b', padding: '3px 8px', borderRadius: '4px', fontSize: '0.65rem', fontWeight: 800, textTransform: 'uppercase' }}>Archivée</span>}
                                            </td>
                                            <td className="py-3">{renderScoreBadge(score)}</td>
                                            <td className="py-3">
                                                <span className="d-inline-flex align-items-center gap-2 px-2 py-1" style={{ background: status.bg, color: status.color, borderRadius: '8px', fontSize: '0.75rem', fontWeight: 700, border: `1px solid ${status.color}15` }}>
                                                    <i className={`bi ${status.icon}`}></i>{status.label}
                                                </span>
                                            </td>
                                            <td className="pe-4 py-3 text-end">
                                                <button className="btn btn-icon-hover" onClick={() => navigate(`/recruiter/candidates/${c.id}?source=suivi`)} style={{ width: '36px', height: '36px', borderRadius: '10px', border: '1px solid #e2e8f0', background: '#fff', color: '#64748b' }}>
                                                    <i className="bi bi-eye-fill"></i>
                                                </button>
                                            </td>
                                        </tr>
                                    );
                                })}
                            </tbody>
                        </table>
                    </div>

                    <div className="d-flex justify-content-between align-items-center p-4 border-top">
                        <span className="text-muted small fw-500">
                            Affichage de <b className="text-dark">{filteredCandidatures.length}</b> sur {totalCount}
                        </span>
                        <div className="d-flex gap-2">
                            <button className="btn-pagination" disabled={page === 1} onClick={() => setPage(page - 1)}><i className="bi bi-chevron-left"></i></button>
                            <button className="btn-pagination active">{page}</button>
                            <button className="btn-pagination" disabled={page >= Math.ceil(totalCount / pageSize)} onClick={() => setPage(page + 1)}><i className="bi bi-chevron-right"></i></button>
                        </div>
                    </div>
                </div>
            </div>

            <style>{`
                .transition-hover:hover { transform: translateY(-5px); box-shadow: 0 12px 20px rgba(0,0,0,0.08) !important; }
                .fw-800 { font-weight: 800; }
                .fw-600 { font-weight: 600; }
                .fw-500 { font-weight: 500; }
                .btn-icon-hover:hover { background: #137fec !important; color: #fff !important; border-color: #137fec !important; }
                .btn-pagination { width: 32px; height: 32px; border: 1px solid #e2e8f0; background: #fff; border-radius: 8px; display: flex; align-items: center; justify-content: center; color: #64748b; font-size: 0.8rem; font-weight: 700; transition: all 0.2s; }
                .btn-pagination:hover:not(:disabled) { border-color: #137fec; color: #137fec; }
                .btn-pagination.active { background: #137fec; border-color: #137fec; color: #fff; }
                .btn-pagination:disabled { opacity: 0.5; cursor: not-allowed; }
            `}</style>
        </div>
    );
}

export default Candidates;
