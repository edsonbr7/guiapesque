import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  Award,
  BarChart3,
  Building2,
  Check,
  CheckCircle2,
  CreditCard,
  Database,
  Edit3,
  ExternalLink,
  FolderKanban,
  ImageOff,
  Inbox,
  Loader2,
  LogOut,
  MapPin,
  MessageCircle,
  PauseCircle,
  PlayCircle,
  Plus,
  ShieldAlert,
  ShieldCheck,
  Tag,
  Trash2,
  Users,
  X,
  XCircle,
} from 'lucide-react';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  onSnapshot,
  serverTimestamp,
  setDoc,
  updateDoc,
  writeBatch,
} from 'firebase/firestore';
import { Link } from 'react-router-dom';
import { AVAILABLE_ICON_OPTIONS, CategoryIcon } from '../components/CategoryIcon';
import { AdminListingModal } from '../components/admin/AdminListingModal';
import { FIELD_LIMITS, OWNER_ADMIN_EMAIL } from '../constants/defaults';
import { useGuia } from '../context/GuiaContext';
import { db, handleFirestoreError, OperationType } from '../lib/firebase';
import {
  formatCurrencyBRL,
  formatDateBR,
  getTimestampMillis,
  isGoogleDriveImageUrl,
  normalizeAndValidateImageUrl,
  sanitizeId,
} from '../lib/utils';
import {
  AdminUser,
  Category,
  City,
  CityStatus,
  Listing,
  PaymentRecord,
  Plan,
  PlanCode,
  Promotion,
  SubmissionRequest,
  SubscriptionStatus,
} from '../types';

type AdminTab =
  | 'overview'
  | 'requests'
  | 'listings'
  | 'categories'
  | 'promotions'
  | 'plans_payments'
  | 'admins';

