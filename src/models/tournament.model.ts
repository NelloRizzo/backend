import mongoose, { Document, Schema } from 'mongoose';

export type TournamentFormat = 'round_robin' | 'knockout';
export type TournamentPhase = 'registration' | 'in_progress' | 'completed';

export interface IPrizeEntry {
    position: number;
    points: number;
}

export interface ITournament extends Document {
    name: string;
    format: TournamentFormat;
    phase: TournamentPhase;
    startDate: Date;
    endDate?: Date | null;
    location?: string | null;
    description?: string | null;
    rules?: string | null;        // regolamento in markdown
    posterUrl?: string | null;    // URL locandina (immagine uploadata)
    posterPublicId?: string | null; // Cloudinary public_id (per la cancellazione)
    entryFee?: number | null;
    minTeams: number;
    prizePool: number;
    prizeDistribution: IPrizeEntry[];
    tiebreak: boolean;
    createdAt: Date;
    updatedAt: Date;
}

const prizeEntrySchema = new Schema<IPrizeEntry>(
    {
        position: { type: Number, required: true, min: 1 },
        points: { type: Number, required: true, min: 0 },
    },
    { _id: false }
);

const tournamentSchema = new Schema<ITournament>(
    {
        name: {
            type: String,
            required: [true, 'Il nome del torneo è obbligatorio'],
            trim: true,
        },
        format: {
            type: String,
            enum: ['round_robin', 'knockout'],
            required: [true, 'Il formato del torneo è obbligatorio'],
        },
        phase: {
            type: String,
            enum: ['registration', 'in_progress', 'completed'],
            default: 'registration',
        },
        startDate: {
            type: Date,
            required: [true, 'La data di inizio è obbligatoria'],
        },
        endDate: {
            type: Date,
            default: null,
        },
        location: {
            type: String,
            trim: true,
            default: null,
        },
        description: {
            type: String,
            trim: true,
            default: null,
        },
        // Regolamento completo in formato Markdown
        rules: {
            type: String,
            default: null,
        },
        posterUrl: {
            type: String,
            trim: true,
            default: null,
        },
        // Cloudinary public_id — necessario per eliminare l'immagine da Cloudinary
        posterPublicId: {
            type: String,
            trim: true,
            default: null,
        },
        entryFee: {
            type: Number,
            min: [0, 'La quota di iscrizione non può essere negativa'],
            default: null,
        },
        minTeams: {
            type: Number,
            required: [true, 'Il numero minimo di squadre è obbligatorio'],
            min: [4, 'Il numero minimo di squadre deve essere almeno 4'],
        },
        // Monte punti totale messo in palio dal torneo
        prizePool: {
            type: Number,
            required: [true, 'Il monte punti è obbligatorio'],
            min: [0, 'Il monte punti non può essere negativo'],
            default: 0,
        },
        // Top N posizioni che ricevono punti, con distribuzione proporzionale
        // Es. [{ position: 1, points: 100 }, { position: 2, points: 60 }, ...]
        // La somma dei points dovrebbe essere <= prizePool
        prizeDistribution: {
            type: [prizeEntrySchema],
            default: [],
        },
        // Se true, in caso di parità nel round robin si gioca uno spareggio
        tiebreak: {
            type: Boolean,
            default: false,
        },
    },
    { timestamps: true }
);

// endDate deve essere > startDate
tournamentSchema.pre('save', async function () {
    if (this.endDate && this.endDate <= this.startDate) {
        throw new Error('La data di fine deve essere successiva alla data di inizio');
    }

    // La somma dei punti distribuiti non può superare il prize pool
    if (this.prizeDistribution.length > 0) {
        const total = this.prizeDistribution.reduce((sum, e) => sum + e.points, 0);
        if (total > this.prizePool) {
            throw new Error(`La somma dei punti distribuiti (${total}) supera il monte punti (${this.prizePool})`);
        }
    }

    // Le posizioni nella distribuzione devono essere uniche e ordinate
    const positions = this.prizeDistribution.map((e) => e.position);
    const unique = new Set(positions);
    if (unique.size !== positions.length) {
        throw new Error('Le posizioni nella distribuzione punti devono essere uniche');
    }
});

export default mongoose.model<ITournament>('Tournament', tournamentSchema);