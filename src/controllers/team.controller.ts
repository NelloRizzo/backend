import { Request, Response } from 'express';
import mongoose from 'mongoose';
import Team from '../models/team.model';
import TournamentEntry from '../models/tournament-entry.model';
import Tournament from '../models/tournament.model';

// ─── Types ────────────────────────────────────────────────────────────────────

type IdParam = { id: string };
type TournamentTeamParam = { tournamentId: string; teamId: string };

const isValidObjectId = (id: string) => mongoose.Types.ObjectId.isValid(id);

// ─── CRUD Squadre ─────────────────────────────────────────────────────────────

// GET /api/teams
export const getTeams = async (_req: Request, res: Response): Promise<void> => {
    const teams = await Team.find().sort({ createdAt: 1 });
    res.json(teams);
};

// GET /api/teams/:id
export const getTeamById = async (req: Request<IdParam>, res: Response): Promise<void> => {
    if (!isValidObjectId(req.params.id)) {
        res.status(400).json({ error: 'ID non valido' });
        return;
    }
    const team = await Team.findById(req.params.id);
    if (!team) {
        res.status(404).json({ error: 'Squadra non trovata' });
        return;
    }
    res.json(team);
};

// POST /api/teams
export const createTeam = async (req: Request, res: Response): Promise<void> => {
    const { player1, player2, name } = req.body as {
        player1: string;
        player2: string;
        name?: string;
    };

    if (!player1 || !player2) {
        res.status(400).json({ error: 'I nomi di entrambi i giocatori sono obbligatori' });
        return;
    }

    const team = new Team({ player1, player2, name });
    await team.save();
    res.status(201).json(team);
};

// PUT /api/teams/:id — modifica consentita solo se non partecipa a tornei attivi
export const updateTeam = async (req: Request<IdParam>, res: Response): Promise<void> => {
    if (!isValidObjectId(req.params.id)) {
        res.status(400).json({ error: 'ID non valido' });
        return;
    }

    const team = await Team.findById(req.params.id);
    if (!team) {
        res.status(404).json({ error: 'Squadra non trovata' });
        return;
    }

    // Blocca la modifica se la squadra partecipa a un torneo in corso
    const activeEntry = await TournamentEntry.findOne({ team: team._id }).populate('tournament');
    if (activeEntry) {
        const tournament = activeEntry.tournament as unknown as { phase: string };
        if (tournament.phase !== 'registration' && tournament.phase !== 'completed') {
            res.status(400).json({ error: 'Impossibile modificare una squadra che partecipa a un torneo in corso' });
            return;
        }
    }

    const { player1, player2, name } = req.body as {
        player1?: string;
        player2?: string;
        name?: string;
    };

    if (player1) team.player1 = player1;
    if (player2) team.player2 = player2;
    if (name !== undefined) team.name = name ?? '';

    await team.save();
    res.json(team);
};

// DELETE /api/teams/:id
export const deleteTeam = async (req: Request<IdParam>, res: Response): Promise<void> => {
    if (!isValidObjectId(req.params.id)) {
        res.status(400).json({ error: 'ID non valido' });
        return;
    }

    const team = await Team.findById(req.params.id);
    if (!team) {
        res.status(404).json({ error: 'Squadra non trovata' });
        return;
    }

    // Blocca l'eliminazione se la squadra è iscritta a un torneo attivo
    const activeEntry = await TournamentEntry.findOne({ team: team._id }).populate('tournament');
    if (activeEntry) {
        const tournament = activeEntry.tournament as unknown as { phase: string };
        if (tournament.phase !== 'registration' && tournament.phase !== 'completed') {
            res.status(400).json({ error: 'Impossibile eliminare una squadra che partecipa a un torneo in corso' });
            return;
        }
    }

    await team.deleteOne();
    res.json({ message: 'Squadra eliminata', team });
};

// ─── Iscrizioni ai tornei ─────────────────────────────────────────────────────

// GET /api/teams/tournament/:tournamentId — squadre iscritte a un torneo
export const getTeamsByTournament = async (
    req: Request<{ tournamentId: string }>,
    res: Response
): Promise<void> => {
    if (!isValidObjectId(req.params.tournamentId)) {
        res.status(400).json({ error: 'ID torneo non valido' });
        return;
    }

    const entries = await TournamentEntry.find({ tournament: req.params.tournamentId })
        .populate('team')
        .sort({ createdAt: 1 });

    res.json(entries);
};

