import { lazy, Suspense, useEffect } from 'react';
import { GoogleOAuthProvider } from '@react-oauth/google';
import { BrowserRouter, Route, Routes, useLocation, Navigate } from 'react-router-dom';
import { AuthProvider, useAuth } from './context/AuthContext';
import Header from './components/layout/Header';
import Footer from './components/layout/Footer';
import ErrorBoundary from './components/common/ErrorBoundary';
import { CurrencyProvider } from './locale';
import Home from './pages/Home';
const Search = lazy(() => import('./pages/Search'));
const Detail = lazy(() => import('./pages/PropertyDetail'));
const Booking = lazy(() => import('./pages/Booking'));
const Cabinet = lazy(() => import('./pages/GuestCabinet'));
const Owner = lazy(() => import('./pages/OwnerCabinet'));
const Messages = lazy(() => import('./pages/Messages'));
const Status = lazy(() => import('./pages/PaymentStatus'));
function Content() {
  const { pathname } = useLocation();
  const { user } = useAuth();
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [pathname]);
  return (
    <main className="grow min-w-0">
      <ErrorBoundary key={pathname + (user?.id || '')}>
        <Suspense fallback={<div className="wrap animate-pulse">•••</div>}>
          <Routes>
            <Route path="/" element={<Home />} />
            <Route path="/search" element={<Search />} />
            <Route path="/properties/:id" element={<Detail />} />
            <Route path="/booking/:id" element={<Booking />} />
            <Route path="/booking/status/:id" element={<Status />} />
            <Route path="/cabinet" element={<Cabinet />} />
            <Route path="/owner" element={<Owner />} />
            <Route path="/messages" element={<Messages />} />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </Suspense>
      </ErrorBoundary>
    </main>
  );
}
export default function App() {
  const content = (
    <CurrencyProvider>
      <AuthProvider>
        <BrowserRouter future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
          <div className="min-h-screen flex flex-col">
            <Header />
            <Content />
            <Footer />
          </div>
        </BrowserRouter>
      </AuthProvider>
    </CurrencyProvider>
  );
  const google = import.meta.env.VITE_GOOGLE_CLIENT_ID;
  return google ? <GoogleOAuthProvider clientId={google}>{content}</GoogleOAuthProvider> : content;
}
