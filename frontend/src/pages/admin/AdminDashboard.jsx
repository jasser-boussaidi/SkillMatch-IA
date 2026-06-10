import { useState, useEffect, useRef, useCallback } from "react";
import { createPortal } from "react-dom";
import { Link } from "react-router-dom";
import api from "../../services/Api";
import "bootstrap/dist/css/bootstrap.min.css";
import "bootstrap-icons/font/bootstrap-icons.css";

const modalOverlay = {
    position: "fixed",
    inset: 0,
    background: "rgba(15, 23, 42, 0.65)",
    backdropFilter: "blur(6px)",
    zIndex: 10050,
    overflowY: "auto",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    padding: "1rem",
};

const modalBox = {
    background: "#fff",
    borderRadius: 20,
    width: "95%",
    maxWidth: 440,
    boxShadow: "0 25px 70px rgba(0,0,0,0.3)",
};

const inputStyle = {
    background: "#f8fafc",
    border: "1.5px solid #e2e8f0",
    color: "#0f172a",
    borderRadius: 10,
    padding: ".6rem 1rem",
    width: "100%",
    outline: "none",
    fontSize: ".9rem",
};

function AdminDashboard() {
    const [stats, setStats] = useState({
        total: 0,
        recruteurs: 0,
        candidats: 0,
        systemHealth: null,
    });
    const [recentUsers, setRecentUsers] = useState([]);
    const [loading, setLoading] = useState(true);
    const [openMenuId, setOpenMenuId] = useState(null);
    const [selectedUser, setSelectedUser] = useState(null);
    const [showEdit, setShowEdit] = useState(false);
    const [showDelete, setShowDelete] = useState(false);
    const [actionLoading, setActionLoading] = useState(false);
    const [editForm, setEditForm] = useState({ first_name: "", last_name: "", email: "", is_active: true });
    const menuRef = useRef(null);

    useEffect(() => {
        const modalOpen = showEdit || showDelete;
        if (!modalOpen) return undefined;
        const previousOverflow = document.body.style.overflow;
        document.body.style.overflow = "hidden";
        return () => {
            document.body.style.overflow = previousOverflow;
        };
    }, [showEdit, showDelete]);

    const loadUsers = useCallback(async () => {
        const usersRes = await api.get("/users/?page=1&page_size=5&order=desc");
        const data = usersRes.data;
        const results = Array.isArray(data) ? data : (data.results || []);
        setRecentUsers([...results].slice(0, 5));
        if (data.stats) {
            setStats((prev) => ({
                ...prev,
                total: data.stats.total,
                recruteurs: data.stats.recruteurs,
                candidats: data.stats.candidats,
            }));
        }
    }, []);

    useEffect(() => {
        const fetchDashboardData = async () => {
            try {
                const [usersRes, metricsRes] = await Promise.all([
                    api.get("/users/?page=1&page_size=5"),
                    api.get("/metrics/ia/").catch(() => ({ data: null })),
                ]);

                const usersData = usersRes.data;
                const results = Array.isArray(usersData)
                    ? usersData
                    : (usersData.results || []);
                const metrics = metricsRes?.data;

                let systemHealth = null;
                if (metrics && metrics.total_analyses > 0) {
                    systemHealth = Number(metrics.taux_reussite);
                }

                setStats({
                    total: usersData.stats?.total ?? results.length,
                    recruteurs: usersData.stats?.recruteurs ?? 0,
                    candidats: usersData.stats?.candidats ?? 0,
                    systemHealth,
                });
                setRecentUsers([...results].slice(0, 5));
            } catch {
                // ignore
            } finally {
                setLoading(false);
            }
        };

        fetchDashboardData();
    }, []);

    useEffect(() => {
        const handleClickOutside = (event) => {
            if (menuRef.current && !menuRef.current.contains(event.target)) {
                setOpenMenuId(null);
            }
        };
        document.addEventListener("mousedown", handleClickOutside);
        return () => document.removeEventListener("mousedown", handleClickOutside);
    }, []);

    const openEditModal = (u) => {
        setSelectedUser(u);
        setEditForm({
            first_name: u.first_name || "",
            last_name: u.last_name || "",
            email: u.email || "",
            is_active: !!u.is_active,
        });
        setOpenMenuId(null);
        setShowEdit(true);
    };

    const openDeleteModal = (u) => {
        setSelectedUser(u);
        setOpenMenuId(null);
        setShowDelete(true);
    };

    const handleEdit = async (e) => {
        e.preventDefault();
        if (!selectedUser) return;
        try {
            setActionLoading(true);
            await api.put(`/users/${selectedUser.id}/`, editForm);
            setShowEdit(false);
            await loadUsers();
        } catch {
            alert("Impossible de modifier l'utilisateur.");
        } finally {
            setActionLoading(false);
        }
    };

    const handleToggleActive = async (u) => {
        try {
            setActionLoading(true);
            await api.put(`/users/${u.id}/`, {
                first_name: u.first_name,
                last_name: u.last_name,
                email: u.email,
                is_active: !u.is_active,
            });
            setOpenMenuId(null);
            await loadUsers();
        } catch {
            alert("Impossible de changer le statut.");
        } finally {
            setActionLoading(false);
        }
    };

    const handleDelete = async () => {
        if (!selectedUser) return;
        try {
            setActionLoading(true);
            await api.delete(`/users/${selectedUser.id}/`);
            setShowDelete(false);
            await loadUsers();
        } catch {
            alert("Impossible de supprimer l'utilisateur.");
        } finally {
            setActionLoading(false);
        }
    };

    const formatSystemHealth = (value) => {
        if (value === null || Number.isNaN(value)) return "—";
        return `${value % 1 === 0 ? value : value.toFixed(1)}%`;
    };

    const roleBadge = (role) => {
        const styles = {
            recruteur: { background: "var(--primary-light)", color: "#137fec", border: "1px solid rgba(19,127,236,0.2)" },
            candidat: { background: "rgba(16,185,129,0.1)", color: "#10b981", border: "1px solid rgba(16,185,129,0.2)" },
        };
        return (
            <span className="badge rounded-pill px-3 py-1" style={{ fontSize: "0.72rem", fontWeight: 700, textTransform: 'uppercase', ...(styles[role] || {}) }}>
                {role}
            </span>
        );
    };

    if (loading) {
        return (
            <div style={{ display: "flex", alignItems: "center", justifyContent: "center", height: "70vh" }}>
                <div className="spinner-border text-primary" style={{ width: '3rem', height: '3rem' }}></div>
            </div>
        );
    }

    return (
        <div className="fade-in" style={{ paddingBottom: '2rem' }}>
            {/* Top Stats Overview */}
            <div className="mb-4">
                <h2 style={{ fontWeight: 800, color: "#0f172a", marginBottom: "0.2rem" }}>
                    Console <span style={{ color: "#137fec" }}>Administration</span>
                </h2>
                <p style={{ color: "#64748b", fontSize: "1rem", fontWeight: 500 }}>Surveillance globale et gestion de la plateforme SkillMatch.</p>
            </div>

            <div className="row g-4 mb-4">
                {[
                    { label: "Total Utilisateurs", value: stats.total, icon: "bi-people-fill", color: "#137fec", bg: "#eef2ff" },
                    { label: "Recruteurs", value: stats.recruteurs, icon: "bi-briefcase-fill", color: "#6366f1", bg: "#f5f3ff" },
                    { label: "Candidats", value: stats.candidats, icon: "bi-person-badge-fill", color: "#10b981", bg: "#ecfdf5" },
                    {
                        label: "Système",
                        value: formatSystemHealth(stats.systemHealth),
                        sub: stats.systemHealth != null ? "Taux réussite analyses IA" : "Aucune analyse IA",
                        icon: "bi-cpu-fill",
                        color: "#f59e0b",
                        bg: "#fffbeb",
                    },
                ].map((s) => (
                    <div className="col-12 col-md-6 col-xl-3" key={s.label}>
                        <div className="glass-card hover-premium p-4" style={{ borderRadius: '16px', background: '#fff', borderBottom: `4px solid ${s.color}`, boxShadow: '0 10px 25px -5px rgba(0,0,0,0.05)' }}>
                            <div className="d-flex align-items-center gap-3">
                                <div style={{ width: 48, height: 48, borderRadius: 12, background: s.bg, display: "flex", alignItems: "center", justifyContent: "center" }}>
                                    <i className={`bi ${s.icon}`} style={{ color: s.color, fontSize: "1.3rem" }}></i>
                                </div>
                                <div>
                                    <div style={{ fontSize: "0.75rem", color: "#64748b", fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.05em' }}>{s.label}</div>
                                    <div style={{ fontWeight: 800, fontSize: "1.8rem", color: "#0f172a" }}>{s.value}</div>
                                    {s.sub && (
                                        <div style={{ fontSize: "0.7rem", color: "#94a3b8", fontWeight: 600, marginTop: 2 }}>{s.sub}</div>
                                    )}
                                </div>
                            </div>
                        </div>
                    </div>
                ))}
            </div>

            <div className="row g-4">
                <div className="col-lg-8">
                    <div className="glass-card shadow-sm h-100" style={{ borderRadius: '20px', overflow: 'visible', background: '#fff', border: '1px solid #f1f5f9' }}>
                        <div className="p-4 border-bottom d-flex justify-content-between align-items-center" style={{ background: '#f8fafc' }}>
                            <h5 className="m-0" style={{ fontWeight: 800, color: '#0f172a' }}>Inscriptions Récentes</h5>
                            <Link to="/admin/users" className="btn btn-sm btn-primary px-3" style={{ borderRadius: 8, fontWeight: 700, background: '#137fec', border: 'none' }}>Voir tout</Link>
                        </div>
                        <div className="table-responsive" style={{ overflow: 'visible' }}>
                            <table className="table table-hover align-middle mb-0">
                                <thead>
                                    <tr style={{ fontSize: '0.75rem', color: '#64748b', textTransform: 'uppercase', background: '#f8fafc' }}>
                                        <th className="ps-4 border-0">Utilisateur</th>
                                        <th className="border-0">Rôle</th>
                                        <th className="border-0">Statut</th>
                                        <th className="text-end pe-4 border-0">Action</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {recentUsers.map((u) => (
                                        <tr key={u.id} className="hover-premium">
                                            <td className="ps-4 border-bottom">
                                                <div className="d-flex align-items-center gap-3">
                                                    <div style={{ width: 36, height: 36, borderRadius: 10, background: '#e0f2fe', color: '#137fec', display: 'flex', alignItems: 'center', justifyContent: 'center', fontWeight: 800, fontSize: '0.75rem' }}>
                                                        {u.first_name?.[0]}{u.last_name?.[0]}
                                                    </div>
                                                    <div>
                                                        <div style={{ fontWeight: 700, fontSize: '0.9rem', color: '#0f172a' }}>{u.first_name} {u.last_name}</div>
                                                        <div style={{ fontSize: '0.8rem', color: '#64748b' }}>{u.email}</div>
                                                    </div>
                                                </div>
                                            </td>
                                            <td className="border-bottom">{roleBadge(u.role)}</td>
                                            <td className="border-bottom">
                                                <div className="d-flex align-items-center">
                                                    <span className={`badge dot-badge ${u.is_active ? 'bg-success' : 'bg-secondary'}`} style={{ width: 10, height: 10, borderRadius: '50%', display: 'inline-block', marginRight: 8, boxShadow: u.is_active ? '0 0 10px rgba(16,185,129,0.4)' : 'none' }}></span>
                                                    <span style={{ fontSize: '0.85rem', fontWeight: 700, color: u.is_active ? '#059669' : '#64748b' }}>{u.is_active ? "Actif" : "Inactif"}</span>
                                                </div>
                                            </td>
                                            <td className="text-end pe-4 border-bottom" style={{ position: 'relative' }}>
                                                <div ref={openMenuId === u.id ? menuRef : null} style={{ position: 'relative', display: 'inline-block' }}>
                                                    <button
                                                        type="button"
                                                        className="btn btn-sm btn-light"
                                                        style={{ borderRadius: 6, background: '#f1f5f9' }}
                                                        onClick={() => setOpenMenuId(openMenuId === u.id ? null : u.id)}
                                                        aria-label="Actions utilisateur"
                                                        aria-expanded={openMenuId === u.id}
                                                    >
                                                        <i className="bi bi-three-dots"></i>
                                                    </button>
                                                    {openMenuId === u.id && (
                                                        <div
                                                            style={{
                                                                position: 'absolute',
                                                                right: 0,
                                                                top: 'calc(100% + 4px)',
                                                                minWidth: 190,
                                                                background: '#fff',
                                                                border: '1px solid #e2e8f0',
                                                                borderRadius: 12,
                                                                boxShadow: '0 12px 32px rgba(15,23,42,0.12)',
                                                                zIndex: 1050,
                                                                padding: '.35rem',
                                                            }}
                                                        >
                                                            <button
                                                                type="button"
                                                                className="dropdown-item w-100 text-start border-0 bg-transparent d-flex align-items-center gap-2"
                                                                style={{ padding: '.55rem .75rem', borderRadius: 8, fontSize: '.85rem', fontWeight: 600, color: '#0f172a' }}
                                                                onClick={() => openEditModal(u)}
                                                            >
                                                                <i className="bi bi-pencil-fill text-primary"></i>
                                                                Modifier
                                                            </button>
                                                            <button
                                                                type="button"
                                                                className="dropdown-item w-100 text-start border-0 bg-transparent d-flex align-items-center gap-2"
                                                                style={{ padding: '.55rem .75rem', borderRadius: 8, fontSize: '.85rem', fontWeight: 600, color: '#0f172a' }}
                                                                onClick={() => handleToggleActive(u)}
                                                                disabled={actionLoading}
                                                            >
                                                                <i className={`bi ${u.is_active ? 'bi-pause-circle' : 'bi-play-circle'} text-warning`}></i>
                                                                {u.is_active ? 'Désactiver' : 'Activer'}
                                                            </button>
                                                            <hr className="my-1" style={{ opacity: 0.1 }} />
                                                            <button
                                                                type="button"
                                                                className="dropdown-item w-100 text-start border-0 bg-transparent d-flex align-items-center gap-2"
                                                                style={{ padding: '.55rem .75rem', borderRadius: 8, fontSize: '.85rem', fontWeight: 600, color: '#dc2626' }}
                                                                onClick={() => openDeleteModal(u)}
                                                            >
                                                                <i className="bi bi-trash-fill"></i>
                                                                Supprimer
                                                            </button>
                                                        </div>
                                                    )}
                                                </div>
                                            </td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>
                    </div>
                </div>

                <div className="col-lg-4">
                    <div className="glass-card p-4 h-100" style={{ borderRadius: '20px', background: '#fff', boxShadow: '0 10px 30px rgba(0,0,0,0.04)' }}>
                        <h5 className="mb-4" style={{ fontWeight: 800, color: '#0f172a' }}>Actions Rapides</h5>
                        <div className="d-grid gap-3">
                            {[
                                { label: "Métriques IA", path: "/admin/metrics", icon: "bi-cpu-fill", color: "#8b5cf6", bg: "#f5f3ff" },
                                { label: "Logs Systèmes", path: "/admin/logs", icon: "bi-terminal-fill", color: "#334155", bg: "#f1f5f9" },
                                { label: "Gestion Utilisateurs", path: "/admin/users", icon: "bi-people-fill", color: "#137fec", bg: "#eef2ff" },
                            ].map(action => (
                                <Link key={action.label} to={action.path} className="text-decoration-none">
                                    <div className="p-3 d-flex align-items-center gap-3 hover-premium" style={{ border: `1px solid ${action.color}20`, borderRadius: 12, background: action.bg }}>
                                        <div style={{ width: 40, height: 40, borderRadius: 10, background: action.color, color: 'white', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                                            <i className={`bi ${action.icon}`}></i>
                                        </div>
                                        <span style={{ fontWeight: 700, color: action.color }}>{action.label}</span>
                                        <i className="bi bi-chevron-right ms-auto" style={{ color: action.color, opacity: 0.6 }}></i>
                                    </div>
                                </Link>
                            ))}
                        </div>
                    </div>
                </div>
            </div>

            {showEdit && selectedUser && createPortal(
                <div style={modalOverlay} onClick={() => !actionLoading && setShowEdit(false)} role="presentation">
                    <div style={modalBox} onClick={(e) => e.stopPropagation()}>
                        <div className="p-4 border-bottom">
                            <h5 className="m-0 fw-bold">Modifier l&apos;utilisateur</h5>
                            <p className="text-muted small mb-0 mt-1">{selectedUser.first_name} {selectedUser.last_name}</p>
                        </div>
                        <form onSubmit={handleEdit} className="p-4">
                            <div className="row g-2 mb-2">
                                <div className="col-6">
                                    <input
                                        placeholder="Prénom"
                                        required
                                        value={editForm.first_name}
                                        onChange={(e) => setEditForm({ ...editForm, first_name: e.target.value })}
                                        style={inputStyle}
                                    />
                                </div>
                                <div className="col-6">
                                    <input
                                        placeholder="Nom"
                                        required
                                        value={editForm.last_name}
                                        onChange={(e) => setEditForm({ ...editForm, last_name: e.target.value })}
                                        style={inputStyle}
                                    />
                                </div>
                            </div>
                            <input
                                type="email"
                                placeholder="Email"
                                required
                                value={editForm.email}
                                onChange={(e) => setEditForm({ ...editForm, email: e.target.value })}
                                style={{ ...inputStyle, marginBottom: '.75rem' }}
                            />
                            <label className="d-flex align-items-center gap-2 mb-3" style={{ fontSize: '.88rem', fontWeight: 600, cursor: 'pointer' }}>
                                <input
                                    type="checkbox"
                                    checked={editForm.is_active}
                                    onChange={(e) => setEditForm({ ...editForm, is_active: e.target.checked })}
                                />
                                Compte actif
                            </label>
                            <div className="d-flex gap-2">
                                <button type="button" className="btn btn-light flex-grow-1" onClick={() => setShowEdit(false)} disabled={actionLoading}>
                                    Annuler
                                </button>
                                <button type="submit" className="btn btn-primary flex-grow-1" disabled={actionLoading}>
                                    {actionLoading ? 'Enregistrement...' : 'Enregistrer'}
                                </button>
                            </div>
                        </form>
                    </div>
                </div>,
                document.body
            )}

            {showDelete && selectedUser && createPortal(
                <div style={modalOverlay} onClick={() => !actionLoading && setShowDelete(false)} role="presentation">
                    <div style={{ ...modalBox, maxWidth: 400, textAlign: 'center', padding: '2rem' }} onClick={(e) => e.stopPropagation()}>
                        <div style={{ width: 56, height: 56, borderRadius: '50%', background: 'rgba(239,68,68,.1)', color: '#ef4444', display: 'flex', alignItems: 'center', justifyContent: 'center', margin: '0 auto 1rem', fontSize: '1.5rem' }}>
                            <i className="bi bi-trash-fill"></i>
                        </div>
                        <h5 className="fw-bold mb-2">Supprimer cet utilisateur ?</h5>
                        <p className="text-muted small mb-4">
                            {selectedUser.first_name} {selectedUser.last_name} ({selectedUser.email}) sera définitivement supprimé.
                        </p>
                        <div className="d-flex gap-2">
                            <button type="button" className="btn btn-light flex-grow-1" onClick={() => setShowDelete(false)} disabled={actionLoading}>
                                Annuler
                            </button>
                            <button type="button" className="btn btn-danger flex-grow-1" onClick={handleDelete} disabled={actionLoading}>
                                {actionLoading ? 'Suppression...' : 'Supprimer'}
                            </button>
                        </div>
                    </div>
                </div>,
                document.body
            )}
        </div>
    );
}

export default AdminDashboard;