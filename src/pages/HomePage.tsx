import React, { useMemo, useState } from 'react';
import {
  ArrowRight,
  Award,
  Check,
  Clock,
  Info,
  MapPin,
  MessageCircle,
  Search,
  Sparkles,
  Tag,
  TrendingUp,
} from 'lucide-react';
import { Link, useNavigate } from 'react-router-dom';
import { CategoryIcon } from '../components/CategoryIcon';
import { ListingCard } from '../components/ListingCard';
import { PromotionCard } from '../components/PromotionCard';
import { HERO_BANNER_IMAGE } from '../constants/defaults';
import { useGuia } from '../context/GuiaContext';
import {
  formatCurrencyBRL,
  formatWhatsappUrl,
  getTimestampMillis,
  normalizeSearchText,
} from '../lib/utils';

export function HomePage() {
  const navigate = useNavigate();
  const {
    cities,
    categories,
    plans,
    listings,
    promotions,
    selectedCityId,
    setSelectedCityId,
    trackWhatsappClick,
    usingDemoListings,
    loadingCatalog,
  } = useGuia();

  const [searchTerm, setSearchTerm] = useState('');
  const [searchFocused, setSearchFocused] = useState(false);
  const [failedThumbs, setFailedThumbs] = useState<Record<string, boolean>>({});

  const activeCities = useMemo(() => cities.filter((c) => c.status === 'active'), [cities]);
  const expansionCities = useMemo(() => cities.filter((c) => c.status === 'coming_soon'), [cities]);

  const categoryIconMap = useMemo(() => {
    const map: Record<string, string> = {};
    categories.forEach((c) => {
      map[c.id] = c.icon;
    });
    return map;
  }, [categories]);

  const categoryCounts = useMemo(() => {
    const counts: Record<string, number> = {};
    listings.forEach((l) => {
      counts[l.categoryId] = (counts[l.categoryId] || 0) + 1;
    });
    return counts;
  }, [listings]);

  const filteredByCity = useMemo(() => {
    if (!selectedCityId || selectedCityId === 'all') return listings;
    const matches = listings.filter((l) => l.cityId === selectedCityId);
    return matches.length > 0 ? matches : listings;
  }, [listings, selectedCityId]);

  const instantMatches = useMemo(() => {
    const q = normalizeSearchText(searchTerm);
    if (q.length < 2) return [];
    return listings
      .filter((item) => {
        const haystack = normalizeSearchText(
          [
            item.name,
            item.ownerName,
            item.categoryName,
            item.cityName,
            item.neighborhood,
            ...(item.services || []),
          ].join(' ')
        );
        return haystack.includes(q);
      })
      .sort((a, b) => {
        if (a.planCode === 'premium' && b.planCode !== 'premium') return -1;
        if (b.planCode === 'premium' && a.planCode !== 'premium') return 1;
        return (b.viewsCount || 0) - (a.viewsCount || 0);
      })
      .slice(0, 5);
  }, [listings, searchTerm]);

  const featuredBusinesses = useMemo(() => {
    return [...filteredByCity]
      .filter((l) => l.listingType === 'business' && (l.isFeatured || l.planCode === 'premium'))
      .sort((a, b) => {
        if (a.planCode === 'premium' && b.planCode !== 'premium') return -1;
        if (b.planCode === 'premium' && a.planCode !== 'premium') return 1;
        return (b.viewsCount || 0) - (a.viewsCount || 0);
      })
      .slice(0, 6);
  }, [filteredByCity]);

  const regionalProfessionals = useMemo(() => {
    return [...filteredByCity]
      .filter((l) => l.listingType === 'professional')
      .sort((a, b) => {
        if (a.planCode === 'premium' && b.planCode !== 'premium') return -1;
        if (b.planCode === 'premium' && a.planCode !== 'premium') return 1;
        if (a.isFeatured && !b.isFeatured) return -1;
        if (b.isFeatured && !a.isFeatured) return 1;
        return (b.viewsCount || 0) - (a.viewsCount || 0);
      })
      .slice(0, 6);
  }, [filteredByCity]);

  const recentBusinesses = useMemo(() => {
    return [...filteredByCity]
      .filter((l) => l.listingType === 'business')
      .sort((a, b) => getTimestampMillis(b.createdAt) - getTimestampMillis(a.createdAt))
      .slice(0, 6);
  }, [filteredByCity]);

  const activePromotions = useMemo(() => promotions.slice(0, 3), [promotions]);

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const params = new URLSearchParams();
    const cleanQ = searchTerm.trim();
    if (cleanQ) params.set('q', cleanQ);

    // Se o usuário digitou o nome de uma cidade na busca, evita restringir a outra cidade
    const normalizedQ = normalizeSearchText(cleanQ);
    const typedCityMatch = cities.find(
      (c) => normalizedQ.length >= 3 && normalizeSearchText(c.name).includes(normalizedQ)
    );

    if (typedCityMatch) {
      params.set('cidade', typedCityMatch.id);
    } else if (selectedCityId && selectedCityId !== 'all' && !cleanQ) {
      params.set('cidade', selectedCityId);
    } else if (selectedCityId && selectedCityId !== 'all') {
      params.set('cidade', selectedCityId);
    }

    setSearchFocused(false);
    navigate(`/explorar?${params.toString()}`);
  };

  return (
    <main>
      {/* Hero Comercial com Busca Inteligente */}
      <section className="relative bg-[#0A3D2E] text-white">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 sm:py-14 lg:py-16">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-stretch">
            <div className="lg:col-span-7 flex flex-col justify-center">
              <div className="flex items-center gap-2 text-xs sm:text-sm text-emerald-200 font-medium mb-3 flex-wrap">
                <MapPin className="w-4 h-4 text-[#FB923C] shrink-0" />
                <span>Pesqueira, Pernambuco</span>
                <span aria-hidden="true">·</span>
                <span>Comércio, serviços e profissionais da região</span>
              </div>

              <h1 className="text-3xl sm:text-4xl lg:text-5xl font-extrabold tracking-tight leading-[1.12] text-balance font-display">
                Tudo o que você precisa em Pesqueira, a um toque de distância.
              </h1>

              <p className="mt-4 text-sm sm:text-base text-emerald-100/90 max-w-xl leading-relaxed">
                Encontre restaurantes, mercados, farmácias, lojas e profissionais autônomos de
                Pesqueira e região com contato direto pelo WhatsApp e localização no mapa.
              </p>

              {/* Formulário de Pesquisa com Sugestões Instantâneas */}
              <div className="mt-7 relative">
                <form
                  onSubmit={handleSearchSubmit}
                  className="bg-white p-2 rounded-2xl shadow-lg flex flex-col sm:flex-row items-stretch sm:items-center gap-2"
                >
                  <div className="flex-1 flex items-center gap-2.5 px-3 py-2 min-w-0">
                    <Search className="w-5 h-5 text-slate-400 shrink-0" />
                    <input
                      type="text"
                      value={searchTerm}
                      onFocus={() => setSearchFocused(true)}
                      onBlur={() => setTimeout(() => setSearchFocused(false), 180)}
                      onChange={(e) => {
                        setSearchTerm(e.target.value);
                        setSearchFocused(true);
                      }}
                      placeholder="O que você está procurando?"
                      aria-label="O que você está procurando?"
                      className="w-full text-sm sm:text-base text-[#111C18] placeholder:text-slate-400 focus:outline-none bg-transparent min-w-0"
                    />
                  </div>

                  <div className="sm:border-l border-slate-200 sm:pl-2 flex items-center gap-2">
                    <select
                      value={selectedCityId}
                      onChange={(e) => setSelectedCityId(e.target.value)}
                      aria-label="Selecionar cidade"
                      className="w-full sm:w-auto px-3 py-2.5 text-sm font-medium text-[#111C18] bg-slate-50 sm:bg-transparent rounded-xl focus:outline-none cursor-pointer min-h-[44px]"
                    >
                      {activeCities.map((city) => (
                        <option key={city.id} value={city.id}>
                          {city.name}-{city.state}
                        </option>
                      ))}
                      <option value="all">Toda a região</option>
                    </select>

                    <button
                      type="submit"
                      className="px-6 py-3 rounded-xl bg-[#EA580C] text-white text-sm font-bold hover:bg-[#C2410C] transition-colors whitespace-nowrap shrink-0 min-h-[44px] cursor-pointer"
                    >
                      Buscar
                    </button>
                  </div>
                </form>

                {/* Resultados rápidos ao digitar */}
                {searchFocused && searchTerm.trim().length >= 2 && (
                  <div className="absolute left-0 right-0 top-full mt-2 z-30 bg-white border border-slate-200 rounded-2xl shadow-xl overflow-hidden text-[#111C18]">
                    {instantMatches.length > 0 ? (
                      <div className="divide-y divide-slate-100">
                        {instantMatches.map((item) => (
                          <button
                            key={item.id}
                            type="button"
                            onMouseDown={(e) => {
                              e.preventDefault();
                              setSearchFocused(false);
                              navigate(`/perfil/${item.id}`);
                            }}
                            onClick={() => {
                              setSearchFocused(false);
                              navigate(`/perfil/${item.id}`);
                            }}
                            className="w-full text-left flex items-center justify-between gap-3 px-4 py-3 hover:bg-slate-50 transition-colors min-h-[52px] cursor-pointer"
                          >
                            <div className="min-w-0">
                              <p className="text-sm font-bold text-[#111C18] truncate">
                                {item.name}
                              </p>
                              <p className="text-xs text-slate-500 truncate">
                                {item.categoryName} · {item.cityName}-PE
                              </p>
                            </div>
                            <ArrowRight className="w-4 h-4 text-[#EA580C] shrink-0" />
                          </button>
                        ))}
                        <button
                          type="button"
                          onMouseDown={handleSearchSubmit}
                          className="w-full px-4 py-2.5 text-left text-xs font-bold text-[#0A3D2E] bg-slate-50 hover:bg-slate-100 cursor-pointer"
                        >
                          Ver todos os resultados para "{searchTerm.trim()}"
                        </button>
                      </div>
                    ) : (
                      <div className="px-4 py-3 text-xs text-slate-500">
                        Nenhum cadastro imediato para "{searchTerm.trim()}". Pressione Buscar para
                        explorar filtros completos.
                      </div>
                    )}
                  </div>
                )}
              </div>

              <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-2 text-xs text-emerald-100/80">
                <span>Buscas populares:</span>
                {['Restaurantes', 'Eletricista', 'Farmácias', 'Construção', 'Moda'].map((term) => (
                  <button
                    key={term}
                    type="button"
                    onClick={() => navigate(`/explorar?q=${encodeURIComponent(term)}`)}
                    className="underline underline-offset-4 hover:text-white transition-colors cursor-pointer py-1"
                  >
                    {term}
                  </button>
                ))}
              </div>
            </div>

            <div className="lg:col-span-5">
              <div className="relative h-52 sm:h-64 lg:h-full lg:min-h-[320px] rounded-2xl overflow-hidden border border-white/15">
                <img
                  src={HERO_BANNER_IMAGE}
                  alt="Vista de Pesqueira, Pernambuco ao entardecer"
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover object-[50%_72%] scale-[1.06]"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-[#06281E]/85 via-transparent to-transparent" />
                <div className="absolute bottom-4 left-4 right-4 text-white">
                  <p className="text-xs font-medium text-orange-300">Guia Digital Regional</p>
                  <p className="text-sm font-semibold mt-0.5">
                    Pesqueira-PE · Expansão para Sanharó, Alagoinha, Poção e Venturosa
                  </p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Aviso transparente caso esteja exibindo exemplos fictícios */}
      {usingDemoListings && !loadingCatalog && (
        <div className="bg-orange-50 border-b border-orange-200/80">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-2.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2 sm:gap-4 text-xs sm:text-sm text-[#9A3412]">
            <div className="flex items-center gap-2">
              <Info className="w-4 h-4 shrink-0 text-[#EA580C]" />
              <span>
                Os cadastros marcados como <strong>Exemplo Fictício</strong> são ilustrativos para
                demonstração. Empresas reais aparecem após aprovação administrativa.
              </span>
            </div>
            <Link
              to="/divulgar"
              className="font-semibold underline underline-offset-2 whitespace-nowrap shrink-0 hover:text-[#7C2D12]"
            >
              Cadastrar empresa real
            </Link>
          </div>
        </div>
      )}

      {/* 1. Seção Visual de Categorias com Ícones Modernos e Cards Organizados */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 sm:py-12">
        <div className="flex items-end justify-between gap-4 mb-6">
          <div>
            <p className="text-xs font-semibold text-[#EA580C] mb-1">Segmentos Locais</p>
            <h2 className="text-xl sm:text-2xl font-bold text-[#111C18] font-display">
              Explore por categoria
            </h2>
            <p className="text-sm text-slate-600 mt-1">
              Comércios, estabelecimentos e prestadores de serviço organizados para busca rápida.
            </p>
          </div>
          <Link
            to="/explorar"
            className="text-sm font-semibold text-[#0A3D2E] hover:text-[#EA580C] inline-flex items-center gap-1 whitespace-nowrap shrink-0 min-h-[44px]"
          >
            Ver tudo
            <ArrowRight className="w-4 h-4" />
          </Link>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3 sm:gap-4">
          {categories.map((cat) => {
            const count = categoryCounts[cat.id] || 0;
            return (
              <button
                key={cat.id}
                type="button"
                onClick={() => navigate(`/explorar?categoria=${encodeURIComponent(cat.id)}`)}
                className="group text-left bg-white border border-slate-200 rounded-2xl p-3.5 sm:p-4 hover:border-[#0A3D2E] hover:shadow-sm hover:-translate-y-0.5 transition-all duration-150 flex items-center gap-3 min-h-[76px] cursor-pointer"
              >
                <div className="w-11 h-11 rounded-xl bg-[#0A3D2E]/8 text-[#0A3D2E] group-hover:bg-[#EA580C] group-hover:text-white transition-colors flex items-center justify-center shrink-0">
                  <CategoryIcon name={cat.icon} className="w-5 h-5" />
                </div>
                <div className="min-w-0 flex-1">
                  <span className="block text-xs sm:text-sm font-bold text-[#111C18] leading-snug line-clamp-2">
                    {cat.name}
                  </span>
                  <span className="block text-[11px] text-slate-500 mt-0.5 tabular-nums truncate">
                    {count > 0
                      ? `${count} ${count === 1 ? 'cadastro' : 'cadastros'}`
                      : 'Ver opções'}
                  </span>
                </div>
              </button>
            );
          })}
        </div>
      </section>

      {/* 2. Seção Empresas em Destaque */}
      <section className="bg-white border-y border-slate-200/80 py-10 sm:py-12">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex items-end justify-between gap-4 mb-6">
            <div>
              <div className="flex items-center gap-2 text-xs font-semibold text-[#EA580C] mb-1">
                <Award className="w-4 h-4" />
                <span>Seleção em Destaque</span>
              </div>
              <h2 className="text-xl sm:text-2xl font-bold text-[#111C18] font-display">
                Empresas em destaque
              </h2>
            </div>
            <Link
              to="/explorar?tipo=business&destaque=1"
              className="text-sm font-semibold text-[#0A3D2E] hover:text-[#EA580C] inline-flex items-center gap-1 whitespace-nowrap shrink-0 min-h-[44px]"
            >
              Todas as empresas
              <ArrowRight className="w-4 h-4" />
            </Link>
          </div>

          {featuredBusinesses.length === 0 ? (
            <div className="border border-dashed border-slate-300 rounded-2xl p-8 text-center">
              <p className="text-sm text-slate-600">
                Nenhuma empresa em destaque cadastrada ainda para esta cidade.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
              {featuredBusinesses.map((listing) => (
                <ListingCard
                  key={listing.id}
                  listing={listing}
                  categoryIcon={categoryIconMap[listing.categoryId]}
                />
              ))}
            </div>
          )}
        </div>
      </section>

      {/* 3. Seção Profissionais da Região */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 sm:py-12">
        <div className="flex items-end justify-between gap-4 mb-6">
          <div>
            <div className="flex items-center gap-2 text-xs font-semibold text-[#0A3D2E] mb-1">
              <Sparkles className="w-4 h-4 text-[#EA580C]" />
              <span>Serviços Especializados</span>
            </div>
            <h2 className="text-xl sm:text-2xl font-bold text-[#111C18] font-display">
              Profissionais da região
            </h2>
          </div>
          <Link
            to="/explorar?tipo=professional"
            className="text-sm font-semibold text-[#0A3D2E] hover:text-[#EA580C] inline-flex items-center gap-1 whitespace-nowrap shrink-0 min-h-[44px]"
          >
            Ver profissionais
            <ArrowRight className="w-4 h-4" />
          </Link>
        </div>

        {regionalProfessionals.length === 0 ? (
          <div className="bg-white border border-slate-200 rounded-2xl p-8 text-center">
            <p className="text-sm text-slate-600">
              Ainda não há profissionais cadastrados nesta região.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
            {regionalProfessionals.map((listing) => (
              <ListingCard
                key={listing.id}
                listing={listing}
                categoryIcon={categoryIconMap[listing.categoryId]}
              />
            ))}
          </div>
        )}
      </section>

      {/* 4. Seção Ofertas e Promoções */}
      <section className="bg-white border-y border-slate-200/80 py-10 sm:py-12">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex items-end justify-between gap-4 mb-6">
            <div>
              <div className="flex items-center gap-2 text-xs font-semibold text-[#EA580C] mb-1">
                <Tag className="w-4 h-4" />
                <span>Oportunidades da Semana</span>
              </div>
              <h2 className="text-xl sm:text-2xl font-bold text-[#111C18] font-display">
                Ofertas e promoções
              </h2>
            </div>
            <Link
              to="/promocoes"
              className="text-sm font-semibold text-[#0A3D2E] hover:text-[#EA580C] inline-flex items-center gap-1 whitespace-nowrap shrink-0 min-h-[44px]"
            >
              Ver todas as ofertas
              <ArrowRight className="w-4 h-4" />
            </Link>
          </div>

          {activePromotions.length === 0 ? (
            <div className="border border-dashed border-slate-300 rounded-2xl p-8 text-center">
              <p className="text-sm text-slate-600">
                Nenhuma promoção ativa publicada no momento.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
              {activePromotions.map((promo) => (
                <PromotionCard key={promo.id} promotion={promo} />
              ))}
            </div>
          )}
        </div>
      </section>

      {/* 5. Empresas Recentemente Cadastradas (Layout Compacto Escaneável) */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 sm:py-12">
        <div className="flex items-end justify-between gap-4 mb-6">
          <div>
            <div className="flex items-center gap-2 text-xs font-semibold text-[#0A3D2E] mb-1">
              <TrendingUp className="w-4 h-4 text-[#EA580C]" />
              <span>Novidades no Guia</span>
            </div>
            <h2 className="text-xl sm:text-2xl font-bold text-[#111C18] font-display">
              Empresas recentemente cadastradas
            </h2>
          </div>
          <Link
            to="/explorar"
            className="text-sm font-semibold text-[#0A3D2E] hover:text-[#EA580C] inline-flex items-center gap-1 whitespace-nowrap shrink-0 min-h-[44px]"
          >
            Explorar guia completo
            <ArrowRight className="w-4 h-4" />
          </Link>
        </div>

        {recentBusinesses.length === 0 ? (
          <div className="bg-white border border-slate-200 rounded-2xl p-8 text-center">
            <p className="text-sm text-slate-600">
              Nenhuma empresa cadastrada recentemente.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {recentBusinesses.map((item) => {
              const thumb = item.logoUrl || item.galleryUrls?.[0] || '';
              const hasWhatsapp = Boolean(item.whatsapp && item.planCode !== 'free');
              return (
                <article
                  key={item.id}
                  className="bg-white border border-slate-200 rounded-2xl p-4 hover:border-slate-300 transition-colors flex flex-col sm:flex-row items-start sm:items-center gap-4"
                >
                  <Link
                    to={`/perfil/${item.id}`}
                    className="w-full sm:w-24 h-40 sm:h-24 rounded-xl bg-slate-100 overflow-hidden shrink-0 block"
                  >
                    {thumb && !failedThumbs[thumb] ? (
                      <img
                        src={thumb}
                        alt={item.name}
                        loading="lazy"
                        referrerPolicy="no-referrer"
                        onError={() => setFailedThumbs((prev) => ({ ...prev, [thumb]: true }))}
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      <div className="w-full h-full bg-gradient-to-br from-[#0A3D2E]/8 to-orange-50 flex items-center justify-center text-[#0A3D2E]">
                        <CategoryIcon
                          name={categoryIconMap[item.categoryId] || 'Store'}
                          className="w-7 h-7"
                        />
                      </div>
                    )}
                  </Link>

                  <div className="flex-1 min-w-0 w-full">
                    <div className="flex items-center gap-1.5 text-xs text-slate-500 flex-wrap">
                      <span className="font-semibold text-[#0A3D2E]">{item.categoryName}</span>
                      <span aria-hidden="true">·</span>
                      <span>{item.cityName}-PE</span>
                      {item.planCode === 'premium' && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="font-semibold text-[#EA580C]">Premium</span>
                        </>
                      )}
                      {item.isDemo && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="text-[#C2410C]">Fictício</span>
                        </>
                      )}
                    </div>

                    <Link to={`/perfil/${item.id}`} className="block mt-1">
                      <h3 className="text-base font-bold text-[#111C18] hover:text-[#0A3D2E] transition-colors truncate font-display">
                        {item.name}
                      </h3>
                    </Link>

                    <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-500">
                      {item.neighborhood && (
                        <span className="inline-flex items-center gap-1">
                          <MapPin className="w-3.5 h-3.5 text-slate-400" />
                          {item.neighborhood}
                        </span>
                      )}
                      {item.openingHours && (
                        <span className="inline-flex items-center gap-1 truncate max-w-[260px]">
                          <Clock className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                          <span className="truncate">{item.openingHours}</span>
                        </span>
                      )}
                    </div>

                    <div className="mt-3 flex items-center gap-2">
                      <Link
                        to={`/perfil/${item.id}`}
                        className="inline-flex items-center justify-center px-3.5 py-2 rounded-xl border border-slate-200 text-xs font-semibold text-[#111C18] hover:bg-slate-50 transition-colors min-h-[40px]"
                      >
                        Ver perfil
                      </Link>
                      {hasWhatsapp && (
                        <a
                          href={formatWhatsappUrl(
                            item.whatsapp,
                            `Olá! Vi ${item.name} no Guia Pesqueira.`
                          )}
                          target="_blank"
                          rel="noopener noreferrer"
                          onClick={() => trackWhatsappClick(item.id)}
                          className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#0A3D2E] text-white text-xs font-semibold hover:bg-[#06281E] transition-colors min-h-[40px]"
                        >
                          <MessageCircle className="w-3.5 h-3.5" />
                          <span>WhatsApp</span>
                        </a>
                      )}
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>

      {/* Seção Comercial: Planos e Divulgue sua empresa */}
      <section className="bg-[#0A3D2E] text-white py-12 sm:py-16">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="max-w-2xl mb-10">
            <p className="text-xs font-semibold text-orange-300 mb-2">
              Para empresas e profissionais de Pesqueira e região
            </p>
            <h2 className="text-2xl sm:text-3xl font-extrabold font-display text-balance">
              Coloque seu negócio na frente de quem procura hoje em Pesqueira
            </h2>
            <p className="mt-3 text-sm sm:text-base text-emerald-100/90">
              Escolha o plano ideal para o momento do seu negócio. Envie seus dados em menos de 3
              minutos — nossa equipe valida e ativa seu perfil comercial.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {plans.map((plan) => (
              <div
                key={plan.id}
                className={`rounded-2xl p-6 flex flex-col border ${
                  plan.highlighted
                    ? 'bg-white text-[#111C18] border-[#EA580C] shadow-lg'
                    : 'bg-[#06281E] text-white border-white/15'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <h3 className="text-lg font-bold font-display">{plan.name}</h3>
                  {plan.highlighted && (
                    <span className="text-xs font-bold text-[#EA580C]">Mais escolhido</span>
                  )}
                </div>
                <p
                  className={`text-xs mt-1 ${
                    plan.highlighted ? 'text-slate-600' : 'text-emerald-200/80'
                  }`}
                >
                  {plan.tagline}
                </p>

                <div className="mt-5 mb-5 flex items-baseline gap-1 tabular-nums">
                  <span className="text-3xl font-extrabold font-display">
                    {plan.priceMonthly === 0 ? 'Grátis' : formatCurrencyBRL(plan.priceMonthly)}
                  </span>
                  {plan.priceMonthly > 0 && (
                    <span
                      className={`text-xs ${
                        plan.highlighted ? 'text-slate-500' : 'text-emerald-200/70'
                      }`}
                    >
                      /mês
                    </span>
                  )}
                </div>

                <ul className="space-y-2.5 text-sm flex-1 mb-6">
                  {plan.benefits.map((benefit, idx) => (
                    <li key={idx} className="flex items-start gap-2.5">
                      <Check
                        className={`w-4 h-4 mt-0.5 shrink-0 ${
                          plan.highlighted ? 'text-[#0A3D2E]' : 'text-[#FB923C]'
                        }`}
                      />
                      <span className={plan.highlighted ? 'text-slate-700' : 'text-emerald-50'}>
                        {benefit}
                      </span>
                    </li>
                  ))}
                </ul>

                <Link
                  to={`/divulgar?plano=${plan.code}`}
                  className={`w-full inline-flex items-center justify-center px-4 py-3 rounded-xl text-sm font-bold transition-colors min-h-[44px] ${
                    plan.highlighted
                      ? 'bg-[#EA580C] text-white hover:bg-[#C2410C]'
                      : 'bg-white text-[#0A3D2E] hover:bg-emerald-50'
                  }`}
                >
                  Divulgar neste plano
                </Link>
              </div>
            ))}
          </div>

          {expansionCities.length > 0 && (
            <div className="mt-10 pt-8 border-t border-white/15 flex flex-col sm:flex-row sm:items-center justify-between gap-4 text-xs sm:text-sm text-emerald-100/85">
              <div>
                <span className="font-semibold text-white">Expansão Regional:</span> estrutura pronta
                para atender também{' '}
                {expansionCities.map((c) => `${c.name}-${c.state}`).join(', ')}.
              </div>
              <Link
                to="/divulgar"
                className="inline-flex items-center gap-1.5 font-semibold text-orange-300 hover:text-orange-200 whitespace-nowrap"
              >
                Divulgue sua empresa agora
                <ArrowRight className="w-4 h-4" />
              </Link>
            </div>
          )}
        </div>
      </section>
    </main>
  );
}