// POST /api/teams/tournament/:tournamentId/:teamId — iscrive una squadra a un torneo
export const registerTeamToTournament = async (
    req: Request<TournamentTeamParam>,
    res: Response
): Promise<void> => {
    const { tournamentId, teamId } = req.params;

    if (!isValidObjectId(tournamentId) || !isValidObjectId(teamId)) {
        res.status(400).json({ error: 'ID non valido' });
        return;
    }

    const tournament = await Tournament.findById(tournamentId);
    if (!tournament) {
        res.status(404).json({ error: 'Torneo non trovato' });
        return;
    }

    if (tournament.phase !== 'registration') {
        res.status(400).json({ error: 'Le iscrizioni sono chiuse: il torneo è già iniziato' });
        return;
    }

    const team = await Team.findById(teamId);
    if (!team) {
        res.status(404).json({ error: 'Squadra non trovata' });
        return;
    }

    const entry = new TournamentEntry({ tournament: tournamentId, team: teamId });
    await entry.save();
    await entry.populate('team');

    res.status(201).json(entry);
};

// PATCH /api/teams/tournament/:tournamentId/:teamId/status — cambia stato iscrizione
export const updateEntryStatus = async (
    req: Request<TournamentTeamParam>,
    res: Response
): Promise<void> => {
    const { tournamentId, teamId } = req.params;

    if (!isValidObjectId(tournamentId) || !isValidObjectId(teamId)) {
        res.status(400).json({ error: 'ID non valido' });
        return;
    }

    const { status, statusReason } = req.body as {
        status: 'confirmed' | 'disqualified' | 'withdrawn';
        statusReason?: string;
    };

    if (!['confirmed', 'disqualified', 'withdrawn'].includes(status)) {
        res.status(400).json({ error: 'Stato non valido. Valori ammessi: confirmed, disqualified, withdrawn' });
        return;
    }

    const tournament = await Tournament.findById(tournamentId);
    if (!tournament) {
        res.status(404).json({ error: 'Torneo non trovato' });
        return;
    }

    // La squalifica è consentita solo durante il torneo
    if (status === 'disqualified' && tournament.phase === 'registration') {
        res.status(400).json({ error: 'Non è possibile squalificare una squadra prima dell\'inizio del torneo' });
        return;
    }

    const entry = await TournamentEntry.findOne({ tournament: tournamentId, team: teamId });
    if (!entry) {
        res.status(404).json({ error: 'Iscrizione non trovata' });
        return;
    }

    entry.status = status;
    entry.statusReason = statusReason ?? null;
    await entry.save();
    await entry.populate('team');

    res.json(entry);
};

// PATCH /api/teams/tournament/:tournamentId/:teamId/paid — segna quota versata
export const markEntryPaid = async (
    req: Request<TournamentTeamParam>,
    res: Response
): Promise<void> => {
    const { tournamentId, teamId } = req.params;

    if (!isValidObjectId(tournamentId) || !isValidObjectId(teamId)) {
        res.status(400).json({ error: 'ID non valido' });
        return;
    }

    const entry = await TournamentEntry.findOne({ tournament: tournamentId, team: teamId });
    if (!entry) {
        res.status(404).json({ error: 'Iscrizione non trovata' });
        return;
    }

    entry.paid = true;
    await entry.save();
    await entry.populate('team');

    res.json(entry);
};

// DELETE /api/teams/tournament/:tournamentId/:teamId — rimuove iscrizione
export const removeTeamFromTournament = async (
    req: Request<TournamentTeamParam>,
    res: Response
): Promise<void> => {
    const { tournamentId, teamId } = req.params;

    if (!isValidObjectId(tournamentId) || !isValidObjectId(teamId)) {
        res.status(400).json({ error: 'ID non valido' });
        return;
    }

    const tournament = await Tournament.findById(tournamentId);
    if (!tournament) {
        res.status(404).json({ error: 'Torneo non trovato' });
        return;
    }

    if (tournament.phase !== 'registration') {
        res.status(400).json({ error: 'Impossibile rimuovere una squadra da un torneo già iniziato' });
        return;
    }

    const entry = await TournamentEntry.findOneAndDelete({ tournament: tournamentId, team: teamId });
    if (!entry) {
        res.status(404).json({ error: 'Iscrizione non trovata' });
        return;
    }

    res.json({ message: 'Iscrizione rimossa', entry });
};