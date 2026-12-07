import { v2 as cloudinary } from 'cloudinary';

function getCloudinaryClient() {
  const cloudName = String(process.env.CLOUDINARY_CLOUD_NAME || '').trim();
  const apiKey = String(process.env.CLOUDINARY_API_KEY || '').trim();
  const apiSecret = String(process.env.CLOUDINARY_API_SECRET || '').trim();

  if (!cloudName || cloudName === 'YOUR_CLOUD_NAME') {
    const err = new Error(
      'CLOUDINARY_CLOUD_NAME is not set in server/.env. Copy Cloud Name from the top of Cloudinary Console -> Settings -> API Keys.'
    );
    err.statusCode = 500;
    throw err;
  }

  if (!apiKey || !apiSecret) {
    const err = new Error(
      'CLOUDINARY_API_KEY or CLOUDINARY_API_SECRET is missing in server/.env.'
    );
    err.statusCode = 500;
    throw err;
  }

  cloudinary.config({
    cloud_name: cloudName,
    api_key: apiKey,
    api_secret: apiSecret,
    secure: true,
  });

  return cloudinary;
}

/**
 * Upload an in-memory image buffer to Cloudinary and return its HTTPS secure_url.
 */
export function uploadImageBufferToCloudinary(buffer, folder = 'vehicle-rental') {
  if (!buffer) {
    const err = new Error('No image buffer provided for upload.');
    err.statusCode = 400;
    return Promise.reject(err);
  }

  const client = getCloudinaryClient();

  return new Promise((resolve, reject) => {
    const stream = client.uploader.upload_stream(
      {
        folder,
        resource_type: 'image',
      },
      (error, result) => {
        if (error) {
          const wrapped = new Error(error.message || 'Cloudinary image upload failed.');
          wrapped.statusCode =
            error.http_code && error.http_code >= 400 ? error.http_code : 502;
          reject(wrapped);
          return;
        }
        resolve(result.secure_url);
      }
    );

    stream.end(buffer);
  });
}
