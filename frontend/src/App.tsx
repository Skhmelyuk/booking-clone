import { GoogleOAuthProvider } from '@react-oauth/google';
import { BrowserRouter, Route, Routes } from 'react-router-dom';
import Footer from './components/layout/Footer';
import Header from './components/layout/Header';
import { AuthProvider } from './context/AuthContext';
import Booking from './pages/Booking';
import GuestCabinet from './pages/GuestCabinet';
import Home from './pages/Home';
import OwnerCabinet from './pages/OwnerCabinet';
import PropertyDetail from './pages/PropertyDetail';
import Search from './pages/Search';

function App() {
  return (
    <GoogleOAuthProvider
      clientId={import.meta.env.VITE_GOOGLE_CLIENT_ID || 'YOUR_GOOGLE_CLIENT_ID'}
    >
      <AuthProvider>
        <BrowserRouter>
          <div className="flex min-h-screen flex-col bg-booking-surface">
            <Header />

            <main className="flex-grow">
              <Routes>
                <Route path="/" element={<Home />} />
                <Route path="/search" element={<Search />} />
                <Route path="/properties/:id" element={<PropertyDetail />} />
                <Route path="/booking/:id" element={<Booking />} />
                <Route path="/cabinet" element={<GuestCabinet />} />
                <Route path="/owner" element={<OwnerCabinet />} />
              </Routes>
            </main>

            <Footer />
          </div>
        </BrowserRouter>
      </AuthProvider>
    </GoogleOAuthProvider>
  );
}

export default App;
