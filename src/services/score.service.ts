import mongoose from 'mongoose';
import Match, { IGame, IManche, mancheNet } from '../models/match.model';
import TournamentEntry from '../models/tournament-entry.model';

const WIN_SCORE = 21;

// ─── Helpers ──────────────────────────────────────────────────────────────────

// Ricalcola score1/score2 e winner di un game in base alle manche
const recalcGame = (game: IGame): void => {
    game.score1 = game.manches.reduce((sum, m) => sum + mancheNet(m, 1), 0);
    game.score2 = game.manches.reduce((sum, m) => sum + mancheNet(m, 2), 0);

    // Il game è completato quando, dopo una manche, una squadra ha ≥ 21
    // e ha più punti dell'avversaria (in caso di sorpasso simultaneo)
    if (game.score1 >= WIN_SCORE || game.score2 >= WIN_SCORE) {
        if (game.score1 !== game.score2) {
            game.completed = true;
            game.winner = game.score1 > game.score2 ? 'team1' : 'team2';
        }
        // Se uguali continuano a giocare (si gioca un'altra manche)
    }
};

// Determina il vincitore dell'incontro (chi vince più game)
const resolveMatch = async (
    matchId: mongoose.Types.ObjectId | string
): Promise<void> => {
    const match = await Match.findById(matchId);
    if (!match) return;

    const completedGames = match.games.filter((g) => g.completed);
    const wins1 = completedGames.filter((g) => g.winner === 'team1').length;
    const wins2 = completedGames.filter((g) => g.winner === 'team2').length;
    const totalGames = match.type === 'tiebreak' ? 1 : 2;

    if (wins1 + wins2 === totalGames) {
        match.status = 'completed';
        match.completedAt = new Date();
        match.winner = wins1 > wins2 ? match.team1 : wins2 > wins1 ? match.team2 : null;
        match.loser = wins1 > wins2 ? match.team2 : wins2 > wins1 ? match.team1 : null;
        await match.save();
    }
};

// ─── Avvia un incontro ────────────────────────────────────────────────────────

export const startMatch = async (matchId: string): Promise<IMatch> => {
    const match = await Match.findById(matchId);
    if (!match) throw new Error('Incontro non trovato');
    if (match.status !== 'scheduled') throw new Error('L\'incontro è già iniziato o completato');

    // Verifica che le squadre non siano squalificate/ritirate
    const entries = await TournamentEntry.find({
        tournament: match.tournament,
        team: { $in: [match.team1, match.team2] },
    });
    for (const entry of entries) {
        if (entry.status !== 'confirmed') {
            throw new Error(`La squadra ${entry.team} non è più in gara (${entry.status})`);
        }
    }

    const totalGames = match.type === 'tiebreak' ? 1 : 2;
    match.games = Array.from({ length: totalGames }, () => ({
        manches: [],
        score1: 0,
        score2: 0,
        completed: false,
        winner: null,
    }));
    match.status = 'in_progress';
    await match.save();
    return match;
};

// ─── Aggiungi una manche a un game ────────────────────────────────────────────

export const addManche = async (
    matchId: string,
    gameIndex: number,       // 0 = primo game, 1 = secondo game
    mancheData: Omit<IManche, never>
): Promise<IMatchResult> => {
    const match = await Match.findById(matchId);
    if (!match) throw new Error('Incontro non trovato');
    if (match.status !== 'in_progress') throw new Error('L\'incontro non è in corso');

    const game = match.games[gameIndex];
    if (!game) throw new Error(`Game ${gameIndex + 1} non trovato`);
    if (game.completed) throw new Error(`Il game ${gameIndex + 1} è già completato`);

    // Aggiunge la manche e ricalcola il punteggio
    game.manches.push(mancheData);
    recalcGame(game);
    match.markModified('games');

    await match.save();

    // Se tutti i game sono completati, chiude l'incontro
    if (match.games.every((g) => g.completed)) {
        await resolveMatch(match._id as mongoose.Types.ObjectId);
        const updated = await Match.findById(matchId)
            .populate('winner', 'name')
            .populate('loser', 'name');
        return { match: updated!, gameCompleted: true, matchCompleted: true };
    }

    return { match, gameCompleted: game.completed, matchCompleted: false };
};

// ─── Rimuovi l'ultima manche (correzione errore arbitro) ──────────────────────

export const removeLastManche = async (
    matchId: string,
    gameIndex: number
): Promise<IMatch> => {
    const match = await Match.findById(matchId);
    if (!match) throw new Error('Incontro non trovato');
    if (match.status !== 'in_progress') throw new Error('L\'incontro non è in corso');

    const game = match.games[gameIndex];
    if (!game) throw new Error(`Game ${gameIndex + 1} non trovato`);
    if (game.completed) throw new Error(`Il game ${gameIndex + 1} è già completato, non si può correggere`);
    if (game.manches.length === 0) throw new Error('Nessuna manche da rimuovere');

    game.manches.pop();
    recalcGame(game);
    match.markModified('games');
    await match.save();
    return match;
};

// ─── Types ────────────────────────────────────────────────────────────────────

import { IMatch } from '../models/match.model';

interface IMatchResult {
    match: IMatch;
    gameCompleted: boolean;
    matchCompleted: boolean;
}