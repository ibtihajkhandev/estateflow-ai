import {
  deleteObject,
  getDownloadURL,
  ref,
  uploadBytes,
} from 'firebase/storage';
import { storage } from './firebase';

const MAX_IMAGE_BYTES = 5 * 1024 * 1024;

function sanitizeFileName(name: string): string {
  return name.replace(/[^a-zA-Z0-9._-]/g, '_').slice(0, 80);
}

export async function uploadPropertyImage(
  userId: string,
  propertyId: string,
  file: File
): Promise<{ imageUrl: string; imageStoragePath: string }> {
  if (!file.type.startsWith('image/')) {
    throw new Error('Only image files are supported for property previews.');
  }
  if (file.size > MAX_IMAGE_BYTES) {
    throw new Error('Image must be smaller than 5 MB.');
  }

  const safeName = sanitizeFileName(file.name || 'property.jpg');
  const storagePath = `properties/${userId}/${propertyId}/${Date.now()}_${safeName}`;
  const storageRef = ref(storage, storagePath);

  await uploadBytes(storageRef, file, { contentType: file.type });
  const imageUrl = await getDownloadURL(storageRef);
  return { imageUrl, imageStoragePath: storagePath };
}

export async function deletePropertyImage(
  imageStoragePath?: string
): Promise<void> {
  if (!imageStoragePath) return;
  try {
    await deleteObject(ref(storage, imageStoragePath));
  } catch (error) {
    const code =
      typeof error === 'object' && error !== null && 'code' in error
        ? String((error as { code: unknown }).code)
        : '';
    if (code !== 'storage/object-not-found') {
      console.warn('Could not delete old storage image:', error);
    }
  }
}
