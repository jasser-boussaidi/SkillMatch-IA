
import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useAuth } from "../../context/AuthContext";
import 'bootstrap/dist/css/bootstrap.min.css';
import 'bootstrap-icons/font/bootstrap-icons.css';
import Logo from "../../assets/icons/Logo.png";

function Login() {
    const { login } = useAuth();
    const navigate = useNavigate();
    const [errorMessage, setErrorMessage] = useState("");
    const [fieldErrors, setFieldErrors] = useState({ email: "", password: "" });

    const [formData, setFormData] = useState({
        email: "",
        password: "",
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
        setFormData({ ...formData, [e.target.name]: e.target.value });
        if (fieldErrors[name]) {
            setFieldErrors((prev) => ({ ...prev, [name]: "" }));
        }
        if (errorMessage) {
            setErrorMessage("");
        }
    };

    const handleSubmit = async (e) => {
        e.preventDefault();
        setErrorMessage("");
        const nextErrors = { email: "", password: "" };
        const emailValue = formData.email.trim();
        const passwordValue = formData.password;

        if (!emailValue) {
            nextErrors.email = "Veuillez renseigner votre email.";
        }
        if (!passwordValue) {
            nextErrors.password = "Veuillez renseigner votre mot de passe.";
        }

        if (nextErrors.email || nextErrors.password) {
            setFieldErrors(nextErrors);
            setErrorMessage("Veuillez remplir tous les champs obligatoires.");
            return;
        }

        setFieldErrors({ email: "", password: "" });

        try {
            const result = await login(
                emailValue.toLowerCase(),
                passwordValue
            );

            if (!result.success) {
                setErrorMessage(result.error || "Email ou mot de passe incorrect.");
                setFieldErrors({
                    email: "Email ou mot de passe incorrect.",
                    password: "Email ou mot de passe incorrect.",
                });
                return;
            }

            if (result.user.role === "admin") navigate("/admin");
            else if (result.user.role === "recruteur") navigate("/recruiter/dashboard");
            else if (result.user.role === "candidat") navigate("/candidate/dashboard");
            else {
                setErrorMessage("Rôle utilisateur non reconnu.");
            }
        } catch (error) {
            const backendMessage =
                error?.response?.data?.non_field_errors?.[0] ||
                error?.response?.data?.detail ||
                "Email ou mot de passe incorrect.";

            setErrorMessage(backendMessage);
            setFieldErrors({
                email: "Email ou mot de passe incorrect.",
                password: "Email ou mot de passe incorrect.",
            });
        }
    };

    return (
        <div className="container-fluid min-vh-100 d-flex align-items-center justify-content-center p-3"
            style={{ backgroundColor: "#f6f7f8" }}>
            <div className="row w-100 shadow rounded" style={{ minHeight: "600px", maxWidth: "1000px" }}>

                {/* Left side - Modern Pro Gradient */}
                <div className="col-md-6 d-none d-md-flex flex-column justify-content-between p-5 text-white"
                    style={{ 
                        background: 'linear-gradient(145deg, #137fec, #0b5ed7)',
                        position: "relative", 
                        overflow: "hidden",
                        borderRadius: '12px 0 0 12px'
                    }}>
                    <div style={{ position: 'relative', zIndex: 2 }}>
                        <div className="d-flex justify-content-center mb-5">
                            <img src={Logo} alt="Logo"
                                style={{ filter: "brightness(0) invert(1)", width: "220px" }} />
                        </div>
                        <h1 style={{ fontWeight: 800, fontSize: '2.8rem', lineHeight: 1.1, marginBottom: '2rem', letterSpacing: '-0.02em', textAlign: 'center' }}>
                            Découvrez le futur du recrutement <span style={{ color: '#bae6fd' }}>IA.</span>
                        </h1>
                        <p style={{ fontSize: '1.1rem', opacity: 0.9, lineHeight: 1.6, maxWidth: '400px', margin: '0 auto', textAlign: 'center' }}>
                            Connectez-vous pour piloter vos candidatures ou identifier les meilleurs talents grâce à notre matching intelligent.
                        </p>
                    </div>

                    <div className="d-flex flex-column gap-3" style={{ position: 'relative', zIndex: 2 }}>
                        <div className="d-flex align-items-center gap-3" style={{ background: 'rgba(255,255,255,0.1)', padding: '12px 20px', borderRadius: '14px', backdropFilter: 'blur(10px)' }}>
                            <i className="bi bi-patch-check-fill" style={{ color: '#bae6fd', fontSize: '1.4rem' }}></i>
                            <span style={{ fontWeight: 600 }}>Profils vérifiés </span>
                        </div>
                        <div className="d-flex align-items-center gap-3" style={{ background: 'rgba(255,255,255,0.1)', padding: '12px 20px', borderRadius: '14px', backdropFilter: 'blur(10px)' }}>
                            <i className="bi bi-lightning-charge-fill" style={{ color: '#bae6fd', fontSize: '1.4rem' }}></i>
                            <span style={{ fontWeight: 600 }}>Matching rapide par IA</span>
                        </div>
                    </div>
                    
                    {/* Decorative element */}
                    <div style={{ position: 'absolute', bottom: '-100px', right: '-100px', width: '300px', height: '300px', background: 'rgba(255,255,255,0.05)', borderRadius: '50%' }}></div>
                </div>

                {/* Right side - Clean & Executive */}
                <div className="col-md-6 d-flex align-items-center justify-content-center p-5 bg-white" style={{ borderRadius: '0 12px 12px 0' }}>
                    <div className="w-100" style={{ maxWidth: "380px" }}>
                        <div className="mb-5">
                            <h2 style={{ fontWeight: 800, color: '#0f172a', letterSpacing: '-0.01em' }}>Bon retour !</h2>
                            <p style={{ color: '#64748b', fontWeight: 500 }}>Veuillez entrer vos identifiants pour continuer.</p>
                        </div>

                        <form onSubmit={handleSubmit} noValidate>
                            <div className="mb-4">
                                <label className="form-label" style={{ fontWeight: 700, color: '#475569', fontSize: '0.85rem', textTransform: 'uppercase', letterSpacing: '0.02em' }}>
                                    Adresse e-mail
                                </label>
                                <div style={{ position: "relative" }}>
                                    <div style={{ position: 'absolute', left: '14px', top: '50%', transform: 'translateY(-50%)', color: '#94a3b8' }}>
                                        <i className="bi bi-envelope-fill"></i>
                                    </div>
                                    <input
                                        type="email"
                                        name="email"
                                        className={`form-control ${fieldErrors.email ? "is-invalid" : ""}`}
                                        placeholder="nom@entreprise.com"
                                        value={formData.email}
                                        onChange={handleChange}
                                        required
                                        style={{ 
                                            padding: '12px 12px 12px 42px', 
                                            borderRadius: '12px', 
                                            border: '1px solid #e2e8f0',
                                            fontWeight: 500,
                                            fontSize: '0.95rem'
                                        }}
                                    />
                                    {fieldErrors.email && <i className="bi bi-exclamation-circle-fill" style={errorIconStyle}></i>}
                                </div>
                                {fieldErrors.email && (
                                    <div className="invalid-feedback d-block mt-2" style={{ fontWeight: 600, fontSize: '0.8rem' }}>{fieldErrors.email}</div>
                                )}
                            </div>

                            <div className="mb-4">
                                <label className="form-label" style={{ fontWeight: 700, color: '#475569', fontSize: '0.85rem', textTransform: 'uppercase', letterSpacing: '0.02em' }}>
                                    Mot de passe
                                </label>
                                <div style={{ position: "relative" }}>
                                    <div style={{ position: 'absolute', left: '14px', top: '50%', transform: 'translateY(-50%)', color: '#94a3b8' }}>
                                        <i className="bi bi-shield-lock-fill"></i>
                                    </div>
                                    <input
                                        type="password"
                                        name="password"
                                        className={`form-control ${fieldErrors.password ? "is-invalid" : ""}`}
                                        placeholder="••••••••"
                                        value={formData.password}
                                        onChange={handleChange}
                                        required
                                        style={{ 
                                            padding: '12px 12px 12px 42px', 
                                            borderRadius: '12px', 
                                            border: '1px solid #e2e8f0',
                                            fontWeight: 500,
                                            fontSize: '0.95rem'
                                        }}
                                    />
                                    {fieldErrors.password && <i className="bi bi-exclamation-circle-fill" style={errorIconStyle}></i>}
                                </div>
                                {fieldErrors.password && (
                                    <div className="invalid-feedback d-block mt-2" style={{ fontWeight: 600, fontSize: '0.8rem' }}>{fieldErrors.password}</div>
                                )}
                                <div className="text-end mt-2">
                                    <Link to="/forgot-password" style={{ fontSize: '0.85rem', color: '#137fec', textDecoration: 'none', fontWeight: 600 }}>
                                        Mot de passe oublié ?
                                    </Link>
                                </div>
                            </div>

                            <button type="submit" className="btn w-100 py-3" 
                                style={{ 
                                    background: '#137fec', 
                                    color: '#fff', 
                                    fontWeight: 800, 
                                    borderRadius: '14px', 
                                    border: 'none',
                                    boxShadow: '0 10px 20px rgba(19,127,236,0.2)',
                                    transition: 'all 0.2s'
                                }}>
                                Se connecter <i className="bi bi-arrow-right ms-2"></i>
                            </button>
                        </form>

                        <div className="text-center mt-5">
                            <span style={{ color: '#64748b', fontWeight: 500 }}>Pas encore de compte ?</span>
                            <Link to="/register" className="ms-2" style={{ fontWeight: 700, color: '#137fec', textDecoration: 'none' }}>
                                S'inscrire gratuitement
                            </Link>
                        </div>
                    </div>
                </div>

            </div>
        </div>
    );
}

export default Login;