import { v2 as cloudinary } from 'cloudinary';
import { env } from './env';

const PLACEHOLDERS = new Set([
  '',
  'your_cloud_name',
  'your_api_key',
  'your_api_secret',
]);

export const isCloudinaryConfigured = Boolean(
  env.CLOUDINARY_CLOUD_NAME &&
    env.CLOUDINARY_API_KEY &&
    env.CLOUDINARY_API_SECRET &&
    !PLACEHOLDERS.has(env.CLOUDINARY_CLOUD_NAME) &&
    !PLACEHOLDERS.has(env.CLOUDINARY_API_KEY) &&
    !PLACEHOLDERS.has(env.CLOUDINARY_API_SECRET)
);

if (isCloudinaryConfigured) {
  cloudinary.config({
    cloud_name: env.CLOUDINARY_CLOUD_NAME,
    api_key: env.CLOUDINARY_API_KEY,
    api_secret: env.CLOUDINARY_API_SECRET,
    secure: true,
  });
}

export { cloudinary };
