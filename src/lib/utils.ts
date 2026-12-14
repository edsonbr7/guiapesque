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
  notice?: string;
  warning?: string;
}

/**
 * Interface extensível para futura integração com provedor de armazenamento próprio
 * (ex.: Cloudflare R2, S3 ou Firebase Storage em plano compatível) sem alterar o schema do Firestore.
 */
export interface ExternalImageStorageAdapter {
  providerName: string;
  uploadAndGetUrl: (file: File, folder: 'listings' | 'promotions' | 'submissions') => Promise<string>;
}

export function sanitizePhoneInput(raw: string): string {
  return (raw || '')
    .replace(/[\u200B-\u200F\u202A-\u202E\uFEFF]/g, '')
    .replace(/\u00A0/g, ' ')
    .replace(/(\d)\.(?=\d)/g, '$1')
    .replace(/\s+/g, ' ')
    .trim();
}

export function isGoogleDriveImageUrl(url: string): boolean {
  if (!url) return false;
  try {
    const parsed = new URL(url);
    const host = parsed.hostname.toLowerCase();
    return (
      host === 'drive.google.com' ||
      host === 'docs.google.com' ||
      host === 'drive.usercontent.google.com' ||
      (host === 'lh3.googleusercontent.com' && parsed.pathname.startsWith('/d/'))
    );
  } catch {
    return false;
  }
}

function normalizeUrlSchemeAndTrim(raw: string): string {
  const cleaned = (raw || '')
    .replace(/[\u200B-\u200F\u202A-\u202E\uFEFF]/g, '')
    .trim()
    .replace(/^["']|["']$/g, '');
  if (!cleaned) return '';
  if (/^https?:\/\//i.test(cleaned)) {
    return cleaned.replace(/^https?:\/\//i, (match) => match.toLowerCase());
  }
  if (!cleaned.startsWith('/') && !/^data:/i.test(cleaned) && /^[a-z0-9.-]+\.[a-z]{2,}(\/|\?|$)/i.test(cleaned)) {
    return `https://${cleaned}`;
  }
  return cleaned;
}

function tryConvertKnownShareUrl(url: string): { converted: string; notice?: string } {
  // Google Drive: /file/d/<ID>/view, /open?id=<ID>, /uc?...id=<ID>
  try {
    const parsed = new URL(url);
    const host = parsed.hostname.toLowerCase();

    if (host === 'drive.google.com' || host === 'docs.google.com') {
      const fileMatch = parsed.pathname.match(/\/file\/d\/([a-zA-Z0-9_-]{10,})/);
      const idParam = parsed.searchParams.get('id');
      const driveId = fileMatch?.[1] || (idParam && /^[a-zA-Z0-9_-]{10,}$/.test(idParam) ? idParam : '');
      if (driveId) {
        return {
          converted: `https://lh3.googleusercontent.com/d/${driveId}`,
          notice:
            'Link do Google Drive convertido para carregamento direto.',
        };
      }
    }

    if (host === 'www.dropbox.com' || host === 'dropbox.com') {
      parsed.searchParams.delete('dl');
      parsed.searchParams.set('raw', '1');
      return {
        converted: parsed.toString(),
        notice: 'Link do Dropbox ajustado para carregamento direto da imagem.',
      };
    }
  } catch {
    // URL inválida será tratada pela validação abaixo
  }

  return { converted: url };
}

function detectUnsupportedOrExpiringHost(url: string): { error?: string; warning?: string } {
  try {
    const parsed = new URL(url);
    const host = parsed.hostname.toLowerCase();
    const path = parsed.pathname.toLowerCase();

    if (host === 'keep.google.com') {
      return {
        error:
          'Links do Google Keep são privados da sua conta Google e não abrem para os visitantes. Use o Google Drive ("Qualquer pessoa com o link"), ImgBB (imgbb.com) ou Postimages (postimages.org).',
      };
    }

    if (host === 'www.instagram.com' || host === 'instagram.com' || host === 'instagr.am') {
      return {
        error:
          'Links de postagem ou perfil do Instagram são páginas da web e o Instagram bloqueia a exibição direta da foto em outros sites. Salve a imagem no celular/PC e gere um link direto grátis no ImgBB (imgbb.com), Postimages ou Google Drive público.',
      };
    }

    if (host === 'photos.google.com' || host === 'photos.app.goo.gl') {
      return {
        error:
          'Links de página/álbum do Google Fotos não carregam diretamente como imagem. Envie a foto pelo Google Drive ("Qualquer pessoa com o link") ou ImgBB (imgbb.com).',
      };
    }

    if (
      (host === 'www.facebook.com' || host === 'facebook.com' || host === 'm.facebook.com' || host === 'fb.watch') &&
      !path.match(/\.(jpg|jpeg|png|webp|gif|avif)$/)
    ) {
      return {
        error:
          'Links de postagens do Facebook são páginas da web e não carregam como imagem. Use ImgBB (imgbb.com), Postimages ou Google Drive público.',
      };
    }

    if ((host === 'imgur.com' || host === 'www.imgur.com') && !path.match(/\.(jpg|jpeg|png|webp|gif)$/)) {
      return {
        error:
          'Esse link é da página do Imgur, não da imagem direta. Copie o "Direct Link" terminando em .jpg/.png (ex.: https://i.imgur.com/...jpg).',
      };
    }

    if (host.includes('cdninstagram.com') || host.includes('fbcdn.net')) {
      return {
        warning:
          'Atenção: links diretos do CDN do Instagram/Facebook possuem prazo de validade e costumam expirar em poucos dias. Para não sumir depois, prefira ImgBB (imgbb.com) ou Google Drive público.',
      };
    }

    if (isGoogleDriveImageUrl(url)) {
      return {
        warning:
          'Importante (Google Drive): se o arquivo estiver como "Restrito", a foto abrirá no seu navegador logado, mas NÃO abrirá na bio do Instagram nem para visitantes. No Google Drive, abra Compartilhar → Acesso geral → "Qualquer pessoa com o link" (Leitor) — ou prefira ImgBB / Postimages.',
      };
    }
  } catch {
    // URL relativa ou inválida tratada na validação regex
  }

  return {};
}

export function isValidImageUrl(rawUrl: string, allowEmpty = false): boolean {
  const result = normalizeAndValidateImageUrl(rawUrl, allowEmpty);
  return result.valid;
}

export function normalizeAndValidateImageUrl(
  rawUrl: string,
  allowEmpty = false
): ImageUrlValidationResult {
  const trimmed = normalizeUrlSchemeAndTrim(rawUrl);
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

  const { converted, notice } = tryConvertKnownShareUrl(trimmed);

  if (converted.length > 2000) {
    return {
      valid: false,
      url: converted,
      error: 'A URL da imagem deve ter no máximo 2.000 caracteres.',
    };
  }
  if (!IMAGE_URL_REGEX.test(converted)) {
    return {
      valid: false,
      url: converted,
      error: 'Informe uma URL válida iniciando com https:// (sem espaços).',
    };
  }

  const hostCheck = detectUnsupportedOrExpiringHost(converted);
  if (hostCheck.error) {
    return {
      valid: false,
      url: converted,
      error: hostCheck.error,
    };
  }

  return {
    valid: true,
    url: converted,
    notice,
    warning: hostCheck.warning,
  };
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
