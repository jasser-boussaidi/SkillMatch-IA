
import React from 'react';
import { Link } from 'react-router-dom';
import "bootstrap/dist/css/bootstrap.min.css";

const NotFound = () => {
    return (
        <div style={{
            height: "100vh",
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
            justifyContent: "center",
            backgroundColor: "#f6f7f8",
            fontFamily: "Manrope, sans-serif"
        }}>
            <h1 style={{ fontSize: "6rem", fontWeight: 900, color: "#137fec", margin: 0 }}>404</h1>
            <h3 style={{ fontWeight: 800, color: "#0f172a", marginBottom: "1rem" }}>Page non trouvée</h3>
            <p style={{ color: "#64748b", maxWidth: "400px", textAlign: "center", marginBottom: "2rem" }}>
                Désolé, la page que vous recherchez n'existe pas ou a été déplacée.
            </p>
            <Link to="/" style={{
                backgroundColor: "#137fec",
                color: "#fff",
                padding: ".8rem 2rem",
                borderRadius: 12,
                textDecoration: "none",
                fontWeight: 700,
                boxShadow: "0 4px 12px rgba(19,127,236,0.2)"
            }}>
                Retour à l'accueil
            </Link>
        </div>
    );
};

export default NotFound;