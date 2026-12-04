import React, { createContext, useContext, useEffect, useMemo, useRef, useState } from 'react';
import {
  User,
  getRedirectResult,
  onAuthStateChanged,
  signInWithPopup,
  signInWithRedirect,
  signOut,
} from 'firebase/auth';
import {
  collection,
  doc,
  getDoc,
  increment,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import {
  DEFAULT_CATEGORIES,
  DEFAULT_CITIES,
  DEFAULT_PLANS,
  DEMO_LISTINGS,
  DEMO_PROMOTIONS,
  OWNER_ADMIN_EMAIL,
} from '../constants/defaults';
import { auth, db, googleProvider, handleFirestoreError, OperationType } from '../lib/firebase';
import { isEmbeddedIframe, isMobileBrowser } from '../lib/utils';
import { Category, City, Listing, Plan, Promotion } from '../types';

interface GuiaContextValue {
  user: User | null;
  authReady: boolean;
  authLoading: boolean;
  authError: string | null;
  clearAuthError: () => void;
  isAdmin: boolean;
  adminChecking: boolean;
  signInWithGoogle: () => Promise<void>;
  signOutUser: () => Promise<void>;

  cities: City[];
  categories: Category[];
  plans: Plan[];
  listings: Listing[];
  promotions: Promotion[];

  loadingCatalog: boolean;
  usingDemoListings: boolean;
  usingDemoPromotions: boolean;
  hasSeededCatalog: boolean;

  selectedCityId: string;
  setSelectedCityId: (cityId: string) => void;

  trackListingView: (listingId: string) => Promise<void>;
  trackWhatsappClick: (listingId: string) => Promise<void>;

  seedBaseCatalog: () => Promise<void>;
  seedDemoContent: () => Promise<void>;
  clearDemoContent: () => Promise<void>;
}

const GuiaContext = createContext<GuiaContextValue | undefined>(undefined);

const VIEW_COOLDOWN_MS = 30 * 60 * 1000; // 30 minutos por empresa/dispositivo
const WHATSAPP_COOLDOWN_MS = 10 * 60 * 1000; // 10 minutos por clique em WhatsApp

function formatAuthErrorMessage(err: unknown): string {
  const code =
    typeof err === 'object' && err !== null && 'code' in err
      ? String((err as { code?: unknown }).code)
      : '';
  switch (code) {
    case 'auth/popup-closed-by-user':
      return 'Login cancelado antes da conclusão. Tente novamente quando desejar.';
    case 'auth/popup-blocked':
      return 'O navegador bloqueou a janela de login. Libere pop-ups ou tente novamente.';
    case 'auth/unauthorized-domain':
      return 'Este domínio precisa estar autorizado no Firebase Authentication para login via Google.';
    case 'auth/network-request-failed':
      return 'Falha de conexão ao autenticar com o Google. Verifique sua internet.';
    default:
      return err instanceof Error ? err.message : 'Não foi possível concluir o login com Google.';
  }
}

export function GuiaProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [authLoading, setAuthLoading] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const [isAdmin, setIsAdmin] = useState(false);
  const [adminChecking, setAdminChecking] = useState(true);

  const memoryMetricTimestampsRef = useRef<Record<string, number>>({});

  const [firestoreCities, setFirestoreCities] = useState<City[]>([]);
  const [firestoreCategories, setFirestoreCategories] = useState<Category[]>([]);
  const [firestorePlans, setFirestorePlans] = useState<Plan[]>([]);
  const [firestoreListings, setFirestoreListings] = useState<Listing[]>([]);
  const [firestorePromotions, setFirestorePromotions] = useState<Promotion[]>([]);

  const [loadingStates, setLoadingStates] = useState({
    cities: true,
    categories: true,
    plans: true,
    listings: true,
    promotions: true,
  });

  const [selectedCityId, setSelectedCityId] = useState<string>('pesqueira-pe');

  useEffect(() => {
    let mounted = true;
    getRedirectResult(auth).catch((err) => {
      if (mounted) {
        setAuthError(formatAuthErrorMessage(err));
      }
    });

    const unsubscribe = onAuthStateChanged(auth, async (firebaseUser) => {
      if (!mounted) return;
      setUser(firebaseUser);
      setAuthReady(true);

      if (!firebaseUser || !firebaseUser.emailVerified) {
        setIsAdmin(false);
        setAdminChecking(false);
        return;
      }

      setAdminChecking(true);
      try {
        if (firebaseUser.email === OWNER_ADMIN_EMAIL) {
          setIsAdmin(true);
          // Garante o primeiro cadastro seguro do proprietário na coleção /admins/{uid}
          const adminRef = doc(db, 'admins', firebaseUser.uid);
          const existingAdmin = await getDoc(adminRef);
          if (!existingAdmin.exists()) {
            await setDoc(adminRef, {
              email: firebaseUser.email,
              name: firebaseUser.displayName || 'Proprietário Guia Pesqueira',
              role: 'owner',
              createdAt: serverTimestamp(),
            });
          }
        } else {
          const adminRef = doc(db, 'admins', firebaseUser.uid);
          const snap = await getDoc(adminRef);
          setIsAdmin(snap.exists());
        }
      } catch {
        setIsAdmin(firebaseUser.email === OWNER_ADMIN_EMAIL && firebaseUser.emailVerified);
      } finally {
        if (mounted) {
          setAdminChecking(false);
        }
      }
    });

    return () => {
      mounted = false;
      unsubscribe();
    };
  }, []);

  // Assinaturas Firestore em tempo real (regras respeitadas: público filtra ativos, admin lê tudo)
  useEffect(() => {
    if (!authReady || adminChecking) return;

    const citiesQuery = isAdmin
      ? collection(db, 'cities')
      : query(collection(db, 'cities'), where('status', 'in', ['active', 'coming_soon']));

    const unsubCities = onSnapshot(
      citiesQuery,
      (snap) => {
        const items = snap.docs
          .map((d) => ({ id: d.id, ...(d.data() as Omit<City, 'id'>) }))
          .sort((a, b) => a.order - b.order);
        setFirestoreCities(items);
        setLoadingStates((s) => ({ ...s, cities: false }));
      },
      (error) => {
        setLoadingStates((s) => ({ ...s, cities: false }));
        handleFirestoreError(error, OperationType.LIST, 'cities');
      }
    );

    const categoriesQuery = isAdmin
      ? collection(db, 'categories')
      : query(collection(db, 'categories'), where('isActive', '==', true));

    const unsubCategories = onSnapshot(
      categoriesQuery,
      (snap) => {
        const items = snap.docs
          .map((d) => ({ id: d.id, ...(d.data() as Omit<Category, 'id'>) }))
          .sort((a, b) => a.order - b.order);
        setFirestoreCategories(items);
        setLoadingStates((s) => ({ ...s, categories: false }));
      },
      (error) => {
        setLoadingStates((s) => ({ ...s, categories: false }));
        handleFirestoreError(error, OperationType.LIST, 'categories');
      }
    );

    const plansQuery = isAdmin
      ? collection(db, 'plans')
      : query(collection(db, 'plans'), where('isActive', '==', true));

    const unsubPlans = onSnapshot(
      plansQuery,
      (snap) => {
        const items = snap.docs
          .map((d) => ({ id: d.id, ...(d.data() as Omit<Plan, 'id'>) }))
          .sort((a, b) => a.order - b.order);
        setFirestorePlans(items);
        setLoadingStates((s) => ({ ...s, plans: false }));
      },
      (error) => {
        setLoadingStates((s) => ({ ...s, plans: false }));
        handleFirestoreError(error, OperationType.LIST, 'plans');
      }
    );

    const listingsQuery = isAdmin
      ? collection(db, 'listings')
      : query(collection(db, 'listings'), where('isActive', '==', true));

    const unsubListings = onSnapshot(
      listingsQuery,
      (snap) => {
        const items = snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<Listing, 'id'>) }));
        setFirestoreListings(items);
        setLoadingStates((s) => ({ ...s, listings: false }));
      },
      (error) => {
        setLoadingStates((s) => ({ ...s, listings: false }));
        handleFirestoreError(error, OperationType.LIST, 'listings');
      }
    );

    const promotionsQuery = isAdmin
      ? collection(db, 'promotions')
      : query(collection(db, 'promotions'), where('isActive', '==', true));

    const unsubPromotions = onSnapshot(
      promotionsQuery,
      (snap) => {
        const items = snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<Promotion, 'id'>) }));
        setFirestorePromotions(items);
        setLoadingStates((s) => ({ ...s, promotions: false }));
      },
      (error) => {
        setLoadingStates((s) => ({ ...s, promotions: false }));
        handleFirestoreError(error, OperationType.LIST, 'promotions');
      }
    );

    return () => {
      unsubCities();
      unsubCategories();
      unsubPlans();
      unsubListings();
      unsubPromotions();
    };
  }, [authReady, adminChecking, isAdmin]);

  const clearAuthError = () => setAuthError(null);

  const signInWithGoogle = async () => {
    setAuthError(null);
    setAuthLoading(true);
    const inIframe = isEmbeddedIframe();
    const isMobile = isMobileBrowser();

    try {
      // Em navegadores móveis fora de iframe, utiliza signInWithRedirect conforme suporte mobile;
      // em desktop ou ambiente embarcado (iframe), prioriza signInWithPopup com fallback seguro.
      if (isMobile && !inIframe) {
        await signInWithRedirect(auth, googleProvider);
        return;
      }
      await signInWithPopup(auth, googleProvider);
    } catch (err) {
      const code =
        typeof err === 'object' && err !== null && 'code' in err
          ? String((err as { code?: unknown }).code)
          : '';
      if (
        (code === 'auth/popup-blocked' || code === 'auth/operation-not-supported-in-this-environment') &&
        !inIframe
      ) {
        try {
          await signInWithRedirect(auth, googleProvider);
          return;
        } catch (redirectErr) {
          setAuthError(formatAuthErrorMessage(redirectErr));
        }
      } else {
        setAuthError(formatAuthErrorMessage(err));
      }
    } finally {
      setAuthLoading(false);
    }
  };

  const signOutUser = async () => {
    setAuthError(null);
    await signOut(auth);
  };

  const cities = firestoreCities.length > 0 ? firestoreCities : DEFAULT_CITIES;
  const categories = firestoreCategories.length > 0 ? firestoreCategories : DEFAULT_CATEGORIES;
  const plans = firestorePlans.length > 0 ? firestorePlans : DEFAULT_PLANS;

  const usingDemoListings = !loadingStates.listings && firestoreListings.length === 0;
  const usingDemoPromotions = !loadingStates.promotions && firestorePromotions.length === 0;

  const listings = useMemo(() => {
    return usingDemoListings ? DEMO_LISTINGS : firestoreListings;
  }, [usingDemoListings, firestoreListings]);

  const promotions = useMemo(() => {
    return usingDemoPromotions ? DEMO_PROMOTIONS : firestorePromotions;
  }, [usingDemoPromotions, firestorePromotions]);

  const hasSeededCatalog =
    firestoreCities.length > 0 && firestoreCategories.length > 0 && firestorePlans.length > 0;

  const canRecordMetric = (storageKey: string, cooldownMs: number): boolean => {
    if (typeof navigator !== 'undefined' && navigator.webdriver) {
      return false;
    }
    const now = Date.now();
    const memLast = memoryMetricTimestampsRef.current[storageKey] || 0;
    if (now - memLast < cooldownMs) return false;

    try {
      const saved = Number(localStorage.getItem(storageKey) || '0');
      if (saved && now - saved < cooldownMs) {
        memoryMetricTimestampsRef.current[storageKey] = saved;
        return false;
      }
      localStorage.setItem(storageKey, String(now));
    } catch {
      // Fallback silencioso para memória se localStorage estiver bloqueado
    }
    memoryMetricTimestampsRef.current[storageKey] = now;
    return true;
  };

  const trackListingView = async (listingId: string) => {
    if (usingDemoListings || listingId.startsWith('demo-')) return;
    if (!canRecordMetric(`gp_view_ts_${listingId}`, VIEW_COOLDOWN_MS)) return;
    try {
      await updateDoc(doc(db, 'listings', listingId), {
        viewsCount: increment(1),
      });
    } catch (error) {
      console.warn('Não foi possível registrar visualização:', error);
    }
  };

  const trackWhatsappClick = async (listingId: string) => {
    if (usingDemoListings || listingId.startsWith('demo-')) return;
    if (!canRecordMetric(`gp_wa_ts_${listingId}`, WHATSAPP_COOLDOWN_MS)) return;
    try {
      await updateDoc(doc(db, 'listings', listingId), {
        whatsappClicks: increment(1),
      });
    } catch (error) {
      console.warn('Não foi possível registrar clique no WhatsApp:', error);
    }
  };

  const seedBaseCatalog = async () => {
    if (!isAdmin) throw new Error('Apenas o administrador pode inicializar o catálogo.');
    const batch = writeBatch(db);
    for (const city of DEFAULT_CITIES) {
      batch.set(doc(db, 'cities', city.id), {
        name: city.name,
        state: city.state,
        slug: city.slug,
        status: city.status,
        isPrimary: city.isPrimary,
        order: city.order,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
    for (const cat of DEFAULT_CATEGORIES) {
      batch.set(doc(db, 'categories', cat.id), {
        name: cat.name,
        slug: cat.slug,
        icon: cat.icon,
        description: cat.description,
        order: cat.order,
        isActive: cat.isActive,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
    for (const plan of DEFAULT_PLANS) {
      batch.set(doc(db, 'plans', plan.id), {
        code: plan.code,
        name: plan.name,
        priceMonthly: plan.priceMonthly,
        tagline: plan.tagline,
        benefits: plan.benefits,
        highlighted: plan.highlighted,
        isActive: plan.isActive,
        order: plan.order,
        updatedAt: serverTimestamp(),
      });
    }
    try {
      await batch.commit();
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, 'catalog-seed');
    }
  };

  const seedDemoContent = async () => {
    if (!isAdmin) throw new Error('Apenas o administrador pode inserir dados de demonstração.');
    const batch = writeBatch(db);
    for (const item of DEMO_LISTINGS) {
      const { id, ...rest } = item;
      batch.set(doc(db, 'listings', id), {
        ...rest,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
    for (const promo of DEMO_PROMOTIONS) {
      const { id, ...rest } = promo;
      batch.set(doc(db, 'promotions', id), {
        ...rest,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
    try {
      await batch.commit();
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, 'demo-seed');
    }
  };

  const clearDemoContent = async () => {
    if (!isAdmin) throw new Error('Apenas o administrador pode remover dados de demonstração.');
    const batch = writeBatch(db);
    for (const item of firestoreListings.filter((l) => l.isDemo)) {
      batch.delete(doc(db, 'listings', item.id));
    }
    for (const promo of firestorePromotions.filter((p) => p.isDemo)) {
      batch.delete(doc(db, 'promotions', promo.id));
    }
    try {
      await batch.commit();
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, 'demo-clear');
    }
  };

  const loadingCatalog =
    loadingStates.cities ||
    loadingStates.categories ||
    loadingStates.plans ||
    loadingStates.listings ||
    loadingStates.promotions;

  return (
    <GuiaContext.Provider
      value={{
        user,
        authReady,
        authLoading,
        authError,
        clearAuthError,
        isAdmin,
        adminChecking,
        signInWithGoogle,
        signOutUser,
        cities,
        categories,
        plans,
        listings,
        promotions,
        loadingCatalog,
        usingDemoListings,
        usingDemoPromotions,
        hasSeededCatalog,
        selectedCityId,
        setSelectedCityId,
        trackListingView,
        trackWhatsappClick,
        seedBaseCatalog,
        seedDemoContent,
        clearDemoContent,
      }}
    >
      {children}
    </GuiaContext.Provider>
  );
}

export function useGuia() {
  const ctx = useContext(GuiaContext);
  if (!ctx) {
    throw new Error('useGuia deve ser usado dentro de GuiaProvider');
  }
  return ctx;
}
