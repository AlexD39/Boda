import "server-only";

import { createClient } from "@supabase/supabase-js";

export const GALLERY_BUCKET = process.env.SUPABASE_STORAGE_BUCKET?.trim() || "wedding-gallery";

function getStorageAdmin() {
  const url = process.env.SUPABASE_URL?.trim();
  const secretKey = process.env.SUPABASE_SECRET_KEY?.trim()
    || process.env.SUPABASE_SERVICE_ROLE_KEY?.trim();

  if (!url || !secretKey) {
    throw new Error("Configura SUPABASE_URL y SUPABASE_SECRET_KEY en el servidor");
  }

  return createClient(url, secretKey, {
    auth: { autoRefreshToken: false, persistSession: false },
  });
}

export async function ensureGalleryBucket() {
  const supabase = getStorageAdmin();
  const { data } = await supabase.storage.getBucket(GALLERY_BUCKET);

  if (!data) {
    const { error } = await supabase.storage.createBucket(GALLERY_BUCKET, {
      public: true,
      allowedMimeTypes: ["image/jpeg", "image/png", "image/webp", "image/avif"],
      fileSizeLimit: "4MB",
    });
    if (error && !/already exists/i.test(error.message)) throw error;
  } else if (!data.public) {
    const { error } = await supabase.storage.updateBucket(GALLERY_BUCKET, {
      public: true,
      allowedMimeTypes: ["image/jpeg", "image/png", "image/webp", "image/avif"],
      fileSizeLimit: "4MB",
    });
    if (error) throw error;
  }

  return supabase;
}

export async function uploadGalleryImage(file: File) {
  const extensionByType: Record<string, string> = {
    "image/jpeg": "jpg",
    "image/png": "png",
    "image/webp": "webp",
    "image/avif": "avif",
  };
  const extension = extensionByType[file.type];
  if (!extension) throw new Error("Usa una imagen JPG, PNG, WebP o AVIF");
  if (file.size > 4 * 1024 * 1024) throw new Error("La imagen no puede superar 4 MB");

  const supabase = await ensureGalleryBucket();
  const path = `photos/${Date.now()}-${crypto.randomUUID()}.${extension}`;
  const { error } = await supabase.storage.from(GALLERY_BUCKET).upload(path, file, {
    cacheControl: "31536000",
    contentType: file.type,
    upsert: false,
  });
  if (error) throw error;

  const { data } = supabase.storage.from(GALLERY_BUCKET).getPublicUrl(path);
  return { url: data.publicUrl, path };
}
