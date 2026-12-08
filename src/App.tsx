import { ErrorBoundary } from './components/ErrorBoundary.tsx';
import { Footer } from './components/Footer.tsx';
import { LoginForm } from './components/LoginForm.tsx';
import { Navbar } from './components/Navbar.tsx';
import { ProtectedRoute } from './components/ProtectedRoute.tsx';
import { AuthProvider } from './context/AuthContext.tsx';
import { BrandingProvider } from './context/BrandingContext.tsx';
import './firebase.ts';
import { useRouter } from './lib/router.ts';
import { AboutPage } from './pages/AboutPage.tsx';
import { AdminDashboardPage } from './pages/AdminDashboardPage.tsx';
import { AgentsPage } from './pages/AgentsPage.tsx';
import { ContactPage } from './pages/ContactPage.tsx';
import { HomePage } from './pages/HomePage.tsx';
import { PropertiesPage } from './pages/PropertiesPage.tsx';
import { PropertyDetailsPage } from './pages/PropertyDetailsPage.tsx';
import { UserDashboardPage } from './pages/UserDashboardPage.tsx';

function AppRoutes() {
  const { pathname } = useRouter();

  const isDashboardRoute = pathname.startsWith('/admin') || pathname.startsWith('/user');
  const isLoginRoute = pathname === '/login' || pathname === '/admin/login';

  let content: React.ReactNode;

  if (pathname === '/' || pathname === '') {
    content = <HomePage />;
  } else if (pathname === '/properties') {
    content = <PropertiesPage mode="all" />;
  } else if (pathname === '/buy') {
    content = <PropertiesPage mode="buy" />;
  } else if (pathname === '/rent') {
    content = <PropertiesPage mode="rent" />;
  } else if (pathname.startsWith('/properties/')) {
    const id = pathname.replace('/properties/', '').split('/')[0];
    content = <PropertyDetailsPage propertyId={id} />;
  } else if (pathname === '/agents') {
    content = <AgentsPage />;
  } else if (pathname === '/about') {
    content = <AboutPage />;
  } else if (pathname === '/contact') {
    content = <ContactPage />;
  } else if (pathname === '/login') {
    content = <LoginForm mode="user" />;
  } else if (pathname === '/admin/login') {
    content = <LoginForm mode="admin" />;
  } else if (pathname.startsWith('/user')) {
    content = (
      <ProtectedRoute>
        <UserDashboardPage />
      </ProtectedRoute>
    );
  } else if (pathname === '/admin/users') {
    content = (
      <ProtectedRoute requireAdmin>
        <AdminDashboardPage initialSection="users" />
      </ProtectedRoute>
    );
  } else if (pathname === '/admin/properties') {
    content = (
      <ProtectedRoute requireAdmin>
        <AdminDashboardPage initialSection="properties" />
      </ProtectedRoute>
    );
  } else if (pathname === '/admin/branding') {
    content = (
      <ProtectedRoute requireAdmin>
        <AdminDashboardPage initialSection="logo-settings" />
      </ProtectedRoute>
    );
  } else if (pathname === '/admin/homepage') {
    content = (
      <ProtectedRoute requireAdmin>
        <AdminDashboardPage initialSection="homepage-settings" />
      </ProtectedRoute>
    );
  } else if (pathname === '/admin/settings') {
    content = (
      <ProtectedRoute requireAdmin>
        <AdminDashboardPage initialSection="website-settings" />
      </ProtectedRoute>
    );
  } else if (pathname === '/admin/security') {
    content = (
      <ProtectedRoute requireAdmin>
        <AdminDashboardPage initialSection="account-security" />
      </ProtectedRoute>
    );
  } else if (pathname.startsWith('/admin')) {
    content = (
      <ProtectedRoute requireAdmin>
        <AdminDashboardPage initialSection="overview" />
      </ProtectedRoute>
    );
  } else {
    content = <HomePage />;
  }

  return (
    <div className="min-h-screen flex flex-col" style={{ backgroundColor: 'var(--brand-bg, #FFFFFF)' }}>
      {(!isDashboardRoute || isLoginRoute) && <Navbar currentPath={pathname} />}
      <div className="flex-1">{content}</div>
      {(!isDashboardRoute || isLoginRoute) && <Footer />}
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <BrandingProvider>
        <AuthProvider>
          <AppRoutes />
        </AuthProvider>
      </BrandingProvider>
    </ErrorBoundary>
  );
}
