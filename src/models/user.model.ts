import mongoose, { Document, Schema } from 'mongoose';
import argon2 from 'argon2';

export interface IUser extends Document {
  username: string;
  email: string;
  password: string;
  roles: mongoose.Types.ObjectId[];
  active: boolean;
  createdAt: Date;
  updatedAt: Date;
  verifyPassword(plain: string): Promise<boolean>;
}

const userSchema = new Schema<IUser>(
  {
    username: {
      type: String,
      required: [true, 'Il nome utente è obbligatorio'],
      unique: true,
      trim: true,
    },
    email: {
      type: String,
      required: [true, "L'email è obbligatoria"],
      unique: true,
      trim: true,
      lowercase: true,
    },
    password: {
      type: String,
      required: [true, 'La password è obbligatoria'],
      minlength: [8, 'La password deve essere di almeno 8 caratteri'],
    },
    // Relazione molti-molti con Role
    roles: [
      {
        type: Schema.Types.ObjectId,
        ref: 'Role',
      },
    ],
    // Utente attivo o disabilitato dall'admin
    active: {
      type: Boolean,
      default: true,
    },
  },
  {
    timestamps: true,
    // Non restituire mai la password nelle query
    toJSON: {
      transform: (_doc, ret: Record<string, unknown>) => {
        ret.password = undefined;
        return ret;
      },
    },
  }
);

// Hash della password prima del salvataggio
userSchema.pre('save', async function () {
  if (!this.isModified('password')) return;
  this.password = await argon2.hash(this.password);
});

// Metodo per verificare la password
userSchema.methods.verifyPassword = async function (plain: string): Promise<boolean> {
  return argon2.verify(this.password, plain);
};

export default mongoose.model<IUser>('User', userSchema);