
import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import api from "../../services/Api";
import "bootstrap/dist/css/bootstrap.min.css";
import "bootstrap-icons/font/bootstrap-icons.css";
import SkillMatchLogo from "../../assets/icons/Logo.png";

function Register() {
    const [role, setRole] = useState("candidate");
    const navigate = useNavigate();
    const [errorMessage, setErrorMessage] = useState("");
    const [fieldErrors, setFieldErrors] = useState({});

    const [formData, setFormData] = useState({
        first_name: "",
        last_name: "",
        email: "",
        password: "",
        password_confirm: "",
        role: "candidat",
        entreprise: "",
    });

    const errorIconStyle = {
        position: "absolute",
        right: "12px",
        top: "50%",
        transform: "translateY(-50%)",
        color: "#dc3545",
        pointerEvents: "none",
        fontSize: "0.95rem",
    };

    const handleChange = (e) => {
        const { name, value } = e.target;
        setFormData({ ...formData, [name]: value });
        if (fieldErrors[name]) {
            setFieldErrors((prev) => ({ ...prev, [name]: "" }));
        }
        if (errorMessage) {
            setErrorMessage("");
        }
    };

    const handleRoleSwitch = (selectedRole) => {
        setRole(selectedRole);
        setFormData({
            ...formData,
            role: selectedRole === "candidate" ? "candidat" : "recruteur",
            entreprise: selectedRole === "candidate" ? "" : formData.entreprise,
        });
        setFieldErrors((prev) => ({ ...prev, entreprise: "" }));
        setErrorMessage("");
    };

    const getFirstPayloadError = (payload) => {
        if (!payload || typeof payload !== "object") return null;
        if (typeof payload.detail === "string") return payload.detail;
        if (Array.isArray(payload.non_field_errors) && payload.non_field_errors.length > 0) {
            return String(payload.non_field_errors[0]);
        }

        for (const value of Object.values(payload)) {
            if (Array.isArray(value) && value.length > 0) return String(value[0]);
            if (typeof value === "string" && value.trim()) return value;
        }
        return null;
    };

    const handleSubmit = async (e) => {
        e.preventDefault();
        setErrorMessage("");
        const nextErrors = {};

        if (!formData.first_name.trim()) nextErrors.first_name = "Ce champ est obligatoire.";
        if (!formData.last_name.trim()) nextErrors.last_name = "Ce champ est obligatoire.";
        if (!formData.email.trim()) nextErrors.email = "Ce champ est obligatoire.";
        if (!formData.password) nextErrors.password = "Ce champ est obligatoire.";
        if (!formData.password_confirm) nextErrors.password_confirm = "Ce champ est obligatoire.";
        if (role === "recruiter" && !formData.entreprise.trim()) {
            nextErrors.entreprise = "Ce champ est obligatoire pour un recruteur.";
        }

        if (formData.password !== formData.password_confirm) {
            nextErrors.password_confirm = "La confirmation du mot de passe ne correspond pas.";
        }

        if (Object.keys(nextErrors).length > 0) {
            setFieldErrors(nextErrors);
            setErrorMessage("Veuillez corriger les champs en rouge.");
            return;
        }

        setFieldErrors({});

        try {
            await api.post("/register/", formData);
            navigate("/login");
        } catch (error) {
            const payload = error?.response?.data;
            const backendFieldErrors = {};
            if (payload && typeof payload === "object") {
                Object.entries(payload).forEach(([key, value]) => {
                    if (Array.isArray(value) && value.length > 0) {
                        backendFieldErrors[key] = String(value[0]);
                    } else if (typeof value === "string") {
                        backendFieldErrors[key] = value;
                    }
                });
            }

            setFieldErrors(backendFieldErrors);
            setErrorMessage(getFirstPayloadError(payload) || "Erreur lors de l'inscription.");
        }
    };

    return (
        <div className="container-fluid min-vh-100 d-flex align-items-center justify-content-center p-3"
            style={{ backgroundColor: "#f6f7f8" }}>
            <div className="row w-100 shadow rounded bg-white overflow-hidden" style={{ minHeight: "700px", maxWidth: "1100px" }}>
                {/* Left side - Modern Pro Gradient (Match Login) */}
                <div className="col-md-6 d-none d-md-flex flex-column justify-content-between p-5 text-white"
                    style={{ 
                        background: 'linear-gradient(145deg, #137fec, #0b5ed7)',
                        position: "relative", 
                        overflow: "hidden",
                        borderRadius: '12px 0 0 12px'
                    }}>
                    <div style={{ position: 'relative', zIndex: 2 }}>
                        <div className="d-flex justify-content-center mb-5">
                            <img src={SkillMatchLogo} alt="Logo"
                                style={{ filter: "brightness(0) invert(1)", width: "200px" }} />
                        </div>
                        <h1 style={{ fontWeight: 800, fontSize: '2.5rem', lineHeight: 1.1, marginBottom: '2rem', letterSpacing: '-0.02em', textAlign: 'center' }}>
                            Rejoignez le futur du <span style={{ color: '#bae6fd' }}>Recrutement.</span>
                        </h1>
                        <p style={{ fontSize: '1.1rem', opacity: 0.9, lineHeight: 1.6, maxWidth: '400px', margin: '0 auto', textAlign: 'center' }}>
                            Créez votre compte en quelques secondes et accédez aux meilleures opportunités propulsées par l'intelligence artificielle.
                        </p>
                    </div>

                    <div className="d-flex flex-column gap-3" style={{ position: 'relative', zIndex: 2 }}>
                        <div className="d-flex align-items-center gap-3" style={{ background: 'rgba(255,255,255,0.1)', padding: '12px 20px', borderRadius: '14px', backdropFilter: 'blur(10px)' }}>
                            <i className="bi bi-patch-check-fill" style={{ color: '#bae6fd', fontSize: '1.4rem' }}></i>
                            <span style={{ fontWeight: 600 }}>Accès illimité aux offres</span>
                        </div>
                        <div className="d-flex align-items-center gap-3" style={{ background: 'rgba(255,255,255,0.1)', padding: '12px 20px', borderRadius: '14px', backdropFilter: 'blur(10px)' }}>
                            <i className="bi bi-lightning-charge-fill" style={{ color: '#bae6fd', fontSize: '1.4rem' }}></i>
                            <span style={{ fontWeight: 600 }}>Analyse de profil par IA</span>
                        </div>
                    </div>
                </div>

                {/* Right side - Clean & Executive */}
                <div className="col-md-6 d-flex align-items-center justify-content-center p-5 bg-white overflow-auto" style={{ borderRadius: '0 12px 12px 0', maxHeight: '100%' }}>
                    <div className="w-100" style={{ maxWidth: "420px" }}>
                        <div className="mb-4">
                            <h2 style={{ fontWeight: 800, color: '#0f172a', letterSpacing: '-0.01em', margin: 0 }}>Créer un compte</h2>
                            <p style={{ color: '#64748b', fontWeight: 500, fontSize: '0.9rem' }}>Choisissez votre profil pour commencer.</p>
                        </div>

                        {/* Modern Role Selector */}
                        <div className="p-1 mb-4 d-flex" style={{ background: '#f1f5f9', borderRadius: '14px' }}>
                            <button 
                                type="button"
                                onClick={() => handleRoleSwitch("candidate")}
                                className="border-0 py-2 flex-grow-1"
                                style={{ 
                                    borderRadius: '11px', 
                                    fontWeight: 700, 
                                    fontSize: '0.85rem',
                                    transition: 'all 0.2s',
                                    background: role === 'candidate' ? '#fff' : 'transparent',
                                    color: role === 'candidate' ? '#137fec' : '#64748b',
                                    boxShadow: role === 'candidate' ? '0 4px 10px rgba(0,0,0,0.05)' : 'none'
                                }}
                            >
                                <i className="bi bi-person-fill me-2"></i>Candidat
                            </button>
                            <button 
                                type="button"
                                onClick={() => handleRoleSwitch("recruiter")}
                                className="border-0 py-2 flex-grow-1"
                                style={{ 
                                    borderRadius: '11px', 
                                    fontWeight: 700, 
                                    fontSize: '0.85rem',
                                    transition: 'all 0.2s',
                                    background: role === 'recruiter' ? '#fff' : 'transparent',
                                    color: role === 'recruiter' ? '#137fec' : '#64748b',
                                    boxShadow: role === 'recruiter' ? '0 4px 10px rgba(0,0,0,0.05)' : 'none'
                                }}
                            >
                                <i className="bi bi-building-fill me-2"></i>Recruteur
                            </button>
                        </div>

                        <form onSubmit={handleSubmit} noValidate>
                            <div className="row g-3 mb-3">
                                <div className="col-6">
                                    <label className="form-label small fw-bold text-muted text-uppercase">Prénom</label>
                                    <div style={{ position: "relative" }}>
                                        <input type="text" name="first_name"
                                            className={`form-control ${fieldErrors.first_name ? "is-invalid" : ""}`}
                                            placeholder="John" value={formData.first_name}
                                            onChange={handleChange} required
                                            style={{ borderRadius: '12px', padding: '10px 14px', border: '1px solid #e2e8f0' }} />
                                    </div>
                                    {fieldErrors.first_name && <div className="invalid-feedback d-block mt-1 font-weight-bold" style={{ fontSize: '0.75rem' }}>{fieldErrors.first_name}</div>}
                                </div>
                                <div className="col-6">
                                    <label className="form-label small fw-bold text-muted text-uppercase">Nom</label>
                                    <div style={{ position: "relative" }}>
                                        <input type="text" name="last_name" className={`form-control ${fieldErrors.last_name ? "is-invalid" : ""}`}
                                            placeholder="Doe" value={formData.last_name}
                                            onChange={handleChange} required
                                            style={{ borderRadius: '12px', padding: '10px 14px', border: '1px solid #e2e8f0' }} />
                                    </div>
                                    {fieldErrors.last_name && <div className="invalid-feedback d-block mt-1 font-weight-bold" style={{ fontSize: '0.75rem' }}>{fieldErrors.last_name}</div>}
                                </div>
                            </div>

                            <div className="mb-3">
                                <label className="form-label small fw-bold text-muted text-uppercase">Email</label>
                                <div style={{ position: "relative" }}>
                                    <div style={{ position: 'absolute', left: '14px', top: '50%', transform: 'translateY(-50%)', color: '#94a3b8' }}>
                                        <i className="bi bi-envelope-fill"></i>
                                    </div>
                                    <input type="email" name="email" className={`form-control ${fieldErrors.email ? "is-invalid" : ""}`}
                                        placeholder="john@example.com" value={formData.email}
                                        onChange={handleChange} required
                                        style={{ borderRadius: '12px', padding: '10px 14px 10px 42px', border: '1px solid #e2e8f0' }} />
                                </div>
                                {fieldErrors.email && <div className="invalid-feedback d-block mt-1 font-weight-bold" style={{ fontSize: '0.75rem' }}>{fieldErrors.email}</div>}
                            </div>

                            <div className="row g-3 mb-3">
                                <div className="col-6">
                                    <label className="form-label small fw-bold text-muted text-uppercase">Mot de passe</label>
                                    <div style={{ position: "relative" }}>
                                        <input type="password" name="password" className={`form-control ${fieldErrors.password ? "is-invalid" : ""}`}
                                            placeholder="••••••••" value={formData.password}
                                            onChange={handleChange} required
                                            style={{ borderRadius: '12px', padding: '10px 14px', border: '1px solid #e2e8f0' }} />
                                    </div>
                                </div>
                                <div className="col-6">
                                    <label className="form-label small fw-bold text-muted text-uppercase">Confirmer</label>
                                    <div style={{ position: "relative" }}>
                                        <input type="password" name="password_confirm" className={`form-control ${fieldErrors.password_confirm ? "is-invalid" : ""}`}
                                            placeholder="••••••••" value={formData.password_confirm}
                                            onChange={handleChange} required
                                            style={{ borderRadius: '12px', padding: '10px 14px', border: '1px solid #e2e8f0' }} />
                                    </div>
                                </div>
                                {(fieldErrors.password || fieldErrors.password_confirm) && (
                                    <div className="col-12">
                                        <div className="invalid-feedback d-block mt-0 font-weight-bold" style={{ fontSize: '0.75rem' }}>{fieldErrors.password || fieldErrors.password_confirm}</div>
                                    </div>
                                )}
                            </div>

                            {role === "recruiter" && (
                                <div className="mb-4 fade-in">
                                    <label className="form-label small fw-bold text-muted text-uppercase">Nom de l'entreprise</label>
                                    <div style={{ position: "relative" }}>
                                        <div style={{ position: 'absolute', left: '14px', top: '50%', transform: 'translateY(-50%)', color: '#94a3b8' }}>
                                            <i className="bi bi-building-fill"></i>
                                        </div>
                                        <input type="text" name="entreprise" className={`form-control ${fieldErrors.entreprise ? "is-invalid" : ""}`}
                                            placeholder="ex: SkillMatch Inc." value={formData.entreprise}
                                            onChange={handleChange} required
                                            style={{ borderRadius: '12px', padding: '10px 14px 10px 42px', border: '1px solid #e2e8f0' }} />
                                    </div>
                                    {fieldErrors.entreprise && <div className="invalid-feedback d-block mt-1 font-weight-bold" style={{ fontSize: '0.75rem' }}>{fieldErrors.entreprise}</div>}
                                </div>
                            )}

                            <button type="submit" className="btn w-100 py-3 mt-2" 
                                style={{ 
                                    background: '#137fec', 
                                    color: '#fff', 
                                    fontWeight: 800, 
                                    borderRadius: '14px', 
                                    border: 'none',
                                    boxShadow: '0 10px 20px rgba(19,127,236,0.2)',
                                    transition: 'all 0.2s'
                                }}>
                                Créer mon compte <i className="bi bi-arrow-right ms-2"></i>
                            </button>
                        </form>

                        <div className="text-center mt-4">
                            <span style={{ color: '#64748b', fontWeight: 500 }}>Vous avez déjà un compte ?</span>
                            <Link to="/login" className="ms-2" style={{ fontWeight: 700, color: '#137fec', textDecoration: 'none' }}>
                                Se connecter
                            </Link>
                        </div>
                    </div>
                </div>
            </div>
        </div>
    );
}

export default Register;