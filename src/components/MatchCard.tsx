import { CheckCircle2, Trophy, UserCheck } from 'lucide-react';
import type { Match, Player } from '../types/tournament';

interface MatchCardProps {
  match: Match;
  onSelectWinner: (matchId: string, winnerId: string) => void;
  searchQuery?: string;
  compact?: boolean;
  accentColor?: string;
  readOnly?: boolean;
}

function isPlayerHighlighted(player: Player | null, query?: string): boolean {
  if (!player || !query || query.trim().length < 2) return false;
  const q = query.trim().toLocaleLowerCase('tr-TR');
  return (
    player.fullName.toLocaleLowerCase('tr-TR').includes(q) ||
    player.className.toLocaleLowerCase('tr-TR').includes(q) ||
    player.schoolNo.toLocaleLowerCase('tr-TR').includes(q)
  );
}

export function MatchCard({
  match,
  onSelectWinner,
  searchQuery,
  compact = false,
  readOnly = false,
}: MatchCardProps) {
  const canPlay = !readOnly && !match.isBye && Boolean(match.player1 && match.player2);

  const renderSlot = (
    player: Player | null,
    fallbackLabel: string | undefined,
    isBottom: boolean
  ) => {
    const isWinner = Boolean(player && match.winnerId === player.id);
    const isLoser = Boolean(player && match.winnerId && match.winnerId !== player.id);
    const highlighted = isPlayerHighlighted(player, searchQuery);

    if (match.isBye && isBottom) {
      return (
        <div
          className={`flex items-center justify-between px-3 ${
            compact ? 'py-1.5' : 'py-2'
          } bg-amber-50/70 text-amber-700 text-xs font-semibold`}
        >
          <span className="flex items-center gap-1.5">
            <UserCheck className="w-3.5 h-3.5 text-amber-600" />
            BAY — Doğrudan Üst Tur
          </span>
        </div>
      );
    }

    const clickable = canPlay && player !== null;

    return (
      <button
        type="button"
        disabled={!clickable}
        onClick={() => {
          if (clickable && player) {
            onSelectWinner(match.id, player.id);
          }
        }}
        title={
          clickable
            ? isWinner
              ? 'Seçimi geri almak için tıklayın'
              : `${player?.fullName} kazandı olarak işaretle`
            : undefined
        }
        className={`w-full text-left flex items-center justify-between gap-2 px-3 ${
          compact ? 'py-1.5' : 'py-2.5'
        } transition-all ${
          clickable ? 'cursor-pointer hover:bg-emerald-50/80' : 'cursor-default'
        } ${
          isWinner
            ? 'bg-emerald-50 text-emerald-950 font-semibold'
            : isLoser
              ? 'bg-slate-50/80 text-slate-400 line-through decoration-slate-300'
              : 'bg-white text-slate-800'
        } ${highlighted ? 'ring-2 ring-inset ring-amber-400 bg-amber-50!' : ''}`}
      >
        <div className="min-w-0 flex-1 flex items-center gap-2">
          {player ? (
            <>
              <span
                className={`shrink-0 inline-flex items-center justify-center px-2 py-0.5 rounded-md text-[11px] font-extrabold ${
                  isWinner
                    ? 'bg-emerald-600 text-white shadow-2xs'
                    : 'bg-indigo-50 text-indigo-700 border border-indigo-100'
                }`}
              >
                {player.className}
              </span>
              <span className="truncate text-[13px] leading-tight">
                {player.fullName}
              </span>
            </>
          ) : (
            <span className="text-xs italic text-slate-400 truncate">
              {fallbackLabel || 'Bekleniyor...'}
            </span>
          )}
        </div>

        <div className="shrink-0 flex items-center gap-1.5">
          {player?.schoolNo && (
            <span className="font-mono-num text-[11px] text-slate-400">
              #{player.schoolNo}
            </span>
          )}
          {isWinner && (
            <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
          )}
        </div>
      </button>
    );
  };

  return (
    <div
      className={`rounded-2xl border overflow-hidden shadow-xs transition-all ${
        match.winnerId && !match.isBye
          ? 'border-emerald-300 shadow-emerald-100/70'
          : match.isBye
            ? 'border-amber-200/90'
            : 'border-slate-200/90 hover:-translate-y-0.5 hover:shadow-md hover:border-emerald-300'
      } bg-white`}
    >
      <div
        className={`flex items-center justify-between px-3 py-1.5 border-b text-[10px] font-extrabold uppercase tracking-wider ${
          match.winnerId && !match.isBye
            ? 'bg-gradient-to-r from-emerald-50 to-teal-50 border-emerald-100 text-emerald-700'
            : match.isBye
              ? 'bg-gradient-to-r from-amber-50 to-orange-50/70 border-amber-100 text-amber-700'
              : 'bg-gradient-to-r from-slate-50 to-cyan-50/40 border-slate-100 text-slate-500'
        }`}
      >
        <span>Maç #{match.matchIndex + 1}</span>
        {match.winnerId && !match.isBye && (
          <span className="flex items-center gap-1 text-emerald-600">
            <Trophy className="w-3 h-3" />
            Tamamlandı
          </span>
        )}
        {match.isBye && <span className="text-amber-600">Bay Geçti</span>}
      </div>
      <div className="divide-y divide-slate-100">
        {renderSlot(match.player1, match.sourceLabel1, false)}
        {renderSlot(match.player2, match.sourceLabel2, true)}
      </div>
    </div>
  );
}
