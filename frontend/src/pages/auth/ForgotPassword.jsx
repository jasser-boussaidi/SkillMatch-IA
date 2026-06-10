import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import api from '../../services/Api';
import Logo from "../../assets/icons/Logo.png";

function ForgotPassword() {
    const [email, setEmail] = useState('');
    const [message, setMessage] = useState('');
    const [error, setError] = useState('');
    const [loading, setLoading] = useState(false);

    const handleSubmit = async (e) => {
        e.preventDefault();
        setLoading(true);
        setMessage('');
        setError('');

        try {
            const response = await api.post('/password-reset/', { email });
            setMessage(response.data.message);
        } catch (err) {
            setError(err.response?.data?.error || "Une erreur s'est produite.");
        } finally {
            setLoading(false);
        }
    };

    return (
        <div className="container-fluid min-vh-100 d-flex align-items-center justify-content-center p-3"
            style={{ backgroundColor: "#f6f7f8" }}>
            <div className="card shadow border-0 p-5" style={{ maxWidth: "450px", borderRadius: "20px" }}>
                <div className="text-center mb-4">
                    <img src={Logo} alt="Logo" style={{ width: "150px" }} />
                </div>
                
                <h2 className="text-center fw-bold mb-3" style={{ color: '#0f172a' }}>Mot de passe oublié</h2>
                <p className="text-center text-muted mb-4">
                    Entrez votre adresse e-mail et nous vous enverrons un lien pour réinitialiser votre mot de passe.
                </p>

                {message && <div className="alert alert-success">{message}</div>}
                {error && <div className="alert alert-danger">{error}</div>}

                <form onSubmit={handleSubmit}>
                    <div className="mb-4">
                        <label className="form-label fw-bold small text-uppercase">Adresse Email</label>
                        <input
                            type="email"
                            className="form-control py-3"
                            placeholder="exemple@mail.com"
                            value={email}
                            onChange={(e) => setEmail(e.target.value)}
                            required
                            style={{ borderRadius: "12px" }}
                        />
                    </div>
                    <button 
                        type="submit" 
                        className="btn btn-primary w-100 py-3 fw-bold" 
                        disabled={loading}
                        style={{ borderRadius: "14px", background: "#137fec", border: "none" }}
                    >
                        {loading ? "Envoi en cours..." : "Envoyer le lien"}
                    </button>
                </form>

                <div className="text-center mt-4">
                    <Link to="/login" className="text-decoration-none fw-bold" style={{ color: "#137fec" }}>
                        Retour à la connexion
                    </Link>
                </div>
            </div>
        </div>
    );
}

export default ForgotPassword;
