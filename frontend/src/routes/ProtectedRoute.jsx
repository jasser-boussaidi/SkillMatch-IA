import { Navigate, useLocation } from "react-router-dom";
import { useAuth } from "../context/AuthContext";

const AuthLoadingScreen = () => (
    <div
        className="d-flex justify-content-center align-items-center"
        style={{ minHeight: "100vh", background: "#f6f7f8" }}
    >
        <div className="spinner-border text-primary" role="status" aria-label="Chargement session">
            <span className="visually-hidden">Chargement...</span>
        </div>
    </div>
);

export const getDashboardPathForRole = (role) => {
    if (role === "recruteur") return "/recruiter/dashboard";
    if (role === "admin") return "/admin/dashboard";
    if (role === "candidat") return "/candidate/dashboard";
    return "/login";
};

export function ProtectedRoute({ children, roles }) {
    const { user, isLoading } = useAuth();
    const location = useLocation();

    if (isLoading) {
        return <AuthLoadingScreen />;
    }

    if (!user) {
        return <Navigate to="/login" state={{ from: location }} replace />;
    }

    if (roles?.length && !roles.includes(user.role)) {
        return <Navigate to={getDashboardPathForRole(user.role)} replace />;
    }

    return children;
}

export function PublicRoute({ children }) {
    const { user, isLoading } = useAuth();

    if (isLoading) {
        return <AuthLoadingScreen />;
    }

    if (user) {
        return <Navigate to={getDashboardPathForRole(user.role)} replace />;
    }

    return children;
}

export { AuthLoadingScreen };
