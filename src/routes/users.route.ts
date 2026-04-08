import { Router } from 'express';
import {
  login,
  getUsers,
  getUserById,
  createUser,
  updateUser,
  setUserRoles,
  setUserActive,
  deleteUser,
  getRoles,
  createRole,
  deleteRole,
} from '../controllers/user.controller';
import { isAuthenticated, isInRole } from '../middleware/auth.middleware';

const router = Router();

// ─── Auth ─────────────────────────────────────────────────────────────────────

// POST /api/users/login
router.post('/login', login);

// ─── Ruoli (solo admin) ───────────────────────────────────────────────────────

// GET  /api/users/roles
router.get('/roles', isAuthenticated, isInRole('admin'), getRoles);

// POST /api/users/roles
router.post('/roles', isAuthenticated, isInRole('admin'), createRole);

// DELETE /api/users/roles/:id
router.delete('/roles/:id', isAuthenticated, isInRole('admin'), deleteRole);

// ─── Utenti (solo admin) ──────────────────────────────────────────────────────

// GET  /api/users
router.get('/', isAuthenticated, isInRole('admin'), getUsers);

// GET  /api/users/:id
router.get('/:id', isAuthenticated, isInRole('admin'), getUserById);

// POST /api/users
router.post('/', isAuthenticated, isInRole('admin'), createUser);

// PUT  /api/users/:id
router.put('/:id', isAuthenticated, isInRole('admin'), updateUser);

// PATCH /api/users/:id/roles
router.patch('/:id/roles', isAuthenticated, isInRole('admin'), setUserRoles);

// PATCH /api/users/:id/active
router.patch('/:id/active', isAuthenticated, isInRole('admin'), setUserActive);

// DELETE /api/users/:id
router.delete('/:id', isAuthenticated, isInRole('admin'), deleteUser);

export default router;