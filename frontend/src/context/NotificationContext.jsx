import React, { createContext, useContext, useState, useEffect, useRef, useCallback } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import api from '../services/Api';
import { useAuth } from './AuthContext';

const NotificationContext = createContext();
const POPUP_AUTO_DISMISS_MS = 10000;

export const useNotification = () => useContext(NotificationContext);

const getDedupeKey = (notif) => {
    if (notif.candidature_id != null) {
        return `${notif.candidature_id}:${notif.cv_version ?? 'legacy'}`;
    }
    return `id:${notif.id}`;
};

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

    return {
        main: normalized,
        showIdentity: alerteIdentite === true,
    };
};

const dedupeNotifications = (list) => {
    const byKey = new Map();

    for (const notif of list) {
        const key = getDedupeKey(notif);
        const existing = byKey.get(key);

        if (!existing) {
            byKey.set(key, { ...notif });
            continue;
        }

        const notifDate = new Date(notif.date_creation).getTime();
        const existingDate = new Date(existing.date_creation).getTime();
        const preferNotif =
            (!notif.lu && existing.lu)
            || (notif.lu === existing.lu && notifDate >= existingDate);

        const chosen = preferNotif ? notif : existing;
        const other = preferNotif ? existing : notif;

        byKey.set(key, {
            ...chosen,
            lu: chosen.lu && other.lu,
        });
    }

    return [...byKey.values()].sort(
        (a, b) => Number(a.lu) - Number(b.lu) || new Date(b.date_creation) - new Date(a.date_creation)
    );
};

