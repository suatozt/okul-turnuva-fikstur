import { Crown, FileText, Image as ImageIcon, Medal, Trophy } from 'lucide-react';
import { useState } from 'react';
import type { GradeBracket, GrandFinale, TournamentSettings } from '../types/tournament';
import { MatchCard } from './MatchCard';

interface GrandFinaleViewProps {
  gradeBrackets: Record<string, GradeBracket>;
  gradeOrder: string[];
  finale: GrandFinale;
  settings: TournamentSettings;
  onSelectWinner: (matchId: string, winnerId: string) => void;
  readOnly?: boolean;
}

export function GrandFinaleView({
  gradeBrackets,
  gradeOrder,
  finale,
  settings,
  onSelectWinner,
  readOnly = false,
}: GrandFinaleViewProps) {
  const [exporting, setExporting] = useState(false);

  const handleExportPng = async () => {
    setExporting(true);
    try {
      const { exportGrandFinalePng } = await import('../utils/exportUtils');
      await exportGrandFinalePng(settings, finale);
    } finally {
      setExporting(false);
    }
  };

  const handleExportPdf = async () => {
    setExporting(true);
    try {
      const { exportGrandFinalePdf } = await import('../utils/exportUtils');
      await exportGrandFinalePdf(settings, finale);
    } finally {
      setExporting(false);
    }
  };

  return (
    <div className="space-y-5">
      {/* Action Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 bg-white p-3.5 rounded-2xl border border-slate-200 shadow-xs">
        <div className="flex items-center gap-2.5">
          <div className="w-9 h-9 rounded-xl bg-amber-100 text-amber-600 flex items-center justify-center">
            <Crown className="w-5 h-5" />
          </div>
          <div>
            <h2 className="text-sm font-extrabold text-slate-900">
              Okul Şampiyonluğu — Büyük Final
            </h2>
            <p className="text-xs text-slate-500">
              Her sınıf kademesinin birincileri yarı final ve finalde karşılaşır.
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            disabled={exporting}
            onClick={handleExportPng}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 cursor-pointer disabled:opacity-50"
          >
            <ImageIcon className="w-3.5 h-3.5 text-indigo-600" />
            Görsel (PNG) İndir
          </button>
          <button
            type="button"
            disabled={exporting}
            onClick={handleExportPdf}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold bg-emerald-600 text-white hover:bg-emerald-700 cursor-pointer disabled:opacity-50"
          >
            <FileText className="w-3.5 h-3.5" />
            Büyük Final PDF İndir
          </button>
        </div>
      </div>

      <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-xs space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-100 pb-4">
          <div>
            <div className="text-xs font-bold uppercase tracking-widest text-amber-600">
              {settings.schoolName || 'Okul Turnuva Sistemi'}
            </div>
            <h3 className="text-xl font-extrabold text-slate-900 mt-0.5">
              {settings.title} — Büyük Final Tablosu
            </h3>
          </div>
          <div className="text-xs font-semibold text-slate-500">
            {settings.dateText}
          </div>
        </div>

        {/* Grade Champions Strip */}
        <div>
          <div className="text-xs font-bold uppercase tracking-wider text-slate-400 mb-3">
            Sınıf Kademe Birincileri
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            {gradeOrder.map((g) => {
              const b = gradeBrackets[g];
              const champ = b?.champion;
              return (
                <div
                  key={g}
                  className={`rounded-xl border p-3.5 transition-all ${
                    champ
                      ? 'border-amber-300 bg-amber-50/50'
                      : 'border-dashed border-slate-200 bg-slate-50/60'
                  }`}
                >
                  <div className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                    {b.label} Birincisi
                  </div>
                  {champ ? (
                    <div className="mt-1.5 flex items-center justify-between gap-2">
                      <div className="min-w-0">
                        <div className="text-sm font-extrabold text-slate-900 truncate">
                          {champ.fullName}
                        </div>
                        <div className="text-xs font-semibold text-amber-700">
                          {champ.className} {champ.schoolNo ? `• #${champ.schoolNo}` : ''}
                        </div>
                      </div>
                      <Trophy className="w-5 h-5 text-amber-500 shrink-0" />
                    </div>
                  ) : (
                    <div className="mt-1.5 text-xs italic text-slate-400">
                      Henüz belirlenmedi
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>

        {/* Semifinals & Final */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-center pt-2">
          {/* Semifinals */}
          <div className="space-y-4">
            <div className="text-xs font-bold uppercase tracking-wider text-slate-500">
              Yarı Finaller
            </div>
            {finale.semifinals.map((sf, idx) => (
              <div key={sf.id} className="space-y-1">
                <div className="text-[11px] font-semibold text-slate-400">
                  {idx + 1}. Yarı Final
                </div>
                <MatchCard match={sf} onSelectWinner={onSelectWinner} readOnly={readOnly} />
              </div>
            ))}
          </div>

          {/* Final & 3rd Place */}
          <div className="space-y-5">
            <div className="space-y-2">
              <div className="text-xs font-bold uppercase tracking-wider text-amber-600 flex items-center gap-1.5">
                <Crown className="w-4 h-4" />
                Büyük Final (Şampiyonluk Maçı)
              </div>
              <div className="ring-2 ring-amber-300 rounded-xl">
                <MatchCard match={finale.final} onSelectWinner={onSelectWinner} readOnly={readOnly} />
              </div>
            </div>

            {settings.includeThirdPlace && (
              <div className="space-y-2">
                <div className="text-xs font-bold uppercase tracking-wider text-slate-500 flex items-center gap-1.5">
                  <Medal className="w-4 h-4 text-orange-500" />
                  3.lük / 4.lük Maçı
                </div>
                <MatchCard match={finale.thirdPlace} onSelectWinner={onSelectWinner} readOnly={readOnly} />
              </div>
            )}
          </div>

          {/* Podium */}
          <div className="rounded-2xl border-2 border-amber-200 bg-gradient-to-b from-amber-50/70 via-white to-slate-50 p-5 text-center space-y-4">
            <div className="w-14 h-14 mx-auto rounded-full bg-amber-400 text-white flex items-center justify-center shadow-md">
              <Crown className="w-7 h-7" />
            </div>
            <div>
              <div className="text-xs font-bold uppercase tracking-widest text-amber-600">
                Okul Şampiyonu
              </div>
              {finale.champion ? (
                <div className="mt-1">
                  <div className="text-xl font-extrabold text-slate-900">
                    {finale.champion.fullName}
                  </div>
                  <div className="text-xs font-bold text-amber-700 mt-1">
                    {finale.champion.className}{' '}
                    {finale.champion.schoolNo ? `• #${finale.champion.schoolNo}` : ''}
                  </div>
                </div>
              ) : (
                <div className="text-xs text-slate-400 mt-1">
                  Final maçı tamamlandığında açıklanacak
                </div>
              )}
            </div>

            <div className="grid grid-cols-2 gap-2 pt-3 border-t border-amber-200/60 text-left">
              <div className="bg-white rounded-xl p-2.5 border border-slate-200">
                <div className="text-[10px] font-bold uppercase text-slate-400">
                  2. (Finalist)
                </div>
                <div className="text-xs font-bold text-slate-800 truncate mt-0.5">
                  {finale.runnerUp ? finale.runnerUp.fullName : '—'}
                </div>
                {finale.runnerUp && (
                  <div className="text-[10px] text-slate-500">
                    {finale.runnerUp.className}
                  </div>
                )}
              </div>
              <div className="bg-white rounded-xl p-2.5 border border-slate-200">
                <div className="text-[10px] font-bold uppercase text-slate-400">
                  3. (Bronz)
                </div>
                <div className="text-xs font-bold text-slate-800 truncate mt-0.5">
                  {finale.third ? finale.third.fullName : '—'}
                </div>
                {finale.third && (
                  <div className="text-[10px] text-slate-500">
                    {finale.third.className}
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
