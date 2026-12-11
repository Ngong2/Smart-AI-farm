import { lazy, Suspense, useEffect } from 'react';
import { BrowserRouter, Navigate, Outlet, Route, Routes, useLocation } from 'react-router-dom';
import { Toaster } from 'react-hot-toast';
import Navbar from './components/Layout/Navbar';
import Footer from './components/Layout/Footer';
import Home from './components/Home/Home';
import WorkspaceShell from './components/Dashboard/WorkspaceShell';
import { DONATE_PATH, FARMER_DONATE_PATH, FARMER_PARTNERSHIPS_PATH, LEGACY_FARMER_PLANS_PATH, FARMER_SUPPORT_PATH, PARTNERSHIPS_PATH, getSignedInRole, publicWorkspacePath, workspaceHome } from './services/session';

const About = lazy(() => import('./components/About/About'));
const Contact = lazy(() => import('./components/Contact/Contact'));
const Services = lazy(() => import('./components/Services/Services'));
const ServiceDetail = lazy(() => import('./components/Services/ServiceDetail'));
const NotFound = lazy(() => import('./components/NotFound/NotFound'));
const Login = lazy(() => import('./components/Auth/Login'));
const ForgotPassword = lazy(() => import('./components/Auth/ForgotPassword'));
const ResetPassword = lazy(() => import('./components/Auth/ResetPassword'));
const EmailVerification = lazy(() => import('./components/Auth/EmailVerification'));
const Register = lazy(() => import('./components/Auth/Register'));
const AdminLogin = lazy(() => import('./components/Auth/AdminLogin'));
const Dashboard = lazy(() => import('./components/Dashboard/Dashboard'));
const FarmerDashboard = lazy(() => import('./components/Dashboard/FarmerDashboard'));
const CropDiseaseDetection = lazy(() => import('./components/Crop/CropDiseaseDetection'));
const CropHistory = lazy(() => import('./components/Crop/CropHistory'));
const WeatherAdvisory = lazy(() => import('./components/Weather/WeatherAdvisory'));
const SoilAdvisory = lazy(() => import('./components/Soil/SoilAdvisory'));
const Donations = lazy(() => import('./components/Donations/Donations'));
const Partnerships = lazy(() => import('./components/Partnerships/Partnerships'));

function PageLoading() {
  return <p role="status" className="mx-auto max-w-6xl px-5 py-8 text-sm text-farm-muted">Loading page…</p>;
}

function WorkspaceRoute({ role }) {
  const location = useLocation();
  const signedInRole = getSignedInRole();
  if (!signedInRole) {
    return <Navigate to={role === 'admin' ? '/Admin' : '/login'} replace state={{ from: location.pathname + location.search }} />;
  }
  if (signedInRole !== role) return <Navigate to={workspaceHome(signedInRole)} replace />;
  return <WorkspaceShell role={role}><Suspense fallback={<PageLoading />}><Outlet /></Suspense></WorkspaceShell>;
}

function PublicRoutes() {
  const location = useLocation();
  const role = getSignedInRole();
  return role ? <Navigate to={publicWorkspacePath(role, location)} replace /> : <Outlet />;
}

function PublicLayout() {
  return <div className="flex min-h-screen flex-col bg-farm-page"><Navbar /><main className="flex-1 pt-[72px]"><Suspense fallback={<PageLoading />}><Outlet /></Suspense></main><Footer /></div>;
}

function AppRoutes() {
  const { pathname, search, hash } = useLocation();
  useEffect(() => {
    if (!hash) window.scrollTo({ top: 0, behavior: 'instant' });
  }, [pathname, search, hash]);

  return (
    <>
      <Toaster position="top-center" toastOptions={{ duration: 4000 }} />
      <Routes>
        <Route element={<PublicRoutes />}>
          <Route element={<PublicLayout />}>
            <Route path="/" element={<Home />} />
            <Route path="/about" element={<About />} />
            <Route path="/services" element={<Services />} />
            <Route path="/services/:serviceId" element={<ServiceDetail />} />
            <Route path="/contact" element={<Contact />} />
            <Route path="/login" element={<Login />} />
            <Route path="/forgot-password" element={<ForgotPassword />} />
            <Route path="/reset-password/:token" element={<ResetPassword />} />
            <Route path="/verify-email" element={<EmailVerification />} />
            <Route path="/register" element={<Register />} />
            <Route path={DONATE_PATH} element={<Donations />} />
            <Route path={PARTNERSHIPS_PATH} element={<Partnerships />} />
            <Route path="/subscription" element={<Navigate to={DONATE_PATH} replace />} />
            <Route path="*" element={<NotFound />} />
          </Route>
          <Route path="/Admin" element={<Suspense fallback={<PageLoading />}><AdminLogin /></Suspense>} />
        </Route>
        <Route path={LEGACY_FARMER_PLANS_PATH} element={<Navigate to={getSignedInRole() === 'farmer' ? FARMER_DONATE_PATH : DONATE_PATH} replace />} />
        <Route element={<WorkspaceRoute role="admin" />}>
          <Route path="/dashboard" element={<Dashboard />} />
        </Route>
        <Route element={<WorkspaceRoute role="farmer" />}>
          <Route path="/farmer-dashboard" element={<FarmerDashboard />} />
          <Route path={FARMER_DONATE_PATH} element={<Donations workspace />} />
          <Route path={FARMER_PARTNERSHIPS_PATH} element={<Partnerships workspace />} />
          <Route path={FARMER_SUPPORT_PATH} element={<Contact workspace />} />
          <Route path="/crop/detect" element={<CropDiseaseDetection />} />
          <Route path="/crop/history" element={<CropHistory />} />
          <Route path="/weather" element={<WeatherAdvisory />} />
          <Route path="/soil" element={<SoilAdvisory />} />
        </Route>
      </Routes>
    </>
  );
}

export default function App() {
  return <BrowserRouter><AppRoutes /></BrowserRouter>;
}
