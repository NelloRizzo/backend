import mongoose, { Document, Schema } from 'mongoose';

export type EntryStatus = 'confirmed' | 'disqualified' | 'withdrawn';

export interface ITournamentEntry extends Document {
  tournament: mongoose.Types.ObjectId;
  team: mongoose.Types.ObjectId;
  status: EntryStatus;
  // Motivo obbligatorio in caso di squalifica o ritiro
  statusReason?: string | null;
  // Quota versata per questo specifico torneo
  paid: boolean;
  createdAt: Date;
  updatedAt: Date;
}

const tournamentEntrySchema = new Schema<ITournamentEntry>(
  {
    tournament: {
      type: Schema.Types.ObjectId,
      ref: 'Tournament',
      required: true,
    },
    team: {
      type: Schema.Types.ObjectId,
      ref: 'Team',
      required: true,
    },
    status: {
      type: String,
      enum: ['confirmed', 'disqualified', 'withdrawn'],
      default: 'confirmed',
    },
    statusReason: {
      type: String,
      trim: true,
      default: null,
    },
    paid: {
      type: Boolean,
      default: false,
    },
  },
  { timestamps: true }
);

// Una squadra può essere iscritta una sola volta per torneo
tournamentEntrySchema.index({ tournament: 1, team: 1 }, { unique: true });

// Motivo obbligatorio per squalifica e ritiro
tournamentEntrySchema.pre('save', async function () {
  if (
    (this.status === 'disqualified' || this.status === 'withdrawn') &&
    (!this.statusReason || this.statusReason.trim() === '')
  ) {
    throw new Error('Il motivo è obbligatorio in caso di squalifica o ritiro');
  }
});

export default mongoose.model<ITournamentEntry>('TournamentEntry', tournamentEntrySchema);