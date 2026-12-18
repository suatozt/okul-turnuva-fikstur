import { Eye, EyeOff, FileText, Image as ImageIcon } from 'lucide-react';
import { useState } from 'react';
import type { GradeBracket, TournamentSettings } from '../types/tournament';
import { MatchCard } from './MatchCard';

interface RoundListViewProps {
  bracket: GradeBracket;
  settings: TournamentSettings;
  onSelectWinner: (matchId: string, winnerId: string) => void;
  searchQuery?: string;
  readOnly?: boolean;
}

export function RoundListView({
  bracket,
  settings,
  onSelectWinner,
  searchQuery,
  readOnly = false,
}: RoundListViewProps) {
  const [selectedRoundIdx, setSelectedRoundIdx] = useState(0);
  const [hideByes, setHideByes] = useState(false);
  const [exporting, setExporting] = useState(false);

  const safeRoundIdx = Math.min(selectedRoundIdx, Math.max(0, bracket.rounds.length - 1));
  const round = bracket.rounds[safeRoundIdx];

  if (!round) {
    return (
      <div className="text-center py-12 text-slate-500">
        Bu kategoride tur bilgisi bulunmuyor.
      </div>
    );
  }

  const displayedMatches = hideByes
    ? round.matches.filter((m) => !m.isBye)
    : round.matches;

  const handleExportPdf = async () => {
    setExporting(true);
    try {
      const { exportGradeRoundPdf } = await import('../utils/exportUtils');
      await exportGradeRoundPdf(settings, bracket, safeRoundIdx);
    } finally {
      setExporting(false);
    }
  };

  const handleExportPng = async () => {
    setExporting(true);
    try {
      const { exportGradeRoundPng } = await import('../utils/exportUtils');
      await exportGradeRoundPng(settings, bracket, safeRoundIdx);
    } finally {
      setExporting(false);
    }
  };

  return (
    <div className="space-y-4">
      {/* Round selector & actions */}
      <div className="flex flex-wrap items-center justify-between gap-3 bg-white p-3 rounded-2xl border border-slate-200 shadow-xs">
        <div className="flex flex-wrap items-center gap-1.5">
          {bracket.rounds.map((r, idx) => {
            const active = idx === safeRoundIdx;
            const completedCount = r.matches.filter((m) => m.winnerId && !m.isBye).length;
            const realCount = r.matches.filter((m) => !m.isBye).length;
            return (
              <button
                key={r.index}
                type="button"
                onClick={() => setSelectedRoundIdx(idx)}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer flex items-center gap-1.5 ${
                  active
                    ? 'bg-slate-900 text-white shadow-xs'
                    : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                }`}
              >
                <span>{r.name}</span>
                {realCount > 0 && (
                  <span
                    className={`px-1.5 py-0.2 rounded-full text-[10px] ${
                      active
                        ? 'bg-white/20 text-white'
                        : completedCount === realCount
                          ? 'bg-emerald-100 text-emerald-700'
                          : 'bg-slate-200 text-slate-600'
                    }`}
                  >
                    {completedCount}/{realCount}
                  </span>
                )}
              </button>
            );
          })}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {round.matches.some((m) => m.isBye) && (
            <button
              type="button"
              onClick={() => setHideByes((v) => !v)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 cursor-pointer"
            >
              {hideByes ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}
              {hideByes ? 'Bay Geçenleri Göster' : 'Bay Geçenleri Gizle'}
            </button>
          )}

          <button
            type="button"
            disabled={exporting}
            onClick={handleExportPng}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 cursor-pointer disabled:opacity-50"
          >
            <ImageIcon className="w-3.5 h-3.5 text-indigo-600" />
            Görsel (PNG)
          </button>

          <button
            type="button"
            disabled={exporting}
            onClick={handleExportPdf}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold bg-emerald-600 text-white hover:bg-emerald-700 cursor-pointer disabled:opacity-50"
          >
            <FileText className="w-3.5 h-3.5" />
            Bu Turu PDF İndir
          </button>
        </div>
      </div>

      <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs">
        <div className="flex flex-wrap items-center justify-between gap-2 pb-4 mb-4 border-b border-slate-100">
          <div>
            <div className="text-[11px] font-bold uppercase tracking-wider text-emerald-600">
              {settings.schoolName || 'Okul Turnuva Sistemi'} • {settings.title}
            </div>
            <h3 className="text-lg font-extrabold text-slate-900">
              {bracket.label} — {round.name}
            </h3>
            {round.subtitle && (
              <p className="text-xs text-slate-500 mt-0.5">{round.subtitle}</p>
            )}
          </div>
          <div className="text-xs font-semibold text-slate-500">
            {displayedMatches.length} Eşleşme Gösteriliyor
          </div>
        </div>

        {displayedMatches.length === 0 ? (
          <div className="py-10 text-center text-sm text-slate-500">
            Gösterilecek aktif maç bulunmuyor.
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3.5">
            {displayedMatches.map((match) => (
              <MatchCard
                key={match.id}
                match={match}
                onSelectWinner={onSelectWinner}
                searchQuery={searchQuery}
                readOnly={readOnly}
              />
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
