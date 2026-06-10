import React, { useState } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import api from '../../services/Api';
import Logo from "../../assets/icons/Logo.png";

function ResetPasswordConfirm() {
    const { uid, token } = useParams();
    const navigate = useNavigate();
    const [password, setPassword] = useState('');
    const [confirmPassword, setConfirmPassword] = useState('');
    const [message, setMessage] = useState('');
    const [error, setError] = useState('');
    const [loading, setLoading] = useState(false);

    const handleSubmit = async (e) => {
        e.preventDefault();
        if (password !== confirmPassword) {
            setError("Les mots de passe ne correspondent pas.");
            return;
        }

        setLoading(true);
        setMessage('');
        setError('');

        try {
            const response = await api.post(`/password-reset-confirm/${uid}/${token}/`, { password });
            setMessage(response.data.message);
            setTimeout(() => navigate('/login'), 3000);
        } catch (err) {
            setError(err.response?.data?.error || "Une erreur s'est produite ou le lien a expiré.");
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
                
                <h2 className="text-center fw-bold mb-3" style={{ color: '#0f172a' }}>Nouveau mot de passe</h2>
                <p className="text-center text-muted mb-4">
                    Veuillez saisir votre nouveau mot de passe ci-dessous.
                </p>

                {message && <div className="alert alert-success">{message}</div>}
                {error && <div className="alert alert-danger">{error}</div>}

                <form onSubmit={handleSubmit}>
                    <div className="mb-3">
                        <label className="form-label fw-bold small text-uppercase">Nouveau Mot de passe</label>
                        <input
                            type="password"
                            className="form-control py-3"
                            placeholder="••••••••"
                            value={password}
                            onChange={(e) => setPassword(e.target.value)}
                            required
                            style={{ borderRadius: "12px" }}
                        />
                    </div>
                    <div className="mb-4">
                        <label className="form-label fw-bold small text-uppercase">Confirmer le mot de passe</label>
                        <input
                            type="password"
                            className="form-control py-3"
                            placeholder="••••••••"
                            value={confirmPassword}
                            onChange={(e) => setConfirmPassword(e.target.value)}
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
                        {loading ? "Réinitialisation..." : "Réinitialiser le mot de passe"}
                    </button>
                </form>
            </div>
        </div>
    );
}

export default ResetPasswordConfirm;
