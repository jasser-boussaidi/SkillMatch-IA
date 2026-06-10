
import React, { useState, useEffect } from 'react';
import { useNavigate, useSearchParams } from "react-router-dom";
import api from "../../services/Api";
import CandidatureService from "../../services/CandidatureService";
import "bootstrap/dist/css/bootstrap.min.css";
import "bootstrap-icons/font/bootstrap-icons.css";
import { getCredibilityVisuals } from "../../utils/credibilityVisuals";

function ComparativeTable() {
    const navigate = useNavigate();
    const [searchParams] = useSearchParams();
    const [offres, setOffres] = useState([]);
    const [pagedCandidatures, setPagedCandidatures] = useState([]);
    const [selectedOffreId, setSelectedOffreId] = useState("");
    const [loading, setLoading] = useState(true);
    const [scoringLoading, setScoringLoading] = useState(false);
    const [error, setError] = useState("");

    // Pagination & Filter States
    const [search, setSearch] = useState("");
    const [sortColumn, setSortColumn] = useState("score");
    const [sortOrder, setSortOrder] = useState("desc");
    const [page, setPage] = useState(1);
    const [pageSize] = useState(10);
    const [totalCount, setTotalCount] = useState(0);

    const [showExport, setShowExport] = useState(false);
    const [exporting, setExporting] = useState(false);

    useEffect(() => {
        const fetchInitialData = async () => {
            try {
                setLoading(true);
                const offresRes = await api.get("/offres/");
                const visibleOffres = (offresRes.data || []).filter(o => o.statut !== "brouillon");
                setOffres(visibleOffres);

                if (visibleOffres.length > 0) {
                    const requestedOffre = Number(searchParams.get("offre"));
                    const requestedExists = visibleOffres.some(o => Number(o.id) === requestedOffre);
                    setSelectedOffreId(requestedExists ? requestedOffre : visibleOffres[0].id);
                }
                setError("");
            } catch (err) {
                setError("Impossible de charger les offres.");
            } finally {
                setLoading(false);
            }
        };
        fetchInitialData();
    }, [searchParams]);

    useEffect(() => {
        if (!selectedOffreId) return;

        const fetchScores = async () => {
            try {
                setScoringLoading(true);
                const sortByMap = {
                    score: "score",
                    exp: "experience",
                    nom: "nom",
                };

                const response = await CandidatureService.getComparativeTable(selectedOffreId, {
                    page,
                    page_size: pageSize,
                    search,
                    sort_by: sortByMap[sortColumn] || "score",
                    order: sortOrder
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

                const normalizedResults = results.map(c => ({
                    candidature_id: c.id,
                    candidat_nom: c.candidat_nom,
                    score_global: Number(c.score_ia || 0),
                    experience_label: c.experience || "N/A",
                    indice_credibilite: c.indice_credibilite,
                    alerte_identite: c.alerte_identite === true,
                    competences_detectees: Array.isArray(c.competences_detectees) ? c.competences_detectees : [],
                    statut: c.statut,
                }));

                setPagedCandidatures(normalizedResults);
                setTotalCount(count); // Keep real count or update based on filtered if purely FE
                setError("");
            } catch (err) {
                console.error("Erreur scoring:", err);
                setPagedCandidatures([]);
                setError("Impossible de charger le tableau comparatif.");
            } finally {
                setScoringLoading(false);
            }
        };
        fetchScores();
    }, [selectedOffreId, page, pageSize, search, sortColumn, sortOrder]);

    useEffect(() => {
        setPage(1);
    }, [search, selectedOffreId]);

    const handleSort = (col) => {
        if (sortColumn === col) {
            setSortOrder(sortOrder === "asc" ? "desc" : "asc");
        } else {
            setSortColumn(col);
            setSortOrder("desc");
        }
        setPage(1);
    };

    const getFilenameFromDisposition = (contentDisposition, fallbackName) => {
        if (!contentDisposition) return fallbackName;
        const match = contentDisposition.match(/filename="?([^";]+)"?/i);
        return match?.[1] || fallbackName;
    };

    const downloadBlob = (blob, filename) => {
        const url = window.URL.createObjectURL(blob);
        const link = document.createElement("a");
        link.href = url;
        link.download = filename;
        document.body.appendChild(link);
        link.click();
        link.remove();
        window.URL.revokeObjectURL(url);
    };

    const handleExport = async (format) => {
        if (!selectedOffreId || exporting) return;

        try {
            setExporting(true);
            const { blob, contentDisposition } = await CandidatureService.exportCandidatures(selectedOffreId, format);

            const fallback = format === "pdf"
                ? `offre_${selectedOffreId}_tableau.pdf`
                : `offre_${selectedOffreId}_tableau.csv`;

            const filename = getFilenameFromDisposition(contentDisposition, fallback);
            downloadBlob(blob, filename);
            setShowExport(false);
        } catch (err) {
            setError("Erreur lors de l'export. Réessayez.");
        } finally {
            setExporting(false);
        }
    };

    const getStatusStyle = (s) => {
        const map = {
            en_attente: { bg: "rgba(245, 158, 11, 0.1)", color: "#b45309", label: "En attente" },
            en_analyse: { bg: "rgba(109, 40, 217, 0.1)", color: "#6d28d9", label: "Analysée" },
            preselectionnee: { bg: "rgba(59, 130, 246, 0.12)", color: "#2563eb", label: "Présélectionnée" },
            acceptee: { bg: "rgba(16, 185, 129, 0.1)", color: "#15803d", label: "Acceptée" },
            refusee: { bg: "rgba(220, 38, 38, 0.1)", color: "#b91c1c", label: "Refusée" }
        };
        return map[s] || { bg: "#f1f5f9", color: "#64748b", label: s };
    };

    const normalizeScorePercent = (value) => {
        const n = Number(value);
        if (!Number.isFinite(n)) return 0;
        return Math.max(0, Math.min(100, Math.floor(n)));
    };

    const getScoreStyle = (score) => {
        if (score >= 75) return { color: "#10b981", bg: "rgba(16,185,129,.1)" };
        if (score >= 50) return { color: "#f59e0b", bg: "rgba(245,158,11,.12)" };
        return { color: "#ef4444", bg: "rgba(239,68,68,.12)" };
    };

    if (loading && offres.length === 0) return (
        <div className="d-flex justify-content-center align-items-center" style={{ height: "400px" }}>
            <div className="spinner-border text-primary shadow-sm"></div>
        </div>
    );

    return (
        <div className="premium-container animate-fade-in">
            <div className="d-flex justify-content-between align-items-start mb-5">
                <div>
                    <button
                        type="button"
                        className="btn btn-link p-0 mb-2"
                        onClick={() => navigate('/recruiter/applications')}
                        style={{ textDecoration: 'none' }}
                    >
                        <i className="bi bi-arrow-left me-2"></i>Retour au suivi des candidatures
                    </button>
                    <div className="badge premium-badge mb-2 px-3 py-2 d-block" style={{ width: 'fit-content' }}>
                        <i className="bi bi-stars me-2"></i>AIDE A LA DECISION
                    </div>
                    <h2 className="display-6 fw-bold text-slate-900 mb-1">Analyse Comparative des Candidats</h2>
                    <p className="text-slate-500 mb-0 fs-6">Vue décisionnelle par offre: comparaison multicritère, classement, filtres et export.</p>
                </div>

                <div className="position-relative">
                    <button
                        className="btn btn-premium-export d-flex align-items-center gap-2"
                        onClick={() => setShowExport(!showExport)}
                        disabled={pagedCandidatures.length === 0 || exporting}
                    >
                        {exporting ? (
                            <>
                                <span className="spinner-border spinner-border-sm" role="status" aria-hidden="true"></span>
                                Export...
                            </>
                        ) : (
                            <>
                                <i className="bi bi-download"></i> Exporter
                            </>
                        )}
                    </button>
                    {showExport && (
                        <ul className="dropdown-menu show dropdown-menu-end shadow-lg border-0 p-2 position-absolute"
                            style={{ borderRadius: "14px", top: "110%", right: 0, display: "block", minWidth: "180px", zIndex: 1000 }}>
                            <li>
                                <button className="dropdown-item d-flex align-items-center gap-3 py-2 px-3 rounded-3" onClick={() => handleExport("pdf")}>
                                    <i className="bi bi-file-earmark-pdf text-danger fs-5"></i>
                                    <span className="fw-bold small">PDF (.pdf)</span>
                                </button>
                            </li>
                            <li><hr className="dropdown-divider opacity-50" /></li>
                            <li>
                                <button className="dropdown-item d-flex align-items-center gap-3 py-2 px-3 rounded-3" onClick={() => handleExport("excel")}>
                                    <i className="bi bi-file-earmark-excel text-success fs-5"></i>
                                    <span className="fw-bold small">Excel (.xlsx)</span>
                                </button>
                            </li>
                        </ul>
                    )}
                </div>
            </div>

            {error && (
                <div className="alert alert-danger py-2 px-3" role="alert" style={{ borderRadius: 10 }}>
                    {error}
                </div>
            )}

            <div className="glass-card p-4 mb-5 border-0">
                <div className="row g-4">
                    <div className="col-lg-5">
                        <label className="form-label label-premium">Filtrer par offre</label>
                        <div className="input-group glass-input-group">
                            <span className="input-group-text border-0 ps-3 bg-transparent">
                                <i className="bi bi-briefcase text-primary"></i>
                            </span>
                            <select
                                className="form-select border-0 bg-transparent premium-select"
                                value={selectedOffreId}
                                onChange={(e) => setSelectedOffreId(e.target.value)}
                            >
                                {offres.map(o => {
                                    const suffix = o.statut === 'archivee' ? ' (Archivée)' : o.statut === 'expiree' ? ' (Expirée)' : '';
                                    return <option key={o.id} value={o.id}>{o.titre}{suffix}</option>;
                                })}
                                {offres.length === 0 && <option disabled>Aucune offre disponible</option>}
                            </select>
                        </div>
                    </div>
                    <div className="col-lg-5">
                        <label className="form-label label-premium">Recherche rapide</label>
                        <div className="input-group glass-input-group">
                            <span className="input-group-text border-0 ps-3 bg-transparent">
                                <i className="bi bi-search text-primary"></i>
                            </span>
                            <input
                                type="text"
                                className="form-control border-0 bg-transparent premium-input"
                                placeholder="Rechercher par nom..."
                                value={search}
                                onChange={(e) => setSearch(e.target.value)}
                            />
                        </div>
                    </div>
                </div>
            </div>

            <div className="glass-card overflow-hidden border-0 shadow-lg">
                <div className="table-responsive">
                    <table className="table table-hover align-middle mb-0 premium-table">
                        <thead>
                            <tr>
                                <th className="ps-4" style={{ width: '250px' }}>Candidat</th>
                                <SortableHeader
                                    label="Score IA"
                                    column="score"
                                    current={sortColumn}
                                    order={sortOrder}
                                    onClick={handleSort}
                                    style={{ width: '180px' }}
                                />
                                <SortableHeader
                                    label="Expérience"
                                    column="exp"
                                    current={sortColumn}
                                    order={sortOrder}
                                    onClick={handleSort}
                                    style={{ width: '150px' }}
                                />
                                <th style={{ width: '120px' }}>Crédibilité</th>
                                <th>Compétences Détectées</th>
                                <th className="pe-4 text-end" style={{ width: '130px' }}>Statut</th>
                            </tr>
                        </thead>
                        <tbody>
                            {scoringLoading ? (
                                <tr><td colSpan="6" className="text-center py-5"><div className="spinner-border text-primary opacity-50"></div></td></tr>
                            ) : pagedCandidatures.length === 0 ? (
                                <tr>
                                    <td colSpan="6" className="text-center py-5">
                                        <div className="empty-state">
                                            <i className="bi bi-inbox fs-1 d-block text-slate-300 mb-2"></i>
                                            <p className="text-slate-400 mb-0">Aucun candidat trouvé pour cette sélection.</p>
                                        </div>
                                    </td>
                                </tr>
                            ) : pagedCandidatures.map((c) => {
                                const st = getStatusStyle(c.statut);
                                const credibility = getCredibilityVisuals(c.indice_credibilite, {
                                    alerteIdentite: c.alerte_identite,
                                });
                                const scorePercent = normalizeScorePercent(c.score_global);
                                const scoreStyle = getScoreStyle(scorePercent);
                                return (
                                    <tr
                                        key={c.candidature_id || c.id}
                                        className="candidate-row"
                                        onClick={() => navigate(`/recruiter/candidates/${c.candidature_id || c.id}?source=comparatif`)}
                                        style={{ cursor: "pointer" }}
                                    >
                                        <td className="ps-4">
                                            <div className="d-flex align-items-center gap-3">
                                                <div className="avatar-premium">
                                                    {c.candidat_nom?.[0]?.toUpperCase()}
                                                    <div className="avatar-pulse"></div>
                                                </div>
                                                <div>
                                                    <div className="name-text">{c.candidat_nom || c.candidat}</div>
                                                    <div className="id-text">#ID-{c.candidature_id || c.id}</div>
                                                </div>
                                            </div>
                                        </td>
                                        <td>
                                            <div className="d-flex align-items-center gap-3">
                                                <div className="score-progress-container flex-grow-1">
                                                    <div className="progress" style={{ height: "8px" }}>
                                                        <div className="progress-bar score-bar" style={{
                                                            width: `${scorePercent}%`,
                                                            backgroundColor: scoreStyle.color
                                                        }}>
                                                            <div className="scanline"></div>
                                                        </div>
                                                    </div>
                                                </div>
                                                <span className="score-value" style={{ color: scoreStyle.color, background: scoreStyle.bg, padding: "0.2rem 0.45rem", borderRadius: 8 }}>
                                                    {scorePercent}%
                                                </span>
                                            </div>
                                        </td>
                                        <td>
                                            <span className="exp-badge">
                                                {c.experience_label || "N/A"}
                                            </span>
                                        </td>
                                        <td>
                                            <span className="exp-badge" style={{
                                                background: credibility.bg,
                                                color: credibility.color
                                            }}>
                                                {credibility.scoreLabel}
                                            </span>
                                        </td>
                                        <td>
                                            <div className="d-flex flex-wrap gap-2">
                                                {(c.competences_detectees || []).slice(0, 3).map(skill => (
                                                    <span key={skill} className="skill-tag">{skill}</span>
                                                ))}
                                                {(c.competences_detectees || []).length > 3 && (
                                                    <span className="skill-tag opacity-75">+{c.competences_detectees.length - 3}</span>
                                                )}
                                            </div>
                                        </td>
                                        <td className="text-end pe-4">
                                            <span className="status-pill" style={{ backgroundColor: st.bg, color: st.color }}>
                                                {st.label}
                                            </span>
                                        </td>
                                    </tr>
                                );
                            })}
                        </tbody>
                    </table>
                </div>

                <div className="d-flex justify-content-between align-items-center p-4 border-top bg-light/50">
                    <div className="text-slate-500 small fw-semibold">
                        Affichage de {pagedCandidatures.length} sur {totalCount} candidats
                    </div>
                    <div className="pagination-container d-flex gap-2">
                        <button
                            className="btn btn-premium-page"
                            disabled={page === 1}
                            onClick={() => setPage(page - 1)}
                        >
                            <i className="bi bi-chevron-left"></i>
                        </button>

                        {[...Array(Math.ceil(totalCount / pageSize))].map((_, i) => (
                            <button
                                key={i + 1}
                                className={`btn btn-premium-page ${page === i + 1 ? 'active' : ''}`}
                                onClick={() => setPage(i + 1)}
                            >
                                {i + 1}
                            </button>
                        )).slice(Math.max(0, page - 3), Math.min(Math.ceil(totalCount / pageSize), page + 2))}

                        <button
                            className="btn btn-premium-page"
                            disabled={page >= Math.ceil(totalCount / pageSize)}
                            onClick={() => setPage(page + 1)}
                        >
                            <i className="bi bi-chevron-right"></i>
                        </button>
                    </div>
                </div>
            </div>

            <style>{`
                .premium-container { padding: 0 10px; }
                .animate-fade-in { animation: premiumFadeIn 0.6s cubic-bezier(0.16, 1, 0.3, 1); }
                @keyframes premiumFadeIn { from { opacity: 0; transform: translateY(20px); } to { opacity: 1; transform: translateY(0); } }
                .premium-badge {
                    background: linear-gradient(135deg, rgba(59, 130, 246, 0.15) 0%, rgba(37, 99, 235, 0.1) 100%);
                    color: #2563eb; border: 1px solid rgba(59, 130, 246, 0.2);
                    border-radius: 12px; font-weight: 800; letter-spacing: 0.5px; font-size: 0.75rem;
                }
                .glass-card {
                    background: rgba(255, 255, 255, 0.8); backdrop-filter: blur(12px);
                    border: 1px solid rgba(226, 232, 240, 0.6); border-radius: 24px;
                    box-shadow: 0 10px 40px -10px rgba(0, 0, 0, 0.05);
                }
                .label-premium { font-size: 0.7rem; font-weight: 800; color: #64748b; text-transform: uppercase; letter-spacing: 1.5px; margin-bottom: 0.75rem; }
                .glass-input-group { background: #f8fafc; border: 1.5px solid #e2e8f0; border-radius: 16px; transition: all 0.3s ease; }
                .glass-input-group:focus-within { border-color: #3b82f6; box-shadow: 0 0 0 4px rgba(59, 130, 246, 0.1); background: #fff; }
                .premium-select, .premium-input { padding: 0.75rem 0.5rem; font-weight: 600; color: #1e293b; font-size: 0.9rem; }
                .premium-table thead th { background: #f8fafc; padding: 1.25rem 1rem; color: #64748b; font-size: 0.7rem; font-weight: 800; text-transform: uppercase; letter-spacing: 1px; border-bottom: 1px solid #e2e8f0; }
                .candidate-row { transition: background 0.2s ease; border-bottom: 1px solid #f1f5f9; }
                .candidate-row:hover { background: rgba(59, 130, 246, 0.04) !important; }
                .avatar-premium {
                    width: 42px; height: 42px; border-radius: 14px;
                    background: linear-gradient(135deg, #3b82f6 0%, #1e40af 100%);
                    color: white; display: flex; align-items: center; justify-content: center;
                    font-weight: 800; font-size: 1rem; position: relative;
                }
                .avatar-pulse { position: absolute; inset: -3px; border-radius: 16px; border: 2px solid #3b82f6; opacity: 0; animation: pulse 2s infinite; }
                @keyframes pulse { 0% { transform: scale(1); opacity: 0.5; } 100% { transform: scale(1.2); opacity: 0; } }
                .name-text { color: #0f172a; font-weight: 700; font-size: 0.95rem; }
                .id-text { color: #94a3b8; font-size: 0.72rem; font-weight: 500; }
                .score-progress-container { min-width: 100px; }
                .score-bar { position: relative; overflow: hidden; border-radius: 10px; }
                .scanline { position: absolute; top: 0; left: -100%; width: 100%; height: 100%; background: linear-gradient(90deg, transparent, rgba(255,255,255,0.4), transparent); animation: scan 3s infinite; }
                @keyframes scan { 0% { left: -100%; } 100% { left: 100%; } }
                .score-value { font-weight: 800; color: #1e293b; font-size: 0.95rem; }
                .exp-badge { background: #1e293b; color: #f8fafc; padding: 0.4rem 0.75rem; border-radius: 10px; font-size: 0.8rem; font-weight: 700; }
                .skill-tag { background: #fff; border: 1.5px solid #e2e8f0; color: #475569; padding: 0.25rem 0.75rem; border-radius: 10px; font-size: 0.75rem; font-weight: 700; }
                .status-pill { padding: 0.4rem 0.9rem; border-radius: 12px; font-size: 0.7rem; font-weight: 900; text-transform: uppercase; letter-spacing: 0.5px; }
                .btn-premium-export { background: linear-gradient(135deg, #3b82f6 0%, #2563eb 100%); color: #fff; border: none; padding: 0.6rem 1.4rem; border-radius: 14px; font-weight: 700; font-size: 0.9rem; }
                .btn-premium-page { background: #fff; border: 1.5px solid #e2e8f0; color: #475569; padding: 0.4rem 0.8rem; border-radius: 10px; font-weight: 700; font-size: 0.85rem; transition: all 0.2s; }
                .btn-premium-page:hover:not(:disabled) { border-color: #3b82f6; color: #3b82f6; background: rgba(59, 130, 246, 0.05); }
                .btn-premium-page.active { background: #3b82f6; border-color: #3b82f6; color: #fff; }
                .btn-premium-page:disabled { opacity: 0.5; cursor: not-allowed; }
            `}</style>
        </div>
    );
}

function SortableHeader({ label, column, current, order, onClick, style }) {
    const isActive = current === column;
    return (
        <th onClick={() => onClick(column)} className={`sort-header ${isActive ? 'active' : ''}`} style={{ cursor: "pointer", ...style }}>
            <div className="d-flex align-items-center gap-2">
                {label}
                <div className="d-flex flex-column" style={{ lineHeight: 0.5, fontSize: "0.75rem" }}>
                    <i className={`bi bi-caret-up-fill ${isActive && order === 'asc' ? 'text-primary' : 'text-muted opacity-25'}`}></i>
                    <i className={`bi bi-caret-down-fill ${isActive && order === 'desc' ? 'text-primary' : 'text-muted opacity-25'}`}></i>
                </div>
            </div>
        </th>
    );
}

export default ComparativeTable;