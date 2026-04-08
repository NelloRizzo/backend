import { Request, Response } from 'express';
import { startMatch, addManche, removeLastManche } from '../services/score.service';
import Match from '../models/match.model';
import mongoose from 'mongoose';
import { IManche } from '../models/match.model';

type IdParam = { id: string };
type GameParam = { id: string; gameIndex: string };

const isValidObjectId = (id: string) => mongoose.Types.ObjectId.isValid(id);

// ─── PATCH /api/scores/:id/start ─────────────────────────────────────────────
// Avvia un incontro — inizializza i game e porta lo status a in_progress

export const startMatchHandler = async (req: Request<IdParam>, res: Response): Promise<void> => {
    if (!isValidObjectId(req.params.id)) {
        res.status(400).json({ error: 'ID non valido' });
        return;
    }
    const match = await startMatch(req.params.id);
    res.json(match);
};

// ─── POST /api/scores/:id/game/:gameIndex/manche ──────────────────────────────
// Aggiunge una manche al game specificato
// Body: { points1, points2, penalties1?, penalties2? }

export const addMancheHandler = async (
    req: Request<GameParam>,
    res: Response
): Promise<void> => {
    if (!isValidObjectId(req.params.id)) {
        res.status(400).json({ error: 'ID non valido' });
        return;
    }

    const gameIndex = parseInt(req.params.gameIndex, 10);
    if (isNaN(gameIndex) || gameIndex < 0) {
        res.status(400).json({ error: 'Indice game non valido' });
        return;
    }

    const { points1, points2, penalties1 = 0, penalties2 = 0 } = req.body as {
        points1: number;
        points2: number;
        penalties1?: number;
        penalties2?: number;
    };

    if (points1 === undefined || points2 === undefined) {
        res.status(400).json({ error: 'points1 e points2 sono obbligatori' });
        return;
    }

    if (points1 < 0 || points2 < 0 || penalties1 < 0 || penalties2 < 0) {
        res.status(400).json({ error: 'I punteggi non possono essere negativi' });
        return;
    }

    const manche: IManche = { points1, points2, penalties1, penalties2 };
    const result = await addManche(req.params.id, gameIndex, manche);

    res.json({
        match: result.match,
        gameCompleted: result.gameCompleted,
        matchCompleted: result.matchCompleted,
    });
};

// ─── DELETE /api/scores/:id/game/:gameIndex/manche ────────────────────────────
// Rimuove l'ultima manche (correzione errore arbitro)

export const removeLastMancheHandler = async (
    req: Request<GameParam>,
    res: Response
): Promise<void> => {
    if (!isValidObjectId(req.params.id)) {
        res.status(400).json({ error: 'ID non valido' });
        return;
    }

    const gameIndex = parseInt(req.params.gameIndex, 10);
    if (isNaN(gameIndex) || gameIndex < 0) {
        res.status(400).json({ error: 'Indice game non valido' });
        return;
    }

    const match = await removeLastManche(req.params.id, gameIndex);
    res.json(match);
};

// ─── GET /api/scores/:id ──────────────────────────────────────────────────────
// Stato corrente di un incontro con tutti i punteggi

export const getMatchScore = async (req: Request<IdParam>, res: Response): Promise<void> => {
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