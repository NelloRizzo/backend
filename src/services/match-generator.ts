import mongoose from 'mongoose';
import Match from '../models/match.model';
import TournamentEntry from '../models/tournament-entry.model';
import Tournament from '../models/tournament.model';

// ─── Tipo interno per insertMany ──────────────────────────────────────────────

interface IMatchInput {
    tournament: string;
    team1: mongoose.Types.ObjectId;
    team2: mongoose.Types.ObjectId;
    type: 'round_robin' | 'knockout' | 'tiebreak';
    round: number;
    bracketPosition?: number;
}

// ─── Helpers ──────────────────────────────────────────────────────────────────

// Fisher-Yates shuffle — restituisce un nuovo array dello stesso tipo non-undefined
const shuffle = <T>(arr: T[]): T[] => {
    const a = [...arr];
    for (let i = a.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        const tmp = a[i] as T;
        a[i] = a[j] as T;
        a[j] = tmp;
    }
    return a;
};

// Restituisce le squadre confermate di un torneo
const getConfirmedTeams = async (
    tournamentId: string
): Promise<mongoose.Types.ObjectId[]> => {
    const entries = await TournamentEntry.find({
        tournament: tournamentId,
        status: 'confirmed',
    });
    return entries.map((e) => e.team as mongoose.Types.ObjectId);
};

// ─── Round Robin ──────────────────────────────────────────────────────────────

export const generateRoundRobin = async (tournamentId: string): Promise<void> => {
    const tournament = await Tournament.findById(tournamentId);
    if (!tournament) throw new Error('Torneo non trovato');
    if (tournament.format !== 'round_robin') throw new Error('Il torneo non è in formato round robin');
    if (tournament.phase !== 'in_progress') throw new Error('Il torneo deve essere in corso per generare gli accoppiamenti');

    const existing = await Match.countDocuments({ tournament: tournamentId, type: 'round_robin' });
    if (existing > 0) throw new Error('Gli accoppiamenti sono già stati generati per questo torneo');

    const teams = await getConfirmedTeams(tournamentId);
    if (teams.length < tournament.minTeams) {
        throw new Error(`Squadre insufficienti: servono almeno ${tournament.minTeams}, presenti ${teams.length}`);
    }

    const shuffled = shuffle(teams);
    const n = shuffled.length;
    const rounds = n - 1;
    const matches: IMatchInput[] = [];

    // Circle method — fixed = shuffled[0], gli altri ruotano
    for (let round = 0; round < rounds; round++) {
        const rotating = [
            ...shuffled.slice(1 + round),
            ...shuffled.slice(1, 1 + round),
        ];
        const current: mongoose.Types.ObjectId[] = [shuffled[0] as mongoose.Types.ObjectId, ...rotating as mongoose.Types.ObjectId[]];

        for (let i = 0; i < n / 2; i++) {
            const team1 = current[i] as mongoose.Types.ObjectId;
            const team2 = current[n - 1 - i] as mongoose.Types.ObjectId;

            // Andata
            matches.push({ tournament: tournamentId, team1, team2, type: 'round_robin', round: round + 1 });
            // Ritorno — squadre invertite
            matches.push({ tournament: tournamentId, team1: team2, team2: team1, type: 'round_robin', round: rounds + round + 1 });
        }
    }

    await Match.insertMany(matches);
};

// ─── Knockout ─────────────────────────────────────────────────────────────────

export const generateKnockout = async (
    tournamentId: string,
    seededTeamIds?: string[]
): Promise<void> => {
    const tournament = await Tournament.findById(tournamentId);
    if (!tournament) throw new Error('Torneo non trovato');
    if (tournament.format !== 'knockout') throw new Error('Il torneo non è in formato knockout');
    if (tournament.phase !== 'in_progress') throw new Error('Il torneo deve essere in corso per generare gli accoppiamenti');

    const existing = await Match.countDocuments({ tournament: tournamentId, type: 'knockout' });
    if (existing > 0) throw new Error('Gli accoppiamenti sono già stati generati per questo torneo');

    const confirmedTeams = await getConfirmedTeams(tournamentId);
    if (confirmedTeams.length < tournament.minTeams) {
        throw new Error(`Squadre insufficienti: servono almeno ${tournament.minTeams}, presenti ${confirmedTeams.length}`);
    }

    let seeded: mongoose.Types.ObjectId[];

    if (seededTeamIds && seededTeamIds.length > 0) {
        const confirmedSet = new Set(confirmedTeams.map((t) => t.toString()));
        const invalid = seededTeamIds.filter((id) => !confirmedSet.has(id));
        if (invalid.length > 0) {
            throw new Error(`Squadre non trovate o non confermate: ${invalid.join(', ')}`);
        }
        const seededObjs = seededTeamIds.map((id) => new mongoose.Types.ObjectId(id));
        const seededSet = new Set(seededTeamIds);
        const rest = shuffle(confirmedTeams.filter((t) => !seededSet.has(t.toString())));
        seeded = [...seededObjs, ...rest];
    } else {
        seeded = shuffle(confirmedTeams);
    }

    // Abbinamento: 1ª vs ultima, 2ª vs penultima, ecc.
    const matches: IMatchInput[] = [];
    const half = Math.floor(seeded.length / 2);

    for (let i = 0; i < half; i++) {
        const team1 = seeded[i] as mongoose.Types.ObjectId;
        const team2 = seeded[seeded.length - 1 - i] as mongoose.Types.ObjectId;
        matches.push({
            tournament: tournamentId,
            team1,
            team2,
            type: 'knockout',
            round: 1,
            bracketPosition: i + 1,
        });
    }

    await Match.insertMany(matches);
};