import React, { useState } from 'react';
import { useNotification } from '../../context/NotificationContext';
import 'bootstrap/dist/css/bootstrap.min.css';

const IDENTITY_MARKER = "Attention : Incohérence d'identité détectée.";

const parseNotificationMessage = (message = '', alerteIdentite = false) => {
    const normalized = String(message).trim();
    const markerIndex = normalized.indexOf(IDENTITY_MARKER);
    if (markerIndex !== -1) {
        return {
            main: normalized.slice(0, markerIndex).replace(/⚠️\s*/g, '').trim(),
            showIdentity: true,
        };
    }
    return { main: normalized, showIdentity: alerteIdentite === true };
};

const Notifications = () => {
    const { notifications, markAsRead, loading } = useNotification();
    const [filter, setFilter] = useState('all'); 

    const filteredNotifs = filter === 'unread' 
        ? notifications.filter(n => !n.lu)
        : notifications;

    const getIconInfo = (notif) => {
        if (notif.alerte_identite) {
            return { icon: 'bi-exclamation-triangle-fill', color: '#ef4444', bg: 'rgba(239, 68, 68, 0.1)' };
        }
        const msg = (notif.message || '').toLowerCase();
        if (msg.includes('candidature') || msg.includes('cv')) {
            return { icon: 'bi-file-person', color: '#137fec', bg: 'rgba(19, 127, 236, 0.1)' };
        }
        if (msg.includes('succès') || msg.includes('acceptée') || msg.includes('analysée')) {
            return { icon: 'bi-check-circle', color: '#10b981', bg: 'rgba(16, 185, 129, 0.1)' };
        }
        if (msg.includes('refus')) {
            return { icon: 'bi-x-circle', color: '#ef4444', bg: 'rgba(239, 68, 68, 0.1)' };
        }
        if (msg.includes('système') || msg.includes('rapport')) {
            return { icon: 'bi-gear', color: '#8b5cf6', bg: 'rgba(139, 92, 246, 0.1)' };
        }
        return { icon: 'bi-bell', color: '#64748b', bg: '#f1f5f9' };
    };

    const formatDate = (dateStr) => {
        const d = new Date(dateStr);
        const options = { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' };
        return d.toLocaleDateString("fr-FR", options);
    };

    return (
        <div className="container-fluid pb-5" style={{ padding: "0" }}>
            <div className="d-flex justify-content-between align-items-end mb-4">
                <div>
                    <h2 style={{ fontWeight: 800, color: "#0f172a", margin: 0, letterSpacing: '-0.02em' }}>Centre de Notifications</h2>
                    <p style={{ color: "#64748b", fontSize: "0.95rem", margin: 0, marginTop: "4px" }}>
                        Gardez un œil sur toute l'activité de vos offres et candidats.
                    </p>
                </div>
            </div>

            <div className="card border-0 shadow-sm" style={{ borderRadius: '16px' }}>
                <div className="card-header bg-white border-0 p-4 pb-0">
                    <ul className="nav nav-tabs border-0 gap-4" style={{ fontSize: '0.9rem', fontWeight: 600 }}>
                        <li className="nav-item">
                            <button 
                                className={`nav-link border-0 p-0 pb-3 position-relative ${filter === 'all' ? 'active text-primary' : 'text-muted'}`}
                                onClick={() => setFilter('all')}
                                style={{ background: 'none' }}
                            >
                                <i className="bi bi-inbox me-2"></i>Toutes 
                                {filter === 'all' && <div className="position-absolute bottom-0 start-0 w-100 bg-primary" style={{ height: '3px', borderRadius: '3px 3px 0 0' }}></div>}
                            </button>
                        </li>
                        <li className="nav-item">
                            <button 
                                className={`nav-link border-0 p-0 pb-3 position-relative ${filter === 'unread' ? 'active text-primary' : 'text-muted'}`}
                                onClick={() => setFilter('unread')}
                                style={{ background: 'none' }}
                            >
                                <i className="bi bi-bell-fill me-2"></i>Non lues
                                {filter === 'unread' && <div className="position-absolute bottom-0 start-0 w-100 bg-primary" style={{ height: '3px', borderRadius: '3px 3px 0 0' }}></div>}
                            </button>
                        </li>
                    </ul>
                </div>

                <div className="card-body p-0">
                    {loading && notifications.length === 0 ? (
                        
                        null
                    ) : filteredNotifs.length === 0 ? (
                        <div style={{ padding: "4rem", textAlign: "center", color: "#64748b" }}>
                            <div style={{ width: '80px', height: '80px', background: '#f8fafc', borderRadius: '50%', display: 'flex', alignItems: 'center', justifyContent: 'center', margin: '0 auto 1.5rem', border: '1px dashed #cbd5e1' }}>
                                <i className="bi bi-bell-slash text-muted" style={{ fontSize: "2.5rem" }}></i>
                            </div>
                            <h5 style={{ fontWeight: 700, color: "#0f172a" }}>Tout est calme</h5>
                            <p className="mb-0">Vous n'avez aucune notification à afficher pour le moment.</p>
                        </div>
                    ) : (
                        <ul style={{ listStyle: "none", margin: 0, padding: 0 }}>
                            {filteredNotifs.map((notif) => {
                                const info = getIconInfo(notif);
                                const parsed = parseNotificationMessage(notif.message, notif.alerte_identite);
                                return (
                                    <li key={notif.id} className="notification-row transition-hover"
                                        style={{
                                            padding: "1.25rem 1.5rem",
                                            borderBottom: "1px solid #f1f5f9",
                                            background: notif.lu ? "#fff" : "linear-gradient(90deg, rgba(19,127,236,0.03) 0%, #fff 100%)",
                                            position: "relative",
                                            display: "flex",
                                            justifyContent: "space-between",
                                            alignItems: "center"
                                        }}>
                                        {!notif.lu && (
                                            <div style={{
                                                position: "absolute", left: 0, top: 0, bottom: 0, width: "4px",
                                                background: notif.alerte_identite ? "#ef4444" : "#137fec",
                                                borderTopRightRadius: "4px", borderBottomRightRadius: "4px"
                                            }}></div>
                                        )}
                                        <div className="d-flex align-items-start gap-4">
                                            <div style={{ width: '46px', height: '46px', background: info.bg, color: info.color, borderRadius: '12px', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '1.2rem', boxShadow: '0 4px 6px rgba(0,0,0,0.02)' }}>
                                                <i className={`bi ${info.icon}`}></i>
                                            </div>
                                            <div>
                                                <div style={{ fontWeight: notif.lu ? 500 : 700, color: notif.lu ? "#334155" : "#0f172a", marginBottom: "4px", fontSize: "0.95rem" }}>
                                                    {parsed.main}
                                                    {parsed.showIdentity && (
                                                        <span style={{ color: '#ef4444', fontWeight: 800, display: 'block', marginTop: '4px' }}>
                                                            {IDENTITY_MARKER}
                                                        </span>
                                                    )}
                                                    {!notif.lu && (
                                                        <span
                                                            className="badge ms-2 align-middle"
                                                            style={{
                                                                fontSize: '0.65rem',
                                                                padding: '0.2rem 0.5rem',
                                                                borderRadius: '4px',
                                                                background: notif.alerte_identite ? '#ef4444' : '#137fec',
                                                            }}
                                                        >
                                                            NOUVEAU
                                                        </span>
                                                    )}
                                                </div>
                                                <div style={{ fontSize: "0.8rem", color: "#64748b" }}>
                                                    <i className="bi bi-clock me-1"></i>{formatDate(notif.date_creation)}
                                                </div>
                                            </div>
                                        </div>
                                        {!notif.lu && (
                                            <button 
                                                className="btn btn-outline-primary btn-sm btn-mark-read"
                                                onClick={() => markAsRead(notif.id)}
                                                style={{ borderRadius: "8px", fontWeight: 600, fontSize: "0.8rem", padding: "0.4rem 0.75rem" }}
                                            >
                                                <i className="bi bi-check2-all me-1"></i>Marquer lue
                                            </button>
                                        )}
                                    </li>
                                );
                            })}
                        </ul>
                    )}
                </div>
            </div>

            <style>{`
                .transition-hover { transition: all 0.2s ease; }
                .notification-row:last-child { border-bottom: none !important; }
                .notification-row:hover { background-color: #f8fafc !important; }
                .btn-mark-read { opacity: 0; transform: translateX(10px); transition: all 0.2s ease; }
                .notification-row:hover .btn-mark-read { opacity: 1; transform: translateX(0); }
                @media (max-width: 768px) {
                    .btn-mark-read { opacity: 1; transform: translateX(0); }
                }
            `}</style>
        </div>
    );
};

export default Notifications;
