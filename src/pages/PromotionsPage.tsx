import { useMemo, useState } from 'react';
import { Search, Tag } from 'lucide-react';
import { Link } from 'react-router-dom';
import { PromotionCard } from '../components/PromotionCard';
import { useGuia } from '../context/GuiaContext';
import { normalizeSearchText } from '../lib/utils';

export function PromotionsPage() {
  const { promotions, usingDemoPromotions } = useGuia();
  const [search, setSearch] = useState('');

  const filteredPromotions = useMemo(() => {
    const q = normalizeSearchText(search);
    if (!q) return promotions;
    return promotions.filter((p) => {
      const text = normalizeSearchText(
        `${p.title} ${p.description} ${p.listingName} ${p.cityName}`
      );
      return text.includes(q);
    });
  }, [promotions, search]);

  return (
    <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-10 min-h-[75vh]">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-8">
        <div>
          <div className="flex items-center gap-2 text-xs font-semibold text-[#EA580C] mb-1">
            <Tag className="w-4 h-4" />
            <span>Ofertas da Semana</span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-[#111C18] font-display">
            Ofertas e Promoções em Pesqueira
          </h1>
          <p className="text-sm text-slate-600 mt-1">
            Condições especiais publicadas pelo Guia Pesqueira para empresas do Plano Premium.
          </p>
        </div>

        <div className="relative w-full md:w-80">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Filtrar ofertas ou empresa..."
            className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-slate-200 bg-white text-sm focus:outline-none focus:border-[#0A3D2E] min-h-[44px]"
          />
        </div>
      </div>

      {usingDemoPromotions && (
        <div className="mb-6 p-4 rounded-xl bg-orange-50 border border-orange-200 text-xs sm:text-sm text-[#9A3412] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <span>
            Exibindo ofertas demonstrativas fictícias. Novas promoções reais são publicadas
            exclusivamente pelo administrador do Guia Pesqueira.
          </span>
          <Link to="/divulgar?plano=premium" className="font-bold underline shrink-0">
            Quero divulgar ofertas no Plano Premium
          </Link>
        </div>
      )}

      {filteredPromotions.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-2xl p-10 text-center">
          <p className="text-base font-bold text-[#111C18] mb-1">Nenhuma oferta encontrada</p>
          <p className="text-sm text-slate-600">
            Tente outro termo de busca ou volte mais tarde para conferir novidades.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
          {filteredPromotions.map((promo) => (
            <PromotionCard key={promo.id} promotion={promo} />
          ))}
        </div>
      )}
    </main>
  );
}
