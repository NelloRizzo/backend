import { Router } from 'express';
import {
    getTournaments,
    getTournamentById,
    createTournament,
    updateTournament,
    advancePhase,
    deleteTournament,
} from '../controllers/tournament.controller';
import { isAuthenticated, isInRole } from '../middleware/auth.middleware';
import { uploadPoster } from '../middleware/upload.middleware';

const router = Router();

// ─── Lettura (pubblico) ───────────────────────────────────────────────────────

// GET  /api/tournaments
router.get('/', getTournaments);

// GET  /api/tournaments/:id
router.get('/:id', getTournamentById);

// ─── Scrittura (solo admin) ───────────────────────────────────────────────────

// POST /api/tournaments
router.post('/', isAuthenticated, isInRole('admin'), ...uploadPoster, createTournament);

// PUT  /api/tournaments/:id  — solo se phase === 'registration'
router.put('/:id', isAuthenticated, isInRole('admin'), ...uploadPoster, updateTournament);

// PATCH /api/tournaments/:id/phase  — avanza alla fase successiva
router.patch('/:id/phase', isAuthenticated, isInRole('admin'), advancePhase);

// DELETE /api/tournaments/:id  — solo se phase === 'registration'
router.delete('/:id', isAuthenticated, isInRole('admin'), deleteTournament);

export default router;