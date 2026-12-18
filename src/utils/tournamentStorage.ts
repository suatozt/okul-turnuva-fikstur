import { isSupabaseConfigured, supabase } from '../lib/supabase';
import type { TournamentState } from '../types/tournament';

const DEFAULT_TOURNAMENT_ID = 'default';
const TABLE_NAME = 'tournaments';

export interface LoadedTournamentResult {
  state: TournamentState | null;
  updatedAt: string | null;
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
 * Loads the current tournament state directly from Supabase.
 * Returns null if no record has been initialized in the database yet.
 */
export async function loadTournamentFromDb(
  tournamentId = DEFAULT_TOURNAMENT_ID
): Promise<LoadedTournamentResult> {
  const client = assertSupabaseClient();
  const { data, error } = await client
    .from(TABLE_NAME)
    .select('data, updated_at')
    .eq('id', tournamentId)
    .maybeSingle();

  if (error) {
    throw new Error(`Veritabanından turnuva yüklenemedi: ${error.message}`);
  }

  if (!data || !isValidTournamentState(data.data)) {
    return { state: null, updatedAt: null };
  }

  return {
    state: data.data,
    updatedAt: typeof data.updated_at === 'string' ? data.updated_at : null,
  };
}

/**
 * Persists the full tournament state directly to Supabase.
 */
export async function saveTournamentToDb(
  state: TournamentState,
  tournamentId = DEFAULT_TOURNAMENT_ID
): Promise<string> {
  const client = assertSupabaseClient();
  const updatedAt = new Date().toISOString();

  const { error } = await client.from(TABLE_NAME).upsert(
    {
      id: tournamentId,
      data: state,
      updated_at: updatedAt,
    },
    { onConflict: 'id' }
  );

  if (error) {
    throw new Error(`Veritabanına kaydedilemedi: ${error.message}`);
  }

  return updatedAt;
}

/**
 * Subscribes to live Supabase Realtime updates for the tournament record.
 */
export function subscribeTournamentUpdates(
  onUpdate: (state: TournamentState, updatedAt: string | null) => void,
  tournamentId = DEFAULT_TOURNAMENT_ID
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
        const record = payload.new as { data?: unknown; updated_at?: string } | null;
        if (record && isValidTournamentState(record.data)) {
          onUpdate(
            record.data,
            typeof record.updated_at === 'string' ? record.updated_at : null
          );
        }
      }
    )
    .subscribe();

  return () => {
    void supabase?.removeChannel(channel);
  };
}
