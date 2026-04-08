import { Request, Response } from 'express';
import mongoose from 'mongoose';
import Match from '../models/match.model';
import { generateRoundRobin, generateKnockout } from '../services/match-generator';

type IdParam = { id: string };
type TournamentParam = { tournamentId: string };

const isValidObjectId = (id: string) => mongoose.Types.ObjectId.isValid(id);

// ─── GET /api/matches/:tournamentId ───────────────────────────────────────────
// Tutti gli incontri di un torneo, con filtro opzionale per round e tipo

export const getMatches = async (
    req: Request<TournamentParam>,
    res: Response
): Promise<void> => {
    if (!isValidObjectId(req.params.tournamentId)) {
        res.status(400).json({ error: 'ID torneo non valido' });
        return;
    }

    const filter: Record<string, unknown> = { tournament: req.params.tournamentId };
    if (req.query.round) filter.round = Number(req.query.round);
    if (req.query.type) filter.type = req.query.type;
    if (req.query.status) filter.status = req.query.status;

    const matches = await Match.find(filter)
        .populate('team1', 'name player1 player2')
        .populate('team2', 'name player1 player2')
        .populate('winner', 'name')
        .sort({ round: 1, bracketPosition: 1 });

    res.json(matches);
};

// ─── GET /api/matches/match/:id ───────────────────────────────────────────────

export const getMatchById = async (req: Request<IdParam>, res: Response): Promise<void> => {
    if (!isValidObjectId(req.params.id)) {
        res.status(400).json({ error: 'ID non valido' });
        return;
    }

    const match = await Match.findById(req.params.id)
        .populate('team1', 'name player1 player2')
        .populate('team2', 'name player1 player2')
        .populate('winner', 'name')
        .populate('loser', 'name');

    if (!match) {
        res.status(404).json({ error: 'Incontro non trovato' });
        return;
    }

    res.json(match);
};

// ─── POST /api/matches/:tournamentId/generate ─────────────────────────────────
// Genera gli accoppiamenti per un torneo

export const generateMatches = async (
    req: Request<TournamentParam>,
    res: Response
): Promise<void> => {
    if (!isValidObjectId(req.params.tournamentId)) {
        res.status(400).json({ error: 'ID torneo non valido' });
        return;
    }

    const { seededTeamIds } = req.body as { seededTeamIds?: string[] };

    const tournamentId = req.params.tournamentId;
    const tournament = await import('../models/tournament.model').then((m) =>
        m.default.findById(tournamentId)
    );

    if (!tournament) {
        res.status(404).json({ error: 'Torneo non trovato' });
        return;
    }

    if (tournament.format === 'round_robin') {
        await generateRoundRobin(tournamentId);
    } else {
        await generateKnockout(tournamentId, seededTeamIds);
    }

    const matches = await Match.find({ tournament: tournamentId })
        .populate('team1', 'name player1 player2')
        .populate('team2', 'name player1 player2')
        .sort({ round: 1, bracketPosition: 1 });

    res.status(201).json({ message: 'Accoppiamenti generati', count: matches.length, matches });
};

// ─── PATCH /api/matches/match/:id/schedule ────────────────────────────────────
// Imposta la data/ora pianificata per un incontro

export const scheduleMatch = async (req: Request<IdParam>, res: Response): Promise<void> => {
    if (!isValidObjectId(req.params.id)) {
        res.status(400).json({ error: 'ID non valido' });
        return;
    }

    const { scheduledAt } = req.body as { scheduledAt: string };
    if (!scheduledAt) {
        res.status(400).json({ error: 'La data è obbligatoria' });
        return;
    }

    const match = await Match.findByIdAndUpdate(
        req.params.id,
        { scheduledAt: new Date(scheduledAt) },
        { new: true }
    )
        .populate('team1', 'name')
        .populate('team2', 'name');

    if (!match) {
        res.status(404).json({ error: 'Incontro non trovato' });
        return;
    }

    res.json(match);
};

// ─── DELETE /api/matches/:tournamentId ────────────────────────────────────────
// Elimina tutti gli accoppiamenti di un torneo (solo se nessuno è completato)

export const deleteMatches = async (
    req: Request<TournamentParam>,
    res: Response
): Promise<void> => {
    if (!isValidObjectId(req.params.tournamentId)) {
        res.status(400).json({ error: 'ID torneo non valido' });
        return;
    }

    const completed = await Match.countDocuments({
        tournament: req.params.tournamentId,
        status: 'completed',
    });

    if (completed > 0) {
        res.status(400).json({
            error: `Impossibile eliminare gli accoppiamenti: ${completed} incontri già completati`,
        });
        return;
    }

    const result = await Match.deleteMany({ tournament: req.params.tournamentId });
    res.json({ message: 'Accoppiamenti eliminati', deleted: result.deletedCount });
};