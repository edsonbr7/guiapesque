import React, { useState } from 'react';
import { CheckCircle2, ImagePlus, Loader2, ShieldCheck, Trash2, UploadCloud } from 'lucide-react';
import { doc, serverTimestamp, setDoc } from 'firebase/firestore';
import { Link, useSearchParams } from 'react-router-dom';
import { FIELD_LIMITS } from '../constants/defaults';
import { useGuia } from '../context/GuiaContext';
import { db, handleFirestoreError, OperationType } from '../lib/firebase';
import { formatCurrencyBRL, sanitizeId, uploadImageAsset } from '../lib/utils';
import { ListingType, PlanCode } from '../types';

export function SubmitBusinessPage() {
  const [searchParams] = useSearchParams();
  const { categories, cities, plans } = useGuia();

  const initialPlan = (searchParams.get('plano') as PlanCode) || 'essential';
  const validInitialPlan: PlanCode = ['free', 'essential', 'premium'].includes(initialPlan)
    ? initialPlan
    : 'essential';

  const activeAndExpansionCities = cities.filter((c) => c.status !== 'inactive');

  const [businessName, setBusinessName] = useState('');
  const [listingType, setListingType] = useState<ListingType>('business');
  const [ownerName, setOwnerName] = useState('');
  const [categoryId, setCategoryId] = useState(categories[0]?.id || 'restaurantes-e-lanchonetes');
  const [cityId, setCityId] = useState(activeAndExpansionCities[0]?.id || 'pesqueira-pe');
  const [whatsapp, setWhatsapp] = useState('');
  const [phone, setPhone] = useState('');
  const [address, setAddress] = useState('');
  const [openingHours, setOpeningHours] = useState('');
  const [instagram, setInstagram] = useState('');
  const [description, setDescription] = useState('');
  const [desiredPlan, setDesiredPlan] = useState<PlanCode>(validInitialPlan);
  const [photoUrls, setPhotoUrls] = useState<string[]>([]);

  const [uploadingPhoto, setUploadingPhoto] = useState(false);
  const [uploadNotice, setUploadNotice] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [submittedId, setSubmittedId] = useState('');

  const handlePhotoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files || files.length === 0) return;

    if (photoUrls.length >= FIELD_LIMITS.SUBMISSION_PHOTOS_MAX) {
      setErrorMsg(`Limite máximo de ${FIELD_LIMITS.SUBMISSION_PHOTOS_MAX} fotos por solicitação.`);
      return;
    }

    setUploadingPhoto(true);
    setErrorMsg('');
    setUploadNotice('');

    try {
      const remaining = FIELD_LIMITS.SUBMISSION_PHOTOS_MAX - photoUrls.length;
      const selectedFiles = Array.from(files).slice(0, remaining);
      const batchId = `sub-${Date.now()}`;
      const newUrls: string[] = [];

      for (const file of selectedFiles) {
        const res = await uploadImageAsset(file, 'submissions', batchId);
        newUrls.push(res.url);
        if (res.notice) setUploadNotice(res.notice);
      }

      setPhotoUrls((prev) => [...prev, ...newUrls]);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Erro ao processar foto.');
    } finally {
      setUploadingPhoto(false);
      e.target.value = '';
    }
  };

  const removePhoto = (index: number) => {
    setPhotoUrls((prev) => prev.filter((_, i) => i !== index));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');

    const cleanName = businessName.trim();
    const cleanOwner = ownerName.trim();
    const cleanWhatsapp = whatsapp.trim();

    if (cleanName.length < FIELD_LIMITS.NAME_MIN || cleanName.length > FIELD_LIMITS.NAME_MAX) {
      setErrorMsg('Informe o nome da empresa ou profissional (entre 2 e 120 caracteres).');
      return;
    }
    if (cleanOwner.length < 2 || cleanOwner.length > FIELD_LIMITS.OWNER_MAX) {
      setErrorMsg('Informe o nome do responsável.');
      return;
    }
    if (cleanWhatsapp.replace(/\D/g, '').length < 10) {
      setErrorMsg('Informe um número de WhatsApp válido com DDD (ex: 87 99999-9999).');
      return;
    }

    const selectedCategory = categories.find((c) => c.id === categoryId);
    const selectedCity = cities.find((c) => c.id === cityId);

    if (!selectedCategory || !selectedCity) {
      setErrorMsg('Selecione uma categoria e cidade válidas.');
      return;
    }

    setSubmitting(true);
    const reqId = sanitizeId(`${cleanName}-${Date.now()}`).slice(0, 96);

    const payload = {
      businessName: cleanName.slice(0, FIELD_LIMITS.NAME_MAX),
      listingType,
      ownerName: cleanOwner.slice(0, FIELD_LIMITS.OWNER_MAX),
      categoryId: selectedCategory.id,
      categoryName: selectedCategory.name.slice(0, 100),
      whatsapp: cleanWhatsapp.slice(0, FIELD_LIMITS.PHONE_MAX),
      phone: (phone.trim() || cleanWhatsapp).slice(0, FIELD_LIMITS.PHONE_MAX),
      address: address.trim().slice(0, FIELD_LIMITS.ADDRESS_MAX),
      cityId: selectedCity.id,
      cityName: selectedCity.name.slice(0, 100),
      description: description.trim().slice(0, FIELD_LIMITS.DESCRIPTION_MAX),
      instagram: instagram.trim().slice(0, FIELD_LIMITS.INSTAGRAM_MAX),
      openingHours: openingHours.trim().slice(0, FIELD_LIMITS.HOURS_MAX),
      desiredPlan,
      photoUrls: photoUrls.slice(0, FIELD_LIMITS.SUBMISSION_PHOTOS_MAX),
      status: 'pending' as const,
      adminNotes: '',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };

    try {
      await setDoc(doc(db, 'submissionRequests', reqId), payload);
      setSubmittedId(reqId);
    } catch (error) {
      try {
        handleFirestoreError(error, OperationType.CREATE, `submissionRequests/${reqId}`);
      } catch {
        setErrorMsg(
          'Não foi possível enviar sua solicitação no momento. Verifique sua conexão e tente novamente.'
        );
      }
    } finally {
      setSubmitting(false);
    }
  };

  if (submittedId) {
    return (
      <main className="max-w-2xl mx-auto px-4 sm:px-6 lg:px-8 py-14 min-h-[75vh]">
        <div className="bg-white border border-slate-200 rounded-2xl p-8 text-center space-y-4">
          <div className="w-14 h-14 rounded-2xl bg-emerald-50 text-[#0A3D2E] flex items-center justify-center mx-auto">
            <CheckCircle2 className="w-8 h-8" />
          </div>
          <h1 className="text-2xl font-extrabold text-[#111C18] font-display">
            Solicitação enviada para análise
          </h1>
          <p className="text-sm sm:text-base text-slate-600 leading-relaxed">
            Recebemos os dados de <strong>{businessName}</strong>. Todas as solicitações passam por
            revisão manual do administrador do Guia Pesqueira antes da publicação para garantir a
            confiabilidade do catálogo.
          </p>
          <p className="text-xs text-slate-500 font-mono">Protocolo: {submittedId}</p>
          <div className="pt-4 flex flex-col sm:flex-row items-center justify-center gap-3">
            <Link
              to="/"
              className="w-full sm:w-auto px-6 py-3 rounded-xl bg-[#0A3D2E] text-white text-sm font-semibold hover:bg-[#06281E]"
            >
              Voltar para a página inicial
            </Link>
            <button
              type="button"
              onClick={() => {
                setSubmittedId('');
                setBusinessName('');
                setOwnerName('');
                setWhatsapp('');
                setPhone('');
                setAddress('');
                setDescription('');
                setInstagram('');
                setOpeningHours('');
                setPhotoUrls([]);
              }}
              className="w-full sm:w-auto px-6 py-3 rounded-xl border border-slate-200 text-sm font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
            >
              Enviar outro cadastro
            </button>
          </div>
        </div>
      </main>
    );
  }

  return (
    <main className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-12 pb-24 md:pb-14">
      <div className="mb-8">
        <p className="text-xs font-semibold text-[#EA580C] mb-1">Cadastro Comercial</p>
        <h1 className="text-2xl sm:text-3xl font-extrabold text-[#111C18] font-display">
          Divulgue sua empresa ou serviço
        </h1>
        <p className="text-sm sm:text-base text-slate-600 mt-1.5">
          Preencha os dados abaixo. Sua solicitação ficará pendente até validação da administração
          do Guia Pesqueira.
        </p>
      </div>

      <form
        onSubmit={handleSubmit}
        className="bg-white border border-slate-200 rounded-2xl p-5 sm:p-8 space-y-6"
      >
        {errorMsg && (
          <div className="p-4 rounded-xl bg-red-50 border border-red-200 text-sm text-red-800">
            {errorMsg}
          </div>
        )}

        {/* Tipo de Anúncio */}
        <div>
          <label className="block text-sm font-bold text-[#111C18] mb-2">
            Você está cadastrando:
          </label>
          <div className="grid grid-cols-2 gap-3">
            <button
              type="button"
              onClick={() => setListingType('business')}
              className={`px-4 py-3 rounded-xl border text-sm font-semibold transition-colors min-h-[46px] cursor-pointer ${
                listingType === 'business'
                  ? 'bg-[#0A3D2E] text-white border-[#0A3D2E]'
                  : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
              }`}
            >
              Empresa / Estabelecimento
            </button>
            <button
              type="button"
              onClick={() => setListingType('professional')}
              className={`px-4 py-3 rounded-xl border text-sm font-semibold transition-colors min-h-[46px] cursor-pointer ${
                listingType === 'professional'
                  ? 'bg-[#0A3D2E] text-white border-[#0A3D2E]'
                  : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
              }`}
            >
              Profissional Autônomo
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1.5" htmlFor="businessName">
              Nome da empresa ou profissional *
            </label>
            <input
              id="businessName"
              type="text"
              required
              maxLength={FIELD_LIMITS.NAME_MAX}
              value={businessName}
              onChange={(e) => setBusinessName(e.target.value)}
              placeholder="Ex: Padaria Central ou João Eletricista"
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:border-[#0A3D2E] min-h-[44px]"
            />
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1.5" htmlFor="ownerName">
              Nome do responsável *
            </label>
            <input
              id="ownerName"
              type="text"
              required
              maxLength={FIELD_LIMITS.OWNER_MAX}
              value={ownerName}
              onChange={(e) => setOwnerName(e.target.value)}
              placeholder="Quem responde pelo negócio"
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:border-[#0A3D2E] min-h-[44px]"
            />
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1.5" htmlFor="categoryId">
              Categoria *
            </label>
            <select
              id="categoryId"
              value={categoryId}
              onChange={(e) => setCategoryId(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm bg-white focus:outline-none focus:border-[#0A3D2E] min-h-[44px]"
            >
              {categories.map((cat) => (
                <option key={cat.id} value={cat.id}>
                  {cat.name}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1.5" htmlFor="cityId">
              Cidade *
            </label>
            <select
              id="cityId"
              value={cityId}
              onChange={(e) => setCityId(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm bg-white focus:outline-none focus:border-[#0A3D2E] min-h-[44px]"
            >
              {activeAndExpansionCities.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}-{c.state} {c.status === 'coming_soon' ? '(Lista de espera/expansão)' : ''}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1.5" htmlFor="whatsapp">
              WhatsApp com DDD *
            </label>
            <input
              id="whatsapp"
              type="tel"
              required
              maxLength={FIELD_LIMITS.PHONE_MAX}
              value={whatsapp}
              onChange={(e) => setWhatsapp(e.target.value)}
              placeholder="(87) 99999-9999"
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:border-[#0A3D2E] min-h-[44px]"
            />
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1.5" htmlFor="phone">
              Telefone alternativo (opcional)
            </label>
            <input
              id="phone"
              type="tel"
              maxLength={FIELD_LIMITS.PHONE_MAX}
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="(87) 3835-0000"
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:border-[#0A3D2E] min-h-[44px]"
            />
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1.5" htmlFor="address">
              Endereço e bairro
            </label>
            <input
              id="address"
              type="text"
              maxLength={FIELD_LIMITS.ADDRESS_MAX}
              value={address}
              onChange={(e) => setAddress(e.target.value)}
              placeholder="Rua, número e bairro em Pesqueira"
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:border-[#0A3D2E] min-h-[44px]"
            />
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1.5" htmlFor="instagram">
              Instagram
            </label>
            <input
              id="instagram"
              type="text"
              maxLength={FIELD_LIMITS.INSTAGRAM_MAX}
              value={instagram}
              onChange={(e) => setInstagram(e.target.value)}
              placeholder="@seuinstagram"
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:border-[#0A3D2E] min-h-[44px]"
            />
          </div>
        </div>

        <div>
          <label className="block text-xs font-bold text-slate-700 mb-1.5" htmlFor="openingHours">
            Horário de atendimento
          </label>
          <input
            id="openingHours"
            type="text"
            maxLength={FIELD_LIMITS.HOURS_MAX}
            value={openingHours}
            onChange={(e) => setOpeningHours(e.target.value)}
            placeholder="Ex: Segunda a Sexta 08h às 18h · Sábado 08h às 12h"
            className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:border-[#0A3D2E] min-h-[44px]"
          />
        </div>

        <div>
          <label className="block text-xs font-bold text-slate-700 mb-1.5" htmlFor="description">
            Descrição dos produtos ou serviços
          </label>
          <textarea
            id="description"
            rows={4}
            maxLength={FIELD_LIMITS.DESCRIPTION_MAX}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Conte o que sua empresa ou serviço oferece aos clientes de Pesqueira..."
            className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:border-[#0A3D2E]"
          />
        </div>

        {/* Seleção de Plano */}
        <div>
          <label className="block text-sm font-bold text-[#111C18] mb-2">
            Plano de interesse
          </label>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            {plans.map((p) => (
              <button
                key={p.code}
                type="button"
                onClick={() => setDesiredPlan(p.code)}
                className={`text-left p-4 rounded-xl border transition-colors cursor-pointer ${
                  desiredPlan === p.code
                    ? 'border-[#EA580C] bg-orange-50/70'
                    : 'border-slate-200 bg-white hover:bg-slate-50'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-sm font-bold text-[#111C18]">{p.name}</span>
                  <span className="text-xs font-bold text-[#0A3D2E] tabular-nums">
                    {p.priceMonthly === 0 ? 'Grátis' : `${formatCurrencyBRL(p.priceMonthly)}/mês`}
                  </span>
                </div>
                <p className="text-xs text-slate-600 mt-1 line-clamp-2">{p.tagline}</p>
              </button>
            ))}
          </div>
        </div>

        {/* Upload de Fotos */}
        <div>
          <label className="block text-sm font-bold text-[#111C18] mb-1.5">
            Logotipo e fotos do estabelecimento (até {FIELD_LIMITS.SUBMISSION_PHOTOS_MAX} fotos)
          </label>
          <div className="border-2 border-dashed border-slate-200 rounded-2xl p-5 text-center">
            <label className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-sm font-semibold text-[#111C18] cursor-pointer transition-colors min-h-[44px]">
              {uploadingPhoto ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <UploadCloud className="w-4 h-4 text-[#0A3D2E]" />
              )}
              <span>{uploadingPhoto ? 'Enviando fotos...' : 'Selecionar fotos do dispositivo'}</span>
              <input
                type="file"
                accept="image/*"
                multiple
                onChange={handlePhotoUpload}
                disabled={uploadingPhoto}
                className="hidden"
              />
            </label>
            <p className="text-xs text-slate-500 mt-2">
              Formatos JPG, PNG ou WebP (máx. 5 MB por arquivo).
            </p>
            {uploadNotice && (
              <p className="text-xs text-[#C2410C] mt-2">{uploadNotice}</p>
            )}
          </div>

          {photoUrls.length > 0 && (
            <div className="grid grid-cols-3 sm:grid-cols-6 gap-3 mt-3">
              {photoUrls.map((url, idx) => (
                <div
                  key={idx}
                  className="relative aspect-square rounded-xl overflow-hidden border border-slate-200 bg-slate-50"
                >
                  <img
                    src={url}
                    alt={`Foto enviada ${idx + 1}`}
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover"
                  />
                  <button
                    type="button"
                    onClick={() => removePhoto(idx)}
                    aria-label="Remover foto"
                    className="absolute top-1.5 right-1.5 w-7 h-7 rounded-lg bg-black/70 text-white flex items-center justify-center hover:bg-red-600 cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))}
            </div>
          )}

          {photoUrls.length === 0 && (
            <div className="mt-2 flex items-center gap-1.5 text-xs text-slate-500">
              <ImagePlus className="w-3.5 h-3.5" />
              <span>Opcional no Plano Gratuito; recomendado para os planos Essencial e Premium.</span>
            </div>
          )}
        </div>

        <div className="pt-4 border-t border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center gap-2 text-xs text-slate-600">
            <ShieldCheck className="w-4 h-4 text-[#0A3D2E] shrink-0" />
            <span>Nenhuma empresa é publicada automaticamente sem aprovação administrativa.</span>
          </div>

          <button
            type="submit"
            disabled={submitting || uploadingPhoto}
            className="px-7 py-3.5 rounded-xl bg-[#EA580C] text-white text-sm font-bold hover:bg-[#C2410C] disabled:opacity-60 transition-colors min-h-[48px] whitespace-nowrap cursor-pointer"
          >
            {submitting ? 'Enviando solicitação...' : 'Enviar para aprovação'}
          </button>
        </div>
      </form>
    </main>
  );
}
