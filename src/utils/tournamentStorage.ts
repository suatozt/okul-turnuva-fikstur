import { isSupabaseConfigured, supabase } from '../lib/supabase';
import type { TournamentState } from '../types/tournament';

export const DEFAULT_TOURNAMENT_ID = 'default';
const TABLE_NAME = 'tournaments';

export interface TournamentSummary {
  id: string;
  title: string;
  schoolName: string;
  dateText: string;
  playerCount: number;
  gradeCount: number;
  completedMatches: number;
  totalMatches: number;
  championName: string | null;
  updatedAt: string;
}

export interface LoadedTournamentResult {
  state: TournamentState | null;
  hasPrevious: boolean;
  updatedAt: string | null;
}

export class TournamentConflictError extends Error {
  constructor(
    message = 'Başka bir yönetici az önce değişiklik yaptı. Çakışmayı önlemek için güncel veriler yüklendi.'
  ) {
    super(message);
    this.name = 'TournamentConflictError';
  }
}

function assertSupabaseClient() {
  if (!isSupabaseConfigured || !supabase) {
    throw new Error(
      'Supabase bağlantısı yapılandırılmamış. Vercel ortam değişkenlerine VITE_SUPABASE_URL ve VITE_SUPABASE_ANON_KEY ekleyin.'
    );
  }
  return supabase;
}

function isValidTournamentState(value: unknown): value is TournamentState {
  if (!value || typeof value !== 'object') return false;
  const candidate = value as Partial<TournamentState>;
  return Boolean(candidate.gradeOrder && candidate.gradeBrackets);
}

/**
 * Lists all tournaments stored in Supabase ordered by most recently updated.
 */
export async function listTournamentsFromDb(): Promise<TournamentSummary[]> {
  const client = assertSupabaseClient();
  const { data, error } = await client
    .from(TABLE_NAME)
    .select('id, data, updated_at')
    .order('updated_at', { ascending: false });

  if (error) {
    throw new Error(`Turnuva listesi alınamadı: ${error.message}`);
  }

  return (data || []).map((row) => {
    const state = row.data as Partial<TournamentState> | null;
    const brackets = state?.gradeBrackets ? Object.values(state.gradeBrackets) : [];
    let completedMatches = 0;
    let totalMatches = 0;

    for (const b of brackets) {
      for (const r of b.rounds || []) {
        for (const m of r.matches || []) {
          if (!m.isBye) {
            totalMatches += 1;
            if (m.winnerId) completedMatches += 1;
          }
        }
      }
    }

    return {
      id: String(row.id),
      title: state?.settings?.title || String(row.id),
      schoolName: state?.settings?.schoolName || '',
      dateText: state?.settings?.dateText || '',
      playerCount: Array.isArray(state?.players) ? state.players.length : 0,
      gradeCount: Array.isArray(state?.gradeOrder) ? state.gradeOrder.length : 0,
      completedMatches,
      totalMatches,
      championName: state?.grandFinale?.champion?.fullName || null,
      updatedAt: typeof row.updated_at === 'string' ? row.updated_at : '',
    };
  });
}

/**
 * Loads a tournament state directly from Supabase.
 * Returns null if no record exists for the given tournamentId.
 */
export async function loadTournamentFromDb(
  tournamentId = DEFAULT_TOURNAMENT_ID
): Promise<LoadedTournamentResult> {
  const client = assertSupabaseClient();
  const { data, error } = await client
    .from(TABLE_NAME)
    .select('data, previous_data, updated_at')
    .eq('id', tournamentId)
    .maybeSingle();

  if (error) {
    throw new Error(`Veritabanından turnuva yüklenemedi: ${error.message}`);
  }

  if (!data || !isValidTournamentState(data.data)) {
    return { state: null, hasPrevious: false, updatedAt: null };
  }

  return {
    state: data.data,
    hasPrevious: isValidTournamentState(data.previous_data),
    updatedAt: typeof data.updated_at === 'string' ? data.updated_at : null,
  };
}

export interface SaveTournamentOptions {
  expectedUpdatedAt?: string | null;
  previousState?: TournamentState | null;
}

/**
 * Persists the tournament state directly to Supabase with optimistic concurrency control.
 */
