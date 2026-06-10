import { createContext, useContext, useState, useEffect } from "react";
import api from "../services/Api";

const AuthContext = createContext();

export function AuthProvider({ children }) {
    const [user, setUser] = useState(null);
    const [isLoading, setIsLoading] = useState(true);
    const [isAuthenticated, setIsAuthenticated] = useState(false);

    //  Au démarrage : Vérifier auprès du serveur
    useEffect(() => {
        const verifyAuthWithServer = async () => {
            const token = localStorage.getItem("token");

            if (!token) {
                setIsAuthenticated(false);
                setUser(null);
                setIsLoading(false);
                return;
            }

            try {
                // Appel au serveur → Le serveur dit qui tu es VRAIMENT
                const response = await api.get("/me/");
                setUser(response.data);
                setIsAuthenticated(true);
            } catch (error) {
                // Token invalide ou expiré
                console.error("[AUTH] Token invalide:", error.message);
                localStorage.removeItem("token");
                localStorage.removeItem("refresh");
                setUser(null);
                setIsAuthenticated(false);
            } finally {
                setIsLoading(false);
            }
        };

        verifyAuthWithServer();
    }, []);

    //  Login : Récupérer le token ET synchroniser les données
    const login = async (email, password) => {
        try {
            //  Envoyer email/password
            const loginResponse = await api.post("/login/", {
                email,
                password
            });

            const { access, refresh } = loginResponse.data;

            //  Stocker SEULEMENT les tokens (pas les données utilisateur)
            localStorage.setItem("token", access);
            localStorage.setItem("refresh", refresh);

            //  Appeler /api/me/ pour avoir les vraies données du serveur
            const meResponse = await api.get("/me/");
            setUser(meResponse.data);
            setIsAuthenticated(true);

            return { success: true, user: meResponse.data };
        } catch (error) {
            console.error("[LOGIN] Erreur:", error.message);
            const payload = error?.response?.data;
            const backendMessage =
                (Array.isArray(payload?.non_field_errors) && payload.non_field_errors[0]) ||
                (Array.isArray(payload?.detail) && payload.detail[0]) ||
                payload?.detail ||
                payload?.email?.[0] ||
                payload?.password?.[0] ||
                "Email ou mot de passe incorrect.";

            return {
                success: false,
                error: backendMessage
            };
        }
    };

    //  Logout : Notifier le serveur et nettoyer
    const logout = async () => {
        try {
            const refresh = localStorage.getItem("refresh");
            if (refresh) {
                // Notifier le serveur pour invalider le token
                await api.post("/logout/", { refresh });
            }
        } catch (error) {
            console.error("[LOGOUT] Erreur serveur:", error.message);
            // Continue même si le serveur échoue
        } finally {
            // Nettoyer le localStorage
            localStorage.removeItem("token");
            localStorage.removeItem("refresh");
            setUser(null);
            setIsAuthenticated(false);
        }
    };

    //  Vérifier si user est valide 
    const verifyAuth = async () => {
        try {
            const response = await api.get("/me/");
            setUser(response.data);
            setIsAuthenticated(true);
            return true;
        } catch (error) {
            setUser(null);
            setIsAuthenticated(false);
            localStorage.removeItem("token");
            localStorage.removeItem("refresh");
            return false;
        }
    };

    return (
        <AuthContext.Provider
            value={{
                user,
                isAuthenticated,
                isLoading,
                login,
                logout,
                verifyAuth,
            }}
        >
            {children}
        </AuthContext.Provider>
    );
}

export function useAuth() {
    const context = useContext(AuthContext);
    if (!context) {
        throw new Error("useAuth doit être utilisé dans AuthProvider");
    }
    return context;
} 