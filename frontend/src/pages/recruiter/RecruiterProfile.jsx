
import { useState, useEffect } from "react";
import { useAuth } from "../../context/AuthContext";
import api from "../../services/Api";
import "bootstrap/dist/css/bootstrap.min.css";
import "bootstrap-icons/font/bootstrap-icons.css";

function RecruiterProfile() {
    const { user, verifyAuth } = useAuth();
    const [msg, setMsg] = useState({ text: "", type: "" });
    const [formData, setFormData] = useState({
        first_name: user?.first_name || "",
        last_name: user?.last_name || "",
        email: user?.email || "",
        entreprise: user?.entreprise || "",
        poste: user?.poste || "",
        secteur_activite: user?.secteur_activite || "",
    });

    useEffect(() => {
        if (user) {
            setFormData({
                first_name: user.first_name,
                last_name: user.last_name,
                email: user.email,
                entreprise: user.entreprise || "",
                
                poste: user.poste || "",
                secteur_activite: user.secteur_activite || "",
            });
        }
    }, [user]);

    const handleChange = (e) => {
        setFormData({ ...formData, [e.target.name]: e.target.value });
    };

    const handleUpdate = async (e) => {
        e.preventDefault();
        setMsg({ text: "", type: "" });

        try {
            await api.patch("/me/", formData);
            await verifyAuth();
            setMsg({ text: "Profil mis à jour avec succès !", type: "success" });
        } catch (err) {
            const backendMsg = err?.response?.data?.entreprise?.[0] || "Erreur lors de la mise à jour.";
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
            <div className="mb-4">
                <h3 style={{ fontWeight: 800, color: "#0f172a", letterSpacing: "-0.02em", marginBottom: ".25rem" }}>Mon Profil Recruteur</h3>
                <p style={{ color: "#64748b", margin: 0, fontSize: ".95rem" }}>Gérez vos informations personnelles et préférences</p>
            </div>

            {msg.text && (
                <div className={`alert alert-${msg.type} alert-dismissible fade show shadow-sm border-0`} role="alert" style={{ borderRadius: "12px" }}>
                    {msg.text}
                    <button type="button" className="btn-close" onClick={() => setMsg({ text: "", type: "" })}></button>
                </div>
            )}

            <div className="row g-4">
                <div className="col-lg-4">
                    <div className="glass-card text-center" style={{ padding: "2.5rem 2rem", borderRadius: "16px", border: "1px solid rgba(19, 127, 236, 0.1)" }}>
                        <div style={{ width: 110, height: 110, borderRadius: "50%", background: "linear-gradient(135deg, rgba(19,127,236,.1) 0%, rgba(19,127,236,.05) 100%)", border: "3px solid rgba(19,127,236,.2)", margin: "0 auto 1.5rem", display: "flex", alignItems: "center", justifyContent: "center", boxShadow: "0 8px 24px rgba(19,127,236,0.12)" }}>
                            <i className="bi bi-person-fill" style={{ fontSize: "3rem", color: "#137fec" }}></i>
                        </div>
                        <h4 style={{ fontWeight: 800, color: "#0f172a", marginBottom: "0.25rem" }}>
                            {user?.first_name} {user?.last_name}
                        </h4>
                        <p style={{ fontSize: ".9rem", color: "#64748b", marginBottom: "1rem" }}>
                            <i className="bi bi-envelope me-2"></i>{user?.email}
                        </p>
                        
                        <div style={{ display: "inline-flex", alignItems: "center", gap: "6px", background: "rgba(19,127,236,.1)", color: "#137fec", border: "1px solid rgba(19,127,236,.2)", borderRadius: "30px", padding: ".4rem 1rem", fontSize: ".8rem", fontWeight: 700, textTransform: "uppercase" }}>
                            <i className="bi bi-briefcase-fill"></i>
                            {user?.role}
                        </div>

                        {/* Additional Info summary */}
                        <div className="mt-4 pt-4 text-start" style={{ borderTop: "1px dashed #e2e8f0" }}>
                           
                            <p style={{ fontSize: "0.85rem", color: "#64748b", marginBottom: "0" }}>
                                <i className="bi bi-building-fill me-2 text-primary opacity-75"></i>
                                {formData.entreprise || <span className="text-muted fst-italic">Non renseigné</span>}
                            </p>
                        </div>
                    </div>
                </div>

                <div className="col-lg-8">
                    <div className="glass-card" style={{ padding: "2.5rem", borderRadius: "16px", border: "1px solid #e2e8f0" }}>
                        <h5 style={{ fontWeight: 800, color: "#0f172a", marginBottom: "2rem" }}>
                            <div style={{ display: "inline-flex", width: "40px", height: "40px", borderRadius: "10px", background: "rgba(19, 127, 236, 0.1)", color: "#137fec", alignItems: "center", justifyContent: "center", marginRight: "12px" }}>
                                <i className="bi bi-pencil-square"></i>
                            </div>
                            Modifier les informations
                        </h5>
                        <form onSubmit={handleUpdate}>
                            <div className="row g-4">
                                <div className="col-md-6">
                                    <label style={{ fontSize: ".85rem", fontWeight: 700, color: "#475569", marginBottom: "0.4rem", display: "flex", alignItems: "center", gap: "6px" }}>
                                        <i className="bi bi-person text-primary"></i> Prénom
                                    </label>
                                    <input type="text" name="first_name" className="form-control" value={formData.first_name} onChange={handleChange} required style={inputStyle} />
                                </div>
                                <div className="col-md-6">
                                    <label style={{ fontSize: ".85rem", fontWeight: 700, color: "#475569", marginBottom: "0.4rem", display: "flex", alignItems: "center", gap: "6px" }}>
                                        <i className="bi bi-person text-primary"></i> Nom
                                    </label>
                                    <input type="text" name="last_name" className="form-control" value={formData.last_name} onChange={handleChange} required style={inputStyle} />
                                </div>
                                <div className="col-md-6">
                                    <label style={{ fontSize: ".85rem", fontWeight: 700, color: "#475569", marginBottom: "0.4rem", display: "flex", alignItems: "center", gap: "6px" }}>
                                        <i className="bi bi-envelope-at text-primary"></i> Email
                                    </label>
                                    <input type="email" name="email" className="form-control" value={formData.email} onChange={handleChange} required style={inputStyle} />
                                </div>
                              
                                
                                <div className="col-12 mt-4">
                                    <h6 style={{ fontSize: "0.95rem", fontWeight: 700, color: "#0f172a", borderBottom: "1px solid #e2e8f0", paddingBottom: "0.5rem", marginBottom: "1rem" }}>Informations Professionnelles</h6>
                                </div>

                                <div className="col-12">
                                    <label style={{ fontSize: ".85rem", fontWeight: 700, color: "#475569", marginBottom: "0.4rem", display: "flex", alignItems: "center", gap: "6px" }}>
                                        <i className="bi bi-building text-primary"></i> Société
                                    </label>
                                    <input type="text" name="entreprise" className="form-control" value={formData.entreprise} onChange={handleChange} required style={inputStyle} />
                                </div>
                                <div className="col-md-6">
                                    <label style={{ fontSize: ".85rem", fontWeight: 700, color: "#475569", marginBottom: "0.4rem", display: "flex", alignItems: "center", gap: "6px" }}>
                                        <i className="bi bi-diagram-3 text-primary"></i> Secteur d'activité
                                    </label>
                                    <input type="text" name="secteur_activite" className="form-control" value={formData.secteur_activite} onChange={handleChange} style={inputStyle} placeholder="Ex: IT, Finance..." />
                                </div>
                                <div className="col-md-6">
                                    <label style={{ fontSize: ".85rem", fontWeight: 700, color: "#475569", marginBottom: "0.4rem", display: "flex", alignItems: "center", gap: "6px" }}>
                                        <i className="bi bi-person-workspace text-primary"></i> Poste
                                    </label>
                                    <input type="text" name="poste" className="form-control" value={formData.poste} onChange={handleChange} style={inputStyle} placeholder="Ex: DRH, Manager..." />
                                </div>
                            </div>
                            
                            <div className="d-flex justify-content-end mt-5 pt-3" style={{ borderTop: "1px solid #f1f5f9" }}>
                                <button type="submit" className="btn btn-primary btn-lg shadow-sm"
                                    style={{ background: "#137fec", border: "none", borderRadius: "10px", fontWeight: 700, padding: "0.75rem 2rem", transition: "all 0.2s ease" }}>
                                    <i className="bi bi-check2-circle me-2"></i>
                                    Mettre à jour mon profil
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            </div>
        </div>
    );
}

export default RecruiterProfile;