import { MapPin, MessageCircle } from 'lucide-react';
import { Link, useLocation } from 'react-router-dom';
import { useGuia } from '../context/GuiaContext';

export function Footer() {
  const location = useLocation();
  const { cities } = useGuia();

  if (location.pathname.startsWith('/admin')) {
    return null;
  }

  const activeCities = cities.filter((c) => c.status === 'active');
  const expansionCities = cities.filter((c) => c.status === 'coming_soon');

  return (
    <footer className="bg-[#06281E] text-slate-200 border-t border-[#0A3D2E] pb-20 md:pb-0">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
        <div className="grid grid-cols-1 md:grid-cols-12 gap-8 pb-10 border-b border-white/10">
          <div className="md:col-span-5 space-y-3">
            <div className="flex items-center gap-2.5 text-white font-display font-bold text-lg">
              <span className="w-8 h-8 rounded-lg bg-[#EA580C] text-white flex items-center justify-center text-sm font-bold">
                GP
              </span>
              <span>Guia Pesqueira</span>
            </div>
            <p className="text-sm text-slate-300 leading-relaxed max-w-md">
              O guia digital oficial para conectar moradores e visitantes ao melhor do comércio,
              serviços e profissionais autônomos de Pesqueira e cidades vizinhas em Pernambuco.
            </p>
            <div className="flex items-center gap-2 text-xs text-slate-300 pt-1">
              <MapPin className="w-4 h-4 text-[#EA580C] shrink-0" />
              <span>Pesqueira, Pernambuco · Brasil</span>
            </div>
          </div>

          <div className="md:col-span-3 space-y-3">
            <h3 className="text-sm font-semibold text-white">Navegação</h3>
            <ul className="space-y-2 text-sm text-slate-300">
              <li>
                <Link to="/explorar" className="hover:text-white transition-colors">
                  Explorar empresas e serviços
                </Link>
              </li>
              <li>
                <Link to="/promocoes" className="hover:text-white transition-colors">
                  Ofertas e promoções
                </Link>
              </li>
              <li>
                <Link to="/planos" className="hover:text-white transition-colors">
                  Planos comerciais
                </Link>
              </li>
              <li>
                <Link to="/divulgar" className="hover:text-white transition-colors">
                  Divulgue sua empresa
                </Link>
              </li>
            </ul>
          </div>

          <div className="md:col-span-4 space-y-3">
            <h3 className="text-sm font-semibold text-white">Cidades e Expansão Regional</h3>
            <p className="text-xs text-slate-300">
              Atuação principal:{' '}
              <span className="text-white font-medium">
                {activeCities.map((c) => `${c.name}-${c.state}`).join(', ')}
              </span>
            </p>
            {expansionCities.length > 0 && (
              <p className="text-xs text-slate-400">
                Expansão programada: {expansionCities.map((c) => `${c.name}-${c.state}`).join(' · ')}
              </p>
            )}
            <div className="pt-2">
              <Link
                to="/divulgar"
                className="inline-flex items-center gap-2 text-xs font-semibold text-orange-300 hover:text-orange-200 transition-colors"
              >
                <MessageCircle className="w-4 h-4" />
                Solicitar cadastro comercial ou suporte
              </Link>
            </div>
          </div>
        </div>

        <div className="pt-6 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-slate-400">
          <p>© {new Date().getFullYear()} Guia Pesqueira. Todos os direitos reservados.</p>
          <div className="flex items-center gap-6">
            <Link to="/planos" className="hover:text-white transition-colors">
              Anuncie no Guia
            </Link>
            <Link to="/admin" className="hover:text-white transition-colors">
              Administração
            </Link>
          </div>
        </div>
      </div>
    </footer>
  );
}
