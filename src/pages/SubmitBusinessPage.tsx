import React, { useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  ImageOff,
  ImagePlus,
  Link2,
  Plus,
  ShieldCheck,
  Trash2,
} from 'lucide-react';
import { doc, serverTimestamp, setDoc } from 'firebase/firestore';
import { Link, useSearchParams } from 'react-router-dom';
import { FIELD_LIMITS } from '../constants/defaults';
import { useGuia } from '../context/GuiaContext';
import { db, handleFirestoreError, OperationType } from '../lib/firebase';
import {
  formatCurrencyBRL,
  isGoogleDriveImageUrl,
  normalizeAndValidateImageUrl,
  sanitizeId,
  sanitizePhoneInput,
} from '../lib/utils';
import { ListingType, PlanCode } from '../types';

const SUBMISSION_HISTORY_KEY = 'gp_submission_timestamps';
const MIN_COOLDOWN_MS = 60 * 1000; // 1 minuto entre envios
const MAX_SUBMISSIONS_PER_HOUR = 3;

function checkSubmissionRateLimit(): string | null {
  try {
    const raw = localStorage.getItem(SUBMISSION_HISTORY_KEY);
    const list: number[] = raw ? JSON.parse(raw) : [];
    const now = Date.now();
    const recent = list.filter((ts) => typeof ts === 'number' && now - ts < 60 * 60 * 1000);
    if (recent.length > 0 && now - recent[recent.length - 1] < MIN_COOLDOWN_MS) {
      const secs = Math.ceil((MIN_COOLDOWN_MS - (now - recent[recent.length - 1])) / 1000);
      return `Aguarde ${secs} segundos antes de enviar outra solicitação.`;
    }
    if (recent.length >= MAX_SUBMISSIONS_PER_HOUR) {
      return 'Limite temporário de envios atingido neste navegador. Tente novamente em alguns minutos.';
    }
  } catch {
    // Fallback silencioso caso localStorage não esteja disponível
  }
  return null;
}

function recordSubmissionTimestamp() {
  try {
    const raw = localStorage.getItem(SUBMISSION_HISTORY_KEY);
    const list: number[] = raw ? JSON.parse(raw) : [];
    const now = Date.now();
    const recent = list.filter((ts) => typeof ts === 'number' && now - ts < 60 * 60 * 1000);
    recent.push(now);
    localStorage.setItem(SUBMISSION_HISTORY_KEY, JSON.stringify(recent));
  } catch {
    // Ignorar falha de armazenamento local
  }
}

