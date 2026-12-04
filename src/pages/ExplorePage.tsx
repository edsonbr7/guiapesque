import { useEffect, useMemo, useState } from 'react';
import { Filter, Search, X } from 'lucide-react';
import { useSearchParams } from 'react-router-dom';
import { ListingCard } from '../components/ListingCard';
import { useGuia } from '../context/GuiaContext';
import { normalizeSearchText } from '../lib/utils';

export function ExplorePage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const { cities, categories, listings } = useGuia();

  const [queryText, setQueryText] = useState(searchParams.get('q') || '');
  const [categoryId, setCategoryId] = useState(searchParams.get('categoria') || 'all');
  const [cityId, setCityId] = useState(searchParams.get('cidade') || 'all');
  const [listingType, setListingType] = useState<'all' | 'business' | 'professional'>(
    (searchParams.get('tipo') as 'all' | 'business' | 'professional') || 'all'
  );
  const [onlyFeatured, setOnlyFeatured] = useState(searchParams.get('destaque') === '1');

  useEffect(() => {
    setQueryText(searchParams.get('q') || '');
    setCategoryId(searchParams.get('categoria') || 'all');
    setCityId(searchParams.get('cidade') || 'all');
    const tipoParam = searchParams.get('tipo');
    setListingType(
      tipoParam === 'business' || tipoParam === 'professional' ? tipoParam : 'all'
    );
    setOnlyFeatured(searchParams.get('destaque') === '1');
  }, [searchParams]);

  const categoryIconMap = useMemo(() => {
    const map: Record<string, string> = {};
    categories.forEach((c) => {
      map[c.id] = c.icon;
    });
    return map;
  }, [categories]);

  const applyParams = (
    nextQ: string,
    nextCat: string,
    nextCity: string,
    nextType: string,
    nextFeat: boolean
  ) => {
    const p = new URLSearchParams();
    if (nextQ.trim()) p.set('q', nextQ.trim());
    if (nextCat !== 'all') p.set('categoria', nextCat);
    if (nextCity !== 'all') p.set('cidade', nextCity);
    if (nextType !== 'all') p.set('tipo', nextType);
    if (nextFeat) p.set('destaque', '1');
    setSearchParams(p, { replace: true });
  };

  const results = useMemo(() => {
    const q = normalizeSearchText(queryText);

    const scored = listings
      .map((item) => {
        if (categoryId !== 'all' && item.categoryId !== categoryId) return null;
        if (cityId !== 'all' && item.cityId !== cityId) return null;
        if (listingType !== 'all' && item.listingType !== listingType) return null;
        if (onlyFeatured && !item.isFeatured && item.planCode !== 'premium') return null;

        let relevanceScore = 0;

        if (q) {
          const nameMatch = normalizeSearchText(item.name).includes(q);
          const ownerMatch = normalizeSearchText(item.ownerName).includes(q);
          const categoryMatch = normalizeSearchText(item.categoryName).includes(q);
          const cityMatch = normalizeSearchText(item.cityName).includes(q);
          const neighborhoodMatch = normalizeSearchText(item.neighborhood).includes(q);
          const servicesMatch = (item.services || []).some((s) =>
            normalizeSearchText(s).includes(q)
          );
          const descMatch = normalizeSearchText(item.description).includes(q);

          if (
            !nameMatch &&
            !ownerMatch &&
            !categoryMatch &&
            !cityMatch &&
            !neighborhoodMatch &&
            !servicesMatch &&
            !descMatch
          ) {
            return null;
          }

          if (nameMatch) relevanceScore += 50;
          if (ownerMatch) relevanceScore += 40;
          if (categoryMatch) relevanceScore += 30;
          if (servicesMatch) relevanceScore += 25;
          if (cityMatch) relevanceScore += 20;
          if (neighborhoodMatch) relevanceScore += 15;
          if (descMatch) relevanceScore += 10;
        }

        // Prioridade comercial: Plano Premium e Destaques têm precedência nos resultados
        if (item.planCode === 'premium') relevanceScore += 100;
        else if (item.planCode === 'essential') relevanceScore += 35;

        if (item.isFeatured) relevanceScore += 40;

        return { item, score: relevanceScore };
      })
      .filter((entry): entry is { item: (typeof listings)[number]; score: number } => entry !== null);

    scored.sort((a, b) => {
      if (b.score !== a.score) return b.score - a.score;
      return (b.item.viewsCount || 0) - (a.item.viewsCount || 0);
    });

    return scored.map((s) => s.item);
  }, [listings, queryText, categoryId, cityId, listingType, onlyFeatured]);

  const clearFilters = () => {
    setQueryText('');
    setCategoryId('all');
    setCityId('all');
    setListingType('all');
    setOnlyFeatured(false);
    setSearchParams({}, { replace: true });
  };

  return (
    <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-10 min-h-[75vh] pb-24 md:pb-12">
      <div className="mb-6">
        <h1 className="text-2xl sm:text-3xl font-extrabold text-[#111C18] font-display">
          Explorar Guia Pesqueira
        </h1>
        <p className="text-sm text-slate-600 mt-1">
          Pesquise por empresa, profissional, categoria, serviço ou cidade.
        </p>
      </div>

      {/* Barra de Busca e Filtros */}
      <div className="bg-white border border-slate-200 rounded-2xl p-4 sm:p-5 mb-8 space-y-4">
        <div className="grid grid-cols-1 md:grid-cols-12 gap-3">
          <div className="md:col-span-5 relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={queryText}
              onChange={(e) => {
                setQueryText(e.target.value);
                applyParams(e.target.value, categoryId, cityId, listingType, onlyFeatured);
              }}
              placeholder="Nome, categoria, serviço ou cidade..."
              className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-slate-200 text-sm text-[#111C18] focus:outline-none focus:border-[#0A3D2E] min-h-[44px]"
            />
          </div>

          <div className="md:col-span-4">
            <select
              value={categoryId}
              onChange={(e) => {
                setCategoryId(e.target.value);
                applyParams(queryText, e.target.value, cityId, listingType, onlyFeatured);
              }}
              aria-label="Filtrar por categoria"
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm text-[#111C18] bg-white focus:outline-none focus:border-[#0A3D2E] min-h-[44px]"
            >
              <option value="all">Todas as categorias</option>
              {categories.map((cat) => (
                <option key={cat.id} value={cat.id}>
                  {cat.name}
                </option>
              ))}
            </select>
          </div>

          <div className="md:col-span-3">
            <select
              value={cityId}
              onChange={(e) => {
                setCityId(e.target.value);
                applyParams(queryText, categoryId, e.target.value, listingType, onlyFeatured);
              }}
              aria-label="Filtrar por cidade"
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm text-[#111C18] bg-white focus:outline-none focus:border-[#0A3D2E] min-h-[44px]"
            >
              <option value="all">Todas as cidades</option>
              {cities
                .filter((c) => c.status !== 'inactive')
                .map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}-{c.state} {c.status === 'coming_soon' ? '(Em expansão)' : ''}
                  </option>
                ))}
            </select>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-slate-100">
          <div className="flex flex-wrap items-center gap-2">
            <div className="inline-flex items-center gap-1 p-1 bg-slate-100 rounded-xl">
              {[
                { key: 'all', label: 'Todos' },
                { key: 'business', label: 'Empresas' },
                { key: 'professional', label: 'Profissionais' },
              ].map((tab) => (
                <button
                  key={tab.key}
                  type="button"
                  onClick={() => {
                    const nextType = tab.key as 'all' | 'business' | 'professional';
                    setListingType(nextType);
                    applyParams(queryText, categoryId, cityId, nextType, onlyFeatured);
                  }}
                  className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-colors min-h-[38px] cursor-pointer ${
                    listingType === tab.key
                      ? 'bg-white text-[#0A3D2E] shadow-sm'
                      : 'text-slate-600 hover:text-[#111C18]'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            <button
              type="button"
              onClick={() => {
                const next = !onlyFeatured;
                setOnlyFeatured(next);
                applyParams(queryText, categoryId, cityId, listingType, next);
              }}
              className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border text-xs font-semibold transition-colors min-h-[38px] cursor-pointer ${
                onlyFeatured
                  ? 'bg-[#0A3D2E] text-white border-[#0A3D2E]'
                  : 'bg-white text-slate-700 border-slate-200 hover:border-slate-300'
              }`}
            >
              <Filter className="w-3.5 h-3.5" />
              <span>Destaques & Premium</span>
            </button>
          </div>

          <div className="flex items-center gap-4 text-xs text-slate-500">
            <span className="tabular-nums font-medium">
              {results.length}{' '}
              {results.length === 1 ? 'resultado encontrado' : 'resultados encontrados'}
            </span>
            {(queryText ||
              categoryId !== 'all' ||
              cityId !== 'all' ||
              listingType !== 'all' ||
              onlyFeatured) && (
              <button
                type="button"
                onClick={clearFilters}
                className="inline-flex items-center gap-1 font-semibold text-[#EA580C] hover:text-[#C2410C] cursor-pointer min-h-[36px]"
              >
                <X className="w-3.5 h-3.5" />
                Limpar filtros
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Resultados */}
      {results.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-2xl p-10 text-center">
          <h2 className="text-lg font-bold text-[#111C18] mb-2">
            Nenhum resultado encontrado para essa busca
          </h2>
          <p className="text-sm text-slate-600 mb-5 max-w-md mx-auto">
            Tente buscar por outro termo, escolher outra categoria ou limpar os filtros aplicados.
          </p>
          <button
            type="button"
            onClick={clearFilters}
            className="px-5 py-2.5 rounded-xl bg-[#0A3D2E] text-white text-sm font-semibold hover:bg-[#06281E] transition-colors cursor-pointer min-h-[44px]"
          >
            Mostrar todos os cadastros
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
          {results.map((listing) => (
            <ListingCard
              key={listing.id}
              listing={listing}
              categoryIcon={categoryIconMap[listing.categoryId]}
            />
          ))}
        </div>
      )}
    </main>
  );
}
