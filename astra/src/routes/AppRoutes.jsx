import { Routes, Route, Navigate } from 'react-router-dom';

// Layouts & Protected Wrappers
import MainLayout from '../components/layout/MainLayout';
import ProtectedRoute from '../components/common/ProtectedRoute';
import PublicRoute from './PublicRoute';

// Pages
import Login from '../pages/Auth/Login';
import Signup from '../pages/Auth/Signup';
import Dashboard from '../pages/Dashboard/Dashboard';
import Planner from '../pages/Planner/Planner';
import Sessions from '../pages/Sessions/Sessions';
import Analytics from '../pages/Analytics/Analytics';
import Assistant from '../pages/Assistant/Assistant';
import Profile from '../pages/Profile/Profile';

import Onboarding from '../pages/Onboarding';

export default function AppRoutes() {
  return (
    <Routes>
      {/* Public Auth Routes (Redirects to dashboard if already logged in) */}
      <Route element={<PublicRoute />}>
        <Route path="/login" element={<Login />} />
        <Route path="/signup" element={<Signup />} />
      </Route>

      {/* Protected Setup Route */}
      <Route 
        path="/onboarding" 
        element={
          <ProtectedRoute>
            <Onboarding />
          </ProtectedRoute>
        } 
      />

      {/* Protected Routes inside MainLayout */}
      <Route 
        path="/" 
        element={
          <ProtectedRoute>
            <MainLayout />
          </ProtectedRoute>
        }
      >
        <Route index element={<Navigate to="/dashboard" replace />} />
        <Route path="dashboard" element={<Dashboard />} />
        <Route path="planner" element={<Planner />} />
        <Route path="sessions" element={<Sessions />} />
        <Route path="analytics" element={<Analytics />} />
        <Route path="assistant" element={<Assistant />} />
        <Route path="profile" element={<Profile />} />
      </Route>

      {/* Fallback */}
      <Route path="*" element={<Navigate to="/dashboard" replace />} />
    </Routes>
  );
}
