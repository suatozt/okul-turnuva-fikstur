import {
  ArrowRight,
  Calendar,
  CheckCircle2,
  Clock,
  Crown,
  Layers,
  Plus,
  Search,
  Trash2,
  Trophy,
  Users,
} from 'lucide-react';
import { useState } from 'react';
import type { TournamentSummary } from '../utils/tournamentStorage';

interface TournamentsDashboardProps {
  tournaments: TournamentSummary[];
  activeTournamentId: string;
  isAdmin: boolean;
  loading?: boolean;
  onOpenTournament: (id: string) => void;
  onDeleteTournament: (item: TournamentSummary) => Promise<void>;
  onCreateNew: () => void;
}

function formatUpdatedAt(iso: string): string {
  if (!iso) return 'Az önce';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  return d.toLocaleString('tr-TR', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function TournamentsDashboard({
  tournaments,
  activeTournamentId,
  isAdmin,
  loading = false,
  onOpenTournament,
  onDeleteTournament,
  onCreateNew,
}: TournamentsDashboardProps) {
  const [query, setQuery] = useState('');
  const [deletingId, setDeletingId] = useState<string | null>(null);

  const normalizedQuery = query.trim().toLocaleLowerCase('tr-TR');
  const filtered = normalizedQuery
    ? tournaments.filter(
        (t) =>
          t.title.toLocaleLowerCase('tr-TR').includes(normalizedQuery) ||
          t.schoolName.toLocaleLowerCase('tr-TR').includes(normalizedQuery) ||
          t.dateText.toLocaleLowerCase('tr-TR').includes(normalizedQuery)
      )
    : tournaments;

  const handleDelete = async (e: React.MouseEvent, item: TournamentSummary) => {
    e.stopPropagation();
    if (!isAdmin || deletingId) return;
    if (
      !window.confirm(
        `"${item.title}" turnuvasını kalıcı olarak silmek istediğinize emin misiniz? Bu işlem geri alınamaz.`
      )
    ) {
      return;
    }
    setDeletingId(item.id);
    try {
      await onDeleteTournament(item);
    } finally {
      setDeletingId(null);
    }
  };

  return (
    <div className="space-y-6">
      {/* Top Banner / Controls */}
      <div className="bg-white rounded-2xl border border-slate-200 p-4 sm:p-6 shadow-xs flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div className="space-y-1">
          <div className="flex items-center gap-2.5">
            <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-emerald-600 to-teal-700 text-white flex items-center justify-center shadow-xs shrink-0">
              <Trophy className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-lg sm:text-xl font-extrabold text-slate-900">
                  Turnuva Yönetimi
                </h2>
                <span className="px-2 py-0.5 rounded-full text-xs font-bold bg-emerald-100 text-emerald-800">
                  {tournaments.length}
                </span>
              </div>
              <p className="text-xs sm:text-sm text-slate-500">
                Eklenen tüm turnuvaları görüntüleyin, fikstür sayfasına girin veya yönetin.
              </p>
            </div>
          </div>
        </div>

        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5">
          {tournaments.length > 2 && (
            <div className="relative">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                id="dashboard-tournament-search"
                name="dashboardSearch"
                type="text"
                aria-label="Turnuva ara"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Turnuva ara..."
                className="w-full sm:w-56 pl-9 pr-3 py-2.5 rounded-xl border border-slate-200 bg-slate-50 text-xs focus:outline-none focus:ring-2 focus:ring-emerald-500 focus:bg-white"
              />
            </div>
          )}

          {isAdmin && (
            <button
              type="button"
              onClick={onCreateNew}
              className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl text-xs sm:text-sm font-bold bg-emerald-600 text-white hover:bg-emerald-700 shadow-xs cursor-pointer transition-colors"
            >
              <Plus className="w-4 h-4" />
              Yeni Turnuva Ekle
            </button>
          )}
        </div>
      </div>

      {/* Tournament Cards Grid */}
      {loading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {[1, 2, 3].map((n) => (
            <div
              key={n}
              className="h-52 rounded-2xl border border-slate-200 bg-white p-5 animate-pulse space-y-4"
            >
              <div className="h-5 bg-slate-200 rounded w-2/3" />
              <div className="h-4 bg-slate-100 rounded w-1/2" />
              <div className="h-12 bg-slate-100 rounded-xl" />
            </div>
          ))}
        </div>
      ) : filtered.length === 0 ? (
        <div className="bg-white rounded-2xl border border-dashed border-slate-300 p-10 text-center space-y-3">
          <div className="w-12 h-12 rounded-2xl bg-slate-100 text-slate-400 flex items-center justify-center mx-auto">
            <Trophy className="w-6 h-6" />
          </div>
          <div className="space-y-1">
            <p className="text-sm font-bold text-slate-800">
              {normalizedQuery
                ? 'Aramanızla eşleşen turnuva bulunamadı.'
                : 'Henüz kayıtlı turnuva bulunmuyor.'}
            </p>
            <p className="text-xs text-slate-500">
              {isAdmin
                ? 'Yeni bir turnuva ekleyerek kura ve fikstür oluşturmaya başlayabilirsiniz.'
                : 'Yönetici tarafından turnuva eklendiğinde burada görünecektir.'}
            </p>
          </div>
          {isAdmin && !normalizedQuery && (
            <button
              type="button"
              onClick={onCreateNew}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-bold bg-emerald-600 text-white hover:bg-emerald-700 cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              İlk Turnuvayı Oluştur
            </button>
          )}
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {filtered.map((item) => {
            const isCurrent = item.id === activeTournamentId;
            const progressPct =
              item.totalMatches > 0
                ? Math.round((item.completedMatches / item.totalMatches) * 100)
                : 0;

            return (
              <div
                key={item.id}
                onClick={() => onOpenTournament(item.id)}
                role="button"
                tabIndex={0}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    onOpenTournament(item.id);
                  }
                }}
                className={`group relative bg-white rounded-2xl border p-5 transition-all cursor-pointer flex flex-col justify-between gap-4 hover:shadow-md hover:border-emerald-300 ${
                  isCurrent
                    ? 'border-emerald-500 ring-2 ring-emerald-500/15 shadow-xs'
                    : 'border-slate-200 shadow-xs'
                }`}
              >
                {/* Card Header */}
                <div className="space-y-3">
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-start gap-3 min-w-0">
                      <div
                        className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${
                          item.championName
                            ? 'bg-amber-100 text-amber-600'
                            : 'bg-emerald-50 text-emerald-700'
                        }`}
                      >
                        {item.championName ? (
                          <Crown className="w-5 h-5" />
                        ) : (
                          <Trophy className="w-5 h-5" />
                        )}
                      </div>
                      <div className="min-w-0">
                        <h3 className="text-base font-extrabold text-slate-900 group-hover:text-emerald-700 transition-colors truncate">
                          {item.title}
                        </h3>
                        <p className="text-xs text-slate-500 truncate">
                          {item.schoolName || 'Okul Turnuva Sistemi'}
                        </p>
                      </div>
                    </div>

                    {item.dateText && (
                      <span className="shrink-0 inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-slate-100 text-slate-600 text-[11px] font-semibold">
                        <Calendar className="w-3 h-3" />
                        {item.dateText}
                      </span>
                    )}
                  </div>

                  {/* Stats Row */}
                  <div className="grid grid-cols-3 gap-2 pt-1">
                    <div className="rounded-xl bg-slate-50 px-2.5 py-2 border border-slate-100">
                      <div className="flex items-center gap-1 text-[10px] font-semibold text-slate-500">
                        <Users className="w-3 h-3 text-emerald-600" />
                        Öğrenci
                      </div>
                      <div className="text-sm font-extrabold text-slate-900 mt-0.5">
                        {item.playerCount}
                      </div>
                    </div>

                    <div className="rounded-xl bg-slate-50 px-2.5 py-2 border border-slate-100">
                      <div className="flex items-center gap-1 text-[10px] font-semibold text-slate-500">
                        <Layers className="w-3 h-3 text-indigo-600" />
                        Kategori
                      </div>
                      <div className="text-sm font-extrabold text-slate-900 mt-0.5">
                        {item.gradeCount}
                      </div>
                    </div>

                    <div className="rounded-xl bg-slate-50 px-2.5 py-2 border border-slate-100">
                      <div className="flex items-center gap-1 text-[10px] font-semibold text-slate-500">
                        <CheckCircle2 className="w-3 h-3 text-amber-600" />
                        Maçlar
                      </div>
                      <div className="text-sm font-extrabold text-slate-900 mt-0.5">
                        {item.completedMatches}/{item.totalMatches}
                      </div>
                    </div>
                  </div>

                  {/* Progress Bar or Champion */}
                  {item.championName ? (
                    <div className="flex items-center gap-2 px-3 py-2 rounded-xl bg-amber-50 border border-amber-200 text-amber-900 text-xs font-bold">
                      <Crown className="w-4 h-4 text-amber-500 shrink-0" />
                      <span className="truncate">Şampiyon: {item.championName}</span>
                    </div>
                  ) : (
                    <div className="space-y-1">
                      <div className="flex items-center justify-between text-[11px] text-slate-500 font-semibold">
                        <span>Turnuva İlerlemesi</span>
                        <span>%{progressPct}</span>
                      </div>
                      <div className="h-1.5 w-full rounded-full bg-slate-100 overflow-hidden">
                        <div
                          className="h-full rounded-full bg-emerald-500 transition-all"
                          style={{ width: `${progressPct}%` }}
                        />
                      </div>
                    </div>
                  )}
                </div>

                {/* Card Footer Actions */}
                <div className="pt-3 border-t border-slate-100 flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1 text-[11px] text-slate-400 truncate">
                    <Clock className="w-3 h-3 shrink-0" />
                    {formatUpdatedAt(item.updatedAt)}
                  </span>

                  <div className="flex items-center gap-1.5 shrink-0">
                    {isAdmin && (
                      <button
                        type="button"
                        disabled={deletingId === item.id}
                        onClick={(e) => void handleDelete(e, item)}
                        title="Turnuvayı Sil"
                        aria-label={`${item.title} turnuvasını sil`}
                        className="inline-flex items-center justify-center w-9 h-9 rounded-xl border border-rose-200 bg-rose-50/70 text-rose-600 hover:bg-rose-100 hover:border-rose-300 transition-colors cursor-pointer disabled:opacity-50"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    )}

                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onOpenTournament(item.id);
                      }}
                      title="Turnuva Sayfasına Gir"
                      aria-label={`${item.title} turnuva sayfasına gir`}
                      className="inline-flex items-center gap-1.5 px-3.5 h-9 rounded-xl bg-slate-900 text-white text-xs font-bold hover:bg-emerald-600 transition-colors cursor-pointer"
                    >
                      <span>Gir</span>
                      <ArrowRight className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
