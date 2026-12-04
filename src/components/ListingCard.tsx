import { useState } from 'react';
import { Award, MapPin, MessageCircle, UserCheck } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useGuia } from '../context/GuiaContext';
import { formatWhatsappUrl } from '../lib/utils';
import { Listing } from '../types';
import { CategoryIcon } from './CategoryIcon';

interface ListingCardProps {
  listing: Listing;
  categoryIcon?: string;
}

export function ListingCard({ listing, categoryIcon }: ListingCardProps) {
  const { trackWhatsappClick } = useGuia();
  const [imageFailed, setImageFailed] = useState(false);

  const isPremium = listing.planCode === 'premium';
  const hasWhatsapp = Boolean(listing.whatsapp && listing.planCode !== 'free');
  const displayImage = !imageFailed ? listing.logoUrl || listing.galleryUrls?.[0] || '' : '';

  return (
    <article className="group bg-white border border-slate-200 rounded-2xl overflow-hidden hover:border-slate-300 transition-all duration-200 hover:-translate-y-0.5 flex flex-col">
      <Link to={`/perfil/${listing.id}`} className="block relative aspect-[4/3] bg-slate-100 overflow-hidden">
        {displayImage ? (
          <img
            src={displayImage}
            alt={listing.name}
            loading="lazy"
            referrerPolicy="no-referrer"
            onError={() => setImageFailed(true)}
            className="w-full h-full object-cover group-hover:scale-[1.03] transition-transform duration-300"
          />
        ) : (
          <div className="w-full h-full bg-gradient-to-br from-[#0A3D2E]/8 via-slate-100 to-orange-50 flex flex-col items-center justify-center p-6 text-center">
            <div className="w-12 h-12 rounded-xl bg-white border border-slate-200 flex items-center justify-center text-[#0A3D2E] mb-2">
              <CategoryIcon name={categoryIcon || 'Store'} className="w-6 h-6" />
            </div>
            <span className="text-xs font-medium text-slate-500 line-clamp-1">
              {listing.categoryName}
            </span>
          </div>
        )}

        {isPremium && (
          <div className="absolute top-3 left-3 inline-flex items-center gap-1.5 bg-[#0A3D2E] text-white text-[11px] font-semibold px-2.5 py-1 rounded-md shadow-sm">
            <Award className="w-3.5 h-3.5 text-[#FB923C]" />
            <span>Premium</span>
          </div>
        )}
      </Link>

      <div className="p-4 sm:p-5 flex-1 flex flex-col min-w-0">
        <div className="flex items-center gap-1.5 text-xs text-slate-500 mb-1.5 flex-wrap">
          <span className="font-medium text-[#0A3D2E]">{listing.categoryName}</span>
          <span aria-hidden="true">·</span>
          <span>{listing.listingType === 'professional' ? 'Profissional' : 'Empresa'}</span>
          {listing.isDemo && (
            <>
              <span aria-hidden="true">·</span>
              <span className="text-[#C2410C] font-medium">Fictício</span>
            </>
          )}
        </div>

        <Link to={`/perfil/${listing.id}`} className="block">
          <h3 className="text-base font-bold text-[#111C18] group-hover:text-[#0A3D2E] transition-colors line-clamp-1 font-display">
            {listing.name}
          </h3>
        </Link>

        <p className="mt-1.5 text-sm text-slate-600 line-clamp-2 leading-relaxed flex-1">
          {listing.description || 'Confira informações de atendimento e contato direto.'}
        </p>

        <div className="mt-3 pt-3 border-t border-slate-100 flex items-center justify-between gap-2 text-xs text-slate-500">
          <span className="inline-flex items-center gap-1 min-w-0">
            {listing.listingType === 'professional' ? (
              <UserCheck className="w-3.5 h-3.5 text-slate-400 shrink-0" />
            ) : (
              <MapPin className="w-3.5 h-3.5 text-slate-400 shrink-0" />
            )}
            <span className="truncate">
              {listing.neighborhood
                ? `${listing.neighborhood} · ${listing.cityName}-PE`
                : `${listing.cityName}-PE`}
            </span>
          </span>
          {listing.isFeatured && (
            <span className="text-[11px] font-semibold text-[#EA580C] shrink-0">Destaque</span>
          )}
        </div>

        <div className="mt-3 flex items-center gap-2">
          <Link
            to={`/perfil/${listing.id}`}
            className="flex-1 inline-flex items-center justify-center px-3 py-2.5 rounded-xl border border-slate-200 text-xs font-semibold text-[#111C18] hover:bg-slate-50 transition-colors min-h-[44px]"
          >
            Ver perfil
          </Link>
          {hasWhatsapp && (
            <a
              href={formatWhatsappUrl(listing.whatsapp, `Olá! Vi ${listing.name} no Guia Pesqueira.`)}
              target="_blank"
              rel="noopener noreferrer"
              onClick={() => trackWhatsappClick(listing.id)}
              className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2.5 rounded-xl bg-[#0A3D2E] text-white text-xs font-semibold hover:bg-[#06281E] transition-colors min-h-[44px]"
            >
              <MessageCircle className="w-4 h-4" />
              <span>WhatsApp</span>
            </a>
          )}
        </div>
      </div>
    </article>
  );
}
