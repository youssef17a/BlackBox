import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import multer from 'multer';
import sharp from 'sharp';

const DATA_DIR = path.resolve(process.env.DATA_DIR || './data');
export const UPLOADS_DIR = path.resolve(DATA_DIR, 'uploads');

export function ensureUploadDirs(): void {
  fs.mkdirSync(UPLOADS_DIR, { recursive: true });
}

const ALLOWED_MIME = new Set(['image/jpeg', 'image/png', 'image/webp', 'image/avif', 'image/gif']);

export const imageUploadMiddleware = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: 10 * 1024 * 1024, // 10 MB max per image
    files: 10,
  },
  fileFilter: (_req, file, cb) => {
    if (!ALLOWED_MIME.has(file.mimetype.toLowerCase())) {
      cb(new Error('Formato no admitido. Sube imágenes JPG, PNG, WebP, AVIF o GIF.'));
      return;
    }
    cb(null, true);
  },
});

export interface SavedImageResult {
  url: string;
  thumbnailUrl: string;
  sizeBytes: number;
  filename: string;
}

export async function optimizeAndSaveImage(
  buffer: Buffer,
  prefix: 'service' | 'logo' | 'barber' | 'hero' = 'service',
): Promise<SavedImageResult> {
  ensureUploadDirs();
  const id = `${prefix}-${Date.now()}-${crypto.randomBytes(6).toString('hex')}`;
  const mainName = `${id}.webp`;
  const thumbName = `${id}-thumb.webp`;
  const mainPath = path.resolve(UPLOADS_DIR, mainName);
  const thumbPath = path.resolve(UPLOADS_DIR, thumbName);

  // Verify paths stay inside UPLOADS_DIR
  if (
    !mainPath.startsWith(UPLOADS_DIR + path.sep) ||
    !thumbPath.startsWith(UPLOADS_DIR + path.sep)
  ) {
    throw new Error('Ruta de archivo no válida.');
  }

  const maxWidth = prefix === 'hero' ? 1920 : prefix === 'logo' ? 800 : 1400;
  const maxHeight = prefix === 'logo' ? 400 : 1400;

  const mainOutput = await sharp(buffer)
    .rotate()
    .resize({ width: maxWidth, height: maxHeight, fit: 'inside', withoutEnlargement: true })
    .webp({ quality: prefix === 'logo' ? 92 : 82 })
    .toBuffer();

  const thumbOutput = await sharp(buffer)
    .rotate()
    .resize({ width: 520, height: 420, fit: prefix === 'logo' ? 'inside' : 'cover', withoutEnlargement: true })
    .webp({ quality: 78 })
    .toBuffer();

  await fs.promises.writeFile(mainPath, mainOutput);
  await fs.promises.writeFile(thumbPath, thumbOutput);

  return {
    url: `/api/uploads/${mainName}`,
    thumbnailUrl: `/api/uploads/${thumbName}`,
    sizeBytes: mainOutput.length,
    filename: mainName,
  };
}

export function resolveSafeUploadPath(filename: string): string | null {
  if (!filename || typeof filename !== 'string') return null;
  if (!/^[a-zA-Z0-9._-]+\.(webp|jpg|jpeg|png|avif)$/i.test(filename)) return null;
  const resolved = path.resolve(UPLOADS_DIR, path.basename(filename));
  if (!resolved.startsWith(UPLOADS_DIR + path.sep)) return null;
  return resolved;
}

export function deleteLocalUploadByUrl(url: string): void {
  if (!url || !url.startsWith('/api/uploads/')) return;
  const filename = url.slice('/api/uploads/'.length);
  const resolved = resolveSafeUploadPath(filename);
  if (resolved && fs.existsSync(resolved)) {
    try {
      fs.unlinkSync(resolved);
    } catch {
      // ignore unlink error
    }
  }
}
