import { useEffect } from 'react';
import { BrowserRouter, Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { ErrorBoundary } from './components/ErrorBoundary';
import { Footer } from './components/Footer';
import { Navbar } from './components/Navbar';
import { GuiaProvider } from './context/GuiaContext';
import { AdminDashboardPage } from './pages/AdminDashboardPage';
import { ExplorePage } from './pages/ExplorePage';
import { HomePage } from './pages/HomePage';
import { ListingProfilePage } from './pages/ListingProfilePage';
import { PlansPage } from './pages/PlansPage';
import { PromotionsPage } from './pages/PromotionsPage';
import { SubmitBusinessPage } from './pages/SubmitBusinessPage';

function ScrollToTop() {
  const { pathname } = useLocation();
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [pathname]);
  return null;
}

export default function App() {
  return (
    <ErrorBoundary>
      <GuiaProvider>
        <BrowserRouter>
          <ScrollToTop />
          <div className="min-h-screen flex flex-col bg-[#F7F9F8] text-[#111C18]">
            <Navbar />
            <div className="flex-1">
              <Routes>
                <Route path="/" element={<HomePage />} />
                <Route path="/explorar" element={<ExplorePage />} />
                <Route path="/perfil/:id" element={<ListingProfilePage />} />
                <Route path="/promocoes" element={<PromotionsPage />} />
                <Route path="/planos" element={<PlansPage />} />
                <Route path="/divulgar" element={<SubmitBusinessPage />} />
                <Route path="/admin" element={<AdminDashboardPage />} />
                <Route path="*" element={<Navigate to="/" replace />} />
              </Routes>
            </div>
            <Footer />
          </div>
        </BrowserRouter>
      </GuiaProvider>
    </ErrorBoundary>
  );
}
