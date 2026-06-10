// pages/admin/Users.jsx
import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import api from "../../services/Api";
import "bootstrap/dist/css/bootstrap.min.css";
import "bootstrap-icons/font/bootstrap-icons.css";

const ROLE_CONFIG = {
    recruteur: { bg: "rgba(99,102,241,.12)", color: "#6366f1", border: "rgba(99,102,241,.25)", label: "Recruteur", icon: "bi-briefcase-fill" },
    candidat:  { bg: "rgba(16,185,129,.12)", color: "#10b981", border: "rgba(16,185,129,.25)", label: "Candidat",  icon: "bi-person-fill" },
};

const AVATAR_COLORS = [
    ["#ede9fe","#7c3aed"], ["#dbeafe","#2563eb"], ["#dcfce7","#16a34a"],
    ["#fce7f3","#be185d"], ["#fef9c3","#ca8a04"], ["#fee2e2","#dc2626"],
];

function getAvatar(name, idx) {
    const [bg, color] = AVATAR_COLORS[idx % AVATAR_COLORS.length];
    return { bg, color };
}

function RoleBadge({ role }) {
    const cfg = ROLE_CONFIG[role] || { bg: "#f1f5f9", color: "#64748b", border: "#e2e8f0", label: role, icon: "bi-person" };
    return (
        <span style={{ background: cfg.bg, color: cfg.color, border: `1px solid ${cfg.border}`, borderRadius: 20, padding: "3px 12px", fontSize: ".72rem", fontWeight: 700, display: "inline-flex", alignItems: "center", gap: 5 }}>
            <i className={`bi ${cfg.icon}`} style={{ fontSize: ".7rem" }}></i>
            {cfg.label}
        </span>
    );
}

function StatCard({ label, value, icon, color, bg }) {
    return (
        <div style={{ background: "#fff", border: "1px solid #e2e8f0", borderRadius: 16, padding: "1.4rem 1.6rem", display: "flex", alignItems: "center", gap: "1.1rem", boxShadow: "0 1px 3px rgba(0,0,0,.04)", transition: "box-shadow .2s" }}>
            <div style={{ width: 48, height: 48, borderRadius: 14, background: bg, display: "flex", alignItems: "center", justifyContent: "center" }}>
                <i className={`bi ${icon}`} style={{ color, fontSize: "1.25rem" }}></i>
            </div>
            <div>
                <div style={{ fontSize: ".7rem", color: "#94a3b8", textTransform: "uppercase", letterSpacing: ".08em", fontWeight: 700 }}>{label}</div>
                <div style={{ fontWeight: 800, fontSize: "1.6rem", color: "#0f172a", lineHeight: 1.1 }}>{value}</div>
            </div>
        </div>
    );
}

const PAGE_SIZE = 10;

const modalOverlay = {
    position: "fixed",
    inset: 0,
    background: "rgba(15, 23, 42, 0.65)",
    backdropFilter: "blur(6px)",
    zIndex: 10050,
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    padding: "1rem",
    overflowY: "auto",
};

const modalBox = {
    background: "#fff",
    borderRadius: 24,
    width: "95%",
    maxWidth: 480,
    maxHeight: "min(90vh, 720px)",
    boxShadow: "0 25px 70px rgba(0,0,0,0.3)",
    overflowY: "auto",
    margin: "auto",
};

function ModalPortal({ open, onClose, children }) {
    if (!open || typeof document === "undefined") return null;
    return createPortal(
        <div style={modalOverlay} onClick={onClose} role="presentation">
            {children}
        </div>,
        document.body
    );
}

