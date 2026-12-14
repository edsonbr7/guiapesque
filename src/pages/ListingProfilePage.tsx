import { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  Award,
  Clock,
  ExternalLink,
  ImageOff,
  Instagram,
  MapPin,
  MessageCircle,
  Phone,
  Share2,
} from 'lucide-react';
import { doc, getDoc } from 'firebase/firestore';
import { Link, useParams } from 'react-router-dom';
import { CategoryIcon } from '../components/CategoryIcon';
import { useGuia } from '../context/GuiaContext';
import { db } from '../lib/firebase';
import {
  formatGoogleMapsUrl,
  formatWhatsappUrl,
  sanitizeInstagramHandle,
} from '../lib/utils';
import { Listing } from '../types';

export function ListingProfilePage() {
  const { id } = useParams<{ id: string }>();
  const { listings, categories, promotions, trackListingView, trackWhatsappClick } = useGuia();
  const [fetchedListing, setFetchedListing] = useState<Listing | null>(null);
  const [loadingDirect, setLoadingDirect] = useState(false);
  const [selectedImage, setSelectedImage] = useState<string>('');
  const [heroImageFailed, setHeroImageFailed] = useState(false);
  const [failedGalleryThumbs, setFailedGalleryThumbs] = useState<Record<string, boolean>>({});
  const [copied, setCopied] = useState(false);

  const contextListing = useMemo(
    () => listings.find((l) => l.id === id) || null,
    [listings, id]
  );

  const listing = contextListing || fetchedListing;

  useEffect(() => {
    if (!id || contextListing || id.startsWith('demo-')) return;
    let active = true;
    setLoadingDirect(true);
    getDoc(doc(db, 'listings', id))
      .then((snap) => {
        if (!active) return;
        if (snap.exists()) {
          setFetchedListing({ id: snap.id, ...(snap.data() as Omit<Listing, 'id'>) });
        }
      })
      .catch((err) => {
        console.warn('Não foi possível carregar perfil diretamente:', err);
      })
      .finally(() => {
        if (active) setLoadingDirect(false);
      });
    return () => {
      active = false;
    };
  }, [id, contextListing]);

  useEffect(() => {
    if (listing?.id) {
      trackListingView(listing.id);
      setSelectedImage(listing.logoUrl || listing.galleryUrls?.[0] || '');
      setHeroImageFailed(false);
      setFailedGalleryThumbs({});
    }
  }, [listing?.id]);

  const category = useMemo(
    () => categories.find((c) => c.id === listing?.categoryId),
    [categories, listing?.categoryId]
  );

  const relatedPromotions = useMemo(
    () => promotions.filter((p) => p.listingId === listing?.id),
    [promotions, listing?.id]
  );

  if (loadingDirect && !listing) {
    return (
      <main className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-12 min-h-[70vh]">
        <div className="animate-pulse space-y-6">
          <div className="h-6 w-40 bg-slate-200 rounded" />
          <div className="h-72 bg-slate-200 rounded-2xl" />
          <div className="h-8 w-1/2 bg-slate-200 rounded" />
        </div>
      </main>
    );
  }

  if (!listing) {
    return (
      <main className="max-w-3xl mx-auto px-4 sm:px-6 lg:px-8 py-16 text-center min-h-[70vh]">
        <h1 className="text-2xl font-bold text-[#111C18] font-display mb-2">
          Perfil comercial não encontrado
        </h1>
        <p className="text-sm text-slate-600 mb-6">
          Este estabelecimento ou profissional pode ter sido atualizado ou removido do guia.
        </p>
        <Link
          to="/explorar"
          className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#0A3D2E] text-white text-sm font-semibold hover:bg-[#06281E]"
        >
          <ArrowLeft className="w-4 h-4" />
          Voltar para explorar
        </Link>
      </main>
    );
  }

  const isFreePlan = listing.planCode === 'free';
  const isPremium = listing.planCode === 'premium';
  const allImages = Array.from(
    new Set([listing.logoUrl, ...(listing.galleryUrls || [])].filter(Boolean))
  );
  const heroImage = selectedImage || allImages[0] || '';
  const mapsUrl = formatGoogleMapsUrl(listing.address, listing.cityName, listing.mapsQuery);
  const instagramUrl = sanitizeInstagramHandle(listing.instagram);

  const handleShare = async () => {
    try {
      await navigator.clipboard.writeText(window.location.href);
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    } catch {
      // Silencioso caso clipboard não esteja disponível
    }
  };

  return (
    <main className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-10 pb-24 md:pb-12">
      <div className="flex items-center justify-between gap-4 mb-6">
        <Link
          to="/explorar"
          className="inline-flex items-center gap-2 text-sm font-semibold text-slate-600 hover:text-[#0A3D2E] min-h-[40px]"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Voltar à pesquisa</span>
        </Link>

        <button
          type="button"
          onClick={handleShare}
          className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl border border-slate-200 bg-white text-xs font-semibold text-slate-700 hover:bg-slate-50 min-h-[40px] cursor-pointer"
        >
          <Share2 className="w-4 h-4" />
          <span>{copied ? 'Link copiado' : 'Compartilhar'}</span>
        </button>
      </div>

      {listing.isDemo && (
        <div className="mb-6 px-4 py-3 rounded-xl bg-orange-50 border border-orange-200 text-xs sm:text-sm text-[#9A3412]">
          <strong>Registro Demonstrativo Fictício:</strong> estes dados são ilustrativos para
          apresentação do Guia Pesqueira.
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
        {/* Coluna Esquerda: Mídia, Descrição, Serviços e Galeria */}
        <div className="lg:col-span-7 space-y-6">
          <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden">
            <div className="aspect-[16/10] bg-slate-100 relative">
              {heroImage && !isFreePlan && !heroImageFailed ? (
                <img
                  key={heroImage}
                  src={heroImage}
                  alt={listing.name}
                  referrerPolicy="no-referrer"
                  onLoad={() => setHeroImageFailed(false)}
                  onError={() => setHeroImageFailed(true)}
                  className="w-full h-full object-cover"
                />
              ) : (
                <div className="w-full h-full bg-gradient-to-br from-[#0A3D2E]/10 via-slate-50 to-orange-50 flex flex-col items-center justify-center p-8 text-center">
                  <div className="w-16 h-16 rounded-2xl bg-white border border-slate-200 flex items-center justify-center text-[#0A3D2E] mb-3">
                    <CategoryIcon name={category?.icon || 'Store'} className="w-8 h-8" />
                  </div>
                  <p className="text-sm font-semibold text-[#0A3D2E]">{listing.categoryName}</p>
                  <p className="text-xs text-slate-500 mt-1">{listing.cityName}-PE</p>
                </div>
              )}

              {isPremium && (
                <div className="absolute top-4 left-4 inline-flex items-center gap-1.5 bg-[#0A3D2E] text-white text-xs font-bold px-3 py-1.5 rounded-lg shadow">
                  <Award className="w-4 h-4 text-[#FB923C]" />
                  <span>Selo Premium</span>
                </div>
              )}
            </div>

            {!isFreePlan && allImages.length > 1 && (
              <div className="p-3 bg-slate-50 border-t border-slate-200 flex items-center gap-2.5 overflow-x-auto">
                {allImages.map((imgUrl, index) => {
                  const thumbFailed = Boolean(failedGalleryThumbs[imgUrl]);
                  return (
                    <button
                      key={index}
                      type="button"
                      onClick={() => {
                        setSelectedImage(imgUrl);
                        setHeroImageFailed(false);
                      }}
                      className={`w-20 h-14 rounded-lg overflow-hidden border-2 shrink-0 cursor-pointer bg-white ${
                        heroImage === imgUrl ? 'border-[#EA580C]' : 'border-transparent opacity-75'
                      }`}
                    >
                      {!thumbFailed ? (
                        <img
                          src={imgUrl}
                          alt={`${listing.name} foto ${index + 1}`}
                          referrerPolicy="no-referrer"
                          onError={() =>
                            setFailedGalleryThumbs((prev) => ({ ...prev, [imgUrl]: true }))
                          }
                          className="w-full h-full object-cover"
                        />
                      ) : (
                        <span className="w-full h-full flex items-center justify-center text-amber-700 bg-amber-50">
                          <ImageOff className="w-4 h-4" />
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          <div className="bg-white border border-slate-200 rounded-2xl p-6 space-y-5">
            <div>
              <div className="flex items-center gap-2 text-xs text-slate-500 mb-2 flex-wrap">
                <span className="font-semibold text-[#0A3D2E]">{listing.categoryName}</span>
                <span aria-hidden="true">·</span>
                <span>{listing.listingType === 'professional' ? 'Profissional' : 'Empresa'}</span>
                <span aria-hidden="true">·</span>
                <span>{listing.cityName}-PE</span>
              </div>
              <h1 className="text-2xl sm:text-3xl font-extrabold text-[#111C18] font-display">
                {listing.name}
              </h1>
            </div>

            {!isFreePlan && listing.description && (
              <div>
                <h2 className="text-sm font-bold text-[#111C18] mb-2">Sobre</h2>
                <p className="text-sm sm:text-base text-slate-700 leading-relaxed whitespace-pre-line">
                  {listing.description}
                </p>
              </div>
            )}

            {isFreePlan && (
              <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 text-sm text-slate-600">
                Perfil cadastrado no Plano Gratuito (nome, categoria e telefone). O proprietário
                pode solicitar upgrade para liberar WhatsApp direto, galeria de fotos, horários e
                localização no mapa.
              </div>
            )}

            {!isFreePlan && listing.services && listing.services.length > 0 && (
              <div className="pt-4 border-t border-slate-100">
                <h2 className="text-sm font-bold text-[#111C18] mb-3">
                  Serviços e especialidades
                </h2>
                <div className="flex flex-wrap gap-2">
                  {listing.services.map((srv, idx) => (
                    <span
                      key={idx}
                      className="px-3 py-1.5 rounded-lg bg-[#0A3D2E]/6 text-[#0A3D2E] text-xs font-medium"
                    >
                      {srv}
                    </span>
                  ))}
                </div>
              </div>
            )}

            {relatedPromotions.length > 0 && (
              <div className="pt-4 border-t border-slate-100 space-y-3">
                <h2 className="text-sm font-bold text-[#111C18]">Ofertas ativas deste anúncio</h2>
                {relatedPromotions.map((promo) => (
                  <div
                    key={promo.id}
                    className="p-4 rounded-xl bg-orange-50 border border-orange-200/80 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                  >
                    <div>
                      <p className="text-xs font-bold text-[#EA580C]">{promo.discountLabel}</p>
                      <p className="text-sm font-bold text-[#111C18]">{promo.title}</p>
                      <p className="text-xs text-slate-600 mt-0.5">{promo.description}</p>
                    </div>
                    {promo.whatsapp && (
                      <a
                        href={formatWhatsappUrl(
                          promo.whatsapp,
                          `Olá! Vi a promoção "${promo.title}" no perfil de ${listing.name} no Guia Pesqueira.`
                        )}
                        target="_blank"
                        rel="noopener noreferrer"
                        onClick={() => trackWhatsappClick(listing.id)}
                        className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-xl bg-[#EA580C] text-white text-xs font-bold whitespace-nowrap shrink-0"
                      >
                        <MessageCircle className="w-4 h-4" />
                        Aproveitar
                      </a>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Coluna Direita: Contato, Horários, Mapa e Botões de Ação */}
        <aside className="lg:col-span-5 space-y-5">
          <div className="bg-white border border-slate-200 rounded-2xl p-6 space-y-5 lg:sticky lg:top-24">
            <h2 className="text-base font-bold text-[#111C18] font-display">
              Informações de contato
            </h2>

            <div className="space-y-4 text-sm">
              {listing.phone && (
                <div className="flex items-start gap-3">
                  <Phone className="w-4 h-4 text-[#0A3D2E] mt-0.5 shrink-0" />
                  <div>
                    <p className="text-xs text-slate-500">Telefone</p>
                    <a
                      href={`tel:${listing.phone.replace(/\D/g, '')}`}
                      className="font-semibold text-[#111C18] hover:text-[#0A3D2E] tabular-nums"
                    >
                      {listing.phone}
                    </a>
                  </div>
                </div>
              )}

              {!isFreePlan && (listing.address || listing.neighborhood) && (
                <div className="flex items-start gap-3">
                  <MapPin className="w-4 h-4 text-[#0A3D2E] mt-0.5 shrink-0" />
                  <div>
                    <p className="text-xs text-slate-500">Endereço</p>
                    <p className="font-medium text-[#111C18]">
                      {[listing.address, listing.neighborhood, `${listing.cityName}-PE`]
                        .filter(Boolean)
                        .join(' · ')}
                    </p>
                  </div>
                </div>
              )}

              {!isFreePlan && listing.openingHours && (
                <div className="flex items-start gap-3">
                  <Clock className="w-4 h-4 text-[#0A3D2E] mt-0.5 shrink-0" />
                  <div>
                    <p className="text-xs text-slate-500">Horário de atendimento</p>
                    <p className="font-medium text-[#111C18]">{listing.openingHours}</p>
                  </div>
                </div>
              )}

              {!isFreePlan && listing.instagram && (
                <div className="flex items-start gap-3">
                  <Instagram className="w-4 h-4 text-[#0A3D2E] mt-0.5 shrink-0" />
                  <div>
                    <p className="text-xs text-slate-500">Instagram</p>
                    <a
                      href={instagramUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="font-semibold text-[#0A3D2E] hover:text-[#EA580C] inline-flex items-center gap-1"
                    >
                      <span>{listing.instagram}</span>
                      <ExternalLink className="w-3.5 h-3.5" />
                    </a>
                  </div>
                </div>
              )}
            </div>

            <div className="pt-4 border-t border-slate-100 space-y-3">
              {!isFreePlan && listing.whatsapp ? (
                <a
                  href={formatWhatsappUrl(
                    listing.whatsapp,
                    `Olá! Encontrei ${listing.name} no Guia Pesqueira e gostaria de mais informações.`
                  )}
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={() => trackWhatsappClick(listing.id)}
                  className="w-full inline-flex items-center justify-center gap-2 px-5 py-3.5 rounded-xl bg-[#0A3D2E] text-white text-sm font-bold hover:bg-[#06281E] transition-colors min-h-[48px]"
                >
                  <MessageCircle className="w-5 h-5" />
                  <span>Conversar no WhatsApp</span>
                </a>
              ) : listing.phone ? (
                <a
                  href={`tel:${listing.phone.replace(/\D/g, '')}`}
                  className="w-full inline-flex items-center justify-center gap-2 px-5 py-3.5 rounded-xl bg-[#0A3D2E] text-white text-sm font-bold hover:bg-[#06281E] transition-colors min-h-[48px]"
                >
                  <Phone className="w-5 h-5" />
                  <span>Ligar para o número</span>
                </a>
              ) : null}

              {!isFreePlan && (
                <a
                  href={mapsUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="w-full inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl border border-slate-200 bg-white text-[#111C18] text-sm font-semibold hover:bg-slate-50 transition-colors min-h-[44px]"
                >
                  <MapPin className="w-4 h-4 text-[#EA580C]" />
                  <span>Abrir localização no Google Maps</span>
                </a>
              )}
            </div>
          </div>
        </aside>
      </div>
    </main>
  );
}
