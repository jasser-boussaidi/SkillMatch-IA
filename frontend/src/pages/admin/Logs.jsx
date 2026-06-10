import React, { useState, useEffect } from "react";
import api from "../../services/Api";

const inputStyle = {
    width: "100%",
    border: "1.5px solid #e2e8f0",
    borderRadius: 10,
    padding: "0.65rem 0.9rem",
    fontSize: "0.88rem",
    color: "#0f172a",
    background: "#fff",
    outline: "none",
};

const Logs = () => {
    const [logs, setLogs] = useState([]);
    const [loading, setLoading] = useState(true);
    const [totalCount, setTotalCount] = useState(0);
    const [page, setPage] = useState(1);
    const [pageSize] = useState(15);

    const [searchTerm, setSearchTerm] = useState("");
    const [debouncedSearch, setDebouncedSearch] = useState("");
    const [filterRole, setFilterRole] = useState("all");
    const [dateDebut, setDateDebut] = useState("");
    const [dateFin, setDateFin] = useState("");

    useEffect(() => {
        const timer = setTimeout(() => {
            setDebouncedSearch(searchTerm.trim());
            setPage(1);
        }, 300);
        return () => clearTimeout(timer);
    }, [searchTerm]);

    useEffect(() => {
        setPage(1);
    }, [filterRole, dateDebut, dateFin]);

    useEffect(() => {
        fetchLogs();
    }, [page, debouncedSearch, filterRole, dateDebut, dateFin]);

    const fetchLogs = async () => {
        try {
            setLoading(true);
            const params = new URLSearchParams({
                page: String(page),
                page_size: String(pageSize),
            });

            if (debouncedSearch) params.set("search", debouncedSearch);
            if (filterRole !== "all") params.set("role", filterRole);
            if (dateDebut) params.set("date_debut", dateDebut);
            if (dateFin) params.set("date_fin", dateFin);

            const response = await api.get(`/logs/?${params.toString()}`);
            const data = response.data;

            if (Array.isArray(data)) {
                setLogs(data);
                setTotalCount(data.length);
            } else {
                setLogs(data.results || []);
                setTotalCount(data.count || 0);
            }
        } catch (err) {
            console.error("Erreur logs:", err);
            setLogs([]);
            setTotalCount(0);
        } finally {
            setLoading(false);
        }
    };

    const getHumanAction = (action) => {
        const actions = {
            offre_creation: "A publié une nouvelle offre d'emploi",
            offre_modification: "A mis à jour une offre d'emploi",
            offre_statut_change: "A changé le statut d'une offre",
            candidature_depot: "A soumis sa candidature pour un poste",
            candidature_create: "A créé un nouveau dossier de candidature",
            candidature_update: "A mis à jour une candidature",
            export: "A effectué un export de données",
            notification_read: "A consulté ses notifications",
            statut_change: "A changé le statut d'une candidature",
            analyse_lancee: "A lancé une analyse de CV",
            analyse_terminee: "Analyse de CV terminée",
        };
        return actions[action] || action;
    };

    const getRoleBadge = (role) => {
        const roles = {
            candidat: { label: "Candidat", bg: "#e0f2fe", color: "#0369a1" },
            recruteur: { label: "Recruteur", bg: "#f0fdf4", color: "#166534" },
            admin: { label: "Administrateur", bg: "#fef2f2", color: "#991b1b" },
            default: { label: role, bg: "#f1f5f9", color: "#475569" },
        };
        return roles[role?.toLowerCase()] || roles.default;
    };

    const resetFilters = () => {
        setSearchTerm("");
        setDebouncedSearch("");
        setFilterRole("all");
        setDateDebut("");
        setDateFin("");
        setPage(1);
    };

    const hasActiveFilters =
        debouncedSearch ||
        filterRole !== "all" ||
        dateDebut ||
        dateFin;

    const totalPages = Math.max(1, Math.ceil(totalCount / pageSize));

    return (
        <div style={{ display: "flex", flexDirection: "column", gap: "1.5rem" }}>
            <div style={{ padding: "0.5rem 0" }}>
                <h2 style={{ margin: 0, fontWeight: 800, color: "#1e293b", fontSize: "1.8rem", letterSpacing: "-0.02em" }}>
                    Journal d'Activité
                </h2>
               
            </div>

            <div style={{ display: "flex", flexDirection: "column", gap: "1rem" }}>
                <div style={{ display: "flex", gap: "1rem", flexWrap: "wrap" }}>
                    <div style={{ flex: 1, minWidth: 240, position: "relative" }}>
                        <i className="bi bi-search" style={{ position: "absolute", left: 14, top: "50%", transform: "translateY(-50%)", color: "#94a3b8", fontSize: ".9rem" }}></i>
                        <input
                            value={searchTerm}
                            onChange={(e) => setSearchTerm(e.target.value)}
                            placeholder="Rechercher par nom ou email..."
                            style={{ ...inputStyle, paddingLeft: "2.5rem" }}
                        />
                    </div>
                </div>

                <div style={{ display: "flex", gap: "1rem", flexWrap: "wrap", alignItems: "center" }}>
                    <div style={{ display: "flex", gap: ".5rem" }}>
                        {["all", "candidat", "recruteur"].map((r) => (
                            <button
                                key={r}
                                type="button"
                                onClick={() => setFilterRole(r)}
                                style={{
                                    border: filterRole === r ? "2px solid #137fec" : "1.5px solid #e2e8f0",
                                    background: filterRole === r ? "rgba(19,127,236,.08)" : "#fff",
                                    color: filterRole === r ? "#137fec" : "#64748b",
                                    borderRadius: 10,
                                    padding: ".5rem 1.1rem",
                                    fontWeight: 600,
                                    fontSize: ".82rem",
                                    cursor: "pointer",
                                }}
                            >
                                {r === "all" ? "Tous les rôles" : r === "candidat" ? "Candidats" : "Recruteurs"}
                            </button>
                        ))}
                    </div>

                    <div style={{ display: "flex", gap: ".75rem", alignItems: "center", flexWrap: "wrap" }}>
                        <label style={{ display: "flex", alignItems: "center", gap: ".5rem", fontSize: ".85rem", color: "#64748b", fontWeight: 600 }}>
                            Du
                            <input
                                type="date"
                                value={dateDebut}
                                onChange={(e) => setDateDebut(e.target.value)}
                                style={{ ...inputStyle, width: "auto" }}
                            />
                        </label>
                        <label style={{ display: "flex", alignItems: "center", gap: ".5rem", fontSize: ".85rem", color: "#64748b", fontWeight: 600 }}>
                            Au
                            <input
                                type="date"
                                value={dateFin}
                                onChange={(e) => setDateFin(e.target.value)}
                                style={{ ...inputStyle, width: "auto" }}
                            />
                        </label>
                    </div>

                    {hasActiveFilters && (
                        <button
                            type="button"
                            onClick={resetFilters}
                            style={{
                                border: "1.5px solid #e2e8f0",
                                background: "#fff",
                                color: "#64748b",
                                borderRadius: 10,
                                padding: ".5rem 1rem",
                                fontWeight: 600,
                                fontSize: ".82rem",
                                cursor: "pointer",
                            }}
                        >
                            <i className="bi bi-x-circle me-1"></i>Réinitialiser
                        </button>
                    )}
                </div>
            </div>

            <div className="card border-0 shadow-sm" style={{ borderRadius: "20px", overflow: "hidden", background: "#fff" }}>
                <div className="table-responsive">
                    {loading ? (
                        <div className="text-center py-5">
                            <div className="spinner-border text-primary" role="status"></div>
                        </div>
                    ) : (
                        <table className="table table-hover align-middle mb-0">
                            <thead style={{ background: "#f8fafc", borderBottom: "2px solid #f1f5f9" }}>
                                <tr>
                                    <th style={{ padding: "1.25rem", color: "#475569", fontWeight: 700, fontSize: "0.75rem", textTransform: "uppercase" }}>Utilisateur</th>
                                    <th style={{ padding: "1.25rem", color: "#475569", fontWeight: 700, fontSize: "0.75rem", textTransform: "uppercase" }}>Rôle</th>
                                    <th style={{ padding: "1.25rem", color: "#475569", fontWeight: 700, fontSize: "0.75rem", textTransform: "uppercase" }}>Action effectuée</th>
                                    <th style={{ padding: "1.25rem", color: "#475569", fontWeight: 700, fontSize: "0.75rem", textTransform: "uppercase" }}>Date et Heure</th>
                                </tr>
                            </thead>
                            <tbody>
                                {logs.length > 0 ? (
                                    logs.map((log) => {
                                        const role = getRoleBadge(log.user_role);
                                        const dateObj = new Date(log.timestamp);
                                        return (
                                            <tr key={log.id} style={{ borderBottom: "1px solid #f1f5f9" }}>
                                                <td style={{ padding: "1.25rem" }}>
                                                    <div style={{ fontWeight: 700, color: "#0f172a", fontSize: "0.95rem" }}>
                                                        {log.user_full_name}
                                                    </div>
                                                    <div style={{ fontSize: "0.8rem", color: "#64748b" }}>{log.user_email}</div>
                                                </td>
                                                <td>
                                                    <span style={{
                                                        background: role.bg,
                                                        color: role.color,
                                                        padding: "4px 10px",
                                                        borderRadius: "6px",
                                                        fontSize: "0.7rem",
                                                        fontWeight: 800,
                                                        textTransform: "uppercase",
                                                    }}>
                                                        {role.label}
                                                    </span>
                                                </td>
                                                <td style={{ fontSize: "0.9rem", color: "#334155", fontWeight: 500 }}>
                                                    {getHumanAction(log.action)}
                                                </td>
                                                <td style={{ fontSize: "0.85rem", color: "#64748b" }}>
                                                    le <span style={{ fontWeight: 600, color: "#1e293b" }}>{dateObj.toLocaleDateString("fr-FR")}</span> à <span style={{ fontWeight: 600, color: "#1e293b" }}>{dateObj.toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" })}</span>
                                                </td>
                                            </tr>
                                        );
                                    })
                                ) : (
                                    <tr>
                                        <td colSpan="4" className="text-center py-5 text-muted">
                                            {hasActiveFilters ? "Aucune activité ne correspond à vos filtres." : "Aucune activité enregistrée."}
                                        </td>
                                    </tr>
                                )}
                            </tbody>
                        </table>
                    )}
                </div>

                {!loading && totalCount > 0 && (
                    <div className="d-flex justify-content-between align-items-center p-4 border-top">
                        <span className="text-muted small fw-500">
                            Affichage de <b className="text-dark">{logs.length}</b> sur {totalCount} entrée{totalCount > 1 ? "s" : ""}
                        </span>
                        <div className="d-flex gap-2">
                            <button
                                type="button"
                                className="btn btn-sm btn-outline-secondary"
                                disabled={page === 1}
                                onClick={() => setPage((p) => p - 1)}
                            >
                                <i className="bi bi-chevron-left"></i>
                            </button>
                            <span className="align-self-center small fw-bold text-muted px-2">
                                Page {page} / {totalPages}
                            </span>
                            <button
                                type="button"
                                className="btn btn-sm btn-outline-secondary"
                                disabled={page >= totalPages}
                                onClick={() => setPage((p) => p + 1)}
                            >
                                <i className="bi bi-chevron-right"></i>
                            </button>
                        </div>
                    </div>
                )}
            </div>
        </div>
    );
};

export default Logs;
