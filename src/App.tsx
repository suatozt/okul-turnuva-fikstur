import {
  Cloud,
  CloudOff,
  Crown,
  Download,
  FileSpreadsheet,
  FileText,
  GitBranch,
  Image as ImageIcon,
  LayoutGrid,
  Loader2,
  RotateCcw,
  Search,
  Settings,
  Shuffle,
  Trophy,
  Upload,
} from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { BracketTreeView } from './components/BracketTreeView';
import { GrandFinaleView } from './components/GrandFinaleView';
import { RoundListView } from './components/RoundListView';
import { SettingsModal } from './components/SettingsModal';
import { isSupabaseConfigured } from './lib/supabase';
import type { TournamentSettings, TournamentState } from './types/tournament';
import {
  buildGrandFinale,
  createTournamentFromPlayers,
  generateGradeBracket,
  updateGradeMatchWinner,
  updateGrandFinaleWinner,
} from './utils/bracketEngine';
import { loadDefaultExcel, parseExcelFile } from './utils/excelParser';
import { exportElementAsPdf, exportElementAsPng } from './utils/exportUtils';
import {
  loadTournamentFromDb,
  saveTournamentToDb,
  subscribeTournamentUpdates,
} from './utils/tournamentStorage';

const DEFAULT_SETTINGS: TournamentSettings = {
  title: 'Okul İçi Satranç Turnuvası',
  schoolName: 'Ortaokul Turnuva Sistemi',
  subtitle: '2026-2027 Eğitim Öğretim Yılı',
  dateText: 'Aralık 2026',
  avoidSameClassRound1: true,
  finalePairing: '5v6_7v8',
  includeThirdPlace: true,
  themeColor: 'emerald',
};

