import { Router } from 'express';
import {
    getMatches,
    getMatchById,
    generateMatches,
    scheduleMatch,
    deleteMatches,
} from '../controllers/match.controller';
import { isAuthenticated, isInRole } from '../middleware/auth.middleware';

const router = Router();

// ─── Lettura (pubblica) ───────────────────────────────────────────────────────

// GET /api/matches/:tournamentId
// ?round=1 &type=round_robin &status=scheduled
router.get('/:tournamentId', getMatches);

// GET /api/matches/match/:id
router.get('/match/:id', getMatchById);

// ─── Scrittura (admin) ────────────────────────────────────────────────────────

// POST /api/matches/:tournamentId/generate
// Body knockout: { seededTeamIds?: string[] }
router.post('/:tournamentId/generate', isAuthenticated, isInRole('admin'), generateMatches);

// PATCH /api/matches/match/:id/schedule
// Body: { scheduledAt: string (ISO date) }
router.patch('/match/:id/schedule', isAuthenticated, isInRole('admin'), scheduleMatch);

// DELETE /api/matches/:tournamentId
router.delete('/:tournamentId', isAuthenticated, isInRole('admin'), deleteMatches);

export default router;