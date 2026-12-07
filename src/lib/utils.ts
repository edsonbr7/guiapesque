export function slugify(text: string): string {
  return text
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

export function normalizeSearchText(text: string): string {
  return (text || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();
}

export function getTimestampMillis(ts: unknown): number {
  if (!ts) return 0;
  if (typeof ts === 'number') return Number.isFinite(ts) ? ts : 0;
  if (ts instanceof Date) {
    const ms = ts.getTime();
    return Number.isFinite(ms) ? ms : 0;
  }
  if (typeof ts === 'string') {
    const parsed = Date.parse(ts);
    return Number.isFinite(parsed) ? parsed : 0;
  }
  if (typeof ts === 'object' && ts !== null) {
    const maybeTs = ts as {
      toMillis?: () => number;
      seconds?: number;
      nanoseconds?: number;
    };
    if (typeof maybeTs.toMillis === 'function') {
      try {
        const ms = maybeTs.toMillis();
        return Number.isFinite(ms) ? ms : 0;
      } catch {
        // Fallback para leitura direta de seconds/nanoseconds
      }
    }
    if (typeof maybeTs.seconds === 'number' && Number.isFinite(maybeTs.seconds)) {
      const nanos =
        typeof maybeTs.nanoseconds === 'number' && Number.isFinite(maybeTs.nanoseconds)
          ? maybeTs.nanoseconds / 1e6
          : 0;
      return maybeTs.seconds * 1000 + nanos;
    }
  }
  return 0;
}

export function sanitizeId(text: string): string {
  const slug = slugify(text);
  return slug || `item-${Date.now()}`;
}

export function formatCurrencyBRL(value: number): string {
  return new Intl.NumberFormat('pt-BR', {
    style: 'currency',
    currency: 'BRL',
  }).format(value);
}

export function formatDateBR(isoDate: string): string {
  if (!isoDate) return '—';
  const parts = isoDate.split('-');
  if (parts.length === 3) {
    return `${parts[2]}/${parts[1]}/${parts[0]}`;
  }
  return isoDate;
}

export function formatWhatsappUrl(rawPhone: string, customMessage?: string): string {
  const digits = rawPhone.replace(/\D/g, '');
  if (!digits) return '#';
  const normalized = digits.startsWith('55') && digits.length >= 12 ? digits : `55${digits}`;
  const text = customMessage
    ? `?text=${encodeURIComponent(customMessage)}`
    : `?text=${encodeURIComponent('Olá! Encontrei seu contato no Guia Pesqueira.')}`;
  return `https://wa.me/${normalized}${text}`;
}

export function formatGoogleMapsUrl(address: string, cityName: string, mapsQuery?: string): string {
  const q = mapsQuery?.trim() || [address, cityName, 'PE', 'Brasil'].filter(Boolean).join(', ');
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(q)}`;
}

export function sanitizeInstagramHandle(input: string): string {
  const trimmed = input.trim();
  if (!trimmed) return '';
  if (trimmed.startsWith('http://') || trimmed.startsWith('https://')) {
    return trimmed;
  }
  const handle = trimmed.replace(/^@+/, '');
  return `https://instagram.com/${encodeURIComponent(handle)}`;
}

const IMAGE_URL_REGEX = /^(https?:\/\/|\/(src\/)?assets\/)[^\s]+$/i;

export interface ImageUrlValidationResult {
  valid: boolean;
  url: string;
  error?: string;
}

/**
 * Interface extensível para futura integração com provedor de armazenamento próprio
 * (ex.: Cloudflare R2, S3 ou Firebase Storage em plano compatível) sem alterar o schema do Firestore.
 */
export interface ExternalImageStorageAdapter {
  providerName: string;
  uploadAndGetUrl: (file: File, folder: 'listings' | 'promotions' | 'submissions') => Promise<string>;
}

export function isValidImageUrl(rawUrl: string, allowEmpty = false): boolean {
  const trimmed = (rawUrl || '').trim();
  if (!trimmed) return allowEmpty;
  if (trimmed.length > 2000 || trimmed.length < 8) return false;
  if (/^data:/i.test(trimmed)) return false;
  return IMAGE_URL_REGEX.test(trimmed);
}

export function normalizeAndValidateImageUrl(
  rawUrl: string,
  allowEmpty = false
): ImageUrlValidationResult {
  const trimmed = (rawUrl || '').trim();
  if (!trimmed) {
    return allowEmpty
      ? { valid: true, url: '' }
      : { valid: false, url: '', error: 'Informe uma URL de imagem válida.' };
  }
  if (/^data:/i.test(trimmed)) {
    return {
      valid: false,
      url: trimmed,
      error: 'Imagens em Base64 não são permitidas no banco. Utilize uma URL pública (https://...).',
    };
  }
  if (trimmed.length > 2000) {
    return {
      valid: false,
      url: trimmed,
      error: 'A URL da imagem deve ter no máximo 2.000 caracteres.',
    };
  }
  if (!IMAGE_URL_REGEX.test(trimmed)) {
    return {
      valid: false,
      url: trimmed,
      error: 'Informe uma URL válida iniciando com https:// (sem espaços).',
    };
  }
  return { valid: true, url: trimmed };
}

export function isMobileBrowser(): boolean {
  if (typeof navigator === 'undefined') return false;
  return /Android|webOS|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini/i.test(
    navigator.userAgent
  );
}

export function isEmbeddedIframe(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    return window.self !== window.top;
  } catch {
    return true;
  }
}
