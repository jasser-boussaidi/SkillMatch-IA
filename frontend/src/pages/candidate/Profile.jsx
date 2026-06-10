
import { useState } from "react";
import { useAuth } from "../../context/AuthContext";
import api from "../../services/Api";
import "bootstrap/dist/css/bootstrap.min.css";
import "bootstrap-icons/font/bootstrap-icons.css";

function Profile() {
    const { user, verifyAuth } = useAuth();

    const [formData, setFormData] = useState({
        first_name: user?.first_name || "",
        last_name: user?.last_name || "",
        email: user?.email || "",
        telephone: user?.telephone || "",
        adresse: user?.adresse || "",
        date_naissance: user?.date_naissance || "",
    });

    const [msg, setMsg] = useState({ text: "", type: "" });

    const handleChange = (e) => {
        setFormData({ ...formData, [e.target.name]: e.target.value });
    };

    const handleSubmit = async (e) => {
        e.preventDefault();

        try {
            await api.patch("/me/", {
                first_name: formData.first_name,
                last_name: formData.last_name,
                email: formData.email,
                telephone: formData.telephone,
                adresse: formData.adresse,
                date_naissance: formData.date_naissance || null,
            });
            await verifyAuth();
            setMsg({ text: "Profil mis à jour avec succès !", type: "success" });
        } catch (error) {
            const backendMsg = error?.response?.data?.detail || "Erreur lors de la mise à jour du profil.";
            setMsg({ text: backendMsg, type: "danger" });
        }
    };

    const inputStyle = {
        background: "#f8fafc",
        border: "1px solid #e2e8f0",
        color: "#0f172a",
        borderRadius: "10px",
        padding: "0.6rem 1rem",
        fontSize: "0.95rem",
        transition: "all 0.2s ease-in-out",
    };

    return (
        <div className="fade-in pb-4">
            {/* Header */}
            <div className="mb-4">
                <h3 style={{ fontWeight: 800, color: "#0f172a", letterSpacing: "-0.02em", marginBottom: ".25rem" }}>Mon Profil Candidat</h3>
                <p style={{ color: "#64748b", fontSize: ".95rem", margin: 0 }}>
                    Gérez vos informations personnelles et vos coordonnées
                </p>
            </div>

            {msg.text && (
                <div className={`alert alert-${msg.type} alert-dismissible fade show shadow-sm border-0`} role="alert" style={{ borderRadius: "12px" }}>
                    {msg.text}
                    <button type="button" className="btn-close" onClick={() => setMsg({ text: "", type: "" })}></button>
                </div>
            )}

            <div className="row g-4">
                {/* ── Avatar Card ── */}
                <div className="col-lg-4">
                    <div className="glass-card text-center" style={{ padding: "2.5rem 2rem", borderRadius: "16px", border: "1px solid rgba(19, 127, 236, 0.1)" }}>
                        {/* Avatar */}
                        <div style={{ width: 110, height: 110, borderRadius: "50%", background: "linear-gradient(135deg, rgba(19,127,236,.1) 0%, rgba(19,127,236,.05) 100%)", border: "3px solid rgba(19,127,236,.2)", display: "flex", alignItems: "center", justifyContent: "center", margin: "0 auto 1.5rem", fontSize: "2.5rem", fontWeight: 800, color: "#137fec", boxShadow: "0 8px 24px rgba(19,127,236,0.12)" }}>
                            {formData.first_name?.[0]?.toUpperCase()}{formData.last_name?.[0]?.toUpperCase()}
                        </div>

                        <h4 style={{ fontWeight: 800, color: "#0f172a", marginBottom: "0.25rem" }}>
                            {formData.first_name} {formData.last_name}
                        </h4>
                        <p style={{ fontSize: ".9rem", color: "#64748b", marginBottom: "1rem" }}>
                            <i className="bi bi-envelope me-2"></i>{formData.email}
                        </p>

                        {/* Role Badge */}
                        <div style={{ display: "inline-flex", alignItems: "center", gap: "6px", background: "rgba(16,185,129,.1)", color: "#10b981", border: "1px solid rgba(16,185,129,.2)", borderRadius: "30px", padding: ".4rem 1rem", fontSize: ".8rem", fontWeight: 700 }}>
                            <i className="bi bi-person-badge"></i>
                            Candidat
                        </div>

                        {/* Additional Info summary */}
                        <div className="mt-4 pt-4 text-start" style={{ borderTop: "1px dashed #e2e8f0" }}>
                            <p style={{ fontSize: "0.85rem", color: "#64748b", marginBottom: "0.5rem" }}>
                                <i className="bi bi-telephone-fill me-2 text-primary opacity-75"></i>
                                {formData.telephone || <span className="text-muted fst-italic">Non renseigné</span>}
                            </p>
                            <p style={{ fontSize: "0.85rem", color: "#64748b", marginBottom: "0" }}>
                                <i className="bi bi-geo-alt-fill me-2 text-primary opacity-75"></i>
                                {formData.adresse || <span className="text-muted fst-italic">Non renseigné</span>}
                            </p>
                        </div>
                    </div>
                </div>

                {/* ── Form Card ── */}
                <div className="col-lg-8">
                    <div className="glass-card" style={{ padding: "2.5rem", borderRadius: "16px", border: "1px solid #e2e8f0" }}>
                        <h5 style={{ fontWeight: 800, color: "#0f172a", marginBottom: "2rem" }}>
                            <div style={{ display: "inline-flex", width: "40px", height: "40px", borderRadius: "10px", background: "rgba(19, 127, 236, 0.1)", color: "#137fec", alignItems: "center", justifyContent: "center", marginRight: "12px" }}>
                                <i className="bi bi-pencil-square"></i>
                            </div>
                            Éditer mes informations
                        </h5>

                        <form onSubmit={handleSubmit}>
                            <div className="row g-4">
                                <div className="col-md-6">
                                    <label style={{ fontSize: ".85rem", fontWeight: 700, color: "#475569", marginBottom: "0.4rem", display: "flex", alignItems: "center", gap: "6px" }}>
                                        <i className="bi bi-person text-primary"></i> Prénom
                                    </label>
                                    <input name="first_name" className="form-control form-control-lg custom-input"
                                        value={formData.first_name} onChange={handleChange}
                                        style={inputStyle} />
                                </div>

                                <div className="col-md-6">
                                    <label style={{ fontSize: ".85rem", fontWeight: 700, color: "#475569", marginBottom: "0.4rem", display: "flex", alignItems: "center", gap: "6px" }}>
                                        <i className="bi bi-person text-primary"></i> Nom
                                    </label>
                                    <input name="last_name" className="form-control form-control-lg custom-input"
                                        value={formData.last_name} onChange={handleChange}
                                        style={inputStyle} />
                                </div>

                                <div className="col-12">
                                    <label style={{ fontSize: ".85rem", fontWeight: 700, color: "#475569", marginBottom: "0.4rem", display: "flex", alignItems: "center", gap: "6px" }}>
                                        <i className="bi bi-envelope-at text-primary"></i> Adresse Email
                                    </label>
                                    <input type="email" name="email" className="form-control form-control-lg custom-input"
                                        value={formData.email} onChange={handleChange}
                                        style={inputStyle} />
                                </div>

                                <div className="col-md-6">
                                    <label style={{ fontSize: ".85rem", fontWeight: 700, color: "#475569", marginBottom: "0.4rem", display: "flex", alignItems: "center", gap: "6px" }}>
                                        <i className="bi bi-telephone text-primary"></i> Téléphone
                                    </label>
                                    <input type="tel" name="telephone" className="form-control form-control-lg custom-input"
                                        value={formData.telephone} onChange={handleChange}
                                        placeholder="+216 20 000 000"
                                        style={inputStyle} />
                                </div>

                                <div className="col-md-6">
                                    <label style={{ fontSize: ".85rem", fontWeight: 700, color: "#475569", marginBottom: "0.4rem", display: "flex", alignItems: "center", gap: "6px" }}>
                                        <i className="bi bi-calendar-event text-primary"></i> Date de naissance
                                    </label>
                                    <input type="date" name="date_naissance" className="form-control form-control-lg custom-input"
                                        value={formData.date_naissance} onChange={handleChange}
                                        style={inputStyle} />
                                </div>

                                <div className="col-12">
                                    <label style={{ fontSize: ".85rem", fontWeight: 700, color: "#475569", marginBottom: "0.4rem", display: "flex", alignItems: "center", gap: "6px" }}>
                                        <i className="bi bi-geo-alt text-primary"></i> Adresse
                                    </label>
                                    <textarea name="adresse" className="form-control custom-input" rows="3"
                                        value={formData.adresse} onChange={handleChange}
                                        placeholder="Votre adresse complète..."
                                        style={{ ...inputStyle, resize: "none" }}></textarea>
                                </div>
                            </div>

                            {/* Save Button */}
                            <div className="d-flex justify-content-end mt-5 pt-3" style={{ borderTop: "1px solid #f1f5f9" }}>
                                <button type="submit" className="btn btn-primary btn-lg shadow-sm"
                                    style={{ background: "#137fec", border: "none", borderRadius: "10px", fontWeight: 700, padding: "0.75rem 2rem", transition: "all 0.2s ease" }}>
                                    <i className="bi bi-check2-circle me-2"></i>
                                    Sauvegarder les modifications
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            </div>
        </div>
    );
}

export default Profile;