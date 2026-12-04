import { Home, PlusCircle, Search, Tag } from 'lucide-react';
import { Link, NavLink, useLocation } from 'react-router-dom';

export function Navbar() {
  const location = useLocation();
  const isAdminRoute = location.pathname.startsWith('/admin');

  if (isAdminRoute) {
    return null;
  }

  const navLinkClass = ({ isActive }: { isActive: boolean }) =>
    `text-sm font-medium whitespace-nowrap shrink-0 transition-colors py-1 border-b-2 ${
      isActive
        ? 'text-[#0A3D2E] border-[#EA580C]'
        : 'text-slate-600 border-transparent hover:text-[#0A3D2E] hover:border-slate-300'
    }`;

  return (
    <>
      <header className="sticky top-0 z-40 bg-white/95 backdrop-blur-md border-b border-slate-200/80">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-8">
          {/* Zona 1: Logotipo Guia Pesqueira */}
          <Link
            to="/"
            className="flex items-center gap-2.5 text-lg font-extrabold tracking-tight text-[#0A3D2E] whitespace-nowrap shrink-0 font-display"
          >
            <span className="w-8 h-8 rounded-lg bg-[#0A3D2E] text-white flex items-center justify-center text-sm font-bold tracking-tighter">
              GP
            </span>
            <span>Guia Pesqueira</span>
          </Link>

          {/* Zona 2: Links de navegação */}
          <nav className="hidden md:flex items-center gap-6" aria-label="Navegação principal">
            <NavLink to="/" end className={navLinkClass}>
              Início
            </NavLink>
            <NavLink to="/explorar" className={navLinkClass}>
              Explorar
            </NavLink>
            <NavLink to="/promocoes" className={navLinkClass}>
              Promoções
            </NavLink>
            <NavLink to="/planos" className={navLinkClass}>
              Planos
            </NavLink>
          </nav>

          {/* Zona 3: Ação principal */}
          <div className="flex items-center shrink-0">
            <Link
              to="/divulgar"
              className="inline-flex items-center justify-center px-4 py-2.5 rounded-xl bg-[#EA580C] text-white text-xs sm:text-sm font-semibold hover:bg-[#C2410C] transition-colors whitespace-nowrap shrink-0 min-h-[40px]"
            >
              Divulgue sua empresa
            </Link>
          </div>
        </div>
      </header>

      {/* Barra inferior mobile para ergonomia Android */}
      <nav
        className="md:hidden fixed bottom-0 left-0 right-0 z-40 bg-white/95 backdrop-blur-md border-t border-slate-200 pb-safe"
        aria-label="Navegação rápida mobile"
      >
        <div className="grid grid-cols-4 h-15">
          <NavLink
            to="/"
            end
            className={({ isActive }) =>
              `flex flex-col items-center justify-center gap-1 min-h-[44px] text-[11px] font-medium ${
                isActive ? 'text-[#EA580C]' : 'text-slate-600'
              }`
            }
          >
            <Home className="w-5 h-5" />
            <span>Início</span>
          </NavLink>
          <NavLink
            to="/explorar"
            className={({ isActive }) =>
              `flex flex-col items-center justify-center gap-1 min-h-[44px] text-[11px] font-medium ${
                isActive ? 'text-[#EA580C]' : 'text-slate-600'
              }`
            }
          >
            <Search className="w-5 h-5" />
            <span>Buscar</span>
          </NavLink>
          <NavLink
            to="/promocoes"
            className={({ isActive }) =>
              `flex flex-col items-center justify-center gap-1 min-h-[44px] text-[11px] font-medium ${
                isActive ? 'text-[#EA580C]' : 'text-slate-600'
              }`
            }
          >
            <Tag className="w-5 h-5" />
            <span>Ofertas</span>
          </NavLink>
          <NavLink
            to="/divulgar"
            className={({ isActive }) =>
              `flex flex-col items-center justify-center gap-1 min-h-[44px] text-[11px] font-medium ${
                isActive ? 'text-[#EA580C]' : 'text-slate-600'
              }`
            }
          >
            <PlusCircle className="w-5 h-5" />
            <span>Divulgar</span>
          </NavLink>
        </div>
      </nav>
    </>
  );
}
