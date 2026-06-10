import React from "react";
import { Outlet, Navigate } from "react-router-dom";
import { useAuth } from "../../context/AuthContext";
import Sidebar from "./Sidebar";

const CandidateLayout = () => {
    const { user } = useAuth();

    const [isSidebarOpen, setIsSidebarOpen] = React.useState(false);

   
    if (!user) {
        return <Navigate to="/login" replace />;
    }

   
    if (user.role !== "candidat") {
        return <Navigate to="/" replace />;
    }

    const toggleSidebar = () => setIsSidebarOpen(!isSidebarOpen);

    return (
        <div style={{ display: "flex", minHeight: "100vh", backgroundColor: "#f6f7f8", fontFamily: "Manrope, sans-serif" }}>
            {/* Sidebar toggle button for mobile */}
            <button 
                onClick={toggleSidebar}
                style={{
                    position: "fixed",
                    top: "1rem",
                    left: "1rem",
                    zIndex: 1100,
                    display: window.innerWidth <= 1024 ? "flex" : "none",
                    alignItems: "center",
                    justifyContent: "center",
                    width: "40px",
                    height: "40px",
                    borderRadius: "10px",
                    background: "#fff",
                    border: "1px solid #e2e8f0",
                    color: "#137fec",
                    boxShadow: "0 4px 12px rgba(0,0,0,0.05)"
                }}
            >
                <i className={`bi ${isSidebarOpen ? 'bi-x-lg' : 'bi-list'}`} style={{ fontSize: "1.2rem" }}></i>
            </button>

            <Sidebar isOpen={isSidebarOpen} onClose={() => setIsSidebarOpen(false)} />

            {/* Overlay for mobile when sidebar is open */}
            {isSidebarOpen && window.innerWidth <= 1024 && (
                <div 
                    onClick={() => setIsSidebarOpen(false)}
                    style={{
                        position: "fixed",
                        top: 0,
                        left: 0,
                        right: 0,
                        bottom: 0,
                        background: "rgba(0,0,0,0.3)",
                        backdropFilter: "blur(2px)",
                        zIndex: 999
                    }}
                />
            )}

            <main style={{ 
                flex: 1, 
                marginLeft: window.innerWidth > 1024 ? "280px" : "0", 
                padding: window.innerWidth <= 768 ? "6rem 1.5rem 2rem" : "2rem",
                transition: "margin-left 0.3s ease"
            }}>
                <Outlet />
            </main>
        </div>
    );
};

export default CandidateLayout;