export function AdminDashboardPage() {
  const {
    user,
    authReady,
    authLoading,
    authError,
    isAdmin,
    adminChecking,
    signInWithGoogle,
    signOutUser,
    cities,
    categories,
    plans,
    listings,
    promotions,
    usingDemoListings,
    usingDemoPromotions,
    hasSeededCatalog,
    seedBaseCatalog,
    seedDemoContent,
    clearDemoContent,
  } = useGuia();

  const [activeTab, setActiveTab] = useState<AdminTab>('overview');
  const [toast, setToast] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  // Coleções exclusivas do painel administrativo
  const [requests, setRequests] = useState<SubmissionRequest[]>([]);
  const [requestsError, setRequestsError] = useState<string | null>(null);
  const [failedRequestPhotos, setFailedRequestPhotos] = useState<Record<string, boolean>>({});
  const [payments, setPayments] = useState<PaymentRecord[]>([]);
  const [admins, setAdmins] = useState<AdminUser[]>([]);

  // Modais e estados auxiliares
  const [listingModalTarget, setListingModalTarget] = useState<Listing | null | undefined>(
    undefined
  );
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [listingSearch, setListingSearch] = useState('');
  const [listingTypeFilter, setListingTypeFilter] = useState<'all' | 'business' | 'professional'>(
    'all'
  );
  const [requestFilter, setRequestFilter] = useState<'pending' | 'approved' | 'rejected' | 'all'>(
    'pending'
  );
  const [approvalPlanMap, setApprovalPlanMap] = useState<Record<string, PlanCode>>({});
  const [approvalFeaturedMap, setApprovalFeaturedMap] = useState<Record<string, boolean>>({});

  // Estados de Formulário de Categoria
  const [catEditId, setCatEditId] = useState<string | null>(null);
  const [catName, setCatName] = useState('');
  const [catIcon, setCatIcon] = useState('Store');
  const [catDesc, setCatDesc] = useState('');
  const [catOrder, setCatOrder] = useState(16);

  // Estados de Formulário de Cidade
  const [cityName, setCityName] = useState('');
  const [cityState, setCityState] = useState('PE');
  const [cityStatus, setCityStatus] = useState<CityStatus>('coming_soon');

  // Estados de Formulário de Promoção
  const [promoTitle, setPromoTitle] = useState('');
  const [promoDesc, setPromoDesc] = useState('');
  const [promoListingId, setPromoListingId] = useState('');
  const [promoDiscount, setPromoDiscount] = useState('');
  const [promoValidUntil, setPromoValidUntil] = useState('');
  const [promoImageUrl, setPromoImageUrl] = useState('');
  const [promoPreviewFailed, setPromoPreviewFailed] = useState(false);
  const [failedPromoListThumbs, setFailedPromoListThumbs] = useState<Record<string, boolean>>({});

  const promoImageCheck = useMemo(
    () => normalizeAndValidateImageUrl(promoImageUrl, true),
    [promoImageUrl]
  );

  const handlePromoImageUrlChange = (raw: string) => {
    const check = normalizeAndValidateImageUrl(raw, true);
    setPromoImageUrl(check.valid && check.notice ? check.url : raw);
    setPromoPreviewFailed(false);
  };

  // Estados de Edição de Plano
  const [editingPlan, setEditingPlan] = useState<Plan | null>(null);
  const [planPriceInput, setPlanPriceInput] = useState('');
  const [planTaglineInput, setPlanTaglineInput] = useState('');
  const [planBenefitsInput, setPlanBenefitsInput] = useState('');

  // Estados de Registro de Pagamento Manual
  const [payListingId, setPayListingId] = useState('');
  const [payPlanCode, setPayPlanCode] = useState<'essential' | 'premium'>('essential');
  const [payAmount, setPayAmount] = useState('29.90');
  const [payMethod, setPayMethod] = useState('Pix');
  const [payRefMonth, setPayRefMonth] = useState('');
  const [payPaidAt, setPayPaidAt] = useState(new Date().toISOString().slice(0, 10));
  const [payValidUntil, setPayValidUntil] = useState('');
  const [payNotes, setPayNotes] = useState('');

  // Estados de Admin Adicional
  const [newAdminUid, setNewAdminUid] = useState('');
  const [newAdminEmail, setNewAdminEmail] = useState('');
  const [newAdminName, setNewAdminName] = useState('');

  const showToast = (text: string, type: 'success' | 'error' = 'success') => {
    setToast({ text, type });
    setTimeout(() => setToast(null), 4000);
  };

  useEffect(() => {
    if (!isAdmin) return;
    setRequestsError(null);

    const unsubReqs = onSnapshot(
      collection(db, 'submissionRequests'),
      (snap) => {
        const items = snap.docs
          .map((d) => ({
            id: d.id,
            ...(d.data() as Omit<SubmissionRequest, 'id'>),
          }))
          .sort((a, b) => getTimestampMillis(b.createdAt) - getTimestampMillis(a.createdAt));
        setRequests(items);
        setRequestsError(null);
      },
      (err) => {
        console.error('Erro ao carregar submissionRequests:', err);
        setRequestsError(
          'Não foi possível carregar a fila de solicitações do Firestore. Recarregue a página ou confirme o login administrativo.'
        );
      }
    );

    const unsubPays = onSnapshot(
      collection(db, 'payments'),
      (snap) => {
        const items = snap.docs.map((d) => ({
          id: d.id,
          ...(d.data() as Omit<PaymentRecord, 'id'>),
        }));
        setPayments(items);
      },
      (err) => {
        console.error('Erro ao carregar payments:', err);
      }
    );

    const unsubAdmins = onSnapshot(
      collection(db, 'admins'),
      (snap) => {
        const items = snap.docs.map((d) => ({
          id: d.id,
          ...(d.data() as Omit<AdminUser, 'id'>),
        }));
        setAdmins(items);
      },
      (err) => {
        console.error('Erro ao carregar admins:', err);
      }
    );

    return () => {
      unsubReqs();
      unsubPays();
      unsubAdmins();
    };
  }, [isAdmin]);

  // Métricas consolidadas
  const stats = useMemo(() => {
    const realListings = usingDemoListings ? [] : listings;
    const totalViews = realListings.reduce((sum, l) => sum + (l.viewsCount || 0), 0);
    const totalWhatsappClicks = realListings.reduce((sum, l) => sum + (l.whatsappClicks || 0), 0);
    const pendingRequestsCount = requests.filter((r) => r.status === 'pending').length;
    const activeSubscriptions = realListings.filter(
      (l) => l.planCode !== 'free' && l.subscriptionStatus === 'active'
    ).length;
    const overdueCount = realListings.filter(
      (l) => l.subscriptionStatus === 'overdue' || l.subscriptionStatus === 'suspended'
    ).length;
    const totalPaymentsRevenue = payments.reduce((sum, p) => sum + (p.amount || 0), 0);
    const topViewed = [...realListings]
      .sort((a, b) => (b.viewsCount || 0) - (a.viewsCount || 0))
      .slice(0, 5);
    const topWhatsapp = [...realListings]
      .sort((a, b) => (b.whatsappClicks || 0) - (a.whatsappClicks || 0))
      .slice(0, 5);

    return {
      totalListings: realListings.length,
      activeListings: realListings.filter((l) => l.isActive).length,
      totalViews,
      totalWhatsappClicks,
      pendingRequestsCount,
      activeSubscriptions,
      overdueCount,
      totalPaymentsRevenue,
      topViewed,
      topWhatsapp,
    };
  }, [listings, usingDemoListings, requests, payments]);

  // Tela de carregamento de autenticação
  if (!authReady || adminChecking) {
    return (
      <main className="min-h-screen bg-[#F7F9F8] flex items-center justify-center px-4">
        <div className="flex items-center gap-3 text-sm font-medium text-slate-600">
          <Loader2 className="w-5 h-5 animate-spin text-[#0A3D2E]" />
          <span>Verificando credenciais administrativas...</span>
        </div>
      </main>
    );
  }

  // Bloqueio estrito para usuários não autenticados ou não administradores
  if (!user || !isAdmin) {
    return (
      <main className="min-h-screen bg-[#06281E] flex items-center justify-center px-4 py-12">
        <div className="max-w-md w-full bg-white rounded-2xl p-7 sm:p-8 shadow-xl space-y-6">
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-xl bg-[#0A3D2E] text-white flex items-center justify-center font-bold">
              GP
            </div>
            <div>
              <h1 className="text-lg font-extrabold text-[#111C18] font-display">
                Administração Guia Pesqueira
              </h1>
              <p className="text-xs text-slate-500">Acesso exclusivo do proprietário</p>
            </div>
          </div>

          {user && !isAdmin ? (
            <div className="p-4 rounded-xl bg-red-50 border border-red-200 space-y-2">
              <div className="flex items-center gap-2 text-sm font-bold text-red-800">
                <ShieldAlert className="w-4 h-4 shrink-0" />
                <span>Acesso negado para esta conta</span>
              </div>
              <p className="text-xs text-red-700 leading-relaxed">
                A conta <strong>{user.email}</strong> não possui permissão administrativa no Guia
                Pesqueira. Não há cadastro público de administradores.
              </p>
              <button
                type="button"
                onClick={signOutUser}
                className="mt-2 inline-flex items-center gap-1.5 text-xs font-bold text-red-900 underline cursor-pointer"
              >
                <LogOut className="w-3.5 h-3.5" />
                Sair e entrar com a conta do proprietário
              </button>
            </div>
          ) : (
            <div className="space-y-4">
              <p className="text-sm text-slate-600 leading-relaxed">
                Entre com a conta Google autorizada do proprietário para gerenciar empresas,
                aprovar solicitações, publicar promoções e acompanhar os planos.
              </p>
              {authError && (
                <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-xs text-red-800">
                  {authError}
                </div>
              )}
              <button
                type="button"
                onClick={signInWithGoogle}
                disabled={authLoading}
                className="w-full inline-flex items-center justify-center gap-2.5 px-5 py-3.5 rounded-xl bg-[#0A3D2E] text-white text-sm font-bold hover:bg-[#06281E] disabled:opacity-60 transition-colors min-h-[48px] cursor-pointer"
              >
                {authLoading ? (
                  <Loader2 className="w-5 h-5 animate-spin text-[#FB923C]" />
                ) : (
                  <ShieldCheck className="w-5 h-5 text-[#FB923C]" />
                )}
                <span>
                  {authLoading ? 'Conectando ao Google...' : 'Entrar com Google (Administrador)'}
                </span>
              </button>
              <p className="text-[11px] text-slate-500 leading-relaxed">
                Suporta pop-up no computador e redirecionamento seguro em dispositivos móveis.
              </p>
            </div>
          )}

          <div className="pt-4 border-t border-slate-100 text-center">
            <Link to="/" className="text-xs font-semibold text-slate-500 hover:text-[#0A3D2E]">
              Voltar para a página pública do Guia Pesqueira
            </Link>
          </div>
        </div>
      </main>
    );
  }

  // Ações Administrativas
  const handleApproveRequest = async (req: SubmissionRequest) => {
    const chosenPlan = approvalPlanMap[req.id] || req.desiredPlan || 'essential';
    const featured = approvalFeaturedMap[req.id] ?? chosenPlan === 'premium';
    const newListingId = sanitizeId(`${req.businessName}-${Date.now()}`).slice(0, 96);

    const batch = writeBatch(db);
    batch.set(doc(db, 'listings', newListingId), {
      name: req.businessName.slice(0, FIELD_LIMITS.NAME_MAX),
      listingType: req.listingType,
      categoryId: req.categoryId,
      categoryName: req.categoryName,
      cityId: req.cityId,
      cityName: req.cityName,
      planCode: chosenPlan,
      isFeatured: featured,
      isActive: true,
      isDemo: false,
      description: req.description,
      services: [],
      address: req.address,
      neighborhood: '',
      phone: req.phone,
      whatsapp: req.whatsapp,
      instagram: req.instagram,
      openingHours: req.openingHours,
      mapsQuery: `${req.address}, ${req.cityName} - PE`.slice(0, FIELD_LIMITS.MAPS_MAX),
      logoUrl:
        (req.photoUrls || [])
          .map((u) => normalizeAndValidateImageUrl(u, false))
          .find((r) => r.valid)?.url || '',
      galleryUrls: (req.photoUrls || [])
        .map((u) => normalizeAndValidateImageUrl(u, false))
        .filter((r) => r.valid)
        .map((r) => r.url)
        .slice(0, FIELD_LIMITS.GALLERY_MAX),
      ownerName: req.ownerName,
      subscriptionStatus: chosenPlan === 'free' ? 'free' : 'active',
      subscriptionExpiresAt: '',
      viewsCount: 0,
      whatsappClicks: 0,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    batch.update(doc(db, 'submissionRequests', req.id), {
      status: 'approved',
      adminNotes: `Aprovado no plano ${chosenPlan}.`,
      updatedAt: serverTimestamp(),
    });

    try {
      await batch.commit();
      showToast(`"${req.businessName}" foi aprovada e publicada no guia!`);
    } catch (err) {
      try {
        handleFirestoreError(err, OperationType.WRITE, `submissionRequests/${req.id}`);
      } catch {
        showToast(
          'Não foi possível aprovar e publicar esta solicitação. Verifique os dados informados.',
          'error'
        );
      }
    }
  };

  const handleRejectRequest = async (req: SubmissionRequest) => {
    try {
      await updateDoc(doc(db, 'submissionRequests', req.id), {
        status: 'rejected',
        adminNotes: 'Solicitação recusada pela administração.',
        updatedAt: serverTimestamp(),
      });
      showToast(`Solicitação de "${req.businessName}" recusada.`);
    } catch (err) {
      try {
        handleFirestoreError(err, OperationType.UPDATE, `submissionRequests/${req.id}`);
      } catch {
        showToast('Não foi possível recusar esta solicitação no momento.', 'error');
      }
    }
  };

  const handleToggleListingField = async (
    item: Listing,
    field: 'isFeatured' | 'isActive',
    nextVal: boolean
  ) => {
    try {
      await updateDoc(doc(db, 'listings', item.id), {
        [field]: nextVal,
        updatedAt: serverTimestamp(),
      });
      showToast('Atualização salva com sucesso.');
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `listings/${item.id}`);
    }
  };

  const handleUpdateSubscriptionStatus = async (
    item: Listing,
    status: SubscriptionStatus,
    nextActive?: boolean
  ) => {
    try {
      await updateDoc(doc(db, 'listings', item.id), {
        subscriptionStatus: status,
        isActive: nextActive !== undefined ? nextActive : status !== 'suspended',
        updatedAt: serverTimestamp(),
      });
      showToast(`Assinatura de "${item.name}" alterada para ${status}.`);
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `listings/${item.id}`);
    }
  };

  const handleDeleteListing = async (id: string) => {
    try {
      await deleteDoc(doc(db, 'listings', id));
      setConfirmDeleteId(null);
      showToast('Cadastro excluído permanentemente.');
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `listings/${id}`);
    }
  };

  const handleSaveCategory = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanName = catName.trim();
    if (cleanName.length < 2) return;
    const slug = sanitizeId(cleanName);
    const id = catEditId || slug;

    try {
      const catRef = doc(db, 'categories', id);
      const snap = await getDoc(catRef);
      if (snap.exists()) {
        await updateDoc(catRef, {
          name: cleanName,
          slug,
          icon: catIcon,
          description: catDesc.trim().slice(0, 240),
          order: Number(catOrder) || 1,
          updatedAt: serverTimestamp(),
        });
        showToast('Categoria atualizada.');
      } else {
        await setDoc(catRef, {
          name: cleanName,
          slug,
          icon: catIcon,
          description: catDesc.trim().slice(0, 240),
          order: Number(catOrder) || 1,
          isActive: true,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        showToast(catEditId ? 'Categoria salva no Firestore.' : 'Categoria criada.');
      }
      setCatEditId(null);
      setCatName('');
      setCatDesc('');
      setCatIcon('Store');
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, `categories/${id}`);
    }
  };

  const handleToggleCategory = async (cat: Category) => {
    try {
      const catRef = doc(db, 'categories', cat.id);
      const snap = await getDoc(catRef);
      if (snap.exists()) {
        await updateDoc(catRef, {
          isActive: !cat.isActive,
          updatedAt: serverTimestamp(),
        });
      } else {
        await setDoc(catRef, {
          name: cat.name,
          slug: cat.slug,
          icon: cat.icon,
          description: cat.description,
          order: cat.order,
          isActive: !cat.isActive,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }
      showToast(`Categoria "${cat.name}" ${cat.isActive ? 'desativada' : 'ativada'}.`);
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `categories/${cat.id}`);
    }
  };

  const handleCreateCity = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanName = cityName.trim();
    const cleanState = cityState.trim().toUpperCase().slice(0, 2);
    if (cleanName.length < 2 || cleanState.length !== 2) return;
    const slug = sanitizeId(`${cleanName}-${cleanState}`);
    try {
      await setDoc(doc(db, 'cities', slug), {
        name: cleanName,
        state: cleanState,
        slug,
        status: cityStatus,
        isPrimary: false,
        order: cities.length + 1,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      setCityName('');
      showToast(`Cidade ${cleanName}-${cleanState} adicionada.`);
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, `cities/${slug}`);
    }
  };

  const handleUpdateCityStatus = async (city: City, status: CityStatus) => {
    try {
      const cityRef = doc(db, 'cities', city.id);
      const snap = await getDoc(cityRef);
      if (snap.exists()) {
        await updateDoc(cityRef, {
          status,
          updatedAt: serverTimestamp(),
        });
      } else {
        await setDoc(cityRef, {
          name: city.name,
          state: city.state,
          slug: city.slug,
          status,
          isPrimary: city.isPrimary,
          order: city.order,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }
      showToast(`Status de ${city.name} atualizado.`);
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `cities/${city.id}`);
    }
  };

  const handleCreatePromotion = async (e: React.FormEvent) => {
    e.preventDefault();
    const linked = listings.find((l) => l.id === promoListingId);
    if (!promoTitle.trim() || !linked) {
      showToast('Selecione uma empresa e informe o título da promoção.', 'error');
      return;
    }
    const imageCheck = normalizeAndValidateImageUrl(promoImageUrl, true);
    if (!imageCheck.valid) {
      showToast(imageCheck.error || 'URL da imagem da promoção inválida.', 'error');
      return;
    }
    const promoId = sanitizeId(`${promoTitle}-${Date.now()}`).slice(0, 96);
    try {
      await setDoc(doc(db, 'promotions', promoId), {
        title: promoTitle.trim().slice(0, 120),
        description: promoDesc.trim().slice(0, FIELD_LIMITS.PROMO_DESC_MAX),
        imageUrl: imageCheck.url,
        listingId: linked.id,
        listingName: linked.name.slice(0, 120),
        whatsapp: (linked.whatsapp || linked.phone || '').slice(0, FIELD_LIMITS.PHONE_MAX),
        cityName: linked.cityName.slice(0, 100),
        validUntil: promoValidUntil || '2026-12-31',
        discountLabel: promoDiscount.trim().slice(0, 40) || 'Oferta Especial',
        isActive: true,
        isDemo: false,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      setPromoTitle('');
      setPromoDesc('');
      setPromoDiscount('');
      setPromoImageUrl('');
      showToast('Promoção publicada com sucesso!');
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, `promotions/${promoId}`);
    }
  };

  const handleDeletePromotion = async (promo: Promotion) => {
    if (usingDemoPromotions) {
      showToast('Este item é apenas uma prévia local e não está gravado no Firestore.', 'error');
      return;
    }
    try {
      await deleteDoc(doc(db, 'promotions', promo.id));
      showToast(`Promoção "${promo.title}" removida definitivamente.`);
    } catch (err) {
      try {
        handleFirestoreError(err, OperationType.DELETE, `promotions/${promo.id}`);
      } catch {
        showToast('Não foi possível remover a promoção. Verifique sua permissão administrativa.', 'error');
      }
    }
  };

  const handleStartEditPlan = (plan: Plan) => {
    setEditingPlan(plan);
    setPlanPriceInput(String(plan.priceMonthly));
    setPlanTaglineInput(plan.tagline);
    setPlanBenefitsInput(plan.benefits.join('\n'));
  };

  const handleSavePlan = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingPlan) return;
    const price = Number(planPriceInput.replace(',', '.'));
    if (Number.isNaN(price) || price < 0) {
      showToast('Informe um valor numérico válido.', 'error');
      return;
    }
    const benefits = planBenefitsInput
      .split('\n')
      .map((b) => b.trim())
      .filter(Boolean)
      .slice(0, 15);

    try {
      await setDoc(doc(db, 'plans', editingPlan.id), {
        code: editingPlan.code,
        name: editingPlan.name,
        priceMonthly: price,
        tagline: planTaglineInput.trim().slice(0, 140),
        benefits,
        highlighted: editingPlan.highlighted,
        isActive: true,
        order: editingPlan.order,
        updatedAt: serverTimestamp(),
      });
      setEditingPlan(null);
      showToast(`Plano "${editingPlan.name}" atualizado!`);
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `plans/${editingPlan.id}`);
    }
  };

  const handleRecordPayment = async (e: React.FormEvent) => {
    e.preventDefault();
    const targetListing = listings.find((l) => l.id === payListingId);
    const amountVal = Number(payAmount.replace(',', '.'));
    if (!targetListing || Number.isNaN(amountVal) || !payValidUntil) {
      showToast('Selecione a empresa, informe o valor e o próximo vencimento.', 'error');
      return;
    }

    const payId = `pay-${Date.now()}`;
    const batch = writeBatch(db);
    batch.set(doc(db, 'payments', payId), {
      listingId: targetListing.id,
      listingName: targetListing.name.slice(0, 120),
      planCode: payPlanCode,
      amount: amountVal,
      paymentMethod: payMethod,
      referenceMonth: payRefMonth.trim() || payPaidAt.slice(0, 7),
      paidAt: payPaidAt,
      validUntil: payValidUntil,
      notes: payNotes.trim().slice(0, 500),
      recordedBy: user.email || OWNER_ADMIN_EMAIL,
      createdAt: serverTimestamp(),
    });

    if (!targetListing.isDemo) {
      batch.update(doc(db, 'listings', targetListing.id), {
        planCode: payPlanCode,
        subscriptionStatus: 'active',
        subscriptionExpiresAt: payValidUntil,
        isActive: true,
        updatedAt: serverTimestamp(),
      });
    }

    try {
      await batch.commit();
      setPayNotes('');
      showToast(`Pagamento registrado e assinatura de "${targetListing.name}" ativada até ${formatDateBR(payValidUntil)}.`);
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, `payments/${payId}`);
    }
  };

  const handleAddAdmin = async (e: React.FormEvent) => {
    e.preventDefault();
    const uid = newAdminUid.trim();
    const email = newAdminEmail.trim();
    const name = newAdminName.trim();
    if (!uid || !email || !name) return;
    try {
      await setDoc(doc(db, 'admins', uid), {
        email,
        name,
        role: 'admin',
        createdAt: serverTimestamp(),
      });
      setNewAdminUid('');
      setNewAdminEmail('');
      setNewAdminName('');
      showToast('Administrador adicionado com sucesso.');
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, `admins/${uid}`);
    }
  };

  const filteredListings = listings.filter((l) => {
    if (listingTypeFilter !== 'all' && l.listingType !== listingTypeFilter) return false;
    if (listingSearch.trim()) {
      const q = listingSearch.toLowerCase();
      return (
        l.name.toLowerCase().includes(q) ||
        l.categoryName.toLowerCase().includes(q) ||
        l.cityName.toLowerCase().includes(q)
      );
    }
    return true;
  });

  const filteredRequests = requests.filter((r) =>
    requestFilter === 'all' ? true : r.status === requestFilter
  );

  const navItems: { key: AdminTab; label: string; icon: React.ReactNode; badge?: number }[] = [
    { key: 'overview', label: 'Indicadores', icon: <BarChart3 className="w-4 h-4" /> },
    {
      key: 'requests',
      label: 'Solicitações',
      icon: <Inbox className="w-4 h-4" />,
      badge: stats.pendingRequestsCount,
    },
    { key: 'listings', label: 'Empresas & Profissionais', icon: <Building2 className="w-4 h-4" /> },
    { key: 'categories', label: 'Categorias & Cidades', icon: <FolderKanban className="w-4 h-4" /> },
    { key: 'promotions', label: 'Promoções', icon: <Tag className="w-4 h-4" /> },
    { key: 'plans_payments', label: 'Planos & Pagamentos', icon: <CreditCard className="w-4 h-4" /> },
    { key: 'admins', label: 'Administradores', icon: <Users className="w-4 h-4" /> },
  ];

  return (
    <div className="min-h-screen bg-[#F7F9F8] flex flex-col lg:flex-row">
      {/* Sidebar Administrativa */}
      <aside className="w-full lg:w-64 bg-[#06281E] text-white shrink-0 flex flex-col">
        <div className="p-5 border-b border-white/10 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <span className="w-8 h-8 rounded-lg bg-[#EA580C] text-white flex items-center justify-center text-sm font-bold">
              GP
            </span>
            <div>
              <p className="text-sm font-bold font-display">Painel Admin</p>
              <p className="text-[11px] text-emerald-200/80 truncate max-w-[140px]">
                {user.email}
              </p>
            </div>
          </div>
          <Link
            to="/"
            title="Ver site público"
            className="p-2 rounded-lg hover:bg-white/10 text-emerald-100"
          >
            <ExternalLink className="w-4 h-4" />
          </Link>
        </div>

        <nav className="p-3 flex lg:flex-col gap-1 overflow-x-auto no-scrollbar flex-1">
          {navItems.map((item) => (
            <button
              key={item.key}
              type="button"
              onClick={() => setActiveTab(item.key)}
              className={`flex items-center justify-between gap-2.5 px-3.5 py-2.5 rounded-xl text-xs sm:text-sm font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                activeTab === item.key
                  ? 'bg-[#EA580C] text-white font-semibold'
                  : 'text-emerald-100/85 hover:bg-white/10'
              }`}
            >
              <span className="flex items-center gap-2.5">
                {item.icon}
                <span>{item.label}</span>
              </span>
              {item.badge !== undefined && item.badge > 0 && (
                <span className="px-2 py-0.5 rounded-md bg-white text-[#EA580C] text-[11px] font-bold tabular-nums">
                  {item.badge}
                </span>
              )}
            </button>
          ))}
        </nav>

        <div className="p-4 border-t border-white/10 hidden lg:block space-y-2">
          <Link
            to="/"
            className="w-full inline-flex items-center justify-center gap-2 px-3 py-2 rounded-xl bg-white/10 hover:bg-white/15 text-xs font-semibold"
          >
            <ExternalLink className="w-3.5 h-3.5" />
            Abrir vitrine pública
          </Link>
          <button
            type="button"
            onClick={signOutUser}
            className="w-full inline-flex items-center justify-center gap-2 px-3 py-2 rounded-xl text-xs font-semibold text-emerald-200 hover:bg-white/10 cursor-pointer"
          >
            <LogOut className="w-3.5 h-3.5" />
            Sair do painel
          </button>
        </div>
      </aside>

      {/* Área Principal */}
      <div className="flex-1 min-w-0 p-4 sm:p-6 lg:p-8 space-y-6">
        {toast && (
          <div
            className={`fixed bottom-5 right-5 z-50 px-4 py-3 rounded-xl shadow-lg border text-sm font-semibold flex items-center gap-2 ${
              toast.type === 'error'
                ? 'bg-red-50 border-red-200 text-red-900'
                : 'bg-[#0A3D2E] border-[#06281E] text-white'
            }`}
          >
            {toast.type === 'error' ? (
              <XCircle className="w-4 h-4 shrink-0" />
            ) : (
              <CheckCircle2 className="w-4 h-4 text-[#FB923C] shrink-0" />
            )}
            <span>{toast.text}</span>
          </div>
        )}

        {/* Header Contextual */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-slate-200">
          <div>
            <h1 className="text-xl sm:text-2xl font-extrabold text-[#111C18] font-display">
              {navItems.find((n) => n.key === activeTab)?.label}
            </h1>
            <p className="text-xs sm:text-sm text-slate-600">
              Controle centralizado do Guia Pesqueira · Pesqueira-PE e região
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setListingModalTarget(null)}
              className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-[#0A3D2E] text-white text-xs sm:text-sm font-bold hover:bg-[#06281E] cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>Novo cadastro</span>
            </button>
          </div>
        </div>

        {/* ABA 1: VISÃO GERAL / INDICADORES */}
        {activeTab === 'overview' && (
          <div className="space-y-6">
            {/* Cards de Ações Iniciais no Firestore */}
            {(!hasSeededCatalog || usingDemoListings) && (
              <div className="bg-white border border-slate-200 rounded-2xl p-5 flex flex-col md:flex-row md:items-center justify-between gap-4">
                <div className="flex items-start gap-3">
                  <Database className="w-5 h-5 text-[#EA580C] mt-0.5 shrink-0" />
                  <div>
                    <p className="text-sm font-bold text-[#111C18]">
                      Inicialização de dados no Firestore
                    </p>
                    <p className="text-xs text-slate-600 mt-0.5">
                      {!hasSeededCatalog
                        ? 'Salve as 15 categorias, 5 cidades e 3 planos padrão no seu banco Firestore.'
                        : 'Você ainda não possui empresas reais gravadas no Firestore. Você pode inserir os exemplos fictícios no banco ou cadastrar empresas reais.'}
                    </p>
                  </div>
                </div>
                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  {!hasSeededCatalog && (
                    <button
                      type="button"
                      onClick={async () => {
                        await seedBaseCatalog();
                        showToast('Categorias, cidades e planos salvos no Firestore!');
                      }}
                      className="px-4 py-2 rounded-xl bg-[#0A3D2E] text-white text-xs font-bold hover:bg-[#06281E] cursor-pointer"
                    >
                      Gravar catálogo base no Firestore
                    </button>
                  )}
                  {usingDemoListings ? (
                    <button
                      type="button"
                      onClick={async () => {
                        await seedDemoContent();
                        showToast('Exemplos fictícios gravados no Firestore para teste.');
                      }}
                      className="px-4 py-2 rounded-xl border border-slate-200 bg-white text-xs font-bold text-slate-700 hover:bg-slate-50 cursor-pointer"
                    >
                      Salvar dados fictícios no banco
                    </button>
                  ) : (
                    listings.some((l) => l.isDemo) && (
                      <button
                        type="button"
                        onClick={async () => {
                          await clearDemoContent();
                          showToast('Todos os registros fictícios foram removidos.');
                        }}
                        className="px-4 py-2 rounded-xl border border-red-200 bg-red-50 text-xs font-bold text-red-700 hover:bg-red-100 cursor-pointer"
                      >
                        Limpar dados fictícios
                      </button>
                    )
                  )}
                </div>
              </div>
            )}

            {/* KPIs */}
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
              <div className="bg-white border border-slate-200 rounded-2xl p-5">
                <p className="text-xs font-medium text-slate-500">Cadastros reais no banco</p>
                <p className="text-2xl sm:text-3xl font-extrabold text-[#111C18] mt-1 tabular-nums font-display">
                  {stats.totalListings}
                </p>
                <p className="text-xs text-[#0A3D2E] mt-1 font-medium tabular-nums">
                  {stats.activeListings} ativos no guia
                </p>
              </div>

              <div className="bg-white border border-slate-200 rounded-2xl p-5">
                <p className="text-xs font-medium text-slate-500">Solicitações pendentes</p>
                <p className="text-2xl sm:text-3xl font-extrabold text-[#EA580C] mt-1 tabular-nums font-display">
                  {stats.pendingRequestsCount}
                </p>
                <button
                  type="button"
                  onClick={() => setActiveTab('requests')}
                  className="text-xs text-slate-600 hover:text-[#0A3D2E] mt-1 underline cursor-pointer"
                >
                  Revisar fila de aprovação
                </button>
              </div>

              <div className="bg-white border border-slate-200 rounded-2xl p-5">
                <p className="text-xs font-medium text-slate-500">Cliques no WhatsApp</p>
                <p className="text-2xl sm:text-3xl font-extrabold text-[#0A3D2E] mt-1 tabular-nums font-display">
                  {stats.totalWhatsappClicks}
                </p>
                <p className="text-xs text-slate-500 mt-1 tabular-nums">
                  {stats.totalViews} visualizações de perfil
                </p>
              </div>

              <div className="bg-white border border-slate-200 rounded-2xl p-5">
                <p className="text-xs font-medium text-slate-500">Receita registrada</p>
                <p className="text-2xl sm:text-3xl font-extrabold text-[#111C18] mt-1 tabular-nums font-display">
                  {formatCurrencyBRL(stats.totalPaymentsRevenue)}
                </p>
                <p className="text-xs text-slate-500 mt-1 tabular-nums">
                  {stats.activeSubscriptions} assinaturas pagas ativas
                </p>
              </div>
            </div>

            {/* Indicadores Visuais: Mais acessadas & Cliques no WhatsApp */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              <div className="bg-white border border-slate-200 rounded-2xl p-6">
                <h2 className="text-base font-bold text-[#111C18] font-display mb-4">
                  Empresas mais acessadas
                </h2>
                {stats.topViewed.length === 0 ? (
                  <p className="text-sm text-slate-500">
                    Os acessos serão exibidos assim que houver cadastros publicados no Firestore.
                  </p>
                ) : (
                  <div className="space-y-3.5">
                    {stats.topViewed.map((item) => {
                      const maxViews = Math.max(1, stats.topViewed[0]?.viewsCount || 1);
                      const pct = Math.round(((item.viewsCount || 0) / maxViews) * 100);
                      return (
                        <div key={item.id} className="space-y-1">
                          <div className="flex items-center justify-between text-xs sm:text-sm">
                            <span className="font-semibold text-[#111C18] truncate pr-3">
                              {item.name}
                            </span>
                            <span className="font-mono font-semibold text-[#0A3D2E] tabular-nums shrink-0">
                              {item.viewsCount || 0} visitas
                            </span>
                          </div>
                          <div className="h-2 bg-slate-100 rounded-full overflow-hidden">
                            <div
                              className="h-full bg-[#0A3D2E] rounded-full"
                              style={{ width: `${pct}%` }}
                            />
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>

              <div className="bg-white border border-slate-200 rounded-2xl p-6">
                <h2 className="text-base font-bold text-[#111C18] font-display mb-4">
                  Cliques no botão WhatsApp
                </h2>
                {stats.topWhatsapp.length === 0 ? (
                  <p className="text-sm text-slate-500">
                    Os cliques no WhatsApp aparecerão conforme os usuários entrarem em contato.
                  </p>
                ) : (
                  <div className="space-y-3.5">
                    {stats.topWhatsapp.map((item) => {
                      const maxClicks = Math.max(1, stats.topWhatsapp[0]?.whatsappClicks || 1);
                      const pct = Math.round(((item.whatsappClicks || 0) / maxClicks) * 100);
                      return (
                        <div key={item.id} className="space-y-1">
                          <div className="flex items-center justify-between text-xs sm:text-sm">
                            <span className="font-semibold text-[#111C18] truncate pr-3">
                              {item.name}
                            </span>
                            <span className="font-mono font-semibold text-[#EA580C] tabular-nums shrink-0">
                              {item.whatsappClicks || 0} cliques
                            </span>
                          </div>
                          <div className="h-2 bg-slate-100 rounded-full overflow-hidden">
                            <div
                              className="h-full bg-[#EA580C] rounded-full"
                              style={{ width: `${pct}%` }}
                            />
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>
          </div>
        )}

        {/* ABA 2: SOLICITAÇÕES PENDENTES */}
        {activeTab === 'requests' && (
          <div className="space-y-4">
            {requestsError && (
              <div className="p-4 rounded-xl bg-red-50 border border-red-200 text-xs sm:text-sm text-red-800 flex items-start gap-2">
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                <span>{requestsError}</span>
              </div>
            )}

            <div className="flex flex-wrap items-center gap-2">
              {[
                {
                  key: 'pending',
                  label: `Pendentes (${requests.filter((r) => r.status === 'pending').length})`,
                },
                {
                  key: 'approved',
                  label: `Aprovadas (${requests.filter((r) => r.status === 'approved').length})`,
                },
                {
                  key: 'rejected',
                  label: `Recusadas (${requests.filter((r) => r.status === 'rejected').length})`,
                },
                { key: 'all', label: `Todas (${requests.length})` },
              ].map((t) => (
                <button
                  key={t.key}
                  type="button"
                  onClick={() =>
                    setRequestFilter(t.key as 'pending' | 'approved' | 'rejected' | 'all')
                  }
                  className={`px-3.5 py-2 rounded-xl text-xs font-semibold border cursor-pointer ${
                    requestFilter === t.key
                      ? 'bg-[#0A3D2E] text-white border-[#0A3D2E]'
                      : 'bg-white text-slate-700 border-slate-200'
                  }`}
                >
                  {t.label}
                </button>
              ))}
            </div>

            {filteredRequests.length === 0 ? (
              <div className="bg-white border border-slate-200 rounded-2xl p-10 text-center text-sm text-slate-600">
                Nenhuma solicitação neste filtro no momento.
              </div>
            ) : (
              <div className="space-y-4">
                {filteredRequests.map((req) => {
                  const createdMs = getTimestampMillis(req.createdAt);
                  const createdLabel = createdMs
                    ? new Date(createdMs).toLocaleString('pt-BR', {
                        dateStyle: 'short',
                        timeStyle: 'short',
                      })
                    : '';
                  const statusLabel =
                    req.status === 'pending'
                      ? 'Pendente'
                      : req.status === 'approved'
                        ? 'Aprovada'
                        : 'Recusada';
                  const hasDrivePhoto = (req.photoUrls || []).some((u) => isGoogleDriveImageUrl(u));

                  return (
                    <div
                      key={req.id}
                      className="bg-white border border-slate-200 rounded-2xl p-5 space-y-4"
                    >
                      <div className="flex flex-col md:flex-row md:items-start justify-between gap-4">
                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 mb-1">
                            <span className="font-semibold text-[#0A3D2E]">{req.categoryName}</span>
                            <span>·</span>
                            <span>{req.listingType === 'professional' ? 'Profissional' : 'Empresa'}</span>
                            <span>·</span>
                            <span>{req.cityName}</span>
                            <span>·</span>
                            <span className="font-semibold text-[#EA580C]">
                              Status: {statusLabel}
                            </span>
                            {createdLabel && (
                              <>
                                <span>·</span>
                                <span className="tabular-nums">Enviado em {createdLabel}</span>
                              </>
                            )}
                          </div>
                          <h3 className="text-lg font-bold text-[#111C18] font-display">
                            {req.businessName}
                          </h3>
                          <p className="text-xs text-slate-600 mt-1">
                            Responsável: <strong>{req.ownerName}</strong> · WhatsApp:{' '}
                            <strong>{req.whatsapp}</strong>
                            {req.phone && req.phone !== req.whatsapp && (
                              <>
                                {' '}
                                · Tel: <strong>{req.phone}</strong>
                              </>
                            )}{' '}
                            · Plano solicitado: <strong>{req.desiredPlan}</strong>
                          </p>
                          {(req.address || req.instagram || req.openingHours) && (
                            <div className="text-xs text-slate-500 mt-1 space-y-0.5">
                              {req.address && <p>Endereço: {req.address}</p>}
                              {req.instagram && <p>Instagram: {req.instagram}</p>}
                              {req.openingHours && <p>Horários: {req.openingHours}</p>}
                            </div>
                          )}
                          {req.description && (
                            <p className="text-sm text-slate-700 mt-2">{req.description}</p>
                          )}
                          {hasDrivePhoto && (
                            <p className="mt-2 text-[11px] text-amber-800 bg-amber-50 border border-amber-200 rounded-lg px-2.5 py-1.5 inline-block">
                              Esta solicitação usa link do Google Drive — confirme se a imagem abre
                              em modo anônimo antes de aprovar.
                            </p>
                          )}
                        </div>

                        {req.photoUrls && req.photoUrls.length > 0 && (
                          <div className="flex items-center gap-2 shrink-0">
                            {req.photoUrls.slice(0, 3).map((url, idx) => {
                              const thumbKey = `${req.id}-${idx}`;
                              const failed = Boolean(failedRequestPhotos[thumbKey]);
                              return failed ? (
                                <div
                                  key={idx}
                                  title="Não foi possível carregar esta imagem"
                                  className="w-16 h-16 rounded-xl border border-amber-200 bg-amber-50 flex flex-col items-center justify-center text-amber-800 p-1"
                                >
                                  <ImageOff className="w-4 h-4" />
                                  <span className="text-[9px] font-semibold mt-0.5">Erro</span>
                                </div>
                              ) : (
                                <img
                                  key={idx}
                                  src={url}
                                  alt={`Foto ${idx + 1} de ${req.businessName}`}
                                  referrerPolicy="no-referrer"
                                  onError={() =>
                                    setFailedRequestPhotos((prev) => ({
                                      ...prev,
                                      [thumbKey]: true,
                                    }))
                                  }
                                  className="w-16 h-16 rounded-xl object-cover border border-slate-200 bg-slate-50"
                                />
                              );
                            })}
                          </div>
                        )}
                      </div>

                    {req.status === 'pending' && (
                      <div className="pt-4 border-t border-slate-100 flex flex-wrap items-center justify-between gap-4">
                        <div className="flex flex-wrap items-center gap-4 text-xs">
                          <label className="flex items-center gap-2">
                            <span className="font-semibold text-slate-700">Plano na aprovação:</span>
                            <select
                              value={approvalPlanMap[req.id] || req.desiredPlan}
                              onChange={(e) =>
                                setApprovalPlanMap((m) => ({
                                  ...m,
                                  [req.id]: e.target.value as PlanCode,
                                }))
                              }
                              className="px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white"
                            >
                              <option value="free">Gratuito</option>
                              <option value="essential">Essencial</option>
                              <option value="premium">Premium</option>
                            </select>
                          </label>

                          <label className="inline-flex items-center gap-2 cursor-pointer">
                            <input
                              type="checkbox"
                              checked={
                                approvalFeaturedMap[req.id] ?? req.desiredPlan === 'premium'
                              }
                              onChange={(e) =>
                                setApprovalFeaturedMap((m) => ({
                                  ...m,
                                  [req.id]: e.target.checked,
                                }))
                              }
                            />
                            <span className="font-medium">Destacar na inicial</span>
                          </label>
                        </div>

                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => handleRejectRequest(req)}
                            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl border border-red-200 text-red-700 text-xs font-bold hover:bg-red-50 cursor-pointer"
                          >
                            <X className="w-4 h-4" />
                            Rejeitar
                          </button>
                          <button
                            type="button"
                            onClick={() => handleApproveRequest(req)}
                            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#0A3D2E] text-white text-xs font-bold hover:bg-[#06281E] cursor-pointer"
                          >
                            <Check className="w-4 h-4" />
                            Aprovar e publicar
                          </button>
                        </div>
                      </div>
                    )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {/* ABA 3: EMPRESAS & PROFISSIONAIS */}
        {activeTab === 'listings' && (
          <div className="space-y-4">
            <div className="bg-white border border-slate-200 rounded-2xl p-4 flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
              <input
                type="text"
                value={listingSearch}
                onChange={(e) => setListingSearch(e.target.value)}
                placeholder="Buscar empresa, profissional ou categoria..."
                className="flex-1 px-3.5 py-2 rounded-xl border border-slate-200 text-sm"
              />
              <div className="flex items-center gap-2">
                <select
                  value={listingTypeFilter}
                  onChange={(e) =>
                    setListingTypeFilter(e.target.value as 'all' | 'business' | 'professional')
                  }
                  className="px-3 py-2 rounded-xl border border-slate-200 text-sm bg-white"
                >
                  <option value="all">Todos os tipos</option>
                  <option value="business">Apenas Empresas</option>
                  <option value="professional">Apenas Profissionais</option>
                </select>
                <button
                  type="button"
                  onClick={() => setListingModalTarget(null)}
                  className="px-4 py-2 rounded-xl bg-[#EA580C] text-white text-xs font-bold hover:bg-[#C2410C] whitespace-nowrap cursor-pointer"
                >
                  + Cadastrar
                </button>
              </div>
            </div>

            {usingDemoListings && (
              <div className="p-4 rounded-xl bg-orange-50 border border-orange-200 text-xs text-[#9A3412]">
                Os registros abaixo são apenas a pré-visualização fictícia em memória. Clique em
                "+ Cadastrar" para criar sua primeira empresa real no Firestore.
              </div>
            )}

            <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-sm">
                  <thead>
                    <tr className="border-b border-slate-200 bg-slate-50 text-xs text-slate-600">
                      <th className="py-3 px-4 font-semibold">Nome</th>
                      <th className="py-3 px-4 font-semibold">Categoria / Cidade</th>
                      <th className="py-3 px-4 font-semibold">Plano / Status</th>
                      <th className="py-3 px-4 font-semibold text-right">Métricas</th>
                      <th className="py-3 px-4 font-semibold text-right">Ações</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {filteredListings.map((item) => (
                      <tr key={item.id} className="hover:bg-slate-50/70">
                        <td className="py-3 px-4">
                          <div className="font-bold text-[#111C18]">{item.name}</div>
                          <div className="text-xs text-slate-500">
                            {item.listingType === 'professional' ? 'Profissional' : 'Empresa'}
                            {item.isFeatured && ' · Em destaque'}
                            {item.isDemo && ' · Exemplo fictício'}
                          </div>
                        </td>
                        <td className="py-3 px-4 text-xs text-slate-600">
                          <div>{item.categoryName}</div>
                          <div className="text-slate-400">{item.cityName}</div>
                        </td>
                        <td className="py-3 px-4 text-xs">
                          <div className="font-semibold text-[#0A3D2E] uppercase">
                            {item.planCode}
                          </div>
                          <div className="text-slate-500">
                            {item.isActive ? 'Publicado' : 'Suspenso'} · {item.subscriptionStatus}
                          </div>
                        </td>
                        <td className="py-3 px-4 text-right text-xs tabular-nums">
                          <div>{item.viewsCount || 0} visitas</div>
                          <div className="text-[#EA580C] font-semibold">
                            {item.whatsappClicks || 0} WhatsApp
                          </div>
                        </td>
                        <td className="py-3 px-4 text-right">
                          {usingDemoListings ? (
                            <span className="text-xs text-slate-400">Preview</span>
                          ) : (
                            <div className="inline-flex items-center gap-1.5">
                              <button
                                type="button"
                                title="Alternar destaque"
                                onClick={() =>
                                  handleToggleListingField(item, 'isFeatured', !item.isFeatured)
                                }
                                className={`p-2 rounded-lg border cursor-pointer ${
                                  item.isFeatured
                                    ? 'bg-orange-50 border-orange-200 text-[#EA580C]'
                                    : 'border-slate-200 text-slate-400 hover:text-slate-700'
                                }`}
                              >
                                <Award className="w-4 h-4" />
                              </button>
                              <button
                                type="button"
                                title={item.isActive ? 'Suspender exibição' : 'Ativar exibição'}
                                onClick={() =>
                                  handleToggleListingField(item, 'isActive', !item.isActive)
                                }
                                className="p-2 rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-50 cursor-pointer"
                              >
                                {item.isActive ? (
                                  <PauseCircle className="w-4 h-4" />
                                ) : (
                                  <PlayCircle className="w-4 h-4 text-[#0A3D2E]" />
                                )}
                              </button>
                              <button
                                type="button"
                                title="Editar"
                                onClick={() => setListingModalTarget(item)}
                                className="p-2 rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-50 cursor-pointer"
                              >
                                <Edit3 className="w-4 h-4" />
                              </button>
                              {confirmDeleteId === item.id ? (
                                <button
                                  type="button"
                                  onClick={() => handleDeleteListing(item.id)}
                                  className="px-2.5 py-1.5 rounded-lg bg-red-600 text-white text-xs font-bold cursor-pointer"
                                >
                                  Confirmar
                                </button>
                              ) : (
                                <button
                                  type="button"
                                  title="Excluir"
                                  onClick={() => setConfirmDeleteId(item.id)}
                                  className="p-2 rounded-lg border border-slate-200 text-red-600 hover:bg-red-50 cursor-pointer"
                                >
                                  <Trash2 className="w-4 h-4" />
                                </button>
                              )}
                            </div>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}

        {/* ABA 4: CATEGORIAS E CIDADES */}
        {activeTab === 'categories' && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <div className="lg:col-span-7 space-y-4">
              <form
                onSubmit={handleSaveCategory}
                className="bg-white border border-slate-200 rounded-2xl p-5 space-y-4"
              >
                <h2 className="text-base font-bold text-[#111C18] font-display">
                  {catEditId ? 'Editar categoria' : 'Nova categoria'}
                </h2>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <input
                    type="text"
                    required
                    value={catName}
                    onChange={(e) => setCatName(e.target.value)}
                    placeholder="Nome da categoria"
                    className="sm:col-span-2 px-3 py-2 rounded-xl border border-slate-200 text-sm"
                  />
                  <select
                    value={catIcon}
                    onChange={(e) => setCatIcon(e.target.value)}
                    className="px-3 py-2 rounded-xl border border-slate-200 text-sm bg-white"
                  >
                    {AVAILABLE_ICON_OPTIONS.map((opt) => (
                      <option key={opt.value} value={opt.value}>
                        {opt.label}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
                  <input
                    type="text"
                    value={catDesc}
                    onChange={(e) => setCatDesc(e.target.value)}
                    placeholder="Descrição curta"
                    className="sm:col-span-3 px-3 py-2 rounded-xl border border-slate-200 text-sm"
                  />
                  <input
                    type="number"
                    value={catOrder}
                    onChange={(e) => setCatOrder(Number(e.target.value))}
                    placeholder="Ordem"
                    className="px-3 py-2 rounded-xl border border-slate-200 text-sm"
                  />
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="submit"
                    className="px-5 py-2 rounded-xl bg-[#0A3D2E] text-white text-xs font-bold cursor-pointer"
                  >
                    {catEditId ? 'Salvar categoria' : 'Adicionar categoria'}
                  </button>
                  {catEditId && (
                    <button
                      type="button"
                      onClick={() => {
                        setCatEditId(null);
                        setCatName('');
                        setCatDesc('');
                      }}
                      className="px-4 py-2 rounded-xl border border-slate-200 text-xs font-semibold cursor-pointer"
                    >
                      Cancelar
                    </button>
                  )}
                </div>
              </form>

              <div className="bg-white border border-slate-200 rounded-2xl divide-y divide-slate-100">
                {categories.map((cat) => (
                  <div
                    key={cat.id}
                    className="p-3.5 flex items-center justify-between gap-3 text-sm"
                  >
                    <div className="flex items-center gap-3">
                      <div className="w-9 h-9 rounded-lg bg-[#0A3D2E]/8 text-[#0A3D2E] flex items-center justify-center">
                        <CategoryIcon name={cat.icon} className="w-4 h-4" />
                      </div>
                      <div>
                        <p className="font-semibold text-[#111C18]">{cat.name}</p>
                        <p className="text-xs text-slate-500">
                          Ordem {cat.order} · {cat.isActive ? 'Ativa' : 'Oculta'}
                        </p>
                      </div>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => {
                          setCatEditId(cat.id);
                          setCatName(cat.name);
                          setCatIcon(cat.icon);
                          setCatDesc(cat.description);
                          setCatOrder(cat.order);
                        }}
                        className="p-2 rounded-lg border border-slate-200 hover:bg-slate-50 cursor-pointer"
                      >
                        <Edit3 className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleToggleCategory(cat)}
                        className="px-2.5 py-1.5 rounded-lg border border-slate-200 text-xs font-semibold cursor-pointer"
                      >
                        {cat.isActive ? 'Ocultar' : 'Ativar'}
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Cidades e Expansão */}
            <div className="lg:col-span-5 space-y-4">
              <form
                onSubmit={handleCreateCity}
                className="bg-white border border-slate-200 rounded-2xl p-5 space-y-3"
              >
                <h2 className="text-base font-bold text-[#111C18] font-display">
                  Cidades e Expansão Regional
                </h2>
                <div className="grid grid-cols-3 gap-2">
                  <input
                    type="text"
                    required
                    value={cityName}
                    onChange={(e) => setCityName(e.target.value)}
                    placeholder="Nome da cidade"
                    className="col-span-2 px-3 py-2 rounded-xl border border-slate-200 text-sm"
                  />
                  <input
                    type="text"
                    required
                    maxLength={2}
                    value={cityState}
                    onChange={(e) => setCityState(e.target.value.toUpperCase())}
                    placeholder="PE"
                    className="px-3 py-2 rounded-xl border border-slate-200 text-sm uppercase"
                  />
                </div>
                <div className="flex items-center gap-2">
                  <select
                    value={cityStatus}
                    onChange={(e) => setCityStatus(e.target.value as CityStatus)}
                    className="flex-1 px-3 py-2 rounded-xl border border-slate-200 text-sm bg-white"
                  >
                    <option value="active">Ativa no guia</option>
                    <option value="coming_soon">Expansão programada</option>
                  </select>
                  <button
                    type="submit"
                    className="px-4 py-2 rounded-xl bg-[#0A3D2E] text-white text-xs font-bold cursor-pointer"
                  >
                    Adicionar
                  </button>
                </div>
              </form>

              <div className="bg-white border border-slate-200 rounded-2xl divide-y divide-slate-100">
                {cities.map((c) => (
                  <div key={c.id} className="p-3.5 flex items-center justify-between gap-2 text-sm">
                    <div className="flex items-center gap-2.5">
                      <MapPin className="w-4 h-4 text-[#EA580C]" />
                      <div>
                        <p className="font-semibold text-[#111C18]">
                          {c.name}-{c.state}
                        </p>
                        <p className="text-xs text-slate-500">
                          {c.isPrimary ? 'Cidade sede · ' : ''}
                          {c.status === 'active'
                            ? 'Ativa'
                            : c.status === 'coming_soon'
                              ? 'Expansão futura'
                              : 'Inativa'}
                        </p>
                      </div>
                    </div>
                    <select
                      value={c.status}
                      onChange={(e) => handleUpdateCityStatus(c, e.target.value as CityStatus)}
                      className="px-2.5 py-1.5 rounded-lg border border-slate-200 text-xs bg-white"
                    >
                      <option value="active">Ativa</option>
                      <option value="coming_soon">Em expansão</option>
                      <option value="inactive">Inativa</option>
                    </select>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* ABA 5: PROMOÇÕES */}
        {activeTab === 'promotions' && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <form
              onSubmit={handleCreatePromotion}
              className="lg:col-span-5 bg-white border border-slate-200 rounded-2xl p-5 space-y-4 h-fit"
            >
              <h2 className="text-base font-bold text-[#111C18] font-display">
                Publicar nova promoção (exclusivo Admin)
              </h2>
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Empresa responsável *
                </label>
                <select
                  required
                  value={promoListingId}
                  onChange={(e) => setPromoListingId(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm bg-white"
                >
                  <option value="">Selecione uma empresa...</option>
                  {listings.map((l) => (
                    <option key={l.id} value={l.id}>
                      {l.name} ({l.planCode})
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Título da oferta *
                </label>
                <input
                  type="text"
                  required
                  value={promoTitle}
                  onChange={(e) => setPromoTitle(e.target.value)}
                  placeholder="Ex: 20% de desconto na revisão completa"
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    Selo de desconto
                  </label>
                  <input
                    type="text"
                    value={promoDiscount}
                    onChange={(e) => setPromoDiscount(e.target.value)}
                    placeholder="Ex: 20% OFF"
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Validade *</label>
                  <input
                    type="date"
                    required
                    value={promoValidUntil}
                    onChange={(e) => setPromoValidUntil(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Descrição</label>
                <textarea
                  rows={3}
                  value={promoDesc}
                  onChange={(e) => setPromoDesc(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  URL da imagem da promoção
                </label>
                <input
                  type="text"
                  inputMode="url"
                  maxLength={FIELD_LIMITS.IMAGE_URL_MAX}
                  value={promoImageUrl}
                  onChange={(e) => handlePromoImageUrlChange(e.target.value)}
                  placeholder="https://i.ibb.co/... ou link do Google Drive"
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs"
                />
                {promoImageUrl.trim() && !promoImageCheck.valid && (
                  <div className="mt-2 p-2.5 rounded-xl bg-red-50 border border-red-200 text-[11px] text-red-800 flex items-start gap-1.5 leading-relaxed">
                    <AlertCircle className="w-3.5 h-3.5 shrink-0 mt-0.5" />
                    <span>{promoImageCheck.error}</span>
                  </div>
                )}
                {promoImageUrl.trim() && promoImageCheck.valid && promoImageCheck.notice && (
                  <p className="mt-1.5 text-[11px] text-emerald-700 leading-snug">
                    {promoImageCheck.notice}
                  </p>
                )}
                {promoImageUrl.trim() && promoImageCheck.valid && promoImageCheck.warning && (
                  <div className="mt-1.5 p-2 rounded-lg bg-amber-50 border border-amber-200 text-[11px] text-amber-900 leading-snug">
                    {promoImageCheck.warning}
                  </div>
                )}
                {promoImageUrl.trim() && promoImageCheck.valid && promoImageCheck.url && (
                  <div className="mt-2">
                    {!promoPreviewFailed ? (
                      <img
                        key={promoImageCheck.url}
                        src={promoImageCheck.url}
                        alt="Prévia da promoção"
                        referrerPolicy="no-referrer"
                        onLoad={() => setPromoPreviewFailed(false)}
                        onError={() => setPromoPreviewFailed(true)}
                        className="w-20 h-14 rounded-lg object-cover border border-slate-200 bg-slate-50"
                      />
                    ) : (
                      <div className="p-2 rounded-xl bg-amber-50 border border-amber-200 text-[11px] text-amber-900 flex items-center gap-2">
                        <ImageOff className="w-4 h-4 text-amber-700 shrink-0" />
                        <span>Não foi possível carregar esta imagem. Verifique se o link está público.</span>
                      </div>
                    )}
                  </div>
                )}
              </div>
              <button
                type="submit"
                className="w-full py-2.5 rounded-xl bg-[#EA580C] text-white text-sm font-bold hover:bg-[#C2410C] cursor-pointer"
              >
                Publicar promoção
              </button>
            </form>

            <div className="lg:col-span-7 space-y-3">
              {promotions.map((promo) => (
                <div
                  key={promo.id}
                  className="bg-white border border-slate-200 rounded-2xl p-4 flex items-center justify-between gap-4"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    {promo.imageUrl && !failedPromoListThumbs[promo.id] ? (
                      <img
                        src={promo.imageUrl}
                        alt={promo.title}
                        referrerPolicy="no-referrer"
                        onError={() =>
                          setFailedPromoListThumbs((prev) => ({ ...prev, [promo.id]: true }))
                        }
                        className="w-16 h-16 rounded-xl object-cover shrink-0 border border-slate-200 bg-slate-50"
                      />
                    ) : (
                      <div
                        title={
                          promo.imageUrl
                            ? 'Imagem indisponível ou bloqueada na origem'
                            : 'Promoção sem imagem'
                        }
                        className="w-16 h-16 rounded-xl shrink-0 border border-slate-200 bg-gradient-to-br from-orange-50 to-emerald-50 flex items-center justify-center"
                      >
                        {promo.imageUrl ? (
                          <ImageOff className="w-5 h-5 text-amber-700" />
                        ) : (
                          <Tag className="w-5 h-5 text-[#EA580C]" />
                        )}
                      </div>
                    )}
                    <div className="min-w-0">
                      <p className="text-xs font-bold text-[#EA580C]">
                        {promo.discountLabel} · Válido até {formatDateBR(promo.validUntil)}
                        {promo.isDemo && (
                          <span className="ml-2 text-[#C2410C] font-semibold">· Exemplo Fictício</span>
                        )}
                      </p>
                      <h3 className="text-sm font-bold text-[#111C18] truncate">{promo.title}</h3>
                      <p className="text-xs text-slate-500 truncate">{promo.listingName}</p>
                    </div>
                  </div>
                  {!usingDemoPromotions ? (
                    <button
                      type="button"
                      onClick={() => handleDeletePromotion(promo)}
                      title={`Excluir "${promo.title}"`}
                      aria-label={`Excluir promoção ${promo.title}`}
                      className="p-2 rounded-lg border border-slate-200 text-red-600 hover:bg-red-50 shrink-0 cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  ) : (
                    <span className="text-[11px] font-medium text-slate-400 shrink-0">
                      Prévia local
                    </span>
                  )}
                </div>
              ))}
            </div>
          </div>
        )}

        {/* ABA 6: PLANOS, PAGAMENTOS E ASSINATURAS */}
        {activeTab === 'plans_payments' && (
          <div className="space-y-6">
            {/* Editar Planos */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              {plans.map((plan) => (
                <div
                  key={plan.id}
                  className="bg-white border border-slate-200 rounded-2xl p-5 flex flex-col justify-between"
                >
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <h3 className="font-bold text-[#111C18]">{plan.name}</h3>
                      <span className="font-mono text-sm font-bold text-[#0A3D2E] tabular-nums">
                        {formatCurrencyBRL(plan.priceMonthly)}
                      </span>
                    </div>
                    <p className="text-xs text-slate-500 mt-1">{plan.tagline}</p>
                    <ul className="mt-3 space-y-1 text-xs text-slate-600">
                      {plan.benefits.map((b, i) => (
                        <li key={i}>· {b}</li>
                      ))}
                    </ul>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleStartEditPlan(plan)}
                    className="mt-4 w-full py-2 rounded-xl border border-slate-200 text-xs font-bold hover:bg-slate-50 cursor-pointer"
                  >
                    Editar preço e benefícios
                  </button>
                </div>
              ))}
            </div>

            {editingPlan && (
              <form
                onSubmit={handleSavePlan}
                className="bg-white border-2 border-[#0A3D2E] rounded-2xl p-5 space-y-4"
              >
                <div className="flex items-center justify-between">
                  <h3 className="text-base font-bold text-[#111C18]">
                    Editando: {editingPlan.name}
                  </h3>
                  <button
                    type="button"
                    onClick={() => setEditingPlan(null)}
                    className="text-xs font-semibold text-slate-500 cursor-pointer"
                  >
                    Fechar
                  </button>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">
                      Preço mensal (R$)
                    </label>
                    <input
                      type="text"
                      value={planPriceInput}
                      onChange={(e) => setPlanPriceInput(e.target.value)}
                      className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
                    />
                  </div>
                  <div className="sm:col-span-2">
                    <label className="block text-xs font-bold text-slate-700 mb-1">
                      Subtítulo do plano
                    </label>
                    <input
                      type="text"
                      value={planTaglineInput}
                      onChange={(e) => setPlanTaglineInput(e.target.value)}
                      className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
                    />
                  </div>
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    Benefícios (1 por linha)
                  </label>
                  <textarea
                    rows={4}
                    value={planBenefitsInput}
                    onChange={(e) => setPlanBenefitsInput(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
                  />
                </div>
                <button
                  type="submit"
                  className="px-5 py-2.5 rounded-xl bg-[#0A3D2E] text-white text-xs font-bold cursor-pointer"
                >
                  Salvar alterações no plano
                </button>
              </form>
            )}

            {/* Registrar Pagamento Manual e Controle de Vencimentos */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
              <form
                onSubmit={handleRecordPayment}
                className="lg:col-span-5 bg-white border border-slate-200 rounded-2xl p-5 space-y-3"
              >
                <h3 className="text-base font-bold text-[#111C18] font-display">
                  Registrar pagamento manual
                </h3>
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Empresa *</label>
                  <select
                    required
                    value={payListingId}
                    onChange={(e) => setPayListingId(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm bg-white"
                  >
                    <option value="">Selecione...</option>
                    {listings.map((l) => (
                      <option key={l.id} value={l.id}>
                        {l.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">Plano</label>
                    <select
                      value={payPlanCode}
                      onChange={(e) => {
                        const code = e.target.value as 'essential' | 'premium';
                        setPayPlanCode(code);
                        const found = plans.find((p) => p.code === code);
                        if (found) setPayAmount(String(found.priceMonthly));
                      }}
                      className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm bg-white"
                    >
                      <option value="essential">Essencial</option>
                      <option value="premium">Premium</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">
                      Valor (R$)
                    </label>
                    <input
                      type="text"
                      required
                      value={payAmount}
                      onChange={(e) => setPayAmount(e.target.value)}
                      className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
                    />
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">Forma</label>
                    <select
                      value={payMethod}
                      onChange={(e) => setPayMethod(e.target.value)}
                      className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm bg-white"
                    >
                      <option value="Pix">Pix</option>
                      <option value="Dinheiro">Dinheiro</option>
                      <option value="Transferência">Transferência</option>
                      <option value="Cartão presencial">Cartão presencial</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">
                      Mês referência
                    </label>
                    <input
                      type="text"
                      value={payRefMonth}
                      onChange={(e) => setPayRefMonth(e.target.value)}
                      placeholder="Ex: Dez/2026"
                      className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
                    />
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">
                      Data pagamento
                    </label>
                    <input
                      type="date"
                      required
                      value={payPaidAt}
                      onChange={(e) => setPayPaidAt(e.target.value)}
                      className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">
                      Próximo vencimento *
                    </label>
                    <input
                      type="date"
                      required
                      value={payValidUntil}
                      onChange={(e) => setPayValidUntil(e.target.value)}
                      className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
                    />
                  </div>
                </div>
                <input
                  type="text"
                  value={payNotes}
                  onChange={(e) => setPayNotes(e.target.value)}
                  placeholder="Observações internas (opcional)"
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
                />
                <button
                  type="submit"
                  className="w-full py-2.5 rounded-xl bg-[#0A3D2E] text-white text-sm font-bold hover:bg-[#06281E] cursor-pointer"
                >
                  Registrar pagamento e ativar plano
                </button>
              </form>

              <div className="lg:col-span-7 space-y-4">
                <div className="bg-white border border-slate-200 rounded-2xl p-5">
                  <h3 className="text-base font-bold text-[#111C18] font-display mb-3">
                    Controle de assinaturas e vencimentos
                  </h3>
                  <div className="divide-y divide-slate-100 max-h-72 overflow-y-auto">
                    {listings
                      .filter((l) => !l.isDemo)
                      .map((item) => (
                        <div
                          key={item.id}
                          className="py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs"
                        >
                          <div>
                            <p className="font-bold text-[#111C18]">{item.name}</p>
                            <p className="text-slate-500">
                              Plano: <strong>{item.planCode}</strong> · Vence:{' '}
                              {formatDateBR(item.subscriptionExpiresAt)}
                            </p>
                          </div>
                          <div className="flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => handleUpdateSubscriptionStatus(item, 'active', true)}
                              className="px-2.5 py-1 rounded-lg bg-emerald-50 text-[#0A3D2E] font-semibold cursor-pointer"
                            >
                              Ativar
                            </button>
                            <button
                              type="button"
                              onClick={() => handleUpdateSubscriptionStatus(item, 'overdue', true)}
                              className="px-2.5 py-1 rounded-lg bg-orange-50 text-[#C2410C] font-semibold cursor-pointer"
                            >
                              Vencida
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                handleUpdateSubscriptionStatus(item, 'suspended', false)
                              }
                              className="px-2.5 py-1 rounded-lg bg-red-50 text-red-700 font-semibold cursor-pointer"
                            >
                              Suspender
                            </button>
                          </div>
                        </div>
                      ))}
                    {listings.filter((l) => !l.isDemo).length === 0 && (
                      <p className="text-xs text-slate-500 py-4">
                        Nenhuma assinatura real cadastrada ainda.
                      </p>
                    )}
                  </div>
                </div>

                <div className="bg-white border border-slate-200 rounded-2xl p-5">
                  <h3 className="text-base font-bold text-[#111C18] font-display mb-3">
                    Histórico de pagamentos
                  </h3>
                  {payments.length === 0 ? (
                    <p className="text-xs text-slate-500">Nenhum pagamento registrado ainda.</p>
                  ) : (
                    <div className="divide-y divide-slate-100 text-xs">
                      {payments.map((p) => (
                        <div key={p.id} className="py-2.5 flex items-center justify-between gap-2">
                          <div>
                            <p className="font-bold text-[#111C18]">{p.listingName}</p>
                            <p className="text-slate-500">
                              {p.planCode} · {p.paymentMethod} · Ref: {p.referenceMonth} · Válido até{' '}
                              {formatDateBR(p.validUntil)}
                            </p>
                          </div>
                          <span className="font-mono font-bold text-[#0A3D2E] tabular-nums">
                            {formatCurrencyBRL(p.amount)}
                          </span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            </div>
          </div>
        )}

        {/* ABA 7: ADMINISTRADORES */}
        {activeTab === 'admins' && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <div className="lg:col-span-6 bg-white border border-slate-200 rounded-2xl p-5 space-y-4">
              <h2 className="text-base font-bold text-[#111C18] font-display">
                Administradores autorizados
              </h2>
              <p className="text-xs text-slate-600 leading-relaxed">
                O e-mail proprietário <strong>{OWNER_ADMIN_EMAIL}</strong> possui acesso permanente
                definido nas regras do Firestore. Novos administradores só podem ser autorizados
                manualmente por aqui — não existe cadastro público.
              </p>
              <div className="divide-y divide-slate-100">
                {admins.map((adm) => (
                  <div key={adm.id} className="py-3 flex items-center justify-between text-sm">
                    <div>
                      <p className="font-bold text-[#111C18]">{adm.name}</p>
                      <p className="text-xs text-slate-500">
                        {adm.email} · UID: <span className="font-mono">{adm.id}</span>
                      </p>
                    </div>
                    <span className="text-xs font-semibold text-[#0A3D2E]">{adm.role}</span>
                  </div>
                ))}
              </div>
            </div>

            <form
              onSubmit={handleAddAdmin}
              className="lg:col-span-6 bg-white border border-slate-200 rounded-2xl p-5 space-y-3 h-fit"
            >
              <h2 className="text-base font-bold text-[#111C18] font-display">
                Autorizar novo administrador
              </h2>
              <input
                type="text"
                required
                value={newAdminUid}
                onChange={(e) => setNewAdminUid(e.target.value)}
                placeholder="Firebase Auth UID do usuário"
                className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm font-mono"
              />
              <input
                type="email"
                required
                value={newAdminEmail}
                onChange={(e) => setNewAdminEmail(e.target.value)}
                placeholder="E-mail verificado da conta Google"
                className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
              />
              <input
                type="text"
                required
                value={newAdminName}
                onChange={(e) => setNewAdminName(e.target.value)}
                placeholder="Nome completo"
                className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
              />
              <button
                type="submit"
                className="px-5 py-2.5 rounded-xl bg-[#0A3D2E] text-white text-xs font-bold cursor-pointer"
              >
                Conceder acesso administrativo
              </button>
            </form>
          </div>
        )}
      </div>

      {listingModalTarget !== undefined && (
        <AdminListingModal
          listing={listingModalTarget}
          onClose={() => setListingModalTarget(undefined)}
          onSaved={(msg) => showToast(msg)}
        />
      )}
    </div>
  );
}
