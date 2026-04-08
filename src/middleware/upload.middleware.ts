import { Request, Response, NextFunction } from 'express';
import { v2 as cloudinary } from 'cloudinary';
import multer from 'multer';
import config from '../config/env';

// ─── Configurazione Cloudinary ────────────────────────────────────────────────

cloudinary.config({
    cloud_name: config.cloudinary.cloudName,
    api_key: config.cloudinary.apiKey,
    api_secret: config.cloudinary.apiSecret,
});

// ─── Estende Request con i dati dell'upload ───────────────────────────────────

declare global {
    namespace Express {
        interface Request {
            uploadedImage?: {
                url: string;
                publicId: string;
            };
        }
    }
}

// ─── Multer — buffer in memoria (non salva su disco) ──────────────────────────

const upload = multer({
    storage: multer.memoryStorage(),
    limits: { fileSize: 5 * 1024 * 1024 }, // max 5MB
    fileFilter: (_req, file, cb) => {
        if (!file.mimetype.startsWith('image/')) {
            cb(new Error('Solo file immagine sono consentiti'));
            return;
        }
        cb(null, true);
    },
});

// ─── Upload su Cloudinary ─────────────────────────────────────────────────────

const uploadToCloudinary = async (
    req: Request,
    res: Response,
    next: NextFunction
): Promise<void> => {
    // Se non c'è file, passa oltre senza errore (campo opzionale)
    if (!req.file) {
        next();
        return;
    }

    const result = await new Promise<{ secure_url: string; public_id: string }>(
        (resolve, reject) => {
            const stream = cloudinary.uploader.upload_stream(
                { folder: 'scopone/posters', resource_type: 'image' },
                (error, result) => {
                    if (error || !result) return reject(error ?? new Error('Upload fallito'));
                    resolve(result);
                }
            );
            stream.end(req.file!.buffer);
        }
    );

    req.uploadedImage = {
        url: result.secure_url,
        publicId: result.public_id,
    };

    next();
};

// ─── Elimina immagine da Cloudinary ──────────────────────────────────────────

export const deleteFromCloudinary = async (publicId: string): Promise<void> => {
    await cloudinary.uploader.destroy(publicId);
};

// ─── Middleware composto: multer + cloudinary ─────────────────────────────────
// Uso: router.post('/', uploadPoster, controller)

export const uploadPoster = [
    upload.single('poster'),
    uploadToCloudinary,
];