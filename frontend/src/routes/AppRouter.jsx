
import React from "react";
import { BrowserRouter as Router, Routes, Route, Navigate, useLocation } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import { NotificationProvider } from "../context/NotificationContext";
import {
    ProtectedRoute,
    PublicRoute,
    AuthLoadingScreen,
    getDashboardPathForRole,
} from "./ProtectedRoute";

// Auth & Admin
import Login from "../pages/auth/Login";
import Register from "../pages/auth/Register";
import AdminDashboard from "../pages/admin/AdminDashboard";
import Users from "../pages/admin/Users";
import Logs from "../pages/admin/Logs";
import MetricsIA from "../pages/admin/MetricsIA";
import ForgotPassword from "../pages/auth/ForgotPassword";
import ResetPasswordConfirm from "../pages/auth/ResetPasswordConfirm";

// Layouts
import RecruiterLayout from "../components/layout/RecruiterLayout";
import CandidateLayout from "../components/layout/CandidateLayout";
import AdminLayout from "../components/layout/AdminLayout";

// Candidate Pages
import CandidateDashboard from "../pages/candidate/CandidateDashboard";
import Profile from "../pages/candidate/Profile";
import JobsList from "../pages/candidate/JobsList";
import JobApply from "../pages/candidate/JobApply";
import MyApplications from "../pages/candidate/MyApplications";

// Recruiter Pages
import RecruiterDashboard from "../pages/recruiter/RecruiterDashboard";
import RecruiterProfile from "../pages/recruiter/RecruiterProfile";
import Jobs from "../pages/recruiter/Jobs";
import CreateJob from "../pages/recruiter/CreateJob";
import JobDetail from "../pages/recruiter/JobDetail";
import EditJob from "../pages/recruiter/EditJob";
import Candidates from "../pages/recruiter/Candidates";
import ComparativeTable from "../pages/recruiter/ComparativeTable";
import CandidateDetail from "../pages/recruiter/CandidateDetail";
import Notifications from "../pages/recruiter/Notifications";

import NotFound from "./NotFound";

const RootRedirect = () => {
    const { user, isLoading } = useAuth();

    if (isLoading) {
        return <AuthLoadingScreen />;
    }

    if (!user) {
        return <Navigate to="/login" replace />;
    }

    return <Navigate to={getDashboardPathForRole(user.role)} replace />;
};

const AnimatedRoutes = () => {
    const location = useLocation();

    return (
        <div key={`${location.pathname}${location.search}`} className="route-transition-enter">
            <Routes>
                {/* Public Auth Routes (Only accessible if NOT logged in) */}
                <Route path="/login" element={<PublicRoute><Login /></PublicRoute>} />
                <Route path="/register" element={<PublicRoute><Register /></PublicRoute>} />
                <Route path="/forgot-password" element={<PublicRoute><ForgotPassword /></PublicRoute>} />
                <Route path="/reset-password-confirm/:uid/:token" element={<PublicRoute><ResetPasswordConfirm /></PublicRoute>} />

                {/* Root Aiguillage */}
                <Route path="/" element={<RootRedirect />} />

                {/* Admin Routes wrapped in AdminLayout */}
                <Route path="/admin" element={<ProtectedRoute roles={["admin"]}><AdminLayout /></ProtectedRoute>}>
                    <Route index element={<Navigate to="/admin/dashboard" replace />} />
                    <Route path="dashboard" element={<AdminDashboard />} />
                    <Route path="users" element={<Users />} />
                    <Route path="logs" element={<Logs />} />
                    <Route path="metrics" element={<MetricsIA />} />
                </Route>

                {/* Candidate Routes wrapped in CandidateLayout */}
                <Route path="/candidate" element={<ProtectedRoute roles={["candidat"]}><CandidateLayout /></ProtectedRoute>}>
                    <Route index element={<Navigate to="/candidate/dashboard" replace />} />
                    <Route path="dashboard" element={<CandidateDashboard />} />
                    <Route path="profile" element={<Profile />} />
                    <Route path="jobs" element={<JobsList />} />
                    <Route path="apply/:id" element={<JobApply />} />
                    <Route path="applications" element={<MyApplications />} />
                </Route>

                {/* Recruiter Routes wrapped in RecruiterLayout */}
                <Route path="/recruiter" element={<ProtectedRoute roles={["recruteur"]}><RecruiterLayout /></ProtectedRoute>}>
                    <Route index element={<Navigate to="/recruiter/dashboard" replace />} />
                    <Route path="dashboard" element={<RecruiterDashboard />} />
                    <Route path="profile" element={<RecruiterProfile />} />
                    <Route path="jobs" element={<Jobs />} />
                    <Route path="jobs/:id" element={<JobDetail />} />
                    <Route path="jobs/:id/edit" element={<EditJob />} />
                    <Route path="create-job" element={<CreateJob />} />
                    <Route path="applications" element={<Candidates />} />
                    <Route path="comparative" element={<ComparativeTable />} />
                    <Route path="candidates/:id" element={<CandidateDetail />} />
                    <Route path="notifications" element={<Notifications />} />
                </Route>

                {/* 404 Route */}
                <Route path="*" element={<NotFound />} />
            </Routes>
        </div>
    );
};

const AppRouter = () => {
    const { isLoading } = useAuth();

    if (isLoading) {
        return (
            <div
                className="d-flex justify-content-center align-items-center"
                style={{ minHeight: "100vh", background: "#f6f7f8" }}
            >
                <div className="spinner-border text-primary" role="status" aria-label="Chargement session">
                    <span className="visually-hidden">Chargement...</span>
                </div>
            </div>
        );
    }

    return (
        <Router>
            <NotificationProvider>
                <AnimatedRoutes />
            </NotificationProvider>
        </Router>
    );
};

export default AppRouter;