import React, { useMemo, useState } from 'react';
import { AlertCircle, ImageOff, Info, Plus, Trash2, X } from 'lucide-react';
import { doc, serverTimestamp, setDoc, updateDoc } from 'firebase/firestore';
import { FIELD_LIMITS } from '../../constants/defaults';
import { useGuia } from '../../context/GuiaContext';
import { db, handleFirestoreError, OperationType } from '../../lib/firebase';
import {
  isGoogleDriveImageUrl,
  normalizeAndValidateImageUrl,
  sanitizeId,
  sanitizePhoneInput,
} from '../../lib/utils';
import { Listing, ListingType, PlanCode, SubscriptionStatus } from '../../types';

interface AdminListingModalProps {
  listing: Listing | null;
  onClose: () => void;
  onSaved: (message: string) => void;
}

export function AdminListingModal({ listing, onClose, onSaved }: AdminListingModalProps) {
  const { categories, cities } = useGuia();
  const isEditing = Boolean(listing);

  const [name, setName] = useState(listing?.name || '');
  const [listingType, setListingType] = useState<ListingType>(listing?.listingType || 'business');
  const [categoryId, setCategoryId] = useState(listing?.categoryId || categories[0]?.id || '');
  const [cityId, setCityId] = useState(listing?.cityId || cities[0]?.id || 'pesqueira-pe');
  const [planCode, setPlanCode] = useState<PlanCode>(listing?.planCode || 'essential');
  const [subscriptionStatus, setSubscriptionStatus] = useState<SubscriptionStatus>(
    listing?.subscriptionStatus || (listing?.planCode === 'free' ? 'free' : 'active')
  );
  const [subscriptionExpiresAt, setSubscriptionExpiresAt] = useState(
    listing?.subscriptionExpiresAt || ''
  );
  const [isFeatured, setIsFeatured] = useState(listing?.isFeatured ?? false);
  const [isActive, setIsActive] = useState(listing?.isActive ?? true);
  const [isDemo, setIsDemo] = useState(listing?.isDemo ?? false);
  const [ownerName, setOwnerName] = useState(listing?.ownerName || '');
  const [phone, setPhone] = useState(listing?.phone || '');
  const [whatsapp, setWhatsapp] = useState(listing?.whatsapp || '');
  const [address, setAddress] = useState(listing?.address || '');
  const [neighborhood, setNeighborhood] = useState(listing?.neighborhood || '');
  const [openingHours, setOpeningHours] = useState(listing?.openingHours || '');
  const [instagram, setInstagram] = useState(listing?.instagram || '');
  const [mapsQuery, setMapsQuery] = useState(listing?.mapsQuery || '');
  const [servicesText, setServicesText] = useState((listing?.services || []).join(', '));
  const [description, setDescription] = useState(listing?.description || '');
  const [logoUrl, setLogoUrl] = useState(listing?.logoUrl || '');
  const [galleryUrls, setGalleryUrls] = useState<string[]>(listing?.galleryUrls || []);
  const [galleryInputUrl, setGalleryInputUrl] = useState('');
  const [logoPreviewFailed, setLogoPreviewFailed] = useState(false);
  const [failedGalleryUrls, setFailedGalleryUrls] = useState<Record<string, boolean>>({});

  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  const logoValidation = useMemo(() => normalizeAndValidateImageUrl(logoUrl, true), [logoUrl]);

  const handleLogoUrlChange = (raw: string) => {
    const check = normalizeAndValidateImageUrl(raw, true);
    const nextUrl = check.valid && check.notice ? check.url : raw;
    setLogoUrl(nextUrl);
    setLogoPreviewFailed(false);
  };

  const handleAddGalleryUrl = () => {
    setErrorMsg('');
    if (galleryUrls.length >= FIELD_LIMITS.GALLERY_MAX) {
      setErrorMsg(`Limite máximo de ${FIELD_LIMITS.GALLERY_MAX} imagens na galeria.`);
      return;
    }
    const validation = normalizeAndValidateImageUrl(galleryInputUrl, false);
    if (!validation.valid) {
      setErrorMsg(validation.error || 'URL de imagem inválida para a galeria.');
      return;
    }
    if (galleryUrls.includes(validation.url)) {
      setErrorMsg('Esta URL já está na galeria.');
      return;
    }
    setGalleryUrls((prev) => [...prev, validation.url]);
    setGalleryInputUrl('');
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');

    const cleanName = name.trim();
    if (cleanName.length < 2) {
      setErrorMsg('Informe um nome válido (mínimo 2 caracteres).');
      return;
    }

    const logoCheck = normalizeAndValidateImageUrl(logoUrl, true);
    if (!logoCheck.valid) {
      setErrorMsg(logoCheck.error || 'URL do logotipo inválida.');
      return;
    }

    const finalGallery = [...galleryUrls];
    if (galleryInputUrl.trim()) {
      const pendingGalleryCheck = normalizeAndValidateImageUrl(galleryInputUrl, false);
      if (!pendingGalleryCheck.valid) {
        setErrorMsg(pendingGalleryCheck.error || 'URL da galeria inválida.');
        return;
      }
      if (!finalGallery.includes(pendingGalleryCheck.url) && finalGallery.length < FIELD_LIMITS.GALLERY_MAX) {
        finalGallery.push(pendingGalleryCheck.url);
      }
    }

    for (const url of finalGallery) {
      const check = normalizeAndValidateImageUrl(url, false);
      if (!check.valid) {
        setErrorMsg(check.error || 'Uma das URLs da galeria é inválida.');
        return;
      }
    }

    const cat = categories.find((c) => c.id === categoryId) || categories[0];
    const city = cities.find((c) => c.id === cityId) || cities[0];
    if (!cat || !city) {
      setErrorMsg('Selecione categoria e cidade válidas.');
      return;
    }

    setSaving(true);
    const docId = listing?.id || sanitizeId(`${cleanName}-${Date.now()}`).slice(0, 96);
    const services = servicesText
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean)
      .slice(0, 15)
      .map((s) => s.slice(0, 80));

    const payload = {
      name: cleanName.slice(0, FIELD_LIMITS.NAME_MAX),
      listingType,
      categoryId: cat.id,
      categoryName: cat.name.slice(0, 100),
      cityId: city.id,
      cityName: city.name.slice(0, 100),
      planCode,
      isFeatured,
      isActive,
      isDemo,
      description: description.trim().slice(0, FIELD_LIMITS.DESCRIPTION_MAX),
      services,
      address: address.trim().slice(0, FIELD_LIMITS.ADDRESS_MAX),
      neighborhood: neighborhood.trim().slice(0, FIELD_LIMITS.NEIGHBORHOOD_MAX),
      phone: sanitizePhoneInput(phone).slice(0, FIELD_LIMITS.PHONE_MAX),
      whatsapp: sanitizePhoneInput(whatsapp).slice(0, FIELD_LIMITS.PHONE_MAX),
      instagram: instagram.trim().slice(0, FIELD_LIMITS.INSTAGRAM_MAX),
      openingHours: openingHours.trim().slice(0, FIELD_LIMITS.HOURS_MAX),
      mapsQuery: mapsQuery.trim().slice(0, FIELD_LIMITS.MAPS_MAX),
      logoUrl: logoCheck.url,
      galleryUrls: finalGallery.slice(0, FIELD_LIMITS.GALLERY_MAX),
      ownerName: ownerName.trim().slice(0, FIELD_LIMITS.OWNER_MAX),
      subscriptionStatus,
      subscriptionExpiresAt: subscriptionExpiresAt.trim().slice(0, 40),
      viewsCount: Math.max(0, Math.trunc(Number(listing?.viewsCount ?? 0) || 0)),
      whatsappClicks: Math.max(0, Math.trunc(Number(listing?.whatsappClicks ?? 0) || 0)),
      updatedAt: serverTimestamp(),
    };

    try {
      if (isEditing && listing) {
        await updateDoc(doc(db, 'listings', listing.id), payload);
        onSaved('Cadastro atualizado com sucesso.');
      } else {
        await setDoc(doc(db, 'listings', docId), {
          ...payload,
          createdAt: serverTimestamp(),
        });
        onSaved('Novo cadastro publicado no Guia Pesqueira.');
      }
      onClose();
    } catch (error) {
      try {
        handleFirestoreError(
          error,
          isEditing ? OperationType.UPDATE : OperationType.CREATE,
          `listings/${docId}`
        );
      } catch {
        setErrorMsg(
          'Não foi possível salvar no Firestore. Verifique sua permissão administrativa e os campos informados.'
        );
      }
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-3 sm:p-6 overflow-y-auto">
      <div className="bg-white border border-slate-200 rounded-2xl w-full max-w-3xl max-h-[92vh] flex flex-col overflow-hidden shadow-xl">
        <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between gap-4">
          <h2 className="text-lg font-bold text-[#111C18] font-display">
            {isEditing ? `Editar: ${listing?.name}` : 'Novo Cadastro (Empresa ou Profissional)'}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar modal"
            className="w-9 h-9 rounded-lg hover:bg-slate-100 flex items-center justify-center text-slate-500 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 overflow-y-auto space-y-5 flex-1">
          {errorMsg && (
            <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-xs text-red-800">
              {errorMsg}
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">Nome *</label>
              <input
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">Tipo *</label>
              <select
                value={listingType}
                onChange={(e) => setListingType(e.target.value as ListingType)}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm bg-white"
              >
                <option value="business">Empresa / Estabelecimento</option>
                <option value="professional">Profissional Autônomo</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">Categoria *</label>
              <select
                value={categoryId}
                onChange={(e) => setCategoryId(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm bg-white"
              >
                {categories.map((cat) => (
                  <option key={cat.id} value={cat.id}>
                    {cat.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">Cidade *</label>
              <select
                value={cityId}
                onChange={(e) => setCityId(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm bg-white"
              >
                {cities.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}-{c.state}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">Plano *</label>
              <select
                value={planCode}
                onChange={(e) => setPlanCode(e.target.value as PlanCode)}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm bg-white"
              >
                <option value="free">Plano Gratuito</option>
                <option value="essential">Plano Essencial</option>
                <option value="premium">Plano Premium</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                Status da Assinatura
              </label>
              <select
                value={subscriptionStatus}
                onChange={(e) => setSubscriptionStatus(e.target.value as SubscriptionStatus)}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm bg-white"
              >
                <option value="free">Gratuito</option>
                <option value="active">Ativa</option>
                <option value="pending">Pendente</option>
                <option value="overdue">Vencida</option>
                <option value="suspended">Suspensa</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                Vencimento (YYYY-MM-DD)
              </label>
              <input
                type="date"
                value={subscriptionExpiresAt}
                onChange={(e) => setSubscriptionExpiresAt(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">Responsável</label>
              <input
                type="text"
                value={ownerName}
                onChange={(e) => setOwnerName(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">WhatsApp</label>
              <input
                type="text"
                value={whatsapp}
                onChange={(e) => setWhatsapp(e.target.value)}
                placeholder="5587999999999"
                className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">Telefone</label>
              <input
                type="text"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="(87) 99999-9999"
                className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">Endereço</label>
              <input
                type="text"
                value={address}
                onChange={(e) => setAddress(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">Bairro</label>
              <input
                type="text"
                value={neighborhood}
                onChange={(e) => setNeighborhood(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">Instagram</label>
              <input
                type="text"
                value={instagram}
                onChange={(e) => setInstagram(e.target.value)}
                placeholder="@empresa"
                className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">Horários</label>
              <input
                type="text"
                value={openingHours}
                onChange={(e) => setOpeningHours(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                Busca Google Maps (opcional)
              </label>
              <input
                type="text"
                value={mapsQuery}
                onChange={(e) => setMapsQuery(e.target.value)}
                placeholder="Endereço exato para o Maps"
                className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                Serviços (separados por vírgula)
              </label>
              <input
                type="text"
                value={servicesText}
                onChange={(e) => setServicesText(e.target.value)}
                placeholder="Ex: Delivery, Orçamento grátis, Manutenção"
                className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">Descrição</label>
            <textarea
              rows={3}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
            />
          </div>

          {/* Logotipo e Galeria via URL (sem Base64 no Firestore) */}
          <div className="space-y-4 pt-3 border-t border-slate-100">
            <div className="p-3 rounded-xl bg-slate-50 border border-slate-200/80 text-[11px] text-slate-600 leading-relaxed flex items-start gap-2">
              <Info className="w-4 h-4 text-[#0A3D2E] shrink-0 mt-0.5" />
              <div>
                <span className="font-bold text-[#111C18]">Como inserir imagens por link:</span>{' '}
                cole links diretos públicos (terminando em .jpg/.png/.webp via{' '}
                <strong>ImgBB</strong> ou <strong>Postimages</strong>) ou um link compartilhado do{' '}
                <strong>Google Drive</strong> (marcado como{' '}
                <em>"Qualquer pessoa com o link"</em>). Links de postagens do Instagram ou notas
                privadas do Google Keep são bloqueados pela origem e não carregam.
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1.5">
                  URL do Logotipo / Foto principal
                </label>
                <input
                  type="text"
                  inputMode="url"
                  maxLength={FIELD_LIMITS.IMAGE_URL_MAX}
                  value={logoUrl}
                  onChange={(e) => handleLogoUrlChange(e.target.value)}
                  placeholder="https://i.ibb.co/... ou link do Google Drive"
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs"
                />

                {logoUrl.trim() && !logoValidation.valid && (
                  <div className="mt-2 p-2.5 rounded-xl bg-red-50 border border-red-200 text-[11px] text-red-800 flex items-start gap-1.5 leading-relaxed">
                    <AlertCircle className="w-3.5 h-3.5 shrink-0 mt-0.5" />
                    <span>{logoValidation.error}</span>
                  </div>
                )}

                {logoUrl.trim() && logoValidation.valid && logoValidation.notice && (
                  <p className="mt-1.5 text-[11px] text-emerald-700 leading-snug">
                    {logoValidation.notice}
                  </p>
                )}

                {logoUrl.trim() && logoValidation.valid && logoValidation.warning && (
                  <div className="mt-1.5 p-2 rounded-lg bg-amber-50 border border-amber-200 text-[11px] text-amber-900 leading-snug">
                    {logoValidation.warning}
                  </div>
                )}

                {logoUrl.trim() && logoValidation.valid && logoValidation.url && (
                  <div className="mt-2 flex items-center gap-3">
                    {!logoPreviewFailed ? (
                      <img
                        key={logoValidation.url}
                        src={logoValidation.url}
                        alt="Prévia do logotipo"
                        referrerPolicy="no-referrer"
                        onLoad={() => setLogoPreviewFailed(false)}
                        onError={() => setLogoPreviewFailed(true)}
                        className="w-14 h-14 rounded-lg object-cover border border-slate-200 shrink-0 bg-slate-50"
                      />
                    ) : (
                      <div className="flex-1 p-2.5 rounded-xl bg-amber-50 border border-amber-200 text-[11px] text-amber-900 flex items-start gap-2">
                        <ImageOff className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
                        <div className="min-w-0 flex-1">
                          <p className="font-semibold">Não foi possível carregar esta imagem.</p>
                          <p className="text-amber-800/90 mt-0.5">
                            Verifique se o link é direto para a imagem ou se o arquivo no Google
                            Drive está público para &ldquo;Qualquer pessoa com o link&rdquo;.
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() => handleLogoUrlChange('')}
                          className="text-amber-900 underline font-semibold shrink-0 cursor-pointer"
                        >
                          Limpar
                        </button>
                      </div>
                    )}
                  </div>
                )}
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1.5">
                  URLs da galeria ({galleryUrls.length}/{FIELD_LIMITS.GALLERY_MAX})
                </label>
                <div className="flex items-center gap-2">
                  <input
                    type="text"
                    inputMode="url"
                    maxLength={FIELD_LIMITS.IMAGE_URL_MAX}
                    value={galleryInputUrl}
                    onChange={(e) => setGalleryInputUrl(e.target.value)}
                    placeholder="https://i.ibb.co/... ou Google Drive"
                    className="flex-1 px-3 py-2 rounded-xl border border-slate-200 text-xs"
                  />
                  <button
                    type="button"
                    onClick={handleAddGalleryUrl}
                    disabled={galleryUrls.length >= FIELD_LIMITS.GALLERY_MAX}
                    className="px-3 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-xs font-semibold cursor-pointer inline-flex items-center gap-1 shrink-0 disabled:opacity-50"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>Adicionar</span>
                  </button>
                </div>

                {galleryInputUrl.trim() && !normalizeAndValidateImageUrl(galleryInputUrl, false).valid && (
                  <p className="mt-1.5 text-[11px] text-red-700 leading-snug">
                    {normalizeAndValidateImageUrl(galleryInputUrl, false).error}
                  </p>
                )}

                {galleryUrls.some((u) => isGoogleDriveImageUrl(u)) && (
                  <p className="mt-1.5 text-[11px] text-amber-800 leading-snug">
                    Links do Google Drive precisam estar como &ldquo;Qualquer pessoa com o
                    link&rdquo; para abrir na bio do Instagram.
                  </p>
                )}

                {galleryUrls.length > 0 && (
                  <div className="flex flex-wrap gap-2 mt-2.5">
                    {galleryUrls.map((url, idx) => {
                      const failed = Boolean(failedGalleryUrls[url]);
                      return (
                        <div
                          key={`${url}-${idx}`}
                          className={`relative w-14 h-14 rounded-lg overflow-hidden border ${
                            failed ? 'border-amber-300 bg-amber-50' : 'border-slate-200 bg-slate-50'
                          }`}
                        >
                          {!failed ? (
                            <img
                              src={url}
                              alt={`Foto da galeria ${idx + 1}`}
                              referrerPolicy="no-referrer"
                              onError={() =>
                                setFailedGalleryUrls((prev) => ({ ...prev, [url]: true }))
                              }
                              className="w-full h-full object-cover"
                            />
                          ) : (
                            <div
                              title="Não foi possível carregar esta imagem. Clique para remover."
                              className="w-full h-full flex flex-col items-center justify-center text-amber-700 p-1"
                            >
                              <ImageOff className="w-4 h-4" />
                              <span className="text-[9px] font-semibold mt-0.5">Erro</span>
                            </div>
                          )}
                          <button
                            type="button"
                            onClick={() => setGalleryUrls((g) => g.filter((_, i) => i !== idx))}
                            title="Remover imagem"
                            aria-label="Remover imagem"
                            className={`absolute top-1 right-1 w-5 h-5 rounded-md bg-black/70 text-white flex items-center justify-center cursor-pointer transition-opacity ${
                              failed ? 'opacity-100 bg-red-600' : 'opacity-85 hover:opacity-100'
                            }`}
                          >
                            <Trash2 className="w-3 h-3" />
                          </button>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* Flags */}
          <div className="flex flex-wrap items-center gap-6 pt-2 border-t border-slate-100 text-sm">
            <label className="inline-flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={isFeatured}
                onChange={(e) => setIsFeatured(e.target.checked)}
                className="w-4 h-4 accent-[#EA580C]"
              />
              <span className="font-medium">Empresa em destaque na inicial</span>
            </label>

            <label className="inline-flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={isActive}
                onChange={(e) => setIsActive(e.target.checked)}
                className="w-4 h-4 accent-[#0A3D2E]"
              />
              <span className="font-medium">Visível / Publicada no guia</span>
            </label>

            <label className="inline-flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={isDemo}
                onChange={(e) => setIsDemo(e.target.checked)}
                className="w-4 h-4 accent-slate-600"
              />
              <span className="text-slate-600">Marcar como exemplo fictício</span>
            </label>
          </div>

          <div className="pt-4 border-t border-slate-200 flex items-center justify-end gap-3">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2.5 rounded-xl border border-slate-200 text-sm font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={saving}
              className="px-6 py-2.5 rounded-xl bg-[#0A3D2E] text-white text-sm font-bold hover:bg-[#06281E] disabled:opacity-60 cursor-pointer"
            >
              {saving ? 'Salvando...' : isEditing ? 'Salvar alterações' : 'Publicar cadastro'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
