import { useState } from 'react';
import { Calendar, MessageCircle, Tag } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useGuia } from '../context/GuiaContext';
import { formatDateBR, formatWhatsappUrl } from '../lib/utils';
import { Promotion } from '../types';

export function PromotionCard({ promotion }: { promotion: Promotion }) {
  const { trackWhatsappClick } = useGuia();
  const [imageFailed, setImageFailed] = useState(false);

  const showImage = Boolean(promotion.imageUrl && !imageFailed);

  return (
    <article className="bg-white border border-slate-200 rounded-2xl overflow-hidden flex flex-col hover:border-slate-300 transition-colors">
      <div className="relative aspect-[4/3] bg-slate-100 overflow-hidden">
        {showImage ? (
          <img
            src={promotion.imageUrl}
            alt={promotion.title}
            loading="lazy"
            referrerPolicy="no-referrer"
            onError={() => setImageFailed(true)}
            className="w-full h-full object-cover"
          />
        ) : (
          <div className="w-full h-full bg-gradient-to-br from-orange-50 to-emerald-50 flex flex-col items-center justify-center p-6">
            <Tag className="w-8 h-8 text-[#EA580C] mb-2" />
            <span className="text-xs font-medium text-slate-600">{promotion.listingName}</span>
          </div>
        )}

        {promotion.discountLabel && (
          <div className="absolute top-3 left-3 bg-[#EA580C] text-white text-xs font-bold px-2.5 py-1 rounded-md shadow-sm">
            {promotion.discountLabel}
          </div>
        )}
      </div>

      <div className="p-4 sm:p-5 flex-1 flex flex-col min-w-0">
        <div className="flex items-center gap-1.5 text-xs text-slate-500 mb-1.5 flex-wrap">
          <span className="font-semibold text-[#0A3D2E]">{promotion.listingName}</span>
          <span aria-hidden="true">·</span>
          <span>{promotion.cityName || 'Pesqueira'}</span>
          {promotion.isDemo && (
            <>
              <span aria-hidden="true">·</span>
              <span className="text-[#C2410C] font-medium">Fictício</span>
            </>
          )}
        </div>

        <h3 className="text-base font-bold text-[#111C18] font-display line-clamp-2">
          {promotion.title}
        </h3>

        <p className="mt-1.5 text-sm text-slate-600 line-clamp-2 flex-1">
          {promotion.description}
        </p>

        <div className="mt-3 pt-3 border-t border-slate-100 flex items-center gap-1.5 text-xs text-slate-500 tabular-nums">
          <Calendar className="w-3.5 h-3.5 text-slate-400" />
          <span>Válido até {formatDateBR(promotion.validUntil)}</span>
        </div>

        <div className="mt-3 flex items-center gap-2">
          {promotion.listingId && (
            <Link
              to={`/perfil/${promotion.listingId}`}
              className="flex-1 inline-flex items-center justify-center px-3 py-2.5 rounded-xl border border-slate-200 text-xs font-semibold text-[#111C18] hover:bg-slate-50 transition-colors min-h-[44px]"
            >
              Ver empresa
            </Link>
          )}
          {promotion.whatsapp && (
            <a
              href={formatWhatsappUrl(
                promotion.whatsapp,
                `Olá! Tenho interesse na promoção "${promotion.title}" que vi no Guia Pesqueira.`
              )}
              target="_blank"
              rel="noopener noreferrer"
              onClick={() => {
                if (promotion.listingId) trackWhatsappClick(promotion.listingId);
              }}
              className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2.5 rounded-xl bg-[#EA580C] text-white text-xs font-semibold hover:bg-[#C2410C] transition-colors min-h-[44px]"
            >
              <MessageCircle className="w-4 h-4" />
              <span>Aproveitar</span>
            </a>
          )}
        </div>
      </div>
    </article>
  );
}