export function SubmitBusinessPage() {
  const [searchParams] = useSearchParams();
  const { categories, cities, plans } = useGuia();
  const formOpenedAtRef = useRef<number>(Date.now());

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
  const [photoInputUrl, setPhotoInputUrl] = useState('');
  const [photoUrls, setPhotoUrls] = useState<string[]>([]);
  const [photoError, setPhotoError] = useState('');
  const [photoNotice, setPhotoNotice] = useState('');
  const [photoWarning, setPhotoWarning] = useState('');
  const [failedPhotos, setFailedPhotos] = useState<Record<string, boolean>>({});

  // Campo oculto anti-bot (honeypot sem palavras que acionem autopreenchimento)
  const [honeypotTrap, setHoneypotTrap] = useState('');
  const errorBannerRef = useRef<HTMLDivElement | null>(null);

  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [submittedId, setSubmittedId] = useState('');

  useEffect(() => {
    if (categories.length > 0 && !categories.some((c) => c.id === categoryId)) {
      setCategoryId(categories[0].id);
    }
  }, [categories, categoryId]);

  useEffect(() => {
    if (activeAndExpansionCities.length > 0 && !activeAndExpansionCities.some((c) => c.id === cityId)) {
      setCityId(activeAndExpansionCities[0].id);
    }
  }, [activeAndExpansionCities, cityId]);

  const reportError = (msg: string) => {
    setErrorMsg(msg);
    requestAnimationFrame(() => {
      errorBannerRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    });
  };

  const handleAddPhotoUrl = () => {
    setPhotoError('');
    setPhotoNotice('');
    setPhotoWarning('');
    if (photoUrls.length >= FIELD_LIMITS.SUBMISSION_PHOTOS_MAX) {
      setPhotoError(`Limite máximo de ${FIELD_LIMITS.SUBMISSION_PHOTOS_MAX} links de fotos.`);
      return;
    }

    const validation = normalizeAndValidateImageUrl(photoInputUrl, false);
    if (!validation.valid) {
      setPhotoError(validation.error || 'Informe uma URL de imagem válida.');
      return;
    }

    if (photoUrls.includes(validation.url)) {
      setPhotoError('Esta URL de imagem já foi adicionada.');
      return;
    }

    if (validation.notice) setPhotoNotice(validation.notice);
    if (validation.warning) setPhotoWarning(validation.warning);

    setPhotoUrls((prev) => [...prev, validation.url]);
    setPhotoInputUrl('');
  };

  const removePhoto = (index: number) => {
    setPhotoUrls((prev) => prev.filter((_, i) => i !== index));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submitting) return;
    setErrorMsg('');

    // Proteção anti-bot (honeypot + tempo mínimo de preenchimento)
    if (honeypotTrap.trim().length > 0 || Date.now() - formOpenedAtRef.current < 1500) {
      reportError('Não foi possível validar o envio. Confira os campos e tente novamente.');
      return;
    }

    const rateLimitMsg = checkSubmissionRateLimit();
    if (rateLimitMsg) {
      reportError(rateLimitMsg);
      return;
    }

    const cleanName = businessName.trim();
    const cleanOwner = ownerName.trim();
    const cleanWhatsapp = sanitizePhoneInput(whatsapp);
    const cleanPhoneInput = sanitizePhoneInput(phone);
    const cleanPhone = (cleanPhoneInput || cleanWhatsapp).slice(0, FIELD_LIMITS.PHONE_MAX);

    if (cleanName.length < FIELD_LIMITS.NAME_MIN || cleanName.length > FIELD_LIMITS.NAME_MAX) {
      reportError('Informe o nome da empresa ou profissional (entre 2 e 120 caracteres).');
      return;
    }
    if (cleanOwner.length < 2 || cleanOwner.length > FIELD_LIMITS.OWNER_MAX) {
      reportError('Informe o nome do responsável.');
      return;
    }
    if (
      cleanWhatsapp.length < 10 ||
      cleanWhatsapp.replace(/\D/g, '').length < 10 ||
      !/^[0-9+()\s-]+$/.test(cleanWhatsapp)
    ) {
      reportError('Informe um número de WhatsApp válido com DDD (ex: (87) 99999-9999).');
      return;
    }
    if (cleanPhone && !/^[0-9+()\s-]+$/.test(cleanPhone)) {
      reportError('O telefone alternativo deve conter apenas números, espaços, parênteses ou hífen.');
      return;
    }

    // Se o usuário digitou uma URL no campo e esqueceu de clicar em "Adicionar", inclui se for válida
    const finalPhotoUrls = [...photoUrls];
    if (photoInputUrl.trim()) {
      const pendingCheck = normalizeAndValidateImageUrl(photoInputUrl, false);
      if (!pendingCheck.valid) {
        reportError(pendingCheck.error || 'Verifique a URL da foto informada.');
        return;
      }
      if (
        !finalPhotoUrls.includes(pendingCheck.url) &&
        finalPhotoUrls.length < FIELD_LIMITS.SUBMISSION_PHOTOS_MAX
      ) {
        finalPhotoUrls.push(pendingCheck.url);
      }
    }

    const selectedCategory = categories.find((c) => c.id === categoryId) || categories[0];
    const selectedCity =
      activeAndExpansionCities.find((c) => c.id === cityId) ||
      cities.find((c) => c.id === cityId) ||
      activeAndExpansionCities[0];

    if (!selectedCategory || !selectedCity) {
      reportError('Selecione uma categoria e cidade válidas.');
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
      phone: cleanPhone,
      address: address.trim().slice(0, FIELD_LIMITS.ADDRESS_MAX),
      cityId: selectedCity.id,
      cityName: selectedCity.name.slice(0, 100),
      description: description.trim().slice(0, FIELD_LIMITS.DESCRIPTION_MAX),
      instagram: instagram.trim().slice(0, FIELD_LIMITS.INSTAGRAM_MAX),
      openingHours: openingHours.trim().slice(0, FIELD_LIMITS.HOURS_MAX),
      desiredPlan,
      photoUrls: finalPhotoUrls.slice(0, FIELD_LIMITS.SUBMISSION_PHOTOS_MAX),
      status: 'pending' as const,
      adminNotes: '',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };

    try {
      await setDoc(doc(db, 'submissionRequests', reqId), payload);
      recordSubmissionTimestamp();
      setSubmittedId(reqId);
    } catch (error) {
      const errorCode =
        typeof error === 'object' && error !== null && 'code' in error
          ? String((error as { code?: unknown }).code)
          : '';
      try {
        handleFirestoreError(error, OperationType.CREATE, `submissionRequests/${reqId}`);
      } catch {
        if (errorCode === 'unavailable') {
          reportError('Sem conexão com o servidor no momento. Verifique sua internet e tente enviar novamente.');
        } else if (errorCode === 'permission-denied') {
          reportError(
            'Algum campo não atendeu ao formato esperado (confira WhatsApp com DDD e links das fotos) e o envio foi recusado.'
          );
        } else {
          reportError(
            'Não foi possível enviar sua solicitação no momento. Verifique os dados informados e tente novamente.'
          );
        }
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
                setPhotoInputUrl('');
                setPhotoUrls([]);
                formOpenedAtRef.current = Date.now();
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
        noValidate
        onSubmit={handleSubmit}
        className="bg-white border border-slate-200 rounded-2xl p-5 sm:p-8 space-y-6"
      >
        {/* Campo honeypot oculto para bloquear bots automatizados sem interferir no autopreenchimento */}
        <div className="sr-only" aria-hidden="true">
          <label htmlFor="gpAuxCheck">Verificação auxiliar</label>
          <input
            id="gpAuxCheck"
            name="gp_aux_check"
            type="text"
            tabIndex={-1}
            autoComplete="new-password"
            value={honeypotTrap}
            onChange={(e) => setHoneypotTrap(e.target.value)}
          />
        </div>

        {errorMsg && (
          <div
            ref={errorBannerRef}
            role="alert"
            className="p-4 rounded-xl bg-red-50 border border-red-200 text-sm text-red-800 flex items-start gap-2.5"
          >
            <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-red-700" />
            <span>{errorMsg}</span>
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

        {/* Fotos por URL */}
        <div>
          <label className="block text-sm font-bold text-[#111C18] mb-1.5" htmlFor="photoInputUrl">
            Links do logotipo e fotos do estabelecimento (até {FIELD_LIMITS.SUBMISSION_PHOTOS_MAX} URLs)
          </label>
          <div className="border border-slate-200 rounded-2xl p-4 sm:p-5 bg-slate-50/50 space-y-3">
            <div className="flex flex-col sm:flex-row gap-2">
              <div className="relative flex-1">
                <Link2 className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  id="photoInputUrl"
                  type="text"
                  inputMode="url"
                  maxLength={FIELD_LIMITS.IMAGE_URL_MAX}
                  value={photoInputUrl}
                  onChange={(e) => {
                    setPhotoInputUrl(e.target.value);
                    if (photoError) setPhotoError('');
                  }}
                  placeholder="https://i.ibb.co/... ou link público da imagem"
                  className="w-full pl-10 pr-3.5 py-2.5 rounded-xl border border-slate-200 bg-white text-sm focus:outline-none focus:border-[#0A3D2E] min-h-[44px]"
                />
              </div>
              <button
                type="button"
                onClick={handleAddPhotoUrl}
                disabled={photoUrls.length >= FIELD_LIMITS.SUBMISSION_PHOTOS_MAX}
                className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl bg-[#0A3D2E] text-white text-xs sm:text-sm font-bold hover:bg-[#06281E] disabled:opacity-50 transition-colors min-h-[44px] cursor-pointer shrink-0"
              >
                <Plus className="w-4 h-4" />
                <span>Adicionar foto</span>
              </button>
            </div>
            <p className="text-xs text-slate-500 leading-relaxed">
              Cole links diretos públicos (recomendado: <strong>ImgBB</strong> em{' '}
              <em>imgbb.com</em> ou <strong>Postimages</strong> em <em>postimages.org</em>; no{' '}
              <strong>Google Drive</strong>, o arquivo precisa estar como &ldquo;Qualquer pessoa
              com o link&rdquo; para abrir na bio do Instagram). Links de postagens do Instagram ou
              notas privadas do Google Keep não abrem diretamente.
            </p>
            {photoNotice && <p className="text-xs font-medium text-emerald-700">{photoNotice}</p>}
            {(photoWarning || photoUrls.some((u) => isGoogleDriveImageUrl(u))) && (
              <div className="p-2.5 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-900 leading-relaxed">
                {photoWarning ||
                  'Você adicionou um link do Google Drive: confirme no Drive que o compartilhamento está como "Qualquer pessoa com o link" (Leitor), senão a imagem não abrirá para os visitantes.'}
              </div>
            )}
            {photoError && <p className="text-xs font-medium text-red-700">{photoError}</p>}
          </div>

          {photoUrls.length > 0 && (
            <div className="grid grid-cols-3 sm:grid-cols-6 gap-3 mt-3">
              {photoUrls.map((url, idx) => {
                const failed = Boolean(failedPhotos[url]);
                return (
                  <div
                    key={`${url}-${idx}`}
                    className={`relative aspect-square rounded-xl overflow-hidden border ${
                      failed ? 'border-amber-300 bg-amber-50' : 'border-slate-200 bg-slate-50'
                    }`}
                  >
                    {!failed ? (
                      <img
                        src={url}
                        alt={`Foto enviada ${idx + 1}`}
                        referrerPolicy="no-referrer"
                        onError={() => setFailedPhotos((prev) => ({ ...prev, [url]: true }))}
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      <div className="w-full h-full flex flex-col items-center justify-center p-2 text-center text-amber-800">
                        <ImageOff className="w-5 h-5 mb-1" />
                        <span className="text-[10px] font-semibold leading-tight">
                          Imagem não carregou
                        </span>
                      </div>
                    )}
                    <button
                      type="button"
                      onClick={() => removePhoto(idx)}
                      aria-label="Remover foto"
                      className="absolute top-1.5 right-1.5 w-7 h-7 rounded-lg bg-black/70 text-white flex items-center justify-center hover:bg-red-600 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                );
              })}
            </div>
          )}

          {photoUrls.length === 0 && (
            <div className="mt-2 flex items-center gap-1.5 text-xs text-slate-500">
              <ImagePlus className="w-3.5 h-3.5" />
              <span>Opcional no Plano Gratuito; recomendado para os planos Essencial e Premium.</span>
            </div>
          )}
        </div>

        {errorMsg && (
          <div
            role="alert"
            className="p-3.5 rounded-xl bg-red-50 border border-red-200 text-xs sm:text-sm text-red-800 flex items-start gap-2"
          >
            <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-red-700" />
            <span>{errorMsg}</span>
          </div>
        )}

        <div className="pt-4 border-t border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center gap-2 text-xs text-slate-600">
            <ShieldCheck className="w-4 h-4 text-[#0A3D2E] shrink-0" />
            <span>Nenhuma empresa é publicada automaticamente sem aprovação administrativa.</span>
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="px-7 py-3.5 rounded-xl bg-[#EA580C] text-white text-sm font-bold hover:bg-[#C2410C] disabled:opacity-60 transition-colors min-h-[48px] whitespace-nowrap cursor-pointer"
          >
            {submitting ? 'Enviando solicitação...' : 'Enviar para aprovação'}
          </button>
        </div>
      </form>
    </main>
  );
}
