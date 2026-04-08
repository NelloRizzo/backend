import { Request, Response } from 'express';
import mongoose from 'mongoose';
import jwt from "jsonwebtoken";
import type { StringValue } from "ms";
import User from '../models/user.model';
import Role from '../models/role.model';
import config from '../config/env';

// ─── Types ────────────────────────────────────────────────────────────────────

type IdParam = { id: string };

// ─── Helpers ──────────────────────────────────────────────────────────────────

const signToken = (userId: string): string =>
    jwt.sign({ sub: userId }, config.jwt.secret, {
        expiresIn: config.jwt.expiresIn as StringValue,
    });

const isValidObjectId = (id: string) => mongoose.Types.ObjectId.isValid(id);

// ─── Auth ─────────────────────────────────────────────────────────────────────

// POST /api/users/login
export const login = async (req: Request, res: Response): Promise<void> => {
    const { email, password } = req.body as { email: string; password: string };

    if (!email || !password) {
        res.status(400).json({ error: 'Email e password sono obbligatorie' });
        return;
    }

    const user = await User.findOne({ email }).select('+password').populate('roles', 'name');
    if (!user || !user.active) {
        res.status(401).json({ error: 'Credenziali non valide' });
        return;
    }

    const valid = await user.verifyPassword(password);
    if (!valid) {
        res.status(401).json({ error: 'Credenziali non valide' });
        return;
    }

    const token = signToken(user.id as string);
    res.json({ token, user });
};

// ─── CRUD Utenti (solo admin) ─────────────────────────────────────────────────

// GET /api/users
export const getUsers = async (_req: Request, res: Response): Promise<void> => {
    const users = await User.find().populate('roles', 'name description').sort({ createdAt: 1 });
    res.json(users);
};

// GET /api/users/:id
export const getUserById = async (req: Request<IdParam>, res: Response): Promise<void> => {
    if (!isValidObjectId(req.params.id)) {
        res.status(400).json({ error: 'ID non valido' });
        return;
    }

    const user = await User.findById(req.params.id).populate('roles', 'name description');
    if (!user) {
        res.status(404).json({ error: 'Utente non trovato' });
        return;
    }

    res.json(user);
};

// POST /api/users
export const createUser = async (req: Request, res: Response): Promise<void> => {
    const { username, email, password, roleNames } = req.body as {
        username: string;
        email: string;
        password: string;
        roleNames?: string[];
    };

    if (!username || !email || !password) {
        res.status(400).json({ error: 'Username, email e password sono obbligatori' });
        return;
    }

    let roleIds: mongoose.Types.ObjectId[] = [];
    if (Array.isArray(roleNames) && roleNames.length > 0) {
        const roles = await Role.find({ name: { $in: roleNames } });
        const foundNames = roles.map((r) => r.name);
        const missing = roleNames.filter((n) => !foundNames.includes(n));
        if (missing.length > 0) {
            res.status(400).json({ error: `Ruoli non trovati: ${missing.join(', ')}` });
            return;
        }
        roleIds = roles.map((r) => r._id as mongoose.Types.ObjectId);
    }

    const user = new User({ username, email, password, roles: roleIds });
    await user.save();
    await user.populate('roles', 'name description');
    res.status(201).json(user);
};

// PUT /api/users/:id
export const updateUser = async (req: Request<IdParam>, res: Response): Promise<void> => {
    if (!isValidObjectId(req.params.id)) {
        res.status(400).json({ error: 'ID non valido' });
        return;
    }

    const { username, email, password } = req.body as {
        username?: string;
        email?: string;
        password?: string;
    };

    const user = await User.findById(req.params.id);
    if (!user) {
        res.status(404).json({ error: 'Utente non trovato' });
        return;
    }

    if (username) user.username = username;
    if (email) user.email = email;
    if (password) user.password = password;

    await user.save();
    await user.populate('roles', 'name description');
    res.json(user);
};

// PATCH /api/users/:id/roles
export const setUserRoles = async (req: Request<IdParam>, res: Response): Promise<void> => {
    if (!isValidObjectId(req.params.id)) {
        res.status(400).json({ error: 'ID non valido' });
        return;
    }

    const { roleNames } = req.body as { roleNames: string[] };
    if (!Array.isArray(roleNames)) {
        res.status(400).json({ error: 'roleNames deve essere un array di stringhe' });
        return;
    }

    const user = await User.findById(req.params.id);
    if (!user) {
        res.status(404).json({ error: 'Utente non trovato' });
        return;
    }

    const roles = await Role.find({ name: { $in: roleNames } });
    const foundNames = roles.map((r) => r.name);
    const missing = roleNames.filter((n) => !foundNames.includes(n));
    if (missing.length > 0) {
        res.status(400).json({ error: `Ruoli non trovati: ${missing.join(', ')}` });
        return;
    }

    user.roles = roles.map((r) => r._id as mongoose.Types.ObjectId);
    await user.save();
    await user.populate('roles', 'name description');
    res.json(user);
};

// PATCH /api/users/:id/active
export const setUserActive = async (req: Request<IdParam>, res: Response): Promise<void> => {
    if (!isValidObjectId(req.params.id)) {
        res.status(400).json({ error: 'ID non valido' });
        return;
    }

    const { active } = req.body as { active: boolean };
    if (typeof active !== 'boolean') {
        res.status(400).json({ error: 'Il campo active deve essere un booleano' });
        return;
    }

    const user = await User.findByIdAndUpdate(req.params.id, { active }, { new: true }).populate(
        'roles',
        'name description'
    );
    if (!user) {
        res.status(404).json({ error: 'Utente non trovato' });
        return;
    }

    res.json(user);
};

// DELETE /api/users/:id
export const deleteUser = async (req: Request<IdParam>, res: Response): Promise<void> => {
    if (!isValidObjectId(req.params.id)) {
        res.status(400).json({ error: 'ID non valido' });
        return;
    }

    const user = await User.findByIdAndDelete(req.params.id);
    if (!user) {
        res.status(404).json({ error: 'Utente non trovato' });
        return;
    }

    res.json({ message: 'Utente eliminato', user });
};

// ─── CRUD Ruoli (solo admin) ──────────────────────────────────────────────────

// GET /api/users/roles
export const getRoles = async (_req: Request, res: Response): Promise<void> => {
    const roles = await Role.find().sort({ name: 1 });
    res.json(roles);
};

// POST /api/users/roles
export const createRole = async (req: Request, res: Response): Promise<void> => {
    const { name, description } = req.body as { name: string; description?: string };
    if (!name) {
        res.status(400).json({ error: 'Il nome del ruolo è obbligatorio' });
        return;
    }

    const role = new Role({ name, description });
    await role.save();
    res.status(201).json(role);
};

// DELETE /api/users/roles/:id
export const deleteRole = async (req: Request<IdParam>, res: Response): Promise<void> => {
    if (!isValidObjectId(req.params.id)) {
        res.status(400).json({ error: 'ID non valido' });
        return;
    }

    const role = await Role.findByIdAndDelete(req.params.id);
    if (!role) {
        res.status(404).json({ error: 'Ruolo non trovato' });
        return;
    }

    await User.updateMany({ roles: role._id }, { $pull: { roles: role._id } });
    res.json({ message: 'Ruolo eliminato', role });
};