export async function saveTournamentToDb(
  state: TournamentState,
  tournamentId = DEFAULT_TOURNAMENT_ID,
  options: SaveTournamentOptions = {}
): Promise<string> {
  const client = assertSupabaseClient();
  const nextUpdatedAt = new Date().toISOString();
  const { expectedUpdatedAt, previousState } = options;

  if (expectedUpdatedAt) {
    const updatePayload: {
      data: TournamentState;
      updated_at: string;
      previous_data?: TournamentState | null;
    } = {
      data: state,
      updated_at: nextUpdatedAt,
    };

    if (previousState !== undefined) {
      updatePayload.previous_data = previousState;
    }

    const { data, error } = await client
      .from(TABLE_NAME)
      .update(updatePayload)
      .eq('id', tournamentId)
      .eq('updated_at', expectedUpdatedAt)
      .select('updated_at');

    if (error) {
      throw new Error(`Veritabanına kaydedilemedi: ${error.message}`);
    }

    if (!data || data.length === 0) {
      throw new TournamentConflictError();
    }

    return typeof data[0].updated_at === 'string'
      ? data[0].updated_at
      : nextUpdatedAt;
  }

  const { data, error } = await client
    .from(TABLE_NAME)
    .upsert(
      {
        id: tournamentId,
        data: state,
        previous_data: previousState ?? null,
        updated_at: nextUpdatedAt,
      },
      { onConflict: 'id' }
    )
    .select('updated_at');

  if (error) {
    throw new Error(`Veritabanına kaydedilemedi: ${error.message}`);
  }

  return data?.[0] && typeof data[0].updated_at === 'string'
    ? data[0].updated_at
    : nextUpdatedAt;
}

/**
 * Restores the previous tournament snapshot stored in Supabase (1-step online undo).
 */
export async function restorePreviousTournamentFromDb(
  tournamentId = DEFAULT_TOURNAMENT_ID,
  expectedUpdatedAt?: string | null
): Promise<{ state: TournamentState; updatedAt: string }> {
  const client = assertSupabaseClient();
  const { data, error } = await client
    .from(TABLE_NAME)
    .select('data, previous_data, updated_at')
    .eq('id', tournamentId)
    .maybeSingle();

  if (error) {
    throw new Error(`Önceki yedek okunamadı: ${error.message}`);
  }

  if (!data || !isValidTournamentState(data.previous_data)) {
    throw new Error('Geri alınabilecek önceki bir kayıt bulunamadı.');
  }

  if (expectedUpdatedAt && data.updated_at !== expectedUpdatedAt) {
    throw new TournamentConflictError();
  }

  const restoredState = data.previous_data;
  const currentAsPrevious = isValidTournamentState(data.data) ? data.data : null;
  const nextUpdatedAt = new Date().toISOString();

  const { data: updatedRows, error: updateError } = await client
    .from(TABLE_NAME)
    .update({
      data: restoredState,
      previous_data: currentAsPrevious,
      updated_at: nextUpdatedAt,
    })
    .eq('id', tournamentId)
    .eq('updated_at', data.updated_at)
    .select('updated_at');

  if (updateError) {
    throw new Error(`Geri alma kaydedilemedi: ${updateError.message}`);
  }

  if (!updatedRows || updatedRows.length === 0) {
    throw new TournamentConflictError();
  }

  return {
    state: restoredState,
    updatedAt:
      typeof updatedRows[0].updated_at === 'string'
        ? updatedRows[0].updated_at
        : nextUpdatedAt,
  };
}

/**
 * Subscribes to live Supabase Realtime updates for a tournament record.
 */
export function subscribeTournamentUpdates(
  tournamentId: string,
  onUpdate: (
    state: TournamentState,
    updatedAt: string | null,
    hasPrevious: boolean
  ) => void
): () => void {
  if (!isSupabaseConfigured || !supabase) {
    return () => {};
  }

  const channel = supabase
    .channel(`tournament-sync-${tournamentId}`)
    .on(
      'postgres_changes',
      {
        event: '*',
        schema: 'public',
        table: TABLE_NAME,
        filter: `id=eq.${tournamentId}`,
      },
      (payload) => {
        const record = payload.new as {
          data?: unknown;
          previous_data?: unknown;
          updated_at?: string;
        } | null;
        if (record && isValidTournamentState(record.data)) {
          onUpdate(
            record.data,
            typeof record.updated_at === 'string' ? record.updated_at : null,
            isValidTournamentState(record.previous_data)
          );
        }
      }
    )
    .subscribe();

  return () => {
    void supabase?.removeChannel(channel);
  };
}

/**
 * Deletes a tournament record from Supabase (admin only).
 */
export async function deleteTournamentFromDb(tournamentId: string): Promise<void> {
  const client = assertSupabaseClient();
  const { error } = await client
    .from(TABLE_NAME)
    .delete()
    .eq('id', tournamentId);

  if (error) {
    throw new Error(`Turnuva silinemedi: ${error.message}`);
  }
}

/**
 * Generates a URL-safe slug ID from a tournament title.
 */
export function slugifyTournamentId(title: string): string {
  const map: Record<string, string> = {
    ç: 'c',
    ğ: 'g',
    ı: 'i',
    İ: 'i',
    ö: 'o',
    ş: 's',
    ü: 'u',
  };
  const normalized = title
    .split('')
    .map((ch) => map[ch] ?? ch)
    .join('')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');

  return normalized ? `${normalized}-${Date.now().toString(36).slice(-4)}` : `turnuva-${Date.now().toString(36)}`;
}
