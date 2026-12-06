import { getDownloadURL, ref, uploadBytesResumable } from 'firebase/storage';
import { storage } from '../firebase';

const MAX_IMAGE_BYTES = 5 * 1024 * 1024;

/**
 * Upload an image file to Firebase Storage and return its public HTTPS download URL.
 */
export function uploadImageToFirebase(file, folder = 'vehicles', onProgress = null) {
  return new Promise((resolve, reject) => {
    if (!file) {
      reject(new Error('No image file selected.'));
      return;
    }
    if (!file.type || !file.type.startsWith('image/')) {
      reject(new Error('Please select a valid image file (JPG, PNG, WEBP, etc.).'));
      return;
    }
    if (file.size > MAX_IMAGE_BYTES) {
      reject(new Error('Image size must be less than 5 MB.'));
      return;
    }

    const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, '_');
    const storagePath = `${folder}/${Date.now()}_${safeName}`;
    const storageRef = ref(storage, storagePath);
    const uploadTask = uploadBytesResumable(storageRef, file, {
      contentType: file.type,
    });

    uploadTask.on(
      'state_changed',
      (snapshot) => {
        if (onProgress && snapshot.totalBytes > 0) {
          const pct = Math.round((snapshot.bytesTransferred / snapshot.totalBytes) * 100);
          onProgress(pct);
        }
      },
      (error) => {
        if (error?.code === 'storage/unauthorized') {
          reject(
            new Error(
              'Firebase Storage permission denied. Update Firebase Console -> Storage -> Rules to allow image read/write.'
            )
          );
          return;
        }
        reject(new Error(error?.message || 'Failed to upload image to Firebase Storage.'));
      },
      async () => {
        try {
          const downloadUrl = await getDownloadURL(uploadTask.snapshot.ref);
          resolve(downloadUrl);
        } catch (err) {
          reject(new Error(err?.message || 'Could not retrieve Firebase download URL.'));
        }
      }
    );
  });
}

/**
 * Resolve stored vehicle image (Firebase HTTPS URL or legacy local filename).
 */
export function resolveVehicleImageUrl(image, legacyPrefix = '/src/pictures') {
  if (!image) return '';
  const trimmed = String(image).trim();
  if (/^https?:\/\//i.test(trimmed) || trimmed.startsWith('data:') || trimmed.startsWith('/')) {
    return trimmed;
  }
  return `${legacyPrefix}/${trimmed}`;
}
