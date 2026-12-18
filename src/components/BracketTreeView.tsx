import { Award, Crown } from 'lucide-react';
import type { GradeBracket, TournamentSettings } from '../types/tournament';
import { MatchCard } from './MatchCard';

interface BracketTreeViewProps {
  bracket: GradeBracket;
  settings: TournamentSettings;
  onSelectWinner: (matchId: string, winnerId: string) => void;
  searchQuery?: string;
  exportRef?: React.RefObject<HTMLDivElement | null>;
  readOnly?: boolean;
}

export function BracketTreeView({
  bracket,
  settings,
  onSelectWinner,
  searchQuery,
  exportRef,
  readOnly = false,
}: BracketTreeViewProps) {
  if (bracket.rounds.length === 0) {
    return (
      <div className="text-center py-12 text-slate-500">
        Bu kategoride katılımcı bulunmuyor.
      </div>
    );
  }

  return (
    <div className="bracket-scroll overflow-x-auto pb-4">
      <div
        ref={exportRef}
        className="inline-flex flex-col min-w-max bg-white p-6 rounded-2xl border border-slate-200"
      >
        {/* Export Header */}
        <div className="flex items-center justify-between border-b border-slate-200 pb-4 mb-6 gap-8">
          <div>
            <div className="text-xs font-bold uppercase tracking-widest text-emerald-600">
              {settings.schoolName || 'Okul Turnuva Sistemi'}
            </div>
            <h2 className="text-xl font-extrabold text-slate-900 mt-0.5">
              {settings.title} — {bracket.label} Fikstür Ağacı
            </h2>
          </div>
          <div className="text-right text-xs text-slate-500">
            <div className="font-semibold text-slate-700">{settings.dateText}</div>
            <div>{bracket.players.length} Katılımcı</div>
          </div>
        </div>

        {/* Columns for each round */}
        <div className="flex items-stretch gap-8">
          {bracket.rounds.map((round) => (
            <div key={round.index} className="flex flex-col w-64 shrink-0">
              <div className="mb-4 pb-2 border-b border-slate-200">
                <div className="text-sm font-extrabold text-slate-900">{round.name}</div>
                {round.subtitle && (
                  <div className="text-[11px] font-medium text-slate-500 mt-0.5">
                    {round.subtitle}
                  </div>
                )}
              </div>

              <div className="flex-1 flex flex-col justify-around gap-3">
                {round.matches.map((match) => (
                  <div key={match.id} className="relative">
                    <MatchCard
                      match={match}
                      onSelectWinner={onSelectWinner}
                      searchQuery={searchQuery}
                      compact={round.matches.length > 16}
                      readOnly={readOnly}
                    />
                  </div>
                ))}
              </div>
            </div>
          ))}

          {/* Champion Column */}
          <div className="flex flex-col w-64 shrink-0">
            <div className="mb-4 pb-2 border-b border-amber-200">
              <div className="text-sm font-extrabold text-amber-700 flex items-center gap-1.5">
                <Crown className="w-4 h-4 text-amber-500" />
                {bracket.label} Birincisi
              </div>
              <div className="text-[11px] font-medium text-amber-600/80 mt-0.5">
                Büyük Final Temsilcisi
              </div>
            </div>

            <div className="flex-1 flex flex-col justify-center">
              <div
                className={`rounded-2xl border-2 p-5 text-center transition-all ${
                  bracket.champion
                    ? 'border-amber-400 bg-gradient-to-b from-amber-50 to-white shadow-md'
                    : 'border-dashed border-slate-200 bg-slate-50/50'
                }`}
              >
                <div
                  className={`w-12 h-12 mx-auto rounded-full flex items-center justify-center mb-3 ${
                    bracket.champion
                      ? 'bg-amber-400 text-white shadow-sm'
                      : 'bg-slate-200 text-slate-400'
                  }`}
                >
                  <Award className="w-6 h-6" />
                </div>
                {bracket.champion ? (
                  <>
                    <div className="text-xs font-bold uppercase tracking-wider text-amber-600">
                      Şampiyon
                    </div>
                    <div className="text-base font-extrabold text-slate-900 mt-1">
                      {bracket.champion.fullName}
                    </div>
                    <div className="mt-2 inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-amber-100 text-amber-800 text-xs font-bold">
                      <span>{bracket.champion.className}</span>
                      {bracket.champion.schoolNo && (
                        <span>• #{bracket.champion.schoolNo}</span>
                      )}
                    </div>
                  </>
                ) : (
                  <div className="text-xs font-medium text-slate-400">
                    Final maçı tamamlandığında sınıf birincisi burada görünecek.
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
