
import { useState, useRef, useEffect } from "react";
import { Link, useParams, useNavigate } from "react-router-dom";
import api from "../../services/Api";
import "bootstrap/dist/css/bootstrap.min.css";
import "bootstrap-icons/font/bootstrap-icons.css";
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

function JobApply() {
    const { id } = useParams();
    const navigate = useNavigate();
    const fileInputRef = useRef(null);

    const [file, setFile] = useState(null);
    const [isDragging, setIsDragging] = useState(false);
    const [uploadStatus, setUploadStatus] = useState({ uploading: false, success: false, error: "", message: "" });
    const [jobData, setJobData] = useState(null);
    const [loading, setLoading] = useState(true);
    const [alreadyApplied, setAlreadyApplied] = useState(false);
    const [currentApplication, setCurrentApplication] = useState(null);

    const MAX_UPLOADS_TOTAL = 2;

    useEffect(() => {
        const fetchData = async () => {
            try {
                setLoading(true);

                // 1. Load job details
                const jobRes = await api.get("/offres/public/");
                const selected = (jobRes.data || []).find((o) => String(o.id) === String(id));
                if (!selected) {
                    setUploadStatus({ uploading: false, success: false, error: "Offre introuvable ou non publiée." });
                    return;
                }
                setJobData(selected);

                // 2. Check if candidate already applied to this offer
                const myAppsRes = await api.get("/candidatures/me/");
                const existing = (myAppsRes.data || []).find(
                    (c) => String(c.offre) === String(id) || String(c.offre_id) === String(id)
                ) || null;
                setCurrentApplication(existing);
                setAlreadyApplied(Boolean(existing));

            } catch (err) {
                // If /candidatures/me/ fails, we just don't block the user
                console.warn("Could not check applications:", err);
            } finally {
                setLoading(false);
            }
        };
        fetchData();
    }, [id]);

    const handleDragOver = (e) => { e.preventDefault(); setIsDragging(true); };
    const handleDragLeave = () => setIsDragging(false);
    const handleDrop = (e) => {
        e.preventDefault();
        setIsDragging(false);
        validateAndSetFile(e.dataTransfer.files[0]);
    };
    const handleFileSelect = (e) => validateAndSetFile(e.target.files[0]);
    const validateAndSetFile = (selectedFile) => {
        if (!selectedFile) return;

        const isPdf = selectedFile.type === "application/pdf";
        const isLt5Mb = selectedFile.size <= 5 * 1024 * 1024;

        if (!isPdf) {
            setUploadStatus((prev) => ({ ...prev, success: false, error: "Veuillez sélectionner un fichier PDF uniquement.", message: "" }));
            return;
        }
        if (!isLt5Mb) {
            setUploadStatus((prev) => ({ ...prev, success: false, error: "Le fichier dépasse 5 Mo.", message: "" }));
            return;
        }

        setFile(selectedFile);
        setUploadStatus((prev) => ({ ...prev, error: "", message: "" }));
    };

    const handleUpload = async () => {
        if (!file) return;
        setUploadStatus((prev) => ({ ...prev, uploading: true, success: false, error: "", message: "" }));
        try {
            const formData = new FormData();
            formData.append("cv", file);
            formData.append("offre_id", id);
            const res = await api.post("/upload/", formData, { headers: { "Content-Type": "multipart/form-data" } });

            // 201 = new application, 200 = CV updated
            const successMessage = res.status === 201
                ? "Candidature envoyée avec succès !"
                : "CV mis à jour avec succès !";

            setUploadStatus({ uploading: false, success: true, error: "", message: successMessage });
            setAlreadyApplied(true);
            if (res?.data) {
                setCurrentApplication(res.data);
            }
        } catch (err) {
            const detail = err?.response?.data?.detail;
            if (detail && detail.includes("déjà postulé")) {
                setAlreadyApplied(true);
            }
            setUploadStatus({ uploading: false, success: false, error: detail || "Erreur lors de l'envoi.", message: "" });
        }
    };

    if (loading) {
        return (
            <div style={{ display: "flex", alignItems: "center", justifyContent: "center", height: "50vh" }}>
                <div className="spinner-border text-primary"></div>
            </div>
        );
    }

    if (!jobData) {
        return (
            <div style={{ textAlign: "center", padding: "3rem" }}>
                <p style={{ color: "#64748b" }}>Offre introuvable.</p>
                <Link to="/candidate/jobs" className="btn btn-primary">Retour aux offres</Link>
            </div>
        );
    }

    const competences = Array.isArray(jobData.competences_requises) ? jobData.competences_requises : [];
    const cvUpdateCount = Number(currentApplication?.cv_update_count || 0);
    const uploadsDone = alreadyApplied ? Math.min(MAX_UPLOADS_TOTAL, 1 + cvUpdateCount) : 0;
    const canUpdateCurrentApplication = alreadyApplied && cvUpdateCount < (MAX_UPLOADS_TOTAL - 1);

    return (
        <>
            <Link to="/candidate/jobs" style={{ textDecoration: "none", color: "#64748b", fontSize: ".9rem" }}>
                <i className="bi bi-arrow-left me-2"></i>Retour aux offres
            </Link>

            {/* Job Header */}
            <div className="mt-4 mb-4 p-4" style={{ background: "#fff", border: "1px solid #e2e8f0", borderRadius: 16 }}>
                <div className="d-flex justify-content-between align-items-start flex-wrap gap-3">
                    <div>
                        <h3 style={{ fontWeight: 800, color: "#0f172a", marginBottom: "0.5rem" }}>{jobData.titre}</h3>
                        <div style={{ color: "#64748b", fontSize: ".9rem" }} className="d-flex flex-wrap gap-3">
                            <span><i className="bi bi-building me-1"></i>{jobData.recruteur_entreprise || "Société non renseignée"}</span>
                            <span>•</span>
                            <span><i className="bi bi-geo-alt me-1"></i>{jobData.localisation || "Non précisée"}</span>
                            {jobData.experience && <span><i className="bi bi-briefcase me-1"></i>{jobData.experience} an(s) d'exp.</span>}
                            {(jobData.salaire_min || jobData.salaire_max) && (
                                <span style={{ color: "#10b981", fontWeight: 700 }}>
                                    <i className="bi bi-cash me-1"></i>
                                    {jobData.salaire_min ?? "-"} – {jobData.salaire_max ?? "-"} TND
                                </span>
                            )}
                            {/* Expiry badge dans le header — apparait automatiquement quand backend renvoie date_expiration */}
                            {(() => {
                                const expiry = getExpiryInfo(jobData.date_expiration);
                                if (!expiry) return null;
                                return (
                                    <span style={{ background: expiry.bg, color: expiry.color, padding: "2px 12px", borderRadius: 20, fontSize: "12px", fontWeight: 700 }}>
                                        <i className={`bi ${expiry.icon} me-1`}></i>{expiry.label}
                                    </span>
                                );
                            })()}
                        </div>
                    </div>
                    {alreadyApplied && (
                        <span style={{ background: "rgba(16,185,129,0.1)", color: "#059669", padding: "0.5rem 1.2rem", borderRadius: 10, fontWeight: 700, fontSize: ".85rem", whiteSpace: "nowrap" }}>
                            <i className="bi bi-check-circle-fill me-2"></i>
                            {canUpdateCurrentApplication
                                ? `Candidature envoyée (${uploadsDone}/${MAX_UPLOADS_TOTAL})`
                                : `Limite atteinte (${uploadsDone}/${MAX_UPLOADS_TOTAL})`}
                        </span>
                    )}
                </div>

                {/* Skills */}
                {competences.length > 0 && (
                    <div className="mt-3 d-flex gap-2 flex-wrap">
                        {competences.map(s => (
                            <span key={s} style={{ background: "#f1f5f9", color: "#475569", padding: "4px 12px", borderRadius: 8, fontSize: "12px", fontWeight: 700 }}>{s}</span>
                        ))}
                    </div>
                )}

                {/* Description */}
                {jobData.description && (
                    <div className="mt-4 pt-3" style={{ borderTop: "1px solid #f1f5f9" }}>
                        <h6 style={{ fontWeight: 700, color: "#0f172a", marginBottom: "0.75rem" }}>
                            <i className="bi bi-file-text me-2 text-primary"></i>Description du poste
                        </h6>
                        <p style={{ color: "#475569", fontSize: ".9rem", lineHeight: 1.8, whiteSpace: "pre-line", margin: 0 }}>
                            {jobData.description}
                        </p>
                    </div>
                )}
            </div>

            <div className="row">
                <div className="col-lg-8">

                    {/* Already Applied Banner */}
                    {alreadyApplied && !canUpdateCurrentApplication ? (
                        <div style={{
                            background: "rgba(16,185,129,0.06)",
                            border: "2px solid rgba(16,185,129,0.3)",
                            borderRadius: 16, padding: "2.5rem 2rem",
                            textAlign: "center"
                        }}>
                            <i className="bi bi-check-circle-fill" style={{ fontSize: "3rem", color: "#10b981", display: "block", marginBottom: "1rem" }}></i>
                            <h5 style={{ fontWeight: 800, color: "#065f46" }}>Candidature déjà soumise !</h5>
                            <p style={{ color: "#047857", margin: "0.5rem 0 1.5rem" }}>
                                Vous avez utilisé vos {MAX_UPLOADS_TOTAL} envois de CV pour cette offre. Notre équipe vous contactera bientôt.
                            </p>
                            <Link to="/candidate/applications" className="btn me-2" style={{ background: "#10b981", color: "#fff", borderRadius: 10, fontWeight: 600 }}>
                                <i className="bi bi-list-check me-2"></i>Voir mes candidatures
                            </Link>
                            <Link to="/candidate/jobs" className="btn" style={{ background: "#f1f5f9", color: "#475569", borderRadius: 10, fontWeight: 600 }}>
                                <i className="bi bi-arrow-left me-2"></i>Retour aux offres
                            </Link>
                        </div>
                    ) : (
                        <>
                            {alreadyApplied && canUpdateCurrentApplication && (
                                <div className="alert alert-info" style={{ borderRadius: 12 }}>
                                    Vous avez déjà postulé à cette offre. Il vous reste 1 mise à jour de CV ({uploadsDone}/{MAX_UPLOADS_TOTAL}).
                                </div>
                            )}

                            {/* Upload Zone */}
                            <div
                                onDragOver={handleDragOver}
                                onDragLeave={handleDragLeave}
                                onDrop={handleDrop}
                                onClick={() => fileInputRef.current.click()}
                                style={{
                                    background: "#fff",
                                    border: `2px dashed ${isDragging ? "#137fec" : "#e2e8f0"}`,
                                    borderRadius: 16, padding: "3rem 2rem",
                                    textAlign: "center", transition: "all 0.2s ease", cursor: "pointer"
                                }}
                            >
                                <input type="file" hidden ref={fileInputRef} onChange={handleFileSelect} accept=".pdf" />
                                <div style={{ width: 64, height: 64, background: "rgba(19,127,236,.1)", borderRadius: "50%", display: "inline-flex", alignItems: "center", justifyContent: "center", marginBottom: "1.5rem" }}>
                                    <i className="bi bi-cloud-arrow-up" style={{ fontSize: "1.5rem", color: "#137fec" }}></i>
                                </div>
                                <h5 style={{ fontWeight: 700, color: "#0f172a" }}>Déposez votre CV ici</h5>
                                <p style={{ color: "#64748b", fontSize: ".9rem" }}>Format PDF uniquement (Max. 5Mo)</p>
                            </div>

                            {/* File Preview */}
                            {file && (
                                <div className="mt-4" style={{ background: "#fff", border: "1px solid #137fec", borderRadius: 12, padding: "1rem", display: "flex", alignItems: "center", gap: "1rem" }}>
                                    <i className="bi bi-file-earmark-pdf-fill" style={{ fontSize: "2rem", color: "#ef4444" }}></i>
                                    <div style={{ flex: 1 }}>
                                        <div style={{ fontWeight: 600, fontSize: ".9rem", color: "#0f172a" }}>{file.name}</div>
                                        <div style={{ fontSize: ".75rem", color: "#64748b" }}>{(file.size / 1024).toFixed(1)} KB</div>
                                    </div>
                                    <button onClick={(e) => { e.stopPropagation(); setFile(null); }} className="btn btn-link text-danger p-0">
                                        <i className="bi bi-trash"></i>
                                    </button>
                                </div>
                            )}

                            {/* Messages */}
                            {uploadStatus.error && <div className="alert alert-danger mt-3">{uploadStatus.error}</div>}
                            {uploadStatus.success && <div className="alert alert-success mt-3">{uploadStatus.message || "Opération réussie."}</div>}

                            {/* Submit Button */}
                            <button
                                disabled={!file || uploadStatus.uploading}
                                onClick={handleUpload}
                                className="btn w-100 mt-4"
                                style={{ background: "#137fec", color: "#fff", fontWeight: 600, borderRadius: 10, padding: ".8rem" }}
                            >
                                {uploadStatus.uploading
                                    ? <><span className="spinner-border spinner-border-sm me-2"></span>Envoi en cours...</>
                                    : <>
                                        <i className="bi bi-send me-2"></i>
                                        {alreadyApplied ? "Mettre à jour mon CV" : "Envoyer ma candidature"}
                                    </>
                                }
                            </button>
                        </>
                    )}
                </div>

                {/* Info Card */}
                <div className="col-lg-4">
                    <div style={{ background: "rgba(245,158,11,.05)", border: "1px solid rgba(245,158,11,.2)", borderRadius: 16, padding: "1.5rem" }}>
                        <h6 style={{ fontWeight: 700, color: "#92400e" }}><i className="bi bi-lightbulb me-2"></i>Conseil SkillMatch</h6>
                        <p style={{ fontSize: ".85rem", color: "#92400e", lineHeight: 1.6, margin: 0 }}>
                            Notre IA analysera votre CV en temps réel pour extraire vos compétences. Assurez-vous que votre PDF est lisible et bien structuré.
                        </p>
                    </div>

                    {/* Quick info summary */}
                    <div className="mt-3" style={{ background: "#fff", border: "1px solid #e2e8f0", borderRadius: 16, padding: "1.5rem" }}>
                        <h6 style={{ fontWeight: 700, color: "#0f172a", marginBottom: "1rem" }}>Résumé de l'offre</h6>
                        <div style={{ display: "flex", flexDirection: "column", gap: "0.75rem", fontSize: ".85rem", color: "#475569" }}>
                            <div><i className="bi bi-briefcase me-2 text-primary"></i><strong>Expérience :</strong> {jobData.experience ? `${jobData.experience} an(s)` : "Non précisée"}</div>
                            <div><i className="bi bi-geo-alt me-2 text-primary"></i><strong>Lieu :</strong> {jobData.localisation || "Non précisé"}</div>
                            <div><i className="bi bi-cash me-2 text-primary"></i><strong>Salaire :</strong> {(jobData.salaire_min || jobData.salaire_max) ? `${jobData.salaire_min ?? "-"} – ${jobData.salaire_max ?? "-"} TND` : "Non précisé"}</div>
                            <div><i className="bi bi-calendar me-2 text-primary"></i><strong>Publié le :</strong> {new Date(jobData.created_at).toLocaleDateString("fr-FR")}</div>
                            {/* Date expiration — s'affiche automatiquement quand le backend ajoute le champ */}
                            {(() => {
                                const expiry = getExpiryInfo(jobData.date_expiration);
                                if (!expiry) return null;
                                return (
                                    <div style={{ background: expiry.bg, color: expiry.color, borderRadius: 8, padding: "0.5rem 0.75rem", fontWeight: 700, marginTop: "0.25rem" }}>
                                        <i className={`bi ${expiry.icon} me-2`}></i>
                                        <strong>Expire :</strong> {new Date(jobData.date_expiration).toLocaleDateString("fr-FR")} ({expiry.label})
                                    </div>
                                );
                            })()}
                        </div>
                    </div>
                </div>
            </div>
        </>
    );
}

export default JobApply;