import { lazy, Suspense, useEffect } from 'react';
import { DEMO_ENABLED } from './lib/demo-api.js';
import { REVIEW_ENABLED } from './lib/review-api.js';
const DemoApp =
  __MEDBRIDGE_DEMO_SERVER__ || __MEDBRIDGE_REVIEW_BUILD__ || __MEDBRIDGE_PUBLIC_DEMO_BUILD__
    ? lazy(() => import('./demo/DemoApp.jsx'))
    : null;
import { Link, Route, Routes, useLocation } from 'react-router-dom';
import { useAuth } from './context/AuthContext';
import { ArrowLeft } from 'lucide-react';
import { PageLayout } from './components/Layout.jsx';
import Home from './pages/Home.jsx';
import { AuthPage } from './pages/Auth.jsx';
import { AccountSecurityPage, RecoverPage } from './pages/AccountSecurity.jsx';
import { Dashboard, DashboardPreview } from './pages/Dashboard.jsx';

function ScrollManager() {
  const { pathname, hash } = useLocation();
  useEffect(() => {
    if (hash) {
      const id = hash.slice(1);
      requestAnimationFrame(() =>
        document.getElementById(id)?.scrollIntoView({ behavior: 'smooth', block: 'start' }),
      );
    } else {
      window.scrollTo?.({ top: 0 });
    }
  }, [pathname, hash]);
  return null;
}

function NotFound() {
  return (
    <main className="not-found container">
      <p className="eyebrow">404 · Page not found</p>
      <h1>We couldn’t find this page.</h1>
      <p>Check the link or return to MedBridge.</p>
      <Link to="/" className="btn btn-dark">
        <ArrowLeft size={16} /> Return home
      </Link>
    </main>
  );
}

export default function App() {
  const { pathname } = useLocation();
  const { session } = useAuth();
  const workspace = (DEMO_ENABLED || REVIEW_ENABLED) && DemoApp;
  const info =
    pathname === '/' ||
    pathname.startsWith('/preview/') ||
    pathname === '/recover' || pathname === '/account-security' ||
    (pathname === '/register' && !REVIEW_ENABLED);
  if (workspace && !info)
    return (
      <Suspense
        fallback={
          <main className="wrap section" role="status">
            Opening workspace…
          </main>
        }
      >
        <DemoApp key={session?.token || 'guest'} />
      </Suspense>
    );
  return (
    <PageLayout>
      <ScrollManager />
      <Routes>
        <Route path="/" element={<Home />} />
        <Route path="/login" element={<AuthPage />} />
        <Route path="/register" element={<AuthPage register />} />
        <Route path="/account-security" element={<AccountSecurityPage />} />
        <Route path="/recover" element={<RecoverPage />} />
        <Route path="/dashboard" element={<Dashboard />} />
        <Route path="/dashboard/:role" element={<Dashboard />} />
        <Route path="/preview/:role" element={<DashboardPreview />} />
        <Route path="*" element={<NotFound />} />
      </Routes>
    </PageLayout>
  );
}
