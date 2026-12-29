import { supabase } from './supabase.js';

export const PRODUCT_IMAGES_BUCKET = 'product-images';
export const MAX_IMAGE_BYTES = 5 * 1024 * 1024; // 5 MB

const ALLOWED_TYPES = new Map([
  ['image/jpeg', 'jpg'],
  ['image/png', 'png'],
  ['image/webp', 'webp'],
]);

function makeFileId() {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `${Date.now()}-${Math.random().toString(16).slice(2, 10)}`;
}

export function validateProductImage(file) {
  if (!file) return null;
  if (!ALLOWED_TYPES.has(file.type)) {
    return 'Format foto harus JPG, PNG, atau WebP.';
  }
  if (file.size > MAX_IMAGE_BYTES) {
    return 'Ukuran foto maksimal 5 MB.';
  }
  return null;
}

export async function uploadProductImage(file) {
  const validationError = validateProductImage(file);
  if (validationError) {
    throw new Error(validationError);
  }

  const ext = ALLOWED_TYPES.get(file.type) || 'jpg';
  const filePath = `products/${makeFileId()}.${ext}`;

  const { error: uploadError } = await supabase.storage
    .from(PRODUCT_IMAGES_BUCKET)
    .upload(filePath, file, {
      contentType: file.type,
      cacheControl: '31536000',
      upsert: false,
    });

  if (uploadError) {
    throw new Error('Gagal mengunggah foto ke penyimpanan. Pastikan akunmu Admin lalu coba lagi.');
  }

  const { data } = supabase.storage
    .from(PRODUCT_IMAGES_BUCKET)
    .getPublicUrl(filePath);

  if (!data?.publicUrl) {
    throw new Error('Foto berhasil diunggah, tetapi URL publik tidak ditemukan.');
  }

  return data.publicUrl;
}

export function extractStoragePathFromUrl(imageUrl) {
  if (!imageUrl || typeof imageUrl !== 'string') return null;
  const marker = `/storage/v1/object/public/${PRODUCT_IMAGES_BUCKET}/`;
  const idx = imageUrl.indexOf(marker);
  if (idx === -1) return null;
  return decodeURIComponent(imageUrl.slice(idx + marker.length));
}

export async function removeOldProductImage(imageUrl) {
  const storagePath = extractStoragePathFromUrl(imageUrl);
  if (!storagePath) return;
  try {
    await supabase.storage.from(PRODUCT_IMAGES_BUCKET).remove([storagePath]);
  } catch {
    // Abaikan kegagalan hapus foto lama agar tidak memblokir penyimpanan produk
  }
}
