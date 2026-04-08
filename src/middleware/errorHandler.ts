import { Request, Response, NextFunction, RequestHandler } from 'express';

// ─── Wrappa un controller async — cattura le eccezioni e le passa a next() ────

export const asyncHandler = (
    fn: (req: Request, res: Response, next: NextFunction) => Promise<void>
): RequestHandler =>
    (req, res, next) => {
        fn(req, res, next).catch(next);
    };

// ─── Error handler globale ────────────────────────────────────────────────────

export const errorHandler = (
    err: unknown,
    _req: Request,
    res: Response,
    // eslint-disable-next-line @typescript-eslint/no-unused-vars
    _next: NextFunction
): void => {
    const message = err instanceof Error ? err.message : 'Errore interno del server';
    console.error('[ERROR]', err);
    res.status(500).json({ error: message });
};