export const NotificationProvider = ({ children }) => {
    const { user } = useAuth();
    const location = useLocation();
    const navigate = useNavigate();
    const [notifications, setNotifications] = useState([]);
    const [unreadCount, setUnreadCount] = useState(0);
    const [loading, setLoading] = useState(true);
    const [popup, setPopup] = useState(null);

    const prevUnreadKeys = useRef(new Set());
    const dismissedPopupKeys = useRef(new Set());
    const isInitialLoad = useRef(true);
    const popupTimerRef = useRef(null);

    const dismissPopup = useCallback((notifOrKey) => {
        if (popupTimerRef.current) {
            clearTimeout(popupTimerRef.current);
            popupTimerRef.current = null;
        }
        if (notifOrKey) {
            const key = typeof notifOrKey === 'string'
                ? notifOrKey
                : getDedupeKey(notifOrKey);
            dismissedPopupKeys.current.add(key);
        }
        setPopup(null);
    }, []);

    const showPopup = useCallback((notif) => {
        if (!notif) return;

        const key = getDedupeKey(notif);
        if (notif.lu || dismissedPopupKeys.current.has(key)) {
            return;
        }

        setPopup(notif);
        dismissedPopupKeys.current.add(key);

        if (popupTimerRef.current) {
            clearTimeout(popupTimerRef.current);
        }
        popupTimerRef.current = setTimeout(() => {
            setPopup(null);
            popupTimerRef.current = null;
        }, POPUP_AUTO_DISMISS_MS);
    }, []);

    const fetchNotifications = useCallback(async () => {
        if (!user || user.role !== 'recruteur') {
            setNotifications([]);
            setUnreadCount(0);
            setPopup(null);
            setLoading(false);
            return;
        }

        try {
            const res = await api.get('/notifications');
            const data = Array.isArray(res.data) ? res.data : (res.data.results || []);

            const formattedData = data.map(n => ({
                id: n.id,
                type: n.type || "analyse_cv",
                message: n.message || n.texte || "Notification Système",
                lu: Boolean(n.lu !== undefined ? n.lu : n.is_read),
                date_creation: n.date_creation || n.created_at || new Date().toISOString(),
                candidature_id: n.metadata?.candidature_id ?? null,
                cv_version: n.metadata?.cv_version ?? null,
                alerte_identite: n.metadata?.alerte_identite === true,
            }));

            const uniqueData = dedupeNotifications(formattedData);

            setNotifications(uniqueData);

            const currentUnread = uniqueData.filter(n => !n.lu);
            setUnreadCount(currentUnread.length);

            const currentUnreadKeys = new Set(currentUnread.map(getDedupeKey));
            const newKeys = [...currentUnreadKeys].filter(key => !prevUnreadKeys.current.has(key));

            const now = new Date();
            const veryRecentNotif = currentUnread.find(n => {
                const notifDate = new Date(n.date_creation);
                return (now - notifDate) < 120000;
            });

            const isOnNotificationPage = location.pathname.includes('/notifications');
            const isOnRecruiterWorkflowPage =
                location.pathname.includes('/notifications')
                || location.pathname.includes('/recruiter/comparative')
                || /\/recruiter\/candidates\/\d+/.test(location.pathname);

            if (!isOnRecruiterWorkflowPage && (newKeys.length > 0 || (isInitialLoad.current && veryRecentNotif))) {
                const notifToShow = newKeys.length > 0
                    ? currentUnread.find(n => getDedupeKey(n) === newKeys[0])
                    : veryRecentNotif;

                if (notifToShow && !notifToShow.lu) {
                    showPopup(notifToShow);
                }
            }

            prevUnreadKeys.current = currentUnreadKeys;
            isInitialLoad.current = false;
        } catch (error) {
            console.debug('Polling notifications failed:', error.message);
        } finally {
            setLoading(false);
        }
    }, [user, location.pathname, showPopup]);

    const markAsRead = async (id) => {
        const target = notifications.find(n => n.id === id);
        const groupKey = target ? getDedupeKey(target) : null;

        try {
            if (target) {
                dismissPopup(target);
            }

            setNotifications(prev => {
                const updated = prev.map(n => {
                    if (groupKey && getDedupeKey(n) === groupKey) {
                        return { ...n, lu: true };
                    }
                    return n.id === id ? { ...n, lu: true } : n;
                });
                setUnreadCount(updated.filter(n => !n.lu).length);
                return updated;
            });

            if (groupKey) {
                prevUnreadKeys.current.delete(groupKey);
            }

            await api.patch(`/notifications/${id}/read/`);
            await fetchNotifications();
        } catch (error) {
            console.error('Failed to mark as read:', error);
            await fetchNotifications();
        }
    };

    useEffect(() => {
        if (user?.role === 'recruteur') {
            fetchNotifications();
            const interval = setInterval(fetchNotifications, 5000);
            return () => clearInterval(interval);
        }

        setNotifications([]);
        setUnreadCount(0);
        setPopup(null);
        setLoading(false);
        isInitialLoad.current = true;
        prevUnreadKeys.current.clear();
        dismissedPopupKeys.current.clear();
    }, [user, fetchNotifications]);

    useEffect(() => {
        if (location.pathname.includes('/notifications') && popup) {
            dismissPopup(popup);
        }
    }, [location.pathname, popup, dismissPopup]);

    useEffect(() => () => {
        if (popupTimerRef.current) {
            clearTimeout(popupTimerRef.current);
        }
    }, []);

    const handlePopupClick = () => {
        if (!popup) return;
        dismissPopup(popup);
        navigate('/recruiter/notifications');
    };

    const popupMessage = popup
        ? parseNotificationMessage(popup.message, popup.alerte_identite)
        : { main: '', showIdentity: false };

    return (
        <NotificationContext.Provider value={{ notifications, unreadCount, markAsRead, fetchNotifications, loading }}>
            {children}

            {popup && !popup.lu && (
                <div
                    role="button"
                    tabIndex={0}
                    onClick={handlePopupClick}
                    onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ' ') {
                            e.preventDefault();
                            handlePopupClick();
                        }
                    }}
                    style={{
                        position: "fixed",
                        bottom: "32px",
                        right: "32px",
                        background: "rgba(255, 255, 255, 0.95)",
                        backdropFilter: "blur(10px)",
                        width: "min(400px, calc(100vw - 32px))",
                        borderRadius: "24px",
                        boxShadow: "0 25px 50px -12px rgba(19, 127, 236, 0.25)",
                        padding: "1.5rem",
                        zIndex: 9999,
                        cursor: "pointer",
                        border: "1px solid rgba(19, 127, 236, 0.1)",
                        animation: "slideInRight 0.6s cubic-bezier(0.16, 1, 0.3, 1)",
                        display: "flex",
                        alignItems: "center",
                        gap: "20px"
                    }}
                >
                    <div style={{
                        minWidth: "56px",
                        height: "56px",
                        background: "linear-gradient(135deg, #137fec 0%, #06408b 100%)",
                        borderRadius: "18px",
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "center",
                        boxShadow: "0 10px 20px -5px rgba(19, 127, 236, 0.4)",
                        animation: "pulseIcon 2s infinite"
                    }}>
                        <i className="bi bi-bell-fill" style={{ color: "#fff", fontSize: "1.6rem" }}></i>
                    </div>
                    <div style={{ flex: 1, minWidth: 0 }}>
                        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "6px" }}>
                            <span style={{
                                fontSize: "0.8rem",
                                fontWeight: 900,
                                color: "#137fec",
                                textTransform: "uppercase",
                                letterSpacing: "1.5px"
                            }}>
                                Analyse IA terminée
                            </span>
                            <button
                                type="button"
                                onClick={(e) => {
                                    e.stopPropagation();
                                    dismissPopup(popup);
                                }}
                                style={{ background: "none", border: "none", color: "#94a3b8", fontSize: "1.4rem", lineHeight: 0.5, padding: 0, cursor: "pointer" }}
                                aria-label="Fermer la notification"
                            >
                                &times;
                            </button>
                        </div>
                        <div style={{ fontSize: "1rem", color: "#0f172a", fontWeight: 700, lineHeight: "1.4" }}>
                            {popupMessage.main}
                        </div>
                        {popupMessage.showIdentity && (
                            <div style={{ color: "#ef4444", fontWeight: 800, fontSize: "0.88rem", marginTop: "6px", lineHeight: 1.4 }}>
                                {IDENTITY_MARKER}
                            </div>
                        )}
                        <div style={{ fontSize: "0.8rem", color: "#64748b", marginTop: "8px", fontWeight: 600 }}>
                            Cliquer pour consulter l&apos;historique
                        </div>
                    </div>
                </div>
            )}
            <style>{`
                @keyframes slideInRight {
                    from { transform: translateX(120%); opacity: 0; }
                    to { transform: translateX(0); opacity: 1; }
                }
                @keyframes pulseIcon {
                    0% { transform: scale(1); }
                    50% { transform: scale(1.05); }
                    100% { transform: scale(1); }
                }
            `}</style>
        </NotificationContext.Provider>
    );
};
