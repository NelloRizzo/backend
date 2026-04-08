import mongoose from 'mongoose';
import config from '../config/env';
import Role from '../models/role.model';
import User from '../models/user.model';

const seed = async (): Promise<void> => {
    await mongoose.connect(config.mongo.uri);
    console.log('MongoDB connesso');

    // ─── Ruoli ─────────────────────────────────────────────────────────────────

    const [adminRole, refereeRole] = await Promise.all([
        Role.findOneAndUpdate(
            { name: 'admin' },
            { name: 'admin', description: 'Amministratore del torneo' },
            { upsert: true, returnDocument: 'after' }
        ),
        Role.findOneAndUpdate(
            { name: 'referee' },
            { name: 'referee', description: 'Arbitro del torneo' },
            { upsert: true, returnDocument: 'after' }
        ),
    ]);

    console.log(`Ruolo creato/aggiornato: ${adminRole!.name}`);
    console.log(`Ruolo creato/aggiornato: ${refereeRole!.name}`);

    // ─── Utenti ────────────────────────────────────────────────────────────────
    // Nota: le password di seed sono volutamente semplici per lo sviluppo.
    // Cambiarle prima di andare in produzione.

    const usersToSeed = [
        {
            username: 'admin',
            email: 'admin@scopone.local',
            password: 'Admin1234!',
            roles: [adminRole!._id],
        },
        {
            username: 'referee',
            email: 'referee@scopone.local',
            password: 'Referee1234!',
            roles: [refereeRole!._id],
        },
    ];

    for (const data of usersToSeed) {
        const existing = await User.findOne({ username: data.username });
        if (existing) {
            console.log(`Utente già esistente, saltato: ${data.username}`);
            continue;
        }
        const user = new User(data);
        await user.save();
        console.log(`Utente creato: ${user.username}`);
    }

    console.log('\nSeed completato.');
    await mongoose.disconnect();
};

export const seedUsers = () =>
    seed().catch((err) => {
        console.error('Errore durante il seed:', err);
        process.exit(1);
    });