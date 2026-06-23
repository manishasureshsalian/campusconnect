import { BrowserRouter, Routes, Route, Navigate, Link, useNavigate } from 'react-router-dom';
import { AuthProvider, useAuth } from './context/AuthContext';
import { useNotifications } from './context/useNotifications';
import NotificationBell from './components/NotificationBell';
import AuthPage from './pages/AuthPage';
import EventsPage from './pages/EventsPage';
import ResourcesPage from './pages/ResourcesPage';

function Layout({ children }) {
  const { user, logout } = useAuth();
  const { liveNotifications, dismiss } = useNotifications(!!user);
  const navigate = useNavigate();

  function handleLogout() {
    logout();
    navigate('/');
  }

  return (
    <div className="app">
      <nav className="navbar">
        <Link to="/events" className="logo">CampusConnect</Link>
        <div className="nav-links">
          <Link to="/events">Events</Link>
          <Link to="/resources">Resources</Link>
          <NotificationBell notifications={liveNotifications} onDismiss={dismiss} />
          <span className="user-name">{user?.name}</span>
          <button onClick={handleLogout} className="link-btn">Log Out</button>
        </div>
      </nav>
      <main>{children}</main>
    </div>
  );
}

function ProtectedRoute({ children }) {
  const { user, loading } = useAuth();
  if (loading) return <p className="loading-screen">Loading…</p>;
  if (!user) return <Navigate to="/" replace />;
  return <Layout>{children}</Layout>;
}

function PublicRoute({ children }) {
  const { user, loading } = useAuth();
  if (loading) return <p className="loading-screen">Loading…</p>;
  if (user) return <Navigate to="/events" replace />;
  return children;
}

export default function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <Routes>
          <Route path="/" element={<PublicRoute><AuthPage /></PublicRoute>} />
          <Route path="/events" element={<ProtectedRoute><EventsPage /></ProtectedRoute>} />
          <Route path="/resources" element={<ProtectedRoute><ResourcesPage /></ProtectedRoute>} />
        </Routes>
      </BrowserRouter>
    </AuthProvider>
  );
}
