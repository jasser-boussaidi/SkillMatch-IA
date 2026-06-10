
import React, { useState, useEffect } from 'react';
import { useParams, Link, useNavigate, useSearchParams } from "react-router-dom";
import { useAuth } from "../../context/AuthContext";
import CandidatureService from "../../services/CandidatureService";
import "bootstrap/dist/css/bootstrap.min.css";
import "bootstrap-icons/font/bootstrap-icons.css";
import { getCredibilityVisuals } from "../../utils/credibilityVisuals";

function CandidateDetail() {
    const { id } = useParams();
    const navigate = useNavigate();
    const [searchParams] = useSearchParams();
    const { user } = useAuth();

    const [candidature, setCandidature] = useState(null);
    const [analysis, setAnalysis] = useState(null);
    const [loading, setLoading] = useState(true);
    const [analysisLoading, setAnalysisLoading] = useState(false);
    const [analysisError, setAnalysisError] = useState("");
    const [showModal, setShowModal] = useState(false);
    const [selectedStatus, setSelectedStatus] = useState("");
    const [updateLoading, setUpdateLoading] = useState(false);

    const source =
        searchParams.get("source")
        || (searchParams.get("mode") === "r2" ? "suivi" : searchParams.get("mode") === "r3" ? "comparatif" : "comparatif");
        
    const isArchived = candidature?.offre_statut === "archivee";
    const decisionEnabled = source === "comparatif" && !isArchived;
    const candidatureStatut = candidature?.statut;
    const isDecisionFinalisee = candidatureStatut === "acceptee" || candidatureStatut === "refusee";
    const isPreselectionnee = candidatureStatut === "preselectionnee";
    const showMettreEnListe = decisionEnabled && !isDecisionFinalisee && !isPreselectionnee;
    const showAccepterRefuser = decisionEnabled && !isDecisionFinalisee;

    const backHref = source === "comparatif"
        ? `/recruiter/comparative?offre=${candidature?.offre || ""}`
        : "/recruiter/applications";

    const credibilityValue = analysis?.score_credibilite;
    const hasCredibility = credibilityValue !== null && credibilityValue !== undefined;
    const credibilityPercent = hasCredibility
        ? Math.max(0, Math.min(100, Math.round(Number(credibilityValue))))
        : 0;
    const globalScoreRaw = Number(analysis?.score_global ?? 0);
    const globalScorePercent = Number.isFinite(globalScoreRaw)
        ? Math.max(0, Math.min(100, Math.floor(globalScoreRaw)))
        : 0;

    const getScoreVisuals = (score) => {
        if (score >= 75) return { color: "#10b981", bg: "rgba(16,185,129,.1)" };
        if (score >= 50) return { color: "#f59e0b", bg: "rgba(245,158,11,.12)" };
        return { color: "#ef4444", bg: "rgba(239,68,68,.12)" };
    };

    const scoreVisuals = getScoreVisuals(globalScorePercent);

    const credibilityVisuals = getCredibilityVisuals(credibilityValue, {
        alerteIdentite: analysis?.alerte_identite,
        incoherences: analysis?.incoherences,
    });

    const normalizeAnalysis = (data = {}) => {
        const backendIncoherences = data.incoherences_detectees ?? data.incoherences;
        return {
            ...data,
            competences: Array.isArray(data.competences) ? data.competences : [],
            competences_matchees: Array.isArray(data.competences_matchees) ? data.competences_matchees : [],
            formations: Array.isArray(data.formations) ? data.formations : [],
            experiences: Array.isArray(data.experiences) ? data.experiences : [],
            score_global: data.score_global || 0,
            score_credibilite: data.score_credibilite ?? data.indice_credibilite ?? null,
            incoherences: Array.isArray(backendIncoherences) ? backendIncoherences : [],
            alerte_identite: data.alerte_identite === true,
            recommandation: data.recommandation?.trim()
                || (data.analyse_statut === "terminee" ? "Aucune recommandation disponible." : "Analyse en attente..."),
        };
    };

    const normalizeExperienceDisplay = (exp = {}) => {
        const sourceDescription = String(exp.description || "");
        const readLabel = (labelRegex) => {
            const rx = new RegExp(`${labelRegex}\\s*:\\s*(.*?)(?=\\s+(?:Poste|Entreprise|P[ée]riode|Description)\\s*:|$)`, "i");
            const m = sourceDescription.match(rx);
            return m ? m[1].trim() : "";
        };

        const extractedPoste = readLabel("Poste");
        const extractedEntreprise = readLabel("Entreprise");
        const extractedPeriode = readLabel("P[ée]riode");

        const stripLabeledPrefix = (value = "", labelRegex = "") =>
            String(value || "").replace(new RegExp(`^${labelRegex}\\s*:\\s*`, "i"), "").trim();

        const currentPoste = stripLabeledPrefix(exp.poste, "Poste");
        const currentEntreprise = stripLabeledPrefix(exp.entreprise, "Entreprise");
        const currentPeriode = stripLabeledPrefix(exp.periode, "P[ée]riode");

        const posteLooksWrong = /^p[ée]riode\s*:/i.test(currentPoste);
        const entrepriseLooksYearOnly = /^(19|20)\d{2}$/.test(currentEntreprise);

        const cleanedDescription = sourceDescription
            .replace(/\bPoste\s*:\s*.*?(?=\s+(?:Entreprise|P[ée]riode|Description)\s*:|$)/gi, " ")
            .replace(/\bEntreprise\s*:\s*.*?(?=\s+(?:Poste|P[ée]riode|Description)\s*:|$)/gi, " ")
            .replace(/\bP[ée]riode\s*:\s*.*?(?=\s+(?:Poste|Entreprise|Description)\s*:|$)/gi, " ")
            .replace(/\bDescription\s*:\s*/gi, " ")
            .replace(/\s+/g, " ")
            .trim();

        return {
            ...exp,
            poste: (posteLooksWrong ? "" : currentPoste) || extractedPoste || "Poste non précisé",
            entreprise: (!currentEntreprise || entrepriseLooksYearOnly ? extractedEntreprise : currentEntreprise) || "Entreprise non précisée",
            periode: currentPeriode || extractedPeriode || "N/A",
            description: cleanedDescription || sourceDescription,
        };
    };

    const isMeaningfulExperience = (exp = {}) => {
        const poste = String(exp.poste || "").trim().toLowerCase();
        const entreprise = String(exp.entreprise || "").trim().toLowerCase();
        const periode = String(exp.periode || "").trim();
        const description = String(exp.description || "").trim();

        const postePlaceholder = !poste
            || /^poste non pr[ée]cis[ée]/i.test(poste)
            || /^p[ée]riode\s*:/i.test(poste)
            || /^(19|20)\d{2}\s*[-–—]\s*(19|20)\d{2}$/i.test(poste);

        const entreprisePlaceholder = !entreprise
            || /^entreprise non pr[ée]cis[ée]/i.test(entreprise)
            || /^entreprise non renseign[ée]e?/i.test(entreprise)
            || /^(19|20)\d{2}$/i.test(entreprise);

        if (!postePlaceholder || !entreprisePlaceholder) {
            return true;
        }

        return description.length >= 30 && periode.toUpperCase() !== "N/A";
    };

    const displayedExperiences = (analysis?.experiences || [])
        .map((exp) => normalizeExperienceDisplay(exp))
        .filter((exp) => isMeaningfulExperience(exp));

    useEffect(() => {
        fetchInitialData();
    }, [id]);

    const fetchInitialData = async () => {
        try {
            setLoading(true);
            setAnalysisError("");
            const profileData = await CandidatureService.getCandidatureProfile(id);

            setCandidature({
                id: profileData.id,
                candidat: profileData.candidat,
                offre: profileData.offre,
                offre_titre: profileData.offre_titre,
                offre_statut: profileData.offre_statut,
                statut: profileData.statut,
                candidat_nom: profileData.candidat_nom,
                created_at: profileData.created_at,
                cv: profileData.cv,
            });

            setAnalysis(normalizeAnalysis(profileData));

            if (profileData.score_global == null) {
                try {
                    await handleAnalysis(Number(id));
                } catch (analysisErr) {
                    console.warn("Analyse complémentaire indisponible:", analysisErr);
                    setAnalysisError(
                        "Profil chargé. L'analyse IA est encore en cours ou temporairement indisponible."
                    );
                }
            }
        } catch (error) {
            console.error("Erreur lors du chargement des données:", error);
            const status = error?.response?.status;
            if (status === 403) {
                setAnalysisError("Accès refusé : cette candidature ne vous appartient pas.");
            } else if (status === 404) {
                setAnalysisError("Candidature introuvable.");
            } else {
                setAnalysisError("Impossible de charger le profil. Vérifiez que le serveur et les migrations sont à jour.");
            }
            setCandidature(null);
        } finally {
            setLoading(false);
        }
    };

    const handleAnalysis = async (appId) => {
        try {
            setAnalysisLoading(true);
            setAnalysisError("");
            let mergedData = {};

            try {
                const profileData = await CandidatureService.getCandidatureProfile(appId);
                mergedData = {
                    ...mergedData,
                    ...profileData,
                    competences: profileData.competences || profileData.competences_matchees,
                    competences_matchees: profileData.competences_matchees || profileData.competences || [],
                    score_credibilite: profileData.indice_credibilite,
                    incoherences_detectees: profileData.incoherences_detectees || [],
                    alerte_identite: profileData.alerte_identite === true,
                };
            } catch (profileError) {
                console.warn("Profil détaillé indisponible, fallback score:", profileError);
            }

            const fullData = await CandidatureService.getCandidatureScore(appId);
            mergedData = { 
                ...mergedData, 
                ...fullData,
                // On s'assure de garder les incohérences si elles existent déjà
                incoherences_detectees: fullData.incoherences_detectees || mergedData.incoherences_detectees || [],
                indice_credibilite: fullData.indice_credibilite ?? mergedData.indice_credibilite ?? mergedData.score_credibilite,
                alerte_identite: fullData.alerte_identite === true || mergedData.alerte_identite === true,
            };
            setAnalysis(normalizeAnalysis(mergedData));
        } catch (error) {
            console.error("Erreur analyse:", error);
            setAnalysisError("Impossible de charger l'analyse complète.");
            if (candidature?.offre) {
                try {
                    const batch = await CandidatureService.getComparativeTable(candidature.offre, {
                        page: 1,
                        page_size: 200,
                        sort_by: "score",
                        order: "desc",
                    });
                    const rows = Array.isArray(batch) ? batch : (batch?.results || []);
                    const row = rows.find(it => Number(it.id) === Number(appId));
                    if (row) {
                        setAnalysis(normalizeAnalysis({
                            score_global: row.score_ia,
                            experiences: [],
                            formations: [],
                            competences: row.competences_detectees || [],
                            competences_matchees: row.competences_detectees || [],
                            recommandation: "Analyse partielle disponible depuis le tableau comparatif.",
                        }));
                    }
                } catch (e) { }
            }
        } finally {
            setAnalysisLoading(false);
        }
    };

    const handleStatusUpdate = async () => {
        if (!selectedStatus) return;
        try {
            setUpdateLoading(true);
            await CandidatureService.updateStatus(id, selectedStatus);
            setShowModal(false);
            if (decisionEnabled && candidature?.offre) {
                navigate(`/recruiter/comparative?offre=${candidature.offre}`);
                return;
            }
            setCandidature(prev => ({ ...prev, statut: selectedStatus }));
        } catch (error) {
            console.error("Erreur changement de statut:", error);
            setAnalysisError("Impossible de mettre à jour le statut.");
        } finally {
            setUpdateLoading(false);
        }
    };

    const confirmStatusChange = (status) => {
        setSelectedStatus(status);
        setShowModal(true);
    };

    const getStatusLabel = (statut) => {
        const labels = {
            en_attente: "En attente",
            en_analyse: "En analyse",
            preselectionnee: "Présélectionnée",
            acceptee: "Acceptée",
            refusee: "Refusée",
        };
        return labels[statut] || statut;
    };

    const getStatusBadge = (statut) => {
        const styles = {
            en_attente: { bg: "rgba(245,158,11,.1)", color: "#f59e0b", label: "En attente" },
            en_analyse: { bg: "rgba(139,92,246,.1)", color: "#8b5cf6", label: "Analysée" },
            preselectionnee: { bg: "rgba(59,130,246,.1)", color: "#2563eb", label: "Présélectionnée" },
            acceptee: { bg: "rgba(16,185,129,.1)", color: "#10b981", label: "Acceptée" },
            refusee: { bg: "rgba(239,68,68,.1)", color: "#ef4444", label: "Refusée" },
        };
        const s = styles[statut] || { bg: "rgba(100,116,139,.1)", color: "#64748b", label: statut };
        return (
            <span style={{ border: `1px solid ${s.color}20`, background: s.bg, color: s.color, borderRadius: 20, padding: ".3rem .9rem", fontSize: ".78rem", fontWeight: 700 }}>
                {s.label}
            </span>
        );
    };

    const getCvUrl = (cvPath) => {
        if (!cvPath) return "";
        if (/^https?:\/\//i.test(cvPath)) return cvPath;
        const backendBaseUrl = import.meta.env.VITE_BACKEND_URL || "http://localhost:8000";
        return `${backendBaseUrl}${cvPath.startsWith("/") ? "" : "/"}${cvPath}`;
    };

    if (loading) return (
        <div style={{ display: "flex", alignItems: "center", justifyContent: "center", height: "400px" }}>
            <div className="spinner-border text-primary"></div>
        </div>
    );

    if (!candidature) return (
        <div style={{ display: "flex", alignItems: "center", justifyContent: "center", height: "400px", flexDirection: "column", padding: "1rem", textAlign: "center" }}>
            <h4 style={{ fontWeight: 800, color: "#0f172a" }}>Candidature introuvable</h4>
            {analysisError && (
                <p className="text-muted mb-3" style={{ maxWidth: 420 }}>{analysisError}</p>
            )}
            <Link to="/recruiter/applications" className="btn btn-primary mt-2" style={{ borderRadius: 10 }}>Retour au suivi</Link>
        </div>
    );

    const cvUrl = getCvUrl(candidature.cv);

    return (
        <div className="position-relative">
            {/* Confirmation Modal */}
            {showModal && decisionEnabled && (
                <div className="modal fade show d-block" style={{ background: "rgba(0,0,0,0.4)", backdropFilter: "blur(4px)", zIndex: 1050 }}>
                    <div className="modal-dialog modal-dialog-centered">
                        <div className="modal-content" style={{ border: "none", borderRadius: 20, overflow: "hidden" }}>
                            <div className="modal-body p-4 text-center">
                                <div style={{ width: 60, height: 60, borderRadius: "50%", background: "#f1f5f9", display: "flex", alignItems: "center", justifyContent: "center", margin: "0 auto 1.5rem" }}>
                                    <i className="bi bi-question-lg fs-2 text-primary"></i>
                                </div>
                                <h5 style={{ fontWeight: 800, color: "#0f172a" }}>Confirmation de décision</h5>
                                <p className="text-muted">Voulez-vous vraiment changer le statut de cette candidature en <strong>{getStatusLabel(selectedStatus)}</strong> ?</p>
                                <div className="d-flex gap-3 mt-4">
                                    <button className="btn btn-light flex-grow-1" style={{ borderRadius: 12, fontWeight: 700 }} onClick={() => setShowModal(false)} disabled={updateLoading}>Annuler</button>
                                    <button className="btn btn-primary flex-grow-1" style={{ borderRadius: 12, fontWeight: 700 }} onClick={handleStatusUpdate} disabled={updateLoading}>
                                        {updateLoading && <span className="spinner-border spinner-border-sm me-2"></span>}
                                        Confirmer
                                    </button>
                                </div>
                            </div>
                        </div>
                    </div>
                </div>
            )}

            {/* Header Section */}
            <div className="d-flex align-items-center gap-3 mb-4">
                <Link to={backHref} style={{ color: "#64748b", textDecoration: "none", width: 40, height: 40, borderRadius: 10, background: "#fff", display: "flex", alignItems: "center", justifyContent: "center", border: "1px solid #e2e8f0" }}>
                    <i className="bi bi-arrow-left"></i>
                </Link>
                <div className="flex-grow-1">
                    <div className="d-flex align-items-center gap-3">
                        <h4 style={{ fontWeight: 800, color: "#0f172a", margin: 0 }}>Détails de {candidature.candidat_nom}</h4>
                        {getStatusBadge(candidature.statut)}
                        {analysis?.score_global > 90 && (
                            <span style={{ background: "rgba(255, 193, 7, 0.15)", color: "#b45309", fontSize: "0.75rem", fontWeight: 800, textTransform: "uppercase", padding: ".4rem .9rem", borderRadius: 10, letterSpacing: "1px", border: "1px solid #b4530930" }}>
                                <i className="bi bi-star-fill me-2"></i>Candidat Recommandé
                            </span>
                        )}
                        {hasCredibility && (
                            <span style={{ background: credibilityVisuals.badgeBg, color: credibilityVisuals.badgeColor, fontSize: "0.75rem", fontWeight: 800, textTransform: "uppercase", padding: ".4rem .9rem", borderRadius: 10, letterSpacing: "1px", border: `1px solid ${credibilityVisuals.badgeColor}30` }}>
                                <i className="bi bi-shield-check me-2"></i>{credibilityVisuals.label}
                            </span>
                        )}
                        {analysis?.incoherences?.length > 0 && (
                            <span style={{ background: "rgba(239, 68, 68, 0.15)", color: "#dc2626", fontSize: "0.75rem", fontWeight: 800, textTransform: "uppercase", padding: ".4rem .9rem", borderRadius: 10, letterSpacing: "1px", border: "1px solid #dc262630" }}>
                                <i className="bi bi-exclamation-triangle-fill me-2"></i>Incohérences Détectées
                            </span>
                        )}
                    </div>
                    <p style={{ color: "#64748b", fontSize: ".88rem", margin: 0 }}>Candidat à l'offre : <span className="fw-bold">{candidature.offre_titre}</span></p>
                </div>

                {(showMettreEnListe || showAccepterRefuser) && (
                    <div className="d-none d-lg-flex gap-2">
                        {showMettreEnListe && (
                            <button className="btn btn-outline-primary"
                                onClick={() => confirmStatusChange("preselectionnee")}
                                style={{ borderRadius: 10, fontWeight: 700, padding: "0.6rem 1.2rem", transition: "all 0.3s" }}>
                                <i className="bi bi-journal-text me-2"></i>Mettre en liste
                            </button>
                        )}
                        {showAccepterRefuser && (
                            <>
                                <button className="btn btn-outline-danger"
                                    onClick={() => confirmStatusChange("refusee")}
                                    style={{ borderRadius: 10, fontWeight: 700, padding: "0.6rem 1.2rem", transition: "all 0.3s" }}>
                                    <i className="bi bi-x-circle me-2"></i>Refuser
                                </button>
                                <button className="btn btn-outline-success"
                                    onClick={() => confirmStatusChange("acceptee")}
                                    style={{ borderRadius: 10, fontWeight: 700, padding: "0.6rem 1.2rem", transition: "all 0.3s" }}>
                                    <i className="bi bi-check-circle me-2"></i>Accepter
                                </button>
                            </>
                        )}
                    </div>
                )}
            </div>

            {analysisError && <div className="alert alert-warning" role="alert" style={{ borderRadius: 12 }}>{analysisError}</div>}

            <div className="row g-4">
                <div className="col-md-8">
                    {/* General Info */}
                    <div style={{ background: "#fff", border: "1px solid #e2e8f0", borderRadius: 16, padding: "2rem", marginBottom: "1.5rem" }}>
                        <h6 style={{ fontWeight: 700, color: "#0f172a", marginBottom: "1.5rem" }}><i className="bi bi-person-badge text-primary me-2"></i>Informations générales</h6>
                        <div className="row g-3">
                            <div className="col-md-6">
                                <label style={{ fontSize: ".72rem", color: "#64748b", textTransform: "uppercase", fontWeight: 800 }}>ID Candidat</label>
                                <p style={{ color: "#0f172a", fontWeight: 600, margin: 0 }}>
                                    {candidature.candidat != null ? `ID-${candidature.candidat}` : "—"}
                                </p>
                            </div>
                            <div className="col-md-6">
                                <label style={{ fontSize: ".72rem", color: "#64748b", textTransform: "uppercase", fontWeight: 800 }}>Date candidature</label>
                                <p style={{ color: "#0f172a", fontWeight: 600, margin: 0 }}>
                                    {candidature.created_at
                                        ? new Date(candidature.created_at).toLocaleDateString("fr-FR")
                                        : "—"}
                                </p>
                            </div>
                        </div>
                    </div>

                    {/* Education */}
                    <div style={{ background: "#fff", border: "1px solid #e2e8f0", borderRadius: 16, padding: "2rem", marginBottom: "1.5rem" }}>
                        <h6 style={{ fontWeight: 700, color: "#0f172a", marginBottom: "1.5rem" }}><i className="bi bi-mortarboard text-primary me-2"></i>Formations (IA)</h6>
                        {analysisLoading ? <div className="spinner-border spinner-border-sm text-primary"></div> : (
                            <div className="d-flex flex-column gap-3">
                                {analysis?.formations?.length > 0 ? analysis.formations.map((f, idx) => (
                                    <div key={idx} className="d-flex gap-3 align-items-center">
                                        <div style={{ width: 40, height: 40, borderRadius: 10, background: "#f1f5f9", display: "flex", alignItems: "center", justifyContent: "center" }}><i className="bi bi-book text-muted"></i></div>
                                        <div style={{ fontWeight: 700, fontSize: ".92rem", color: "#0f172a" }}>{f.formation}</div>
                                    </div>
                                )) : <p className="text-muted small italic">Aucune formation détectée.</p>}
                            </div>
                        )}
                    </div>

                    {/* Experiences */}
                    <div style={{ background: "#fff", border: "1px solid #e2e8f0", borderRadius: 16, padding: "2rem", marginBottom: "1.5rem" }}>
                        <h6 style={{ fontWeight: 700, color: "#0f172a", marginBottom: "1.5rem" }}><i className="bi bi-briefcase text-primary me-2"></i>Expériences (IA)</h6>
                        {analysisLoading ? <div className="spinner-border spinner-border-sm text-primary"></div> : (
                            <div style={{ borderLeft: "2px solid #e2e8f0", paddingLeft: "1.5rem", marginLeft: "0.5rem" }}>
                                {displayedExperiences.length > 0 ? displayedExperiences.map((normalizedExp, idx) => {
                                    return (
                                        <div key={idx} className="position-relative mb-4">
                                            <div style={{ position: "absolute", left: "-2.15rem", top: "0", width: 14, height: 14, borderRadius: "50%", background: "#137fec", border: "3px solid #fff" }}></div>
                                            <div style={{ fontWeight: 700, color: "#0f172a" }}>{normalizedExp.poste}</div>
                                            <div style={{ fontSize: ".82rem", fontWeight: 600, color: "#137fec" }}>{normalizedExp.entreprise} • {normalizedExp.periode}</div>
                                            <div className="mt-2 small text-muted">{normalizedExp.description}</div>
                                        </div>
                                    );
                                }) : <p className="text-muted small italic">Aucune expérience détectée.</p>}
                            </div>
                        )}
                    </div>

                    {/* Credibility Alerts (Sprint 2) */}
                    {analysis?.incoherences?.length > 0 && (
                        <div style={{ background: "rgba(239, 68, 68, 0.05)", border: "1.5px dashed rgba(239, 68, 68, 0.4)", borderRadius: 16, padding: "2rem", marginBottom: "1.5rem" }}>
                            <h6 style={{ fontWeight: 700, color: "#dc2626", marginBottom: "1rem" }}>
                                <i className="bi bi-exclamation-octagon-fill me-2"></i>Alertes de Crédibilité
                            </h6>
                            <ul className="mb-0" style={{ paddingLeft: "1.2rem", listStyleType: "none" }}>
                                {analysis.incoherences.map((inc, i) => (
                                    <li key={i} className="mb-2" style={{ fontSize: ".9rem", color: "#b91c1c", fontWeight: 600 }}>
                                        <i className="bi bi-dot me-2 fs-4 align-middle"></i>
                                        {inc}
                                    </li>
                                ))}
                            </ul>
                        </div>
                    )}
                </div>

                <div className="col-md-4">
                    {/* Scores & Actions */}
                    <div style={{ background: "#fff", border: "1px solid #e2e8f0", borderRadius: 16, padding: "1.5rem", marginBottom: "1.5rem" }}>
                        <div className="d-flex justify-content-between align-items-center mb-4">
                            <h6 style={{ fontWeight: 700, margin: 0 }}><i className="bi bi-cpu text-primary me-2"></i>Score IA</h6>
                            <span style={{ background: scoreVisuals.bg, color: scoreVisuals.color, borderRadius: 10, padding: ".4rem .8rem", fontSize: ".88rem", fontWeight: 800 }}>
                                {globalScorePercent}%
                            </span>
                        </div>

                        <div className="mb-4">
                            <div className="progress" style={{ height: 8, borderRadius: 10, background: "#e2e8f0" }}>
                                <div
                                    className="progress-bar"
                                    style={{ width: `${globalScorePercent}%`, backgroundColor: scoreVisuals.color, transition: "width .35s ease" }}
                                ></div>
                            </div>
                        </div>

                        {/* Credibility Index */}
                        <div className="mb-4 pt-3 border-top">
                            <div className="d-flex justify-content-between align-items-center mb-2">
                                <label style={{ fontSize: ".72rem", color: "#64748b", fontWeight: 800, textTransform: "uppercase" }}>Indice Crédibilité</label>
                                <span style={{ fontWeight: 800, color: credibilityVisuals.textColor }}>
                                    {hasCredibility ? `${credibilityPercent}%` : "N/A"}
                                </span>
                            </div>
                            <div className="progress" style={{ height: 6, borderRadius: 10 }}>
                                <div className="progress-bar" style={{ width: `${credibilityPercent}%`, backgroundColor: credibilityVisuals.progressColor }}></div>
                            </div>
                        </div>

                        <div style={{ background: "#f8fafc", borderRadius: 12, padding: "1.2rem", border: "1px solid #e2e8f0", marginBottom: "1.5rem" }}>
                            <p className="small mb-0 text-secondary">{analysis?.recommandation}</p>
                        </div>

                        <div className="mb-3 pt-2 border-top">
                            <label className="small fw-bold text-uppercase text-muted d-block mb-2">Compétences Détectées</label>
                            <div className="d-flex flex-wrap gap-2 mb-3">
                                {(analysis?.competences || []).map(s => (
                                    <span key={`det-${s}`} className="badge bg-light text-primary border">{s}</span>
                                ))}
                                {(analysis?.competences || []).length === 0 && (
                                    <span className="small text-muted">Aucune compétence détectée.</span>
                                )}
                            </div>

                            <label className="small fw-bold text-uppercase text-muted d-block mb-2">Compétences en Adéquation</label>
                            <div className="d-flex flex-wrap gap-2">
                                {(analysis?.competences_matchees || []).map(s => (
                                    <span
                                        key={`match-${s}`}
                                        className="badge"
                                        style={{ background: "rgba(16,185,129,.12)", color: "#059669", border: "1px solid rgba(16,185,129,.28)" }}
                                    >
                                        {s}
                                    </span>
                                ))}
                                {(analysis?.competences_matchees || []).length === 0 && (
                                    <span className="small text-muted">Aucune compétence en adéquation détectée.</span>
                                )}
                            </div>
                        </div>
                    </div>

                    <div style={{ background: "#fff", border: "1px solid #e2e8f0", borderRadius: 16, padding: "1.5rem", position: "sticky", top: "2rem" }}>
                        <h6 className="fw-bold mb-3">
                            {(showMettreEnListe || showAccepterRefuser) ? 'Actions & Décision' : 'Actions de consultation'}
                        </h6>
                        {cvUrl ? (
                            <a href={cvUrl} target="_blank" rel="noopener noreferrer" className="btn btn-primary w-100 mb-2">Voir le CV</a>
                        ) : (
                            <button className="btn btn-secondary w-100 mb-2" disabled>CV Indisponible</button>
                        )}
                        {!decisionEnabled && (
                            <div className="alert alert-light small mb-0" style={{ borderRadius: 10 }}>
                                {isArchived ? "Cette offre est archivée, les actions de décision sont verrouillées." : "Cette fiche est ouverte en consultation. Pour prendre une décision, passez par le tableau comparatif."}
                            </div>
                        )}
                    </div>
                </div>
            </div>
        </div>
    );
}

export default CandidateDetail;