export default function Users() {
    const [users, setUsers] = useState([]);
    const [stats, setStats] = useState({ total: 0, recruteurs: 0, candidats: 0, actifs: 0 });
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");
    const [search, setSearch] = useState("");
    const [filterRole, setFilterRole] = useState("all");
    const [page, setPage] = useState(1);
    const [totalCount, setTotalCount] = useState(0);

    const [showAdd, setShowAdd]       = useState(false);
    const [showEdit, setShowEdit]     = useState(false);
    const [showDelete, setShowDelete] = useState(false);
    const [selected, setSelected]     = useState(null);
    const [addForm, setAddForm] = useState({ first_name: "", last_name: "", email: "", password: "", role: "candidat", entreprise: "" });
    const [editForm, setEditForm] = useState({ first_name: "", last_name: "", email: "", is_active: true });

    const load = async () => {
        try {
            setLoading(true);
            const params = new URLSearchParams({
                page: String(page),
                page_size: String(PAGE_SIZE),
            });
            if (search.trim()) params.set("q", search.trim());
            if (filterRole !== "all") params.set("role", filterRole);

            const res = await api.get(`/users/?${params.toString()}`);
            const data = res.data;
            const results = Array.isArray(data) ? data : (data.results || []);
            setUsers(results);
            setTotalCount(data.count ?? results.length);
            if (data.stats) {
                setStats(data.stats);
            }
            setError("");
        } catch {
            setError("Impossible de charger les utilisateurs.");
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => { load(); }, [page, search, filterRole]);

    useEffect(() => {
        setPage(1);
    }, [search, filterRole]);

    useEffect(() => {
        const modalOpen = showAdd || showEdit || showDelete;
        if (!modalOpen) return undefined;
        const previousOverflow = document.body.style.overflow;
        document.body.style.overflow = "hidden";
        return () => {
            document.body.style.overflow = previousOverflow;
        };
    }, [showAdd, showEdit, showDelete]);

    const totalPages = Math.max(1, Math.ceil(totalCount / PAGE_SIZE));

    const handleAdd = async (e) => {
        e.preventDefault();
        await api.post("/users/", addForm);
        setShowAdd(false);
        setAddForm({ first_name: "", last_name: "", email: "", password: "", role: "candidat", entreprise: "" });
        load();
    };

    const openEdit = (u) => {
        setSelected(u);
        setEditForm({ first_name: u.first_name, last_name: u.last_name, email: u.email, is_active: !!u.is_active });
        setShowEdit(true);
    };

    const handleEdit = async (e) => {
        e.preventDefault();
        await api.put(`/users/${selected.id}/`, editForm);
        setShowEdit(false);
        load();
    };

    const handleDelete = async () => {
        await api.delete(`/users/${selected.id}/`);
        setShowDelete(false);
        load();
    };

    const inputStyle = { background: "#f8fafc", border: "1.5px solid #e2e8f0", color: "#0f172a", borderRadius: 10, padding: ".6rem 1rem", width: "100%", outline: "none", fontSize: ".9rem", transition: "border .2s" };

    return (
        <div className="admin-users-container">
            <style>
                {`
                @keyframes fadeIn {
                    from { opacity: 0; }
                    to { opacity: 1; }
                }
                @keyframes slideUp {
                    from { transform: translateY(20px) scale(0.95); opacity: 0; }
                    to { transform: translateY(0) scale(1); opacity: 1; }
                }
                .admin-users-container button:active {
                    transform: scale(0.98);
                }
                `}
            </style>
            {/* Header */}
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", marginBottom: "2rem", flexWrap: "wrap", gap: "1rem" }}>
                <div>
                    <h2 style={{ fontWeight: 800, color: "#0f172a", margin: 0, fontSize: "1.6rem", letterSpacing: "-.02em" }}>
                        Gestion des Utilisateurs
                    </h2>
                    <p style={{ color: "#64748b", margin: "4px 0 0", fontSize: ".9rem" }}>
                        Administrez les comptes candidats et recruteurs de la plateforme.
                    </p>
                </div>
                <button onClick={() => setShowAdd(true)} style={{ background: "linear-gradient(135deg,#137fec,#06408b)", color: "#fff", border: "none", borderRadius: 12, padding: ".7rem 1.4rem", fontWeight: 700, fontSize: ".88rem", display: "flex", alignItems: "center", gap: ".5rem", boxShadow: "0 4px 14px rgba(19,127,236,.35)", cursor: "pointer", transition: "transform .15s,box-shadow .15s" }}
                    onMouseEnter={e => e.currentTarget.style.transform = "translateY(-1px)"}
                    onMouseLeave={e => e.currentTarget.style.transform = "translateY(0)"}>
                    <i className="bi bi-person-plus-fill"></i> Ajouter un utilisateur
                </button>
            </div>

            {/* Stats */}
            <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(180px,1fr))", gap: "1rem", marginBottom: "1.8rem" }}>
                <StatCard label="Total utilisateurs" value={stats.total} icon="bi-people-fill" color="#137fec" bg="rgba(19,127,236,.1)" />
                <StatCard label="Recruteurs" value={stats.recruteurs} icon="bi-briefcase-fill" color="#6366f1" bg="rgba(99,102,241,.1)" />
                <StatCard label="Candidats" value={stats.candidats} icon="bi-person-lines-fill" color="#10b981" bg="rgba(16,185,129,.1)" />
                <StatCard label="Comptes actifs" value={stats.actifs} icon="bi-check-circle-fill" color="#f59e0b" bg="rgba(245,158,11,.1)" />
            </div>

            {/* Filters */}
            <div style={{ display: "flex", gap: "1rem", marginBottom: "1.2rem", flexWrap: "wrap" }}>
                <div style={{ flex: 1, minWidth: 220, position: "relative" }}>
                    <i className="bi bi-search" style={{ position: "absolute", left: 14, top: "50%", transform: "translateY(-50%)", color: "#94a3b8", fontSize: ".9rem" }}></i>
                    <input value={search} onChange={e => setSearch(e.target.value)} placeholder="Rechercher un utilisateur..."
                        style={{ ...inputStyle, paddingLeft: "2.5rem" }} />
                </div>
                <div style={{ display: "flex", gap: ".5rem" }}>
                    {["all", "candidat", "recruteur"].map(r => (
                        <button key={r} onClick={() => setFilterRole(r)}
                            style={{ border: filterRole === r ? "2px solid #137fec" : "1.5px solid #e2e8f0", background: filterRole === r ? "rgba(19,127,236,.08)" : "#fff", color: filterRole === r ? "#137fec" : "#64748b", borderRadius: 10, padding: ".5rem 1.1rem", fontWeight: 600, fontSize: ".82rem", cursor: "pointer", transition: "all .2s" }}>
                            {r === "all" ? "Tous" : r === "candidat" ? "Candidats" : "Recruteurs"}
                        </button>
                    ))}
                </div>
            </div>

            {error && <div className="alert alert-danger" style={{ borderRadius: 12 }}>{error}</div>}

            {/* Table */}
            <div style={{ background: "#fff", border: "1px solid #e2e8f0", borderRadius: 18, overflow: "hidden", boxShadow: "0 1px 3px rgba(0,0,0,.04)" }}>
                {loading ? (
                    <div style={{ textAlign: "center", padding: "4rem", color: "#94a3b8" }}>
                        <div className="spinner-border text-primary mb-3" style={{ width: "2.5rem", height: "2.5rem" }}></div>
                        <p className="mb-0">Chargement...</p>
                    </div>
                ) : users.length === 0 ? (
                    <div style={{ textAlign: "center", padding: "4rem", color: "#94a3b8" }}>
                        <i className="bi bi-people" style={{ fontSize: "3rem", display: "block", marginBottom: "1rem", opacity: .4 }}></i>
                        <p className="mb-0 fw-semibold">Aucun utilisateur trouvé</p>
                    </div>
                ) : (
                    <table style={{ width: "100%", borderCollapse: "collapse" }}>
                        <thead>
                            <tr style={{ background: "#f8fafc", borderBottom: "1px solid #f1f5f9" }}>
                                {["Utilisateur", "Email", "Rôle", "Statut", "Actions"].map(h => (
                                    <th key={h} style={{ padding: "1rem 1.25rem", fontSize: ".7rem", color: "#94a3b8", textTransform: "uppercase", letterSpacing: ".1em", fontWeight: 700, textAlign: h === "Actions" ? "right" : "left" }}>{h}</th>
                                ))}
                            </tr>
                        </thead>
                        <tbody>
                            {users.map((u, i) => {
                                const av = getAvatar(u.first_name, i);
                                return (
                                    <tr key={u.id} style={{ borderBottom: "1px solid #f8fafc", transition: "background .15s" }}
                                        onMouseEnter={e => e.currentTarget.style.background = "#fafafa"}
                                        onMouseLeave={e => e.currentTarget.style.background = "transparent"}>
                                        <td style={{ padding: "1rem 1.25rem" }}>
                                            <div style={{ display: "flex", alignItems: "center", gap: ".9rem" }}>
                                                <div style={{ width: 40, height: 40, borderRadius: 12, background: av.bg, color: av.color, display: "flex", alignItems: "center", justifyContent: "center", fontWeight: 800, fontSize: ".82rem", flexShrink: 0 }}>
                                                    {u.first_name?.[0]?.toUpperCase()}{u.last_name?.[0]?.toUpperCase()}
                                                </div>
                                                <div>
                                                    <div style={{ fontWeight: 700, color: "#0f172a", fontSize: ".9rem" }}>{u.first_name} {u.last_name}</div>
                                                    {u.entreprise && <div style={{ fontSize: ".75rem", color: "#94a3b8" }}>{u.entreprise}</div>}
                                                </div>
                                            </div>
                                        </td>
                                        <td style={{ padding: "1rem 1.25rem", color: "#64748b", fontSize: ".85rem" }}>{u.email}</td>
                                        <td style={{ padding: "1rem 1.25rem" }}><RoleBadge role={u.role} /></td>
                                        <td style={{ padding: "1rem 1.25rem" }}>
                                            <span style={{ display: "inline-flex", alignItems: "center", gap: ".4rem", fontSize: ".8rem", fontWeight: 600, color: u.is_active ? "#10b981" : "#94a3b8" }}>
                                                <span style={{ width: 7, height: 7, borderRadius: "50%", background: u.is_active ? "#10b981" : "#cbd5e1", display: "inline-block" }}></span>
                                                {u.is_active ? "Actif" : "Inactif"}
                                            </span>
                                        </td>
                                        <td style={{ padding: "1rem 1.25rem", textAlign: "right" }}>
                                            <button onClick={() => openEdit(u)} title="Modifier"
                                                style={{ background: "rgba(99,102,241,.1)", color: "#6366f1", border: "none", borderRadius: 9, padding: ".4rem .75rem", marginRight: ".4rem", cursor: "pointer", transition: "background .2s" }}
                                                onMouseEnter={e => e.currentTarget.style.background = "rgba(99,102,241,.2)"}
                                                onMouseLeave={e => e.currentTarget.style.background = "rgba(99,102,241,.1)"}>
                                                <i className="bi bi-pencil-fill" style={{ fontSize: ".8rem" }}></i>
                                            </button>
                                            <button onClick={() => { setSelected(u); setShowDelete(true); }} title="Supprimer"
                                                style={{ background: "rgba(239,68,68,.1)", color: "#ef4444", border: "none", borderRadius: 9, padding: ".4rem .75rem", cursor: "pointer", transition: "background .2s" }}
                                                onMouseEnter={e => e.currentTarget.style.background = "rgba(239,68,68,.2)"}
                                                onMouseLeave={e => e.currentTarget.style.background = "rgba(239,68,68,.1)"}>
                                                <i className="bi bi-trash-fill" style={{ fontSize: ".8rem" }}></i>
                                            </button>
                                        </td>
                                    </tr>
                                );
                            })}
                        </tbody>
                    </table>
                )}
                {!loading && totalCount > 0 && (
                    <div style={{
                        display: "flex",
                        justifyContent: "space-between",
                        alignItems: "center",
                        padding: "1rem 1.25rem",
                        borderTop: "1px solid #f1f5f9",
                        background: "#f8fafc",
                        flexWrap: "wrap",
                        gap: "0.75rem",
                    }}>
                        <span style={{ fontSize: ".85rem", color: "#64748b", fontWeight: 600 }}>
                            Affichage de {users.length} sur {totalCount} utilisateur{totalCount > 1 ? "s" : ""}
                        </span>
                        <div style={{ display: "flex", gap: ".5rem", alignItems: "center" }}>
                            <button
                                type="button"
                                disabled={page === 1}
                                onClick={() => setPage((p) => Math.max(1, p - 1))}
                                style={{
                                    border: "1.5px solid #e2e8f0",
                                    background: "#fff",
                                    borderRadius: 10,
                                    padding: ".4rem .75rem",
                                    fontWeight: 700,
                                    cursor: page === 1 ? "not-allowed" : "pointer",
                                    opacity: page === 1 ? 0.5 : 1,
                                }}
                            >
                                <i className="bi bi-chevron-left"></i>
                            </button>
                            {[...Array(totalPages)].map((_, i) => {
                                const pageNum = i + 1;
                                if (pageNum < page - 2 || pageNum > page + 2) return null;
                                return (
                                    <button
                                        key={pageNum}
                                        type="button"
                                        onClick={() => setPage(pageNum)}
                                        style={{
                                            border: page === pageNum ? "2px solid #137fec" : "1.5px solid #e2e8f0",
                                            background: page === pageNum ? "rgba(19,127,236,.08)" : "#fff",
                                            color: page === pageNum ? "#137fec" : "#64748b",
                                            borderRadius: 10,
                                            padding: ".4rem .8rem",
                                            fontWeight: 700,
                                            minWidth: 36,
                                            cursor: "pointer",
                                        }}
                                    >
                                        {pageNum}
                                    </button>
                                );
                            })}
                            <button
                                type="button"
                                disabled={page >= totalPages}
                                onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                                style={{
                                    border: "1.5px solid #e2e8f0",
                                    background: "#fff",
                                    borderRadius: 10,
                                    padding: ".4rem .75rem",
                                    fontWeight: 700,
                                    cursor: page >= totalPages ? "not-allowed" : "pointer",
                                    opacity: page >= totalPages ? 0.5 : 1,
                                }}
                            >
                                <i className="bi bi-chevron-right"></i>
                            </button>
                        </div>
                    </div>
                )}
            </div>

            <ModalPortal open={showAdd} onClose={() => setShowAdd(false)}>
                    <div style={modalBox} onClick={e => e.stopPropagation()}>
                        <div style={{ padding: "1.5rem 1.8rem", borderBottom: "1px solid #f1f5f9", display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                            <div>
                                <h5 style={{ margin: 0, fontWeight: 800, color: "#0f172a" }}>Nouvel utilisateur</h5>
                                <p style={{ margin: 0, fontSize: ".8rem", color: "#94a3b8" }}>Créer un compte candidat ou recruteur</p>
                            </div>
                            <button onClick={() => setShowAdd(false)} style={{ background: "#f1f5f9", border: "none", borderRadius: 8, width: 32, height: 32, cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center", color: "#64748b" }}>
                                <i className="bi bi-x-lg"></i>
                            </button>
                        </div>
                        <form onSubmit={handleAdd} style={{ padding: "1.5rem 1.8rem" }}>
                            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: ".8rem", marginBottom: ".8rem" }}>
                                <input name="first_name" placeholder="Prénom" required value={addForm.first_name}
                                    onChange={e => setAddForm({ ...addForm, first_name: e.target.value })} style={inputStyle} />
                                <input name="last_name" placeholder="Nom" required value={addForm.last_name}
                                    onChange={e => setAddForm({ ...addForm, last_name: e.target.value })} style={inputStyle} />
                            </div>
                            <input type="email" placeholder="Email" required value={addForm.email}
                                onChange={e => setAddForm({ ...addForm, email: e.target.value })} style={{ ...inputStyle, marginBottom: ".8rem" }} />
                            <input type="password" placeholder="Mot de passe" required value={addForm.password}
                                onChange={e => setAddForm({ ...addForm, password: e.target.value })} style={{ ...inputStyle, marginBottom: ".8rem" }} />
                            <select value={addForm.role} onChange={e => setAddForm({ ...addForm, role: e.target.value })} style={{ ...inputStyle, marginBottom: ".8rem" }}>
                                <option value="candidat">Candidat</option>
                                <option value="recruteur">Recruteur</option>
                            </select>
                            {addForm.role === "recruteur" && (
                                <input name="entreprise" placeholder="Entreprise" required value={addForm.entreprise}
                                    onChange={e => setAddForm({ ...addForm, entreprise: e.target.value })} style={{ ...inputStyle, marginBottom: ".8rem" }} />
                            )}
                            <div style={{ display: "flex", gap: ".8rem", marginTop: ".5rem" }}>
                                <button type="button" onClick={() => setShowAdd(false)} style={{ flex: 1, padding: ".75rem", borderRadius: 10, border: "1.5px solid #e2e8f0", background: "#fff", color: "#64748b", fontWeight: 600, cursor: "pointer" }}>Annuler</button>
                                <button type="submit" style={{ flex: 1, padding: ".75rem", borderRadius: 10, border: "none", background: "linear-gradient(135deg,#137fec,#06408b)", color: "#fff", fontWeight: 700, cursor: "pointer" }}>Créer le compte</button>
                            </div>
                        </form>
                    </div>
            </ModalPortal>

            <ModalPortal open={showEdit} onClose={() => setShowEdit(false)}>
                    <div style={modalBox} onClick={e => e.stopPropagation()}>
                        <div style={{ padding: "1.5rem 1.8rem", borderBottom: "1px solid #f1f5f9", display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                            <div>
                                <h5 style={{ margin: 0, fontWeight: 800, color: "#0f172a" }}>Modifier l'utilisateur</h5>
                                <p style={{ margin: 0, fontSize: ".8rem", color: "#94a3b8" }}>{selected?.first_name} {selected?.last_name}</p>
                            </div>
                            <button onClick={() => setShowEdit(false)} style={{ background: "#f1f5f9", border: "none", borderRadius: 8, width: 32, height: 32, cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center", color: "#64748b" }}>
                                <i className="bi bi-x-lg"></i>
                            </button>
                        </div>
                        <form onSubmit={handleEdit} style={{ padding: "1.5rem 1.8rem" }}>
                            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: ".8rem", marginBottom: ".8rem" }}>
                                <input name="first_name" placeholder="Prénom" required value={editForm.first_name}
                                    onChange={e => setEditForm({ ...editForm, first_name: e.target.value })} style={inputStyle} />
                                <input name="last_name" placeholder="Nom" required value={editForm.last_name}
                                    onChange={e => setEditForm({ ...editForm, last_name: e.target.value })} style={inputStyle} />
                            </div>
                            <input type="email" placeholder="Email" required value={editForm.email}
                                onChange={e => setEditForm({ ...editForm, email: e.target.value })} style={{ ...inputStyle, marginBottom: "1.2rem" }} />
                            <div style={{ background: editForm.is_active ? "rgba(16,185,129,.07)" : "#f8fafc", border: `1.5px solid ${editForm.is_active ? "rgba(16,185,129,.3)" : "#e2e8f0"}`, borderRadius: 12, padding: "1rem 1.2rem", display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: ".8rem" }}>
                                <div>
                                    <div style={{ fontWeight: 700, color: "#0f172a", fontSize: ".88rem" }}>Statut du compte</div>
                                    <div style={{ fontSize: ".75rem", color: "#94a3b8" }}>{editForm.is_active ? "Le compte est actif" : "Le compte est désactivé"}</div>
                                </div>
                                <label style={{ position: "relative", display: "inline-block", width: 44, height: 24, cursor: "pointer" }}>
                                    <input type="checkbox" checked={editForm.is_active} onChange={e => setEditForm({ ...editForm, is_active: e.target.checked })} style={{ opacity: 0, width: 0, height: 0 }} />
                                    <span style={{ position: "absolute", inset: 0, background: editForm.is_active ? "#10b981" : "#cbd5e1", borderRadius: 24, transition: ".3s" }}>
                                        <span style={{ position: "absolute", width: 18, height: 18, background: "#fff", borderRadius: "50%", top: 3, left: editForm.is_active ? 23 : 3, transition: ".3s", boxShadow: "0 1px 3px rgba(0,0,0,.2)" }}></span>
                                    </span>
                                </label>
                            </div>
                            <div style={{ display: "flex", gap: ".8rem", marginTop: ".5rem" }}>
                                <button type="button" onClick={() => setShowEdit(false)} style={{ flex: 1, padding: ".75rem", borderRadius: 10, border: "1.5px solid #e2e8f0", background: "#fff", color: "#64748b", fontWeight: 600, cursor: "pointer" }}>Annuler</button>
                                <button type="submit" style={{ flex: 1, padding: ".75rem", borderRadius: 10, border: "none", background: "linear-gradient(135deg,#6366f1,#4338ca)", color: "#fff", fontWeight: 700, cursor: "pointer" }}>Enregistrer</button>
                            </div>
                        </form>
                    </div>
            </ModalPortal>

            <ModalPortal open={showDelete} onClose={() => setShowDelete(false)}>
                    <div style={{ ...modalBox, maxWidth: 380, textAlign: "center" }} onClick={e => e.stopPropagation()}>
                        <div style={{ padding: "2rem 1.8rem 1rem" }}>
                            <div style={{ width: 64, height: 64, background: "rgba(239,68,68,.1)", borderRadius: "50%", display: "flex", alignItems: "center", justifyContent: "center", margin: "0 auto 1rem" }}>
                                <i className="bi bi-exclamation-triangle-fill" style={{ color: "#ef4444", fontSize: "1.8rem" }}></i>
                            </div>
                            <h5 style={{ fontWeight: 800, color: "#0f172a", margin: "0 0 .5rem" }}>Confirmer la suppression</h5>
                            <p style={{ color: "#64748b", fontSize: ".88rem", margin: 0 }}>
                                Vous allez supprimer définitivement le compte de<br />
                                <strong style={{ color: "#0f172a" }}>{selected?.first_name} {selected?.last_name}</strong>.
                            </p>
                        </div>
                        <div style={{ padding: "1rem 1.8rem 1.8rem", display: "flex", gap: ".8rem" }}>
                            <button onClick={() => setShowDelete(false)} style={{ flex: 1, padding: ".75rem", borderRadius: 10, border: "1.5px solid #e2e8f0", background: "#fff", color: "#64748b", fontWeight: 600, cursor: "pointer" }}>Annuler</button>
                            <button onClick={handleDelete} style={{ flex: 1, padding: ".75rem", borderRadius: 10, border: "none", background: "linear-gradient(135deg,#ef4444,#dc2626)", color: "#fff", fontWeight: 700, cursor: "pointer" }}>Supprimer</button>
                        </div>
                    </div>
            </ModalPortal>
        </div>
    );
}