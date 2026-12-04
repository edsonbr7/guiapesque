import { getDownloadURL, ref, uploadBytes } from 'firebase/storage';
import { storage } from './firebase';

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
  if (typeof ts === 'number') return ts;
  if (typeof ts === 'object' && ts !== null && 'toMillis' in ts) {
    const fn = (ts as { toMillis?: () => number }).toMillis;
    if (typeof fn === 'function') return fn();
  }
  if (typeof ts === 'object' && ts !== null && 'seconds' in ts) {
    const secs = (ts as { seconds?: number }).seconds;
    if (typeof secs === 'number') return secs * 1000;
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

async function compressImageToDataUrl(file: File, maxDim = 640, quality = 0.72): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Falha ao ler arquivo de imagem.'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('Arquivo não é uma imagem válida.'));
      img.onload = () => {
        const scale = Math.min(1, maxDim / Math.max(img.width, img.height));
        const canvas = document.createElement('canvas');
        canvas.width = Math.max(1, Math.round(img.width * scale));
        canvas.height = Math.max(1, Math.round(img.height * scale));
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          reject(new Error('Contexto gráfico indisponível.'));
          return;
        }
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        let dataUrl = canvas.toDataURL('image/jpeg', quality);
        if (dataUrl.length > 95000) {
          dataUrl = canvas.toDataURL('image/jpeg', 0.48);
        }
        if (dataUrl.length > 110000) {
          reject(new Error('Imagem muito grande após compressão. Utilize uma foto menor ou informe o link da imagem.'));
          return;
        }
        resolve(dataUrl);
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  });
}

export interface UploadImageResult {
  url: string;
  usedStorage: boolean;
  notice?: string;
}

export async function uploadImageAsset(
  file: File,
  folder: 'listings' | 'promotions' | 'submissions',
  entityId: string
): Promise<UploadImageResult> {
  if (!file.type.startsWith('image/')) {
    throw new Error('Selecione apenas arquivos de imagem (JPG, PNG ou WebP).');
  }
  if (file.size > 5 * 1024 * 1024) {
    throw new Error('A imagem deve ter no máximo 5 MB.');
  }

  const safeName = `${Date.now()}-${slugify(file.name.replace(/\.[^.]+$/, '')) || 'foto'}.jpg`;
  const storagePath = `${folder}/${entityId}/${safeName}`;

  try {
    const storageRef = ref(storage, storagePath);
    const snapshot = await uploadBytes(storageRef, file, {
      contentType: file.type,
    });
    const url = await getDownloadURL(snapshot.ref);
    return { url, usedStorage: true };
  } catch {
    // Fallback controlado caso o bucket do Firebase Storage ainda não tenha sido ativado no Console
    const dataUrl = await compressImageToDataUrl(file);
    return {
      url: dataUrl,
      usedStorage: false,
      notice:
        'Imagem otimizada localmente porque o Firebase Storage ainda não foi ativado ou liberado nas regras.',
    };
  }
}
