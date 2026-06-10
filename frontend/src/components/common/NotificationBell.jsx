import React, { useState, useRef, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { useNotification } from '../../context/NotificationContext';
import { useAuth } from '../../context/AuthContext';

const NotificationBell = () => {
    const { notifications, unreadCount, markAsRead } = useNotification();
    const { user } = useAuth();
    const [isOpen, setIsOpen] = useState(false);
    const dropdownRef = useRef(null);
    
    useEffect(() => {
        const handleClickOutside = (event) => {
            if (dropdownRef.current && !dropdownRef.current.contains(event.target)) {
                setIsOpen(false);
            }
        };
        document.addEventListener('mousedown', handleClickOutside);
        return () => document.removeEventListener('mousedown', handleClickOutside);
    }, []);

    const handleNotificationClick = (notif) => {
        if (!notif.lu) {
            markAsRead(notif.id);
        }
    };

    return (
        <div style={{ position: 'relative' }} ref={dropdownRef}>
            <button 
                onClick={() => setIsOpen(!isOpen)}
                style={{
                    background: 'transparent',
                    border: 'none',
                    padding: '8px',
                    position: 'relative',
                    cursor: 'pointer',
                    color: unreadCount > 0 ? '#137fec' : '#94a3b8',
                    transition: 'all 0.2s ease',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center'
                }}>
                <i className={`bi ${unreadCount > 0 ? 'bi-bell-fill' : 'bi-bell'}`} style={{ fontSize: '1.3rem' }}></i>
                {unreadCount > 0 && (
                    <span style={{
                        position: 'absolute',
                        top: 8,
                        right: 8,
                        width: '8px',
                        height: '8px',
                        background: '#ef4444',
                        borderRadius: '50%',
                        border: '2px solid #fff',
                        boxShadow: '0 0 0 2px rgba(239,68,68,0.2)'
                    }}></span>
                )}
            </button>

            {isOpen && (
                <div style={{
                    position: 'absolute',
                    bottom: '0',
                    left: '100%',
                    marginLeft: '10px',
                    width: '320px',
                    background: 'white',
                    borderRadius: '12px',
                    boxShadow: '0 10px 25px rgba(0,0,0,0.1)',
                    border: '1px solid #e2e8f0',
                    zIndex: 1000,
                    display: 'flex',
                    flexDirection: 'column',
                    maxHeight: '400px'
                }}>
                    <div style={{ padding: '12px 16px', borderBottom: '1px solid #e2e8f0', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                        <h6 style={{ margin: 0, fontWeight: 700 }}>Notifications</h6>
                        {unreadCount > 0 && <span style={{ fontSize: '0.75rem', color: '#137fec', fontWeight: 600 }}>{unreadCount} non lues</span>}
                    </div>

                    <div style={{ overflowY: 'auto', flex: 1, padding: '8px 0' }}>
                        {notifications.length === 0 ? (
                            <div style={{ padding: '20px', textAlign: 'center', color: '#94a3b8', fontSize: '0.85rem' }}>
                                Aucune notification
                            </div>
                        ) : (
                            notifications.slice(0, 5).map(notif => (
                                <div key={notif.id} 
                                    onClick={() => handleNotificationClick(notif)}
                                    style={{
                                        padding: '10px 16px',
                                        cursor: 'pointer',
                                        background: notif.lu ? 'transparent' : 'rgba(19,127,236,0.05)',
                                        borderLeft: notif.lu ? '3px solid transparent' : '3px solid #137fec',
                                        display: 'flex',
                                        flexDirection: 'column',
                                        gap: '4px',
                                        transition: 'background 0.2s'
                                    }}>
                                    <div style={{ fontSize: '0.85rem', color: '#0f172a', fontWeight: notif.lu ? 500 : 700 }}>{notif.message}</div>
                                    <div style={{ fontSize: '0.7rem', color: '#94a3b8' }}>{new Date(notif.date_creation).toLocaleString()}</div>
                                </div>
                            ))
                        )}
                    </div>

                    {user?.role === 'recruteur' && (
                        <div style={{ borderTop: '1px solid #e2e8f0', padding: '10px', textAlign: 'center' }}>
                            <Link to="/recruiter/notifications" onClick={() => setIsOpen(false)} style={{ fontSize: '0.8rem', fontWeight: 600, color: '#137fec', textDecoration: 'none' }}>
                                Voir tout l'historique
                            </Link>
                        </div>
                    )}
                </div>
            )}
        </div>
    );
};

export default NotificationBell;
