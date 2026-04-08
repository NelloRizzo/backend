import mongoose, { Document, Schema } from 'mongoose';

export type MatchStatus = 'scheduled' | 'in_progress' | 'completed';
export type MatchType = 'round_robin' | 'knockout' | 'tiebreak';

// Singola manche: punti di gioco e penalità per ciascuna squadra
export interface IManche {
    points1: number;      // punti di gioco team1
    points2: number;      // punti di gioco team2
    penalties1: number;   // penalità team1 (sottratte ai punti di gioco)
    penalties2: number;   // penalità team2 (sottratte ai punti di gioco)
}

// Punteggio netto di una manche = points - penalties
export const mancheNet = (m: IManche, team: 1 | 2): number =>
    Math.max(0, team === 1 ? m.points1 - m.penalties1 : m.points2 - m.penalties2);

// Una partita (game) all'interno dell'incontro — vinta da chi raggiunge 21
export interface IGame {
    manches: IManche[];
    score1: number;   // somma netta team1 (calcolata)
    score2: number;   // somma netta team2 (calcolata)
    completed: boolean;
    winner?: 'team1' | 'team2' | null;
}

export interface IMatch extends Document {
    tournament: mongoose.Types.ObjectId;
    team1: mongoose.Types.ObjectId;
    team2: mongoose.Types.ObjectId;
    type: MatchType;
    round: number;
    bracketPosition?: number | null;
    games: IGame[];
    status: MatchStatus;
    winner?: mongoose.Types.ObjectId | null;
    loser?: mongoose.Types.ObjectId | null;
    scheduledAt?: Date | null;
    completedAt?: Date | null;
    createdAt: Date;
    updatedAt: Date;
}

const mancheSchema = new Schema<IManche>(
    {
        points1: { type: Number, default: 0, min: 0 },
        points2: { type: Number, default: 0, min: 0 },
        penalties1: { type: Number, default: 0, min: 0 },
        penalties2: { type: Number, default: 0, min: 0 },
    },
    { _id: false }
);

const gameSchema = new Schema<IGame>(
    {
        manches: { type: [mancheSchema], default: [] },
        score1: { type: Number, default: 0 },
        score2: { type: Number, default: 0 },
        completed: { type: Boolean, default: false },
        winner: { type: String, enum: ['team1', 'team2', null], default: null },
    },
    { _id: false }
);

const matchSchema = new Schema<IMatch>(
    {
        tournament: { type: Schema.Types.ObjectId, ref: 'Tournament', required: true },
        team1: { type: Schema.Types.ObjectId, ref: 'Team', required: true },
        team2: { type: Schema.Types.ObjectId, ref: 'Team', required: true },
        type: {
            type: String,
            enum: ['round_robin', 'knockout', 'tiebreak'],
            required: true,
        },
        round: { type: Number, required: true, min: 1 },
        bracketPosition: { type: Number, default: null },
        // Ogni incontro ha 2 game (o 1 per tiebreak)
        games: { type: [gameSchema], default: [] },
        status: {
            type: String,
            enum: ['scheduled', 'in_progress', 'completed'],
            default: 'scheduled',
        },
        winner: { type: Schema.Types.ObjectId, ref: 'Team', default: null },
        loser: { type: Schema.Types.ObjectId, ref: 'Team', default: null },
        scheduledAt: { type: Date, default: null },
        completedAt: { type: Date, default: null },
    },
    { timestamps: true }
);

matchSchema.index({ tournament: 1, round: 1, type: 1 });

matchSchema.pre('save', async function () {
    if (this.team1.equals(this.team2)) {
        throw new Error('Una squadra non può affrontare se stessa');
    }
});

export default mongoose.model<IMatch>('Match', matchSchema);