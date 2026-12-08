export const CLOUDINARY_CONFIG = {
  CLOUD_NAME: 'z9lh33gc',
  PRESET_NAME: 'beth_events_UG_uploads',
} as const;

export const MAX_IMAGE_UPLOAD_BYTES = 5 * 1024 * 1024;
export const ALLOWED_IMAGE_UPLOAD_TYPES = ['image/jpeg', 'image/png', 'image/webp'] as const;

export interface CloudinaryUploadResult {
  secure_url: string;
  public_id: string;
}

export function validateImageFileBeforeUpload(file: File, label = 'photo'): void {
  if (!file) {
    throw new Error(`Please choose a ${label} to upload.`);
  }
  const hasAllowedMime = ALLOWED_IMAGE_UPLOAD_TYPES.includes(
    file.type as (typeof ALLOWED_IMAGE_UPLOAD_TYPES)[number]
  );
  if (!hasAllowedMime) {
    throw new Error('Only JPG, PNG, or WEBP image files are allowed.');
  }
  if (file.size <= 0) {
    throw new Error('The selected image file is empty.');
  }
  if (file.size > MAX_IMAGE_UPLOAD_BYTES) {
    const sizeMb = (file.size / (1024 * 1024)).toFixed(1);
    throw new Error(
      `Photo must be under 5 MB (selected file is ${sizeMb} MB).`
    );
  }
}

export async function uploadImageToCloudinary(
  file: File,
  onProgress?: (percent: number) => void
): Promise<CloudinaryUploadResult> {
  validateImageFileBeforeUpload(file);

  const endpoint = `https://api.cloudinary.com/v1_1/${CLOUDINARY_CONFIG.CLOUD_NAME}/image/upload`;
  const formData = new FormData();
  formData.append('file', file);
  formData.append('upload_preset', CLOUDINARY_CONFIG.PRESET_NAME);

  onProgress?.(25);

  const response = await fetch(endpoint, {
    method: 'POST',
    body: formData,
  });

  const rawText = await response.text();
  let parsed: {
    secure_url?: unknown;
    public_id?: unknown;
    error?: { message?: unknown };
  } | null = null;

  try {
    parsed = JSON.parse(rawText || '{}') as {
      secure_url?: unknown;
      public_id?: unknown;
      error?: { message?: unknown };
    };
  } catch {
    parsed = null;
  }

  if (
    response.ok &&
    parsed &&
    typeof parsed.secure_url === 'string' &&
    typeof parsed.public_id === 'string'
  ) {
    onProgress?.(100);
    return {
      secure_url: parsed.secure_url,
      public_id: parsed.public_id,
    };
  }

  const cloudinaryError =
    (parsed?.error &&
      typeof parsed.error.message === 'string' &&
      parsed.error.message.trim()) ||
    (rawText && rawText.trim()) ||
    response.statusText ||
    `Cloudinary upload failed (HTTP ${response.status})`;

  throw new Error(cloudinaryError);
}
