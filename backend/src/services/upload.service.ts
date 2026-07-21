import { Readable } from 'stream';
import { cloudinary, isCloudinaryConfigured } from '../config/cloudinary';
import { AppError } from '../utils/AppError';
import { logger } from '../utils/logger';
import path from 'path';
import fs from 'fs';
import { v4 as uuid } from 'uuid';

export interface UploadedFile {
  url: string;
  publicId: string;
  mimeType: string;
  size: number;
  resourceType: string;
}

function detectResourceType(mimeType: string): 'image' | 'video' | 'raw' {
  if (mimeType.startsWith('image/')) return 'image';
  if (mimeType.startsWith('video/') || mimeType.startsWith('audio/')) return 'video';
  return 'raw';
}

export class UploadService {
  async uploadFile(file: Express.Multer.File, folder = 'chat'): Promise<UploadedFile> {
    if (isCloudinaryConfigured) {
      try {
        return await this.uploadToCloudinary(file, folder);
      } catch (error) {
        logger.warn('Cloudinary upload failed — falling back to local storage', error);
      }
    }
    return this.uploadLocally(file, folder);
  }

  private uploadToCloudinary(file: Express.Multer.File, folder: string): Promise<UploadedFile> {
    const resourceType = detectResourceType(file.mimetype);

    return new Promise((resolve, reject) => {
      const stream = cloudinary.uploader.upload_stream(
        {
          folder: `chat-app/${folder}`,
          resource_type: resourceType,
        },
        (error, result) => {
          if (error || !result) {
            reject(new AppError(error?.message ?? 'Upload failed', 500));
            return;
          }
          resolve({
            url: result.secure_url,
            publicId: result.public_id,
            mimeType: file.mimetype,
            size: file.size,
            resourceType,
          });
        }
      );

      Readable.from(file.buffer).pipe(stream);
    });
  }

  private async uploadLocally(file: Express.Multer.File, folder: string): Promise<UploadedFile> {
    const uploadDir = path.join(process.cwd(), 'uploads', folder);
    await fs.promises.mkdir(uploadDir, { recursive: true });

    const ext = path.extname(file.originalname) || this.extFromMime(file.mimetype);
    const filename = `${uuid()}${ext}`;
    const filepath = path.join(uploadDir, filename);
    await fs.promises.writeFile(filepath, file.buffer);

    return {
      url: `/uploads/${folder}/${filename}`,
      publicId: `${folder}/${filename}`,
      mimeType: file.mimetype,
      size: file.size,
      resourceType: detectResourceType(file.mimetype),
    };
  }

  private extFromMime(mime: string): string {
    const map: Record<string, string> = {
      'image/jpeg': '.jpg',
      'image/png': '.png',
      'image/gif': '.gif',
      'image/webp': '.webp',
      'video/mp4': '.mp4',
      'video/webm': '.webm',
      'audio/mpeg': '.mp3',
      'audio/wav': '.wav',
      'audio/webm': '.webm',
      'audio/ogg': '.ogg',
      'application/pdf': '.pdf',
    };
    return map[mime] ?? '';
  }

  async deleteFile(publicId: string, resourceType: 'image' | 'video' | 'raw' = 'image') {
    if (isCloudinaryConfigured) {
      try {
        await cloudinary.uploader.destroy(publicId, { resource_type: resourceType });
        return;
      } catch {
        /* fall through to local */
      }
    }
    const filepath = path.join(process.cwd(), 'uploads', publicId);
    if (fs.existsSync(filepath)) {
      await fs.promises.unlink(filepath);
    }
  }
}

export const uploadService = new UploadService();