export function App() {
  const [tournament, setTournament] = useState<TournamentState | null>(null);
  const [activeTab, setActiveTab] = useState<string>('5');
  const [viewMode, setViewMode] = useState<'rounds' | 'tree'>('rounds');
  const [searchQuery, setSearchQuery] = useState('');
  const [showSettings, setShowSettings] = useState(false);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [syncStatus, setSyncStatus] = useState<'idle' | 'saving' | 'saved' | 'error'>('idle');
  const [exportingTree, setExportingTree] = useState(false);

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const jsonInputRef = useRef<HTMLInputElement | null>(null);
  const treeExportRef = useRef<HTMLDivElement | null>(null);
  const skipNextSaveRef = useRef(false);
  const lastSyncedUpdatedAtRef = useRef<string | null>(null);
  const saveVersionRef = useRef(0);

  // Initial load directly from online Supabase database (no localStorage)
  useEffect(() => {
    let active = true;

    const init = async () => {
      if (!isSupabaseConfigured) {
        setErrorMsg(
          'Online veritabanı (Supabase) ayarlanmamış. Vercel veya .env.local içine VITE_SUPABASE_URL ve VITE_SUPABASE_ANON_KEY ekleyin.'
        );
        setSyncStatus('error');
        setLoading(false);
        return;
      }

      try {
        const { state: remoteState, updatedAt } = await loadTournamentFromDb();
        if (!active) return;

        if (remoteState) {
          lastSyncedUpdatedAtRef.current = updatedAt;
          skipNextSaveRef.current = true;
          setTournament(remoteState);
          setActiveTab(remoteState.gradeOrder[0] || 'finale');
          setSyncStatus('saved');
          setLoading(false);
          return;
        }

        const players = await loadDefaultExcel();
        if (!active) return;

        const initialState = createTournamentFromPlayers(
          players,
          DEFAULT_SETTINGS,
          'Satranç Turnuvası Katılımcı Listesi.xlsx'
        );
        const savedAt = await saveTournamentToDb(initialState);
        if (!active) return;

        lastSyncedUpdatedAtRef.current = savedAt;
        skipNextSaveRef.current = true;
        setTournament(initialState);
        setActiveTab(initialState.gradeOrder[0] || 'finale');
        setSyncStatus('saved');
      } catch (err) {
        if (!active) return;
        setSyncStatus('error');
        setErrorMsg(
          err instanceof Error ? err.message : 'Veritabanından veriler yüklenirken hata oluştu.'
        );
      } finally {
        if (active) {
          setLoading(false);
        }
      }
    };

    void init();

    const unsubscribe = subscribeTournamentUpdates((remoteState, updatedAt) => {
      if (updatedAt && updatedAt === lastSyncedUpdatedAtRef.current) {
        return;
      }
      lastSyncedUpdatedAtRef.current = updatedAt;
      skipNextSaveRef.current = true;
      setTournament(remoteState);
      setSyncStatus('saved');
      setErrorMsg(null);
    });

    return () => {
      active = false;
      unsubscribe();
    };
  }, []);

  // Persist every change directly to Supabase online database
  useEffect(() => {
    if (!tournament) return;

    if (skipNextSaveRef.current) {
      skipNextSaveRef.current = false;
      return;
    }

    const version = ++saveVersionRef.current;
    setSyncStatus('saving');

    const persist = async () => {
      try {
        const savedAt = await saveTournamentToDb(tournament);
        if (saveVersionRef.current === version) {
          lastSyncedUpdatedAtRef.current = savedAt;
          setSyncStatus('saved');
          setErrorMsg(null);
        }
      } catch (err) {
        if (saveVersionRef.current === version) {
          setSyncStatus('error');
          setErrorMsg(
            err instanceof Error
              ? err.message
              : 'Değişiklikler online veritabanına kaydedilemedi.'
          );
        }
      }
    };

    void persist();
  }, [tournament]);

  const handleExcelUpload = async (file: File) => {
    setLoading(true);
    setErrorMsg(null);
    try {
      const players = await parseExcelFile(file);
      const currentSettings = tournament?.settings || DEFAULT_SETTINGS;
      const next = createTournamentFromPlayers(players, currentSettings, file.name);
      setTournament(next);
      setActiveTab(next.gradeOrder[0] || 'finale');
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : 'Excel dosyası okunamadı.'
      );
    } finally {
      setLoading(false);
    }
  };

  const handleResetDefault = async () => {
    if (
      !window.confirm(
        'Varsayılan okul Excel listesi yeniden yüklenip tüm kuralar sıfırlansın mı?'
      )
    ) {
      return;
    }
    setLoading(true);
    setErrorMsg(null);
    try {
      const players = await loadDefaultExcel();
      const next = createTournamentFromPlayers(
        players,
        tournament?.settings || DEFAULT_SETTINGS,
        'Satranç Turnuvası Katılımcı Listesi.xlsx'
      );
      setTournament(next);
      setActiveTab(next.gradeOrder[0] || 'finale');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Liste yüklenemedi.');
    } finally {
      setLoading(false);
    }
  };

  const handleRedrawGrade = (grade: string) => {
    if (!tournament) return;
    const bracket = tournament.gradeBrackets[grade];
    if (!bracket) return;

    const hasProgress = bracket.rounds.some((r) =>
      r.matches.some((m) => !m.isBye && m.winnerId !== null)
    );
    if (
      hasProgress &&
      !window.confirm(
        `${bracket.label} için girilmiş maç sonuçları var. Yeniden kura çekilirse bu sınıfın sonuçları sıfırlanır. Devam edilsin mi?`
      )
    ) {
      return;
    }

    const updatedBracket = generateGradeBracket(
      grade,
      bracket.players,
      tournament.settings.avoidSameClassRound1
    );
    const nextBrackets = {
      ...tournament.gradeBrackets,
      [grade]: updatedBracket,
    };
    const nextFinale = buildGrandFinale(
      nextBrackets,
      tournament.gradeOrder,
      tournament.settings.finalePairing,
      tournament.grandFinale
    );

    setTournament({
      ...tournament,
      gradeBrackets: nextBrackets,
      grandFinale: nextFinale,
    });
  };

  const handleSelectGradeWinner = (grade: string, matchId: string, winnerId: string) => {
    if (!tournament) return;
    const current = tournament.gradeBrackets[grade];
    if (!current) return;

    const updated = updateGradeMatchWinner(current, matchId, winnerId);
    const nextBrackets = {
      ...tournament.gradeBrackets,
      [grade]: updated,
    };
    const nextFinale = buildGrandFinale(
      nextBrackets,
      tournament.gradeOrder,
      tournament.settings.finalePairing,
      tournament.grandFinale
    );

    setTournament({
      ...tournament,
      gradeBrackets: nextBrackets,
      grandFinale: nextFinale,
    });
  };

  const handleSelectFinaleWinner = (matchId: string, winnerId: string) => {
    if (!tournament) return;
    setTournament({
      ...tournament,
      grandFinale: updateGrandFinaleWinner(tournament.grandFinale, matchId, winnerId),
    });
  };

  const handleSaveSettings = (nextSettings: TournamentSettings) => {
    if (!tournament) return;
    const nextFinale = buildGrandFinale(
      tournament.gradeBrackets,
      tournament.gradeOrder,
      nextSettings.finalePairing,
      nextSettings.finalePairing === tournament.settings.finalePairing
        ? tournament.grandFinale
        : undefined
    );
    setTournament({
      ...tournament,
      settings: nextSettings,
      grandFinale: nextFinale,
    });
  };

  const handleExportJsonBackup = () => {
    if (!tournament) return;
    const blob = new Blob([JSON.stringify(tournament, null, 2)], {
      type: 'application/json',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `turnuva-yedek-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleImportJsonBackup = async (file: File) => {
    try {
      const text = await file.text();
      const parsed = JSON.parse(text) as TournamentState;
      if (!parsed.gradeBrackets || !parsed.gradeOrder) {
        throw new Error('Geçersiz yedek dosyası.');
      }
      setTournament(parsed);
      setActiveTab(parsed.gradeOrder[0] || 'finale');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Yedek dosyası okunamadı.');
    }
  };

  const handleExportTreePng = async () => {
    if (!treeExportRef.current || !tournament) return;
    const bracket = tournament.gradeBrackets[activeTab];
    if (!bracket) return;
    setExportingTree(true);
    try {
      await exportElementAsPng(
        treeExportRef.current,
        `${tournament.settings.title}-${bracket.label}-sema`
      );
    } finally {
      setExportingTree(false);
    }
  };

  const handleExportTreePdf = async () => {
    if (!treeExportRef.current || !tournament) return;
    const bracket = tournament.gradeBrackets[activeTab];
    if (!bracket) return;
    setExportingTree(true);
    try {
      await exportElementAsPdf(
        treeExportRef.current,
        `${tournament.settings.title}-${bracket.label}-sema`,
        tournament.settings.title,
        bracket.label
      );
    } finally {
      setExportingTree(false);
    }
  };

  if (loading && !tournament) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50">
        <div className="text-center space-y-3">
          <div className="w-10 h-10 border-4 border-emerald-600 border-t-transparent rounded-full animate-spin mx-auto" />
          <p className="text-sm font-semibold text-slate-600">
            Turnuva verileri hazırlanıyor...
          </p>
        </div>
      </div>
    );
  }

  const activeBracket =
    tournament && activeTab !== 'finale' ? tournament.gradeBrackets[activeTab] : null;

  return (
    <div className="min-h-screen flex flex-col bg-slate-50 text-slate-900">
      {/* Hidden file inputs */}
      <input
        ref={fileInputRef}
        type="file"
        accept=".xlsx,.xls,.csv"
        className="hidden"
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (f) handleExcelUpload(f);
          e.target.value = '';
        }}
      />
      <input
        ref={jsonInputRef}
        type="file"
        accept=".json"
        className="hidden"
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (f) handleImportJsonBackup(f);
          e.target.value = '';
        }}
      />

      {/* Top Header */}
      <header className="no-print bg-white border-b border-slate-200 sticky top-0 z-30">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-3.5 flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-2xl bg-gradient-to-br from-emerald-600 to-teal-700 text-white flex items-center justify-center shadow-sm">
              <Trophy className="w-6 h-6" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h1 className="text-lg sm:text-xl font-extrabold text-slate-900 tracking-tight">
                  {tournament?.settings.title || 'Okul Turnuva Sistemi'}
                </h1>
              </div>
              <div className="flex flex-wrap items-center gap-x-3 gap-y-0.5 text-xs text-slate-500">
                {tournament?.settings.schoolName && (
                  <span className="font-semibold text-slate-600">
                    {tournament.settings.schoolName}
                  </span>
                )}
                {tournament && (
                  <span>
                    • {tournament.players.length} Öğrenci ({tournament.sourceFileName})
                  </span>
                )}
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {syncStatus !== 'idle' && (
              <span
                className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl text-[11px] font-bold border ${
                  syncStatus === 'saving'
                    ? 'bg-amber-50 text-amber-700 border-amber-200'
                    : syncStatus === 'saved'
                      ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                      : 'bg-rose-50 text-rose-700 border-rose-200'
                }`}
                title="Tüm değişiklikler doğrudan Supabase veritabanına kaydedilir"
              >
                {syncStatus === 'saving' ? (
                  <>
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    Kaydediliyor...
                  </>
                ) : syncStatus === 'saved' ? (
                  <>
                    <Cloud className="w-3.5 h-3.5" />
                    Online Kayıtlı
                  </>
                ) : (
                  <>
                    <CloudOff className="w-3.5 h-3.5" />
                    Bağlantı Hatası
                  </>
                )}
              </span>
            )}

            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold bg-slate-900 text-white hover:bg-slate-800 cursor-pointer shadow-xs"
            >
              <Upload className="w-3.5 h-3.5" />
              Excel Yükle
            </button>

            <button
              type="button"
              onClick={() => setShowSettings(true)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 cursor-pointer"
            >
              <Settings className="w-3.5 h-3.5" />
              Ayarlar
            </button>

            <button
              type="button"
              onClick={handleExportJsonBackup}
              title="Turnuva ilerlemesini JSON olarak indir"
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Yedek Al</span>
            </button>

            <button
              type="button"
              onClick={() => jsonInputRef.current?.click()}
              title="Kayıtlı JSON yedeğini geri yükle"
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 cursor-pointer"
            >
              <FileSpreadsheet className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Yedek Yükle</span>
            </button>
          </div>
        </div>

        {/* Grade Tabs */}
        {tournament && (
          <div className="max-w-7xl mx-auto px-4 sm:px-6 flex items-center gap-1.5 overflow-x-auto pb-0 border-t border-slate-100 pt-2">
            {tournament.gradeOrder.map((g) => {
              const b = tournament.gradeBrackets[g];
              const isActive = activeTab === g;
              return (
                <button
                  key={g}
                  type="button"
                  onClick={() => setActiveTab(g)}
                  className={`shrink-0 px-4 py-2.5 rounded-t-xl text-xs font-extrabold border-b-2 transition-all cursor-pointer flex items-center gap-2 ${
                    isActive
                      ? 'border-emerald-600 text-emerald-700 bg-emerald-50/60'
                      : 'border-transparent text-slate-600 hover:text-slate-900 hover:bg-slate-50'
                  }`}
                >
                  <span>{b.label}</span>
                  <span
                    className={`px-1.5 py-0.5 rounded-full text-[10px] ${
                      isActive
                        ? 'bg-emerald-600 text-white'
                        : 'bg-slate-200/80 text-slate-600'
                    }`}
                  >
                    {b.players.length}
                  </span>
                  {b.champion && (
                    <Crown className="w-3.5 h-3.5 text-amber-500 shrink-0" />
                  )}
                </button>
              );
            })}

            <button
              type="button"
              onClick={() => setActiveTab('finale')}
              className={`shrink-0 px-4 py-2.5 rounded-t-xl text-xs font-extrabold border-b-2 transition-all cursor-pointer flex items-center gap-2 ${
                activeTab === 'finale'
                  ? 'border-amber-500 text-amber-700 bg-amber-50/70'
                  : 'border-transparent text-amber-700/80 hover:text-amber-800 hover:bg-amber-50/40'
              }`}
            >
              <Crown className="w-4 h-4 text-amber-500" />
              <span>Büyük Final (Şampiyonlar)</span>
            </button>
          </div>
        )}
      </header>

      {/* Main Content */}
      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 py-6 space-y-5">
        {errorMsg && (
          <div className="bg-rose-50 border border-rose-200 text-rose-800 px-4 py-3 rounded-xl text-sm font-medium flex items-center justify-between">
            <span>{errorMsg}</span>
            <button
              type="button"
              onClick={() => setErrorMsg(null)}
              className="text-xs font-bold underline cursor-pointer"
            >
              Kapat
            </button>
          </div>
        )}

        {tournament && activeTab === 'finale' && (
          <GrandFinaleView
            gradeBrackets={tournament.gradeBrackets}
            gradeOrder={tournament.gradeOrder}
            finale={tournament.grandFinale}
            settings={tournament.settings}
            onSelectWinner={handleSelectFinaleWinner}
          />
        )}

        {tournament && activeBracket && (
          <>
            {/* Grade Sub-toolbar */}
            <div className="no-print flex flex-wrap items-center justify-between gap-3">
              {/* Search */}
              <div className="relative w-full sm:w-72">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Öğrenci adı, şube veya no ara..."
                  className="w-full pl-9 pr-3 py-2 rounded-xl border border-slate-200 bg-white text-xs focus:outline-none focus:ring-2 focus:ring-emerald-500"
                />
              </div>

              {/* View Mode + Redraw */}
              <div className="flex flex-wrap items-center gap-2">
                <div className="inline-flex rounded-xl bg-slate-200/70 p-1">
                  <button
                    type="button"
                    onClick={() => setViewMode('rounds')}
                    className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold cursor-pointer transition-all ${
                      viewMode === 'rounds'
                        ? 'bg-white text-slate-900 shadow-xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    <LayoutGrid className="w-3.5 h-3.5" />
                    Tur Listesi
                  </button>
                  <button
                    type="button"
                    onClick={() => setViewMode('tree')}
                    className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold cursor-pointer transition-all ${
                      viewMode === 'tree'
                        ? 'bg-white text-slate-900 shadow-xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    <GitBranch className="w-3.5 h-3.5" />
                    Fikstür Ağacı
                  </button>
                </div>

                {viewMode === 'tree' && (
                  <>
                    <button
                      type="button"
                      disabled={exportingTree}
                      onClick={handleExportTreePng}
                      className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 cursor-pointer disabled:opacity-50"
                    >
                      <ImageIcon className="w-3.5 h-3.5 text-indigo-600" />
                      Şema PNG
                    </button>
                    <button
                      type="button"
                      disabled={exportingTree}
                      onClick={handleExportTreePdf}
                      className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold bg-emerald-600 text-white hover:bg-emerald-700 cursor-pointer disabled:opacity-50"
                    >
                      <FileText className="w-3.5 h-3.5" />
                      Şema PDF
                    </button>
                  </>
                )}

                <button
                  type="button"
                  onClick={() => handleRedrawGrade(activeBracket.grade)}
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold border border-amber-200 bg-amber-50 text-amber-800 hover:bg-amber-100 cursor-pointer"
                >
                  <Shuffle className="w-3.5 h-3.5" />
                  Yeniden Kura Çek
                </button>
              </div>
            </div>

            {viewMode === 'rounds' ? (
              <RoundListView
                bracket={activeBracket}
                settings={tournament.settings}
                onSelectWinner={(mId, wId) =>
                  handleSelectGradeWinner(activeBracket.grade, mId, wId)
                }
                searchQuery={searchQuery}
              />
            ) : (
              <BracketTreeView
                bracket={activeBracket}
                settings={tournament.settings}
                onSelectWinner={(mId, wId) =>
                  handleSelectGradeWinner(activeBracket.grade, mId, wId)
                }
                searchQuery={searchQuery}
                exportRef={treeExportRef}
              />
            )}
          </>
        )}
      </main>

      {/* Footer */}
      <footer className="no-print border-t border-slate-200 bg-white py-4 px-4 sm:px-6 text-xs text-slate-500">
        <div className="max-w-7xl mx-auto flex flex-wrap items-center justify-between gap-3">
          <span>
            İlerleme tarayıcınızda otomatik kaydedilir. Kazananı seçmek için oyuncunun üzerine tıklayın.
          </span>
          <button
            type="button"
            onClick={handleResetDefault}
            className="inline-flex items-center gap-1.5 text-slate-600 hover:text-rose-600 font-semibold cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            Varsayılan Listeye Sıfırla
          </button>
        </div>
      </footer>

      {showSettings && tournament && (
        <SettingsModal
          settings={tournament.settings}
          onSave={handleSaveSettings}
          onClose={() => setShowSettings(false)}
        />
      )}
    </div>
  );
}

export default App;
