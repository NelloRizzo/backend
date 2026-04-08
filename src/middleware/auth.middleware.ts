import { Request, Response, NextFunction } from 'express';
import jwt from 'jsonwebtoken';
import User, { IUser } from '../models/user.model';
import config from '../config/env';

// ─── Estende Request con l'utente autenticato ─────────────────────────────────

declare global {
    namespace Express {
        interface Request {
            user?: IUser;
        }
    }
}

// ─── isAuthenticated ──────────────────────────────────────────────────────────
// Verifica il JWT e aggancia l'utente a req.user

export const isAuthenticated = async (
    req: Request,
    res: Response,
    next: NextFunction
): Promise<void> => {
    const authHeader = req.headers.authorization;

    if (!authHeader || !authHeader.startsWith('Bearer ')) {
        res.status(401).json({ error: 'Token mancante o non valido' });
        return;
    }

    const token = authHeader.split(' ')[1] ?? '';

    let payload: jwt.JwtPayload;
    try {
        payload = jwt.verify(token, config.jwt.secret) as jwt.JwtPayload;
    } catch {
        res.status(401).json({ error: 'Token non valido o scaduto' });
        return;
    }

    const user = await User.findById(payload.sub).populate('roles', 'name');
    if (!user || !user.active) {
        res.status(401).json({ error: 'Utente non trovato o disabilitato' });
        return;
    }

    req.user = user;
    next();
};

// ─── isInRole ─────────────────────────────────────────────────────────────────
// Verifica che l'utente autenticato abbia almeno uno dei ruoli richiesti.
// Uso: router.get('/path', isAuthenticated, isInRole('admin'), handler)
//      router.get('/path', isAuthenticated, isInRole('admin', 'arbitro'), handler)

export const isInRole = (...roles: string[]) =>
    (req: Request, res: Response, next: NextFunction): void => {
        if (!req.user) {
            res.status(401).json({ error: 'Non autenticato' });
            return;
        }

        const userRoles = (req.user.roles as unknown as { name: string }[]).map((r) => r.name);
        const hasRole = roles.some((role) => userRoles.includes(role));

        if (!hasRole) {
            res.status(403).json({
                error: `Accesso negato. Ruoli richiesti: ${roles.join(', ')}`,
            });
            return;
        }

        next();
    };