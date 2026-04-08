import { Request, Response } from 'express';
import mongoose from 'mongoose';
import Tournament, { TournamentPhase, IPrizeEntry } from '../models/tournament.model';
import { deleteFromCloudinary } from '../middleware/upload.middleware';
import { asyncHandler } from '../middleware/errorHandler';

type IdParam = { id: string };

const isValidObjectId = (id: string) => mongoose.Types.ObjectId.isValid(id);
const PHASE_ORDER: TournamentPhase[] = ['registration', 'in_progress', 'completed'];

interface TournamentBody {
  name?: string;
  format?: 'round_robin' | 'knockout';
  startDate?: string;
  endDate?: string;
  location?: string;
  description?: string;
  rules?: string;
  posterUrl?: string;
  entryFee?: number;
  minTeams?: number;
  prizePool?: number;
  prizeDistribution?: IPrizeEntry[];
  tiebreak?: boolean;
}

// Parsa i campi che arrivano come stringhe in multipart/form-data
const parseBody = (raw: TournamentBody): TournamentBody => {
  const b = { ...raw };
  if (typeof b.prizeDistribution === 'string') {
    try { b.prizeDistribution = JSON.parse(b.prizeDistribution as unknown as string); }
    catch { b.prizeDistribution = []; }
  }
  if (typeof b.tiebreak === 'string') b.tiebreak = (b.tiebreak as unknown as string) === 'true';
  if (typeof b.minTeams === 'string') b.minTeams = parseInt(b.minTeams as unknown as string, 10);
  if (typeof b.prizePool === 'string') b.prizePool = parseInt(b.prizePool as unknown as string, 10);
  if (typeof b.entryFee === 'string') b.entryFee = parseFloat(b.entryFee as unknown as string);
  return b;
};

// ─── GET /api/tournaments ─────────────────────────────────────────────────────

export const getTournaments = asyncHandler(async (req: Request, res: Response) => {
  const filter: Record<string, unknown> = {};
  if (req.query.phase) filter.phase = req.query.phase;
  if (req.query.format) filter.format = req.query.format;
  const tournaments = await Tournament.find(filter).sort({ startDate: -1 });
  res.json(tournaments);
});

// ─── GET /api/tournaments/:id ─────────────────────────────────────────────────

export const getTournamentById = asyncHandler(async (req: Request, res: Response) => {
  const { id } = req.params as IdParam;
  if (!isValidObjectId(id)) { res.status(400).json({ error: 'ID non valido' }); return; }
  const tournament = await Tournament.findById(id);
  if (!tournament) { res.status(404).json({ error: 'Torneo non trovato' }); return; }
  res.json(tournament);
});

// ─── POST /api/tournaments ────────────────────────────────────────────────────

export const createTournament = asyncHandler(async (req: Request, res: Response) => {
  console.log('[createTournament] body:', JSON.stringify(req.body, null, 2));
  console.log('[createTournament] uploadedImage:', req.uploadedImage);
  const body = parseBody(req.body as TournamentBody);
  const { name, format, startDate, minTeams } = body;

  if (!name || !format || !startDate || !minTeams) {
    res.status(400).json({ error: 'Nome, formato, data di inizio e numero minimo di squadre sono obbligatori' });
    return;
  }
  if (!['round_robin', 'knockout'].includes(format)) {
    res.status(400).json({ error: 'Formato non valido. Valori ammessi: round_robin, knockout' });
    return;
  }

  const tournament = new Tournament({
    name,
    format,
    startDate: new Date(startDate),
    endDate: body.endDate ? new Date(body.endDate) : null,
    location: body.location ?? null,
    description: body.description ?? null,
    rules: body.rules ?? null,
    posterUrl: req.uploadedImage?.url ?? body.posterUrl ?? null,
    posterPublicId: req.uploadedImage?.publicId ?? null,
    entryFee: body.entryFee ?? null,
    minTeams,
    prizePool: body.prizePool ?? 0,
    prizeDistribution: body.prizeDistribution ?? [],
    tiebreak: body.tiebreak ?? false,
  });

  await tournament.save();
  res.status(201).json(tournament);
});

// ─── PUT /api/tournaments/:id ─────────────────────────────────────────────────

export const updateTournament = asyncHandler(async (req: Request, res: Response) => {
  const { id } = req.params as IdParam;
  if (!isValidObjectId(id)) { res.status(400).json({ error: 'ID non valido' }); return; }

  const tournament = await Tournament.findById(id);
  if (!tournament) { res.status(404).json({ error: 'Torneo non trovato' }); return; }
  if (tournament.phase !== 'registration') {
    res.status(400).json({ error: 'Il torneo è già iniziato e non può essere modificato' });
    return;
  }

  const body = parseBody(req.body as TournamentBody);

  if (body.name) tournament.name = body.name;
  if (body.format) tournament.format = body.format;
  if (body.startDate) tournament.startDate = new Date(body.startDate);
  if (body.endDate !== undefined)
    tournament.endDate = body.endDate ? new Date(body.endDate) : null;
  if (body.location !== undefined) tournament.location = body.location ?? null;
  if (body.description !== undefined) tournament.description = body.description ?? null;
  if (body.rules !== undefined) tournament.rules = body.rules ?? null;
  if (body.entryFee !== undefined) tournament.entryFee = body.entryFee ?? null;
  if (body.minTeams) tournament.minTeams = body.minTeams;
  if (body.prizePool !== undefined) tournament.prizePool = body.prizePool ?? 0;
  if (body.prizeDistribution !== undefined) tournament.prizeDistribution = body.prizeDistribution ?? [];
  if (body.tiebreak !== undefined) tournament.tiebreak = body.tiebreak ?? false;

  if (req.uploadedImage) {
    if (tournament.posterPublicId) await deleteFromCloudinary(tournament.posterPublicId);
    tournament.posterUrl = req.uploadedImage.url;
    tournament.posterPublicId = req.uploadedImage.publicId;
  } else if (body.posterUrl !== undefined) {
    tournament.posterUrl = body.posterUrl ?? null;
    tournament.posterPublicId = null;
  }

  await tournament.save();
  res.json(tournament);
});

// ─── PATCH /api/tournaments/:id/phase ─────────────────────────────────────────

export const advancePhase = asyncHandler(async (req: Request, res: Response) => {
  const { id } = req.params as IdParam;
  if (!isValidObjectId(id)) { res.status(400).json({ error: 'ID non valido' }); return; }

  const tournament = await Tournament.findById(id);
  if (!tournament) { res.status(404).json({ error: 'Torneo non trovato' }); return; }
  if (tournament.phase === 'completed') {
    res.status(400).json({ error: 'Il torneo è già completato' });
    return;
  }

  const currentIndex = PHASE_ORDER.indexOf(tournament.phase);
  const nextPhase = PHASE_ORDER[currentIndex + 1];
  if (!nextPhase) { res.status(400).json({ error: 'Fase successiva non disponibile' }); return; }

  tournament.phase = nextPhase;
  await tournament.save();
  res.json(tournament);
});

// ─── DELETE /api/tournaments/:id ──────────────────────────────────────────────

export const deleteTournament = asyncHandler(async (req: Request, res: Response) => {
  const { id } = req.params as IdParam;
  if (!isValidObjectId(id)) { res.status(400).json({ error: 'ID non valido' }); return; }

  const tournament = await Tournament.findById(id);
  if (!tournament) { res.status(404).json({ error: 'Torneo non trovato' }); return; }
  if (tournament.phase !== 'registration') {
    res.status(400).json({ error: 'Impossibile eliminare un torneo già iniziato' });
    return;
  }

  if (tournament.posterPublicId) await deleteFromCloudinary(tournament.posterPublicId);
  await tournament.deleteOne();
  res.json({ message: 'Torneo eliminato', tournament });
});