import React, { useState, useEffect } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { useAuth } from "../../context/AuthContext";
import SkillMatchLogo from "../../assets/icons/Logo1.png";
import NotificationBell from "../common/NotificationBell";

const Sidebar = ({ isOpen, onClose }) => {
    const { user, logout } = useAuth();
    const location = useLocation();
    const navigate = useNavigate();

    const [isDesktop, setIsDesktop] = useState(window.innerWidth > 1024);

    useEffect(() => {
        const handleResize = () => setIsDesktop(window.innerWidth > 1024);
        window.addEventListener("resize", handleResize);
        return () => window.removeEventListener("resize", handleResize);
    }, []);

    const handleLogout = () => {
        logout();
        navigate("/login", { replace: true });
    };

    const handleLinkClick = () => {
        if (!isDesktop) onClose();
    };

    const searchParams = new URLSearchParams(location.search);
    const sourceParam = searchParams.get("source");
    const isCandidateDetailPath = location.pathname.startsWith("/recruiter/candidates");
    const isSuiviPath = location.pathname.startsWith("/recruiter/applications") || (isCandidateDetailPath && sourceParam !== "comparatif");
    const isComparativePath = location.pathname.startsWith("/recruiter/comparative") || (isCandidateDetailPath && sourceParam === "comparatif");

    
    let navItems = [];
    if (user?.role === "admin") {
        navItems = [
            { icon: "bi-speedometer2", label: "Tableau de bord", path: "/admin/dashboard" },
            { icon: "bi-people", label: "Users", path: "/admin/users" },
            { icon: "bi-journal-text", label: "Logs Système", path: "/admin/logs" },
            { icon: "bi-graph-up-arrow", label: "Métriques IA", path: "/admin/metrics" },
        ];
    } else if (user?.role === "recruteur") {
        navItems = [
            { icon: "bi-speedometer2", label: "Tableau de bord", path: "/recruiter/dashboard" },
            { icon: "bi-briefcase", label: "Mes Offres", path: "/recruiter/jobs" },
            { icon: "bi-list-check", label: "Suivi des candidatures", path: "/recruiter/applications", activeKey: "suivi" },
            { icon: "bi-bar-chart-line", label: "Analyse comparative", path: "/recruiter/comparative", activeKey: "comparative" },
            { icon: "bi-bell", label: "Historique Notifications", path: "/recruiter/notifications" },
            { icon: "bi-person", label: "Profil", path: "/recruiter/profile" },
        ];
    } else {
        navItems = [
            { icon: "bi-speedometer2", label: "Accueil", path: "/candidate/dashboard" },
            { icon: "bi-search", label: "Offres d'emploi", path: "/candidate/jobs" },
            { icon: "bi-briefcase", label: "Mes Candidatures", path: "/candidate/applications" },
            { icon: "bi-person", label: "Profil", path: "/candidate/profile" },
        ];
    }

    return (
        <div style={{ 
            width: "280px", 
            background: "#fff", 
            borderRight: "1px solid #f1f5f9", 
            display: "flex", 
            flexDirection: "column", 
            flexShrink: 0, 
            position: "fixed", 
            top: 0, 
            left: 0, 
            bottom: 0, 
            zIndex: 1050,
            boxSizing: "border-box",
            boxShadow: '4px 0 24px rgba(0,0,0,0.02)',
            transform: isDesktop ? "translateX(0)" : (isOpen ? "translateX(0)" : "translateX(-100%)"),
            transition: "transform 0.3s ease-in-out"
        }}>
            {/* Logo */}
            <div style={{ padding: "1.5rem", display: "flex", alignItems: "center", gap: ".75rem", flexShrink: 0 }}>
                <img src={SkillMatchLogo} alt="Logo" style={{ width: 36 }} />
                <span style={{ fontWeight: 800, fontSize: "1.1rem", color: "#0f172a" }}>
                    Skill<span style={{ color: "#137fec" }}>Match</span>
                </span>
            </div>

            {/* Nav - Scrollable content */}
            <nav style={{ 
                padding: "0 .75rem", 
                display: "flex", 
                flexDirection: "column", 
                gap: ".3rem", 
                flex: 1, 
                overflowY: "auto",
                msOverflowStyle: 'none',
                scrollbarWidth: 'none'
            }}>
                <style>{`
                    nav::-webkit-scrollbar {
                        display: none;
                    }
                `}</style>
                
                {navItems.map((item, idx) => {
                    const isActive = item.activeKey === "suivi"
                        ? isSuiviPath
                        : item.activeKey === "comparative"
                            ? isComparativePath
                            : location.pathname === item.path;

                    return (
                        <Link key={idx} to={item.path} 
                            onClick={handleLinkClick}
                            style={{
                            display: "flex", alignItems: "center", gap: ".75rem",
                            padding: ".75rem 1rem", borderRadius: 12, textDecoration: "none",
                            background: isActive ? "rgba(19,127,236,.1)" : "transparent",
                            color: isActive ? "#137fec" : "#64748b",
                            fontWeight: isActive ? 600 : 400,
                            transition: 'all 0.2s'
                        }}>
                            <i className={`bi ${item.icon}`} style={{ fontSize: '1.1rem' }}></i>
                            {item.label}
                        </Link>
                    );
                })}
            </nav>

            {/* Footer - Strictly at the bottom, no scroll */}
            <div style={{ 
                padding: "1.25rem 1.5rem", 
                borderTop: "1px solid #f1f5f9", 
                background: '#fff',
                flexShrink: 0 
            }}>
                <div style={{ display: "flex", alignItems: "center", gap: ".75rem", marginBottom: '1.25rem' }}>
                    <div style={{ 
                        width: 42, height: 42, borderRadius: "12px", 
                        background: "rgba(19,127,236,.08)", 
                        border: "1px solid rgba(19,127,236,.15)", 
                        display: "flex", alignItems: "center", justifyContent: "center",
                        flexShrink: 0 
                    }}>
                        <i className="bi bi-person-fill" style={{ color: "#137fec", fontSize: '1.3rem' }}></i>
                    </div>
                    <div style={{ flex: 1, overflow: "hidden" }}>
                        <div style={{ fontWeight: 800, fontSize: ".9rem", color: "#0f172a", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>
                            {user?.first_name} {user?.last_name}
                        </div>
                        <div style={{ fontSize: ".75rem", color: "#64748b", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap", fontWeight: 500 }}>
                            {user?.email}
                        </div>
                    </div>
                </div>
                <button 
                    onClick={handleLogout}
                    style={{ 
                        width: "100%", 
                        background: "#fff1f2", 
                        color: "#e11d48", 
                        border: "none", 
                        borderRadius: 12, 
                        padding: ".75rem", 
                        fontSize: ".85rem", 
                        fontWeight: 700, 
                        cursor: "pointer",
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        gap: '10px',
                        transition: 'all 0.2s'
                    }}
                    className="logout-btn"
                >
                    <i className="bi bi-box-arrow-right" style={{ fontSize: '1.1rem' }}></i>
                    Déconnexion
                </button>
            </div>
        </div>

    );
};

export default Sidebar;