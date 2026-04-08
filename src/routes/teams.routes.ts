import { Router } from 'express';
import {
  getTeams,
  getTeamById,
  createTeam,
  updateTeam,
  deleteTeam,
  getTeamsByTournament,
  registerTeamToTournament,
  updateEntryStatus,
  markEntryPaid,
  removeTeamFromTournament,
} from '../controllers/team.controller';
import { isAuthenticated, isInRole } from '../middleware/auth.middleware';

const router = Router();

// ─── Squadre (lettura pubblica, scrittura solo admin) ─────────────────────────

// GET  /api/teams
router.get('/', getTeams);

// GET  /api/teams/:id
router.get('/:id', getTeamById);

// POST /api/teams
router.post('/', isAuthenticated, isInRole('admin'), createTeam);

// PUT  /api/teams/:id
router.put('/:id', isAuthenticated, isInRole('admin'), updateTeam);

// DELETE /api/teams/:id
router.delete('/:id', isAuthenticated, isInRole('admin'), deleteTeam);

// ─── Iscrizioni ai tornei ─────────────────────────────────────────────────────

// GET  /api/teams/tournament/:tournamentId
router.get('/tournament/:tournamentId', getTeamsByTournament);

// POST /api/teams/tournament/:tournamentId/:teamId
router.post('/tournament/:tournamentId/:teamId', isAuthenticated, isInRole('admin'), registerTeamToTournament);

// PATCH /api/teams/tournament/:tournamentId/:teamId/status
router.patch('/tournament/:tournamentId/:teamId/status', isAuthenticated, isInRole('admin'), updateEntryStatus);

// PATCH /api/teams/tournament/:tournamentId/:teamId/paid
router.patch('/tournament/:tournamentId/:teamId/paid', isAuthenticated, isInRole('admin'), markEntryPaid);

// DELETE /api/teams/tournament/:tournamentId/:teamId
router.delete('/tournament/:tournamentId/:teamId', isAuthenticated, isInRole('admin'), removeTeamFromTournament);

export default router;