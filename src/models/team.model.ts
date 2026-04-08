import mongoose, { Document, Schema } from 'mongoose';

export interface ITeam extends Document {
  player1: string;
  player2: string;
  name: string;
  createdAt: Date;
  updatedAt: Date;
}

const teamSchema = new Schema<ITeam>(
  {
    player1: {
      type: String,
      required: [true, 'Il nome del giocatore 1 è obbligatorio'],
      trim: true,
    },
    player2: {
      type: String,
      required: [true, 'Il nome del giocatore 2 è obbligatorio'],
      trim: true,
    },
    // Opzionale: auto-generato dai nomi dei giocatori se non fornito
    name: {
      type: String,
      trim: true,
    },
  },
  { timestamps: true }
);

// Auto-genera il nome se non fornito
teamSchema.pre('save', async function () {
  if (!this.name || this.name.trim() === '') {
    this.name = `${this.player1} / ${this.player2}`;
  }
});

export default mongoose.model<ITeam>('Team', teamSchema);