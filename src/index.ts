import express from 'express';
import cors from 'cors';
import config from './config/env';
import connectDB from './config/db';
import usersRouter from './routes/users.route';
import tournamentsRouter from './routes/tournaments.route';
import teamsRouter from './routes/teams.routes';
import matchesRouter from './routes/matches.routes';
import scoresRouter from './routes/scores.routes';
import { errorHandler } from './middleware/errorHandler';

const app = express();

// ─── Middleware ───────────────────────────────────────────────────────────────
app.use(cors({
    origin: config.cors.clientUrl,
    methods: ['GET', 'POST', 'PUT', 'DELETE', 'PATCH'],
    allowedHeaders: ['Content-Type', 'Authorization'],
}));
app.use(express.json());
app.use(errorHandler);

// ─── Routes ───────────────────────────────────────────────────────────────────
app.use('/api/users', usersRouter);
app.use('/api/tournaments', tournamentsRouter);
app.use('/api/teams', teamsRouter);
app.use('/api/matches', matchesRouter);
app.use('/api/scores', scoresRouter);

// ─── Health check ─────────────────────────────────────────────────────────────
app.get('/api/health', (_req, res) => {
    res.json({ status: 'ok', env: config.node.env });
});

// ─── Start ────────────────────────────────────────────────────────────────────
const start = async (): Promise<void> => {
    await connectDB();
    app.listen(config.app.port, () => {
        console.log(`Server in ascolto su http://localhost:${config.app.port}`);
    });
};

start();