import { Router } from 'express';
import {
    startMatchHandler,
    addMancheHandler,
    removeLastMancheHandler,
    getMatchScore,
} from '../controllers/score.controller';
import { isAuthenticated, isInRole } from '../middleware/auth.middleware';

const router = Router();

const canScore = [isAuthenticated, isInRole('admin', 'referee')];

// ─── Lettura (pubblica) ───────────────────────────────────────────────────────

// GET /api/scores/:id
router.get('/:id', getMatchScore);

// ─── Scrittura (admin e arbitro) ─────────────────────────────────────────────

// PATCH /api/scores/:id/start
router.patch('/:id/start', ...canScore, startMatchHandler);

// POST /api/scores/:id/game/:gameIndex/manche
// Body: { points1, points2, penalties1?, penalties2? }
router.post('/:id/game/:gameIndex/manche', ...canScore, addMancheHandler);

// DELETE /api/scores/:id/game/:gameIndex/manche
// Rimuove l'ultima manche (correzione errore)
router.delete('/:id/game/:gameIndex/manche', ...canScore, removeLastMancheHandler);

export default router;