import {
  ArrowLeft,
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
  Lock,
  LogOut,
  RefreshCw,
  RotateCcw,
  Search,
  Settings,
  ShieldCheck,
  Shuffle,
  Trophy,
  Undo2,
  Upload,
  UserCog,
  UserPlus,
  Users,
} from 'lucide-react';
import { useCallback, useEffect, useRef, useState } from 'react';
import { AddPlayerModal } from './components/AddPlayerModal';
import { AdminAccountModal } from './components/AdminAccountModal';
import { AdminAuthModal } from './components/AdminAuthModal';
import { BracketTreeView } from './components/BracketTreeView';
import { GrandFinaleView } from './components/GrandFinaleView';
import { ManagePlayersModal } from './components/ManagePlayersModal';
import { NewTournamentModal } from './components/NewTournamentModal';
import { RoundListView } from './components/RoundListView';
import { SettingsModal } from './components/SettingsModal';
import { TournamentsDashboard } from './components/TournamentsDashboard';
import { isSupabaseConfigured, supabase } from './lib/supabase';
import type { Player, TournamentSettings, TournamentState } from './types/tournament';
import {
  buildGrandFinale,
  createTournamentFromPlayers,
  generateGradeBracket,
  updateGradeMatchWinner,
  updateGrandFinaleWinner,
} from './utils/bracketEngine';
import {
  DEFAULT_TOURNAMENT_ID,
  deleteTournamentFromDb,
  listTournamentsFromDb,
  loadTournamentFromDb,
  restorePreviousTournamentFromDb,
  saveTournamentToDb,
  slugifyTournamentId,
  subscribeTournamentUpdates,
  TournamentConflictError,
  type TournamentSummary,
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

function getInitialTournamentId(): string {
  const param = new URLSearchParams(window.location.search).get('turnuva')?.trim();
  return param || DEFAULT_TOURNAMENT_ID;
}

function hasExplicitTournamentParam(): boolean {
  return Boolean(new URLSearchParams(window.location.search).get('turnuva')?.trim());
}

function updateUrlTournamentParam(tournamentId: string) {
  const url = new URL(window.location.href);
  if (tournamentId === DEFAULT_TOURNAMENT_ID) {
    url.searchParams.delete('turnuva');
  } else {
    url.searchParams.set('turnuva', tournamentId);
  }
  window.history.replaceState(null, '', url.toString());
}

export function App() {
  const [tournamentId, setTournamentId] = useState<string>(getInitialTournamentId);
  const [screen, setScreen] = useState<'dashboard' | 'tournament'>('tournament');
  const [tournamentsList, setTournamentsList] = useState<TournamentSummary[]>([]);
  const [listLoading, setListLoading] = useState(false);
  const [tournament, setTournament] = useState<TournamentState | null>(null);
  const [hasPrevious, setHasPrevious] = useState(false);
  const [activeTab, setActiveTab] = useState<string>('5');
  const [viewMode, setViewMode] = useState<'rounds' | 'tree'>('rounds');
  const [searchQuery, setSearchQuery] = useState('');
  const [showSettings, setShowSettings] = useState(false);
  const [showAuthModal, setShowAuthModal] = useState(false);
  const [showNewTournamentModal, setShowNewTournamentModal] = useState(false);
  const [showAddPlayerModal, setShowAddPlayerModal] = useState(false);
  const [showManagePlayersModal, setShowManagePlayersModal] = useState(false);
  const [showAdminAccountModal, setShowAdminAccountModal] = useState(false);
  const [adminEmail, setAdminEmail] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [syncStatus, setSyncStatus] = useState<'idle' | 'saving' | 'saved' | 'error'>('idle');
  const [exportingTree, setExportingTree] = useState(false);

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const jsonInputRef = useRef<HTMLInputElement | null>(null);
  const treeExportRef = useRef<HTMLDivElement | null>(null);
  const lastSyncedUpdatedAtRef = useRef<string | null>(null);
  const previousStateForSaveRef = useRef<TournamentState | null>(null);
  const saveVersionRef = useRef(0);

  const isAdmin = Boolean(adminEmail);

  const refreshTournamentList = useCallback(async () => {
    if (!isSupabaseConfigured) return;
    setListLoading(true);
    try {
      const list = await listTournamentsFromDb();
      setTournamentsList(list);
    } catch {
      // Non-fatal: keep existing list
    } finally {
      setListLoading(false);
    }
  }, []);

  // Track Supabase Auth session (Admin vs Read-Only Viewer)
  useEffect(() => {
    if (!isSupabaseConfigured || !supabase) return;

    void supabase.auth.getSession().then(({ data }) => {
      const email = data.session?.user?.email ?? null;
      setAdminEmail(email);
      if (email && !hasExplicitTournamentParam()) {
        setScreen('dashboard');
      }
    });

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((event, session) => {
      const email = session?.user?.email ?? null;
      setAdminEmail(email);
      if (event === 'SIGNED_IN' && email) {
        setScreen('dashboard');
      }
    });

    return () => {
      subscription.unsubscribe();
    };
  }, []);

  // Load active tournament from Supabase & subscribe to Realtime updates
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

      setLoading(true);
      setErrorMsg(null);

      try {
        const [{ state: remoteState, hasPrevious: remotePrev, updatedAt }, list] =
          await Promise.all([
            loadTournamentFromDb(tournamentId),
            listTournamentsFromDb().catch(() => [] as TournamentSummary[]),
          ]);
        if (!active) return;

        setTournamentsList(list);

        if (remoteState) {
          lastSyncedUpdatedAtRef.current = updatedAt;
          previousStateForSaveRef.current = remoteState;
          setTournament(remoteState);
          setHasPrevious(remotePrev);
          setActiveTab(remoteState.gradeOrder[0] || 'finale');
          setSyncStatus('saved');
          setLoading(false);
          return;
        }

        // No record yet for this tournamentId
        if (!adminEmail) {
          setTournament(null);
          setHasPrevious(false);
          setSyncStatus('idle');
          setErrorMsg(
            'Bu turnuva henüz başlatılmamış. Yönetici girişi yaparak ilk katılımcı listesini yükleyebilirsiniz.'
          );
          setLoading(false);
          return;
        }

        const { loadDefaultExcel } = await import('./utils/excelParser');
        const players = await loadDefaultExcel();
        if (!active) return;

        const initialState = createTournamentFromPlayers(
          players,
          DEFAULT_SETTINGS,
          'Satranç Turnuvası Katılımcı Listesi.xlsx'
        );
        const savedAt = await saveTournamentToDb(initialState, tournamentId);
        if (!active) return;

        lastSyncedUpdatedAtRef.current = savedAt;
        previousStateForSaveRef.current = initialState;
        setTournament(initialState);
        setHasPrevious(false);
        setActiveTab(initialState.gradeOrder[0] || 'finale');
        setSyncStatus('saved');
        void refreshTournamentList();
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

    const unsubscribe = subscribeTournamentUpdates(
      tournamentId,
      (remoteState, updatedAt, remoteHasPrev) => {
        if (updatedAt && updatedAt === lastSyncedUpdatedAtRef.current) {
          return;
        }
        lastSyncedUpdatedAtRef.current = updatedAt;
        previousStateForSaveRef.current = remoteState;
        setTournament(remoteState);
        setHasPrevious(remoteHasPrev);
        setSyncStatus('saved');
        setErrorMsg(null);
        void refreshTournamentList();
      }
    );

    return () => {
      active = false;
      unsubscribe();
    };
  }, [tournamentId, adminEmail, refreshTournamentList]);

  const persistStateToDb = useCallback(
    async (nextState: TournamentState) => {
      const version = ++saveVersionRef.current;
      setSyncStatus('saving');

      try {
        const savedAt = await saveTournamentToDb(nextState, tournamentId, {
          expectedUpdatedAt: lastSyncedUpdatedAtRef.current,
          previousState: previousStateForSaveRef.current,
        });

        if (saveVersionRef.current === version) {
          if (previousStateForSaveRef.current) {
            setHasPrevious(true);
          }
          previousStateForSaveRef.current = nextState;
          lastSyncedUpdatedAtRef.current = savedAt;
          setSyncStatus('saved');
          setErrorMsg(null);
          void refreshTournamentList();
        }
      } catch (err) {
        if (saveVersionRef.current !== version) return;

        if (err instanceof TournamentConflictError) {
          setErrorMsg(err.message);
          try {
            const { state: freshState, hasPrevious: freshPrev, updatedAt } =
              await loadTournamentFromDb(tournamentId);
            if (freshState) {
              lastSyncedUpdatedAtRef.current = updatedAt;
              previousStateForSaveRef.current = freshState;
              setTournament(freshState);
              setHasPrevious(freshPrev);
              setSyncStatus('saved');
              return;
            }
          } catch {
            // Fall through to error status
          }
        }

        setSyncStatus('error');
        setErrorMsg(
          err instanceof Error
            ? err.message
            : 'Değişiklikler online veritabanına kaydedilemedi.'
        );
      }
    },
    [tournamentId, refreshTournamentList]
  );

  const updateTournament = (next: TournamentState) => {
    if (!isAdmin) {
      setShowAuthModal(true);
      return;
    }
    previousStateForSaveRef.current = tournament;
    setTournament(next);
    void persistStateToDb(next);
  };

  const handleRetrySave = () => {
    if (!tournament || !isAdmin) return;
    void persistStateToDb(tournament);
  };

  const handleUndo = async () => {
    if (!isAdmin || !hasPrevious) return;
    setSyncStatus('saving');
    setErrorMsg(null);
    try {
      const { state: restored, updatedAt } = await restorePreviousTournamentFromDb(
        tournamentId,
        lastSyncedUpdatedAtRef.current
      );
      lastSyncedUpdatedAtRef.current = updatedAt;
      previousStateForSaveRef.current = restored;
      setTournament(restored);
      setActiveTab(restored.gradeOrder[0] || 'finale');
      setSyncStatus('saved');
    } catch (err) {
      setSyncStatus('error');
      setErrorMsg(err instanceof Error ? err.message : 'Geri alma başarısız oldu.');
    }
  };

  const handleExcelUpload = async (file: File) => {
    if (!isAdmin) return;
    setLoading(true);
    setErrorMsg(null);
    try {
      const { parseExcelFile } = await import('./utils/excelParser');
      const players = await parseExcelFile(file);
      const currentSettings = tournament?.settings || DEFAULT_SETTINGS;
      const next = createTournamentFromPlayers(players, currentSettings, file.name);
      updateTournament(next);
      setActiveTab(next.gradeOrder[0] || 'finale');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Excel dosyası okunamadı.');
    } finally {
      setLoading(false);
    }
  };

  const handleResetDefault = async () => {
    if (!isAdmin) return;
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
      const { loadDefaultExcel } = await import('./utils/excelParser');
      const players = await loadDefaultExcel();
      const next = createTournamentFromPlayers(
        players,
        tournament?.settings || DEFAULT_SETTINGS,
        'Satranç Turnuvası Katılımcı Listesi.xlsx'
      );
      updateTournament(next);
      setActiveTab(next.gradeOrder[0] || 'finale');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Liste yüklenemedi.');
    } finally {
      setLoading(false);
    }
  };

  const handleCreateNewTournament = async ({
    title,
    schoolName,
    file,
  }: {
    title: string;
    schoolName: string;
    file: File | null;
  }) => {
    if (!isAdmin) return;
    const { loadDefaultExcel, parseExcelFile } = await import('./utils/excelParser');
    const players = file ? await parseExcelFile(file) : await loadDefaultExcel();
    const newId = slugifyTournamentId(title);
    const nextSettings: TournamentSettings = {
      ...(tournament?.settings || DEFAULT_SETTINGS),
      title,
      schoolName,
    };
    const nextState = createTournamentFromPlayers(
      players,
      nextSettings,
      file ? file.name : 'Satranç Turnuvası Katılımcı Listesi.xlsx'
    );

    const savedAt = await saveTournamentToDb(nextState, newId);
    lastSyncedUpdatedAtRef.current = savedAt;
    previousStateForSaveRef.current = nextState;
    setTournamentId(newId);
    updateUrlTournamentParam(newId);
    setTournament(nextState);
    setHasPrevious(false);
    setActiveTab(nextState.gradeOrder[0] || 'finale');
    setScreen('tournament');
    setSyncStatus('saved');
    await refreshTournamentList();
  };

  const handleOpenTournament = (nextId: string) => {
    updateUrlTournamentParam(nextId);
    setTournamentId(nextId);
    setScreen('tournament');
  };

  const handleDeleteTournament = async (item: TournamentSummary) => {
    if (!isAdmin) return;
    setErrorMsg(null);
    try {
      await deleteTournamentFromDb(item.id);
      const updatedList = await listTournamentsFromDb();
      setTournamentsList(updatedList);
      if (item.id === tournamentId) {
        const fallbackId = updatedList[0]?.id || DEFAULT_TOURNAMENT_ID;
        setTournament(null);
        updateUrlTournamentParam(fallbackId);
        setTournamentId(fallbackId);
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Turnuva silinemedi.');
    }
  };

  const handleSwitchTournament = (nextId: string) => {
    if (nextId === tournamentId) return;
    updateUrlTournamentParam(nextId);
    setTournamentId(nextId);
  };

  const handleAddSinglePlayer = (newPlayer: Player) => {
    if (!tournament || !isAdmin) return;
    const existingBracket = tournament.gradeBrackets[newPlayer.grade];

    if (existingBracket) {
      const hasProgress = existingBracket.rounds.some((r) =>
        r.matches.some((m) => !m.isBye && m.winnerId !== null)
      );
      if (
        hasProgress &&
        !window.confirm(
          `${existingBracket.label} için girilmiş maç sonuçları var. Yeni öğrenci eklenip kura güncellenirse bu sınıfın sonuçları sıfırlanır. Devam edilsin mi?`
        )
      ) {
        return;
      }
    }

    const updatedPlayers = [...tournament.players, newPlayer];
    const updatedGradePlayers = [...(existingBracket?.players || []), newPlayer];
    const updatedBracket = generateGradeBracket(
      newPlayer.grade,
      updatedGradePlayers,
      tournament.settings.avoidSameClassRound1
    );

    const nextBrackets = {
      ...tournament.gradeBrackets,
      [newPlayer.grade]: updatedBracket,
    };

    const nextOrder = tournament.gradeOrder.includes(newPlayer.grade)
      ? tournament.gradeOrder
      : [...tournament.gradeOrder, newPlayer.grade].sort((a, b) => Number(a) - Number(b));

    const nextFinale = buildGrandFinale(
      nextBrackets,
      nextOrder,
      tournament.settings.finalePairing,
      tournament.grandFinale
    );

    updateTournament({
      ...tournament,
      players: updatedPlayers,
      gradeOrder: nextOrder,
      gradeBrackets: nextBrackets,
      grandFinale: nextFinale,
    });
    setActiveTab(newPlayer.grade);
  };

  const handleEditPlayer = (updated: Player) => {
    if (!tournament || !isAdmin) return;
    const original = tournament.players.find((p) => p.id === updated.id);
    if (!original) return;

    const updatedPlayers = tournament.players.map((p) =>
      p.id === updated.id ? updated : p
    );

    if (original.grade === updated.grade) {
      const replaceIfMatch = (p: Player | null) =>
        p && p.id === updated.id ? updated : p;

      const currentBracket = tournament.gradeBrackets[updated.grade];
      const nextBrackets = { ...tournament.gradeBrackets };

      if (currentBracket) {
        nextBrackets[updated.grade] = {
          ...currentBracket,
          players: currentBracket.players.map((p) =>
            p.id === updated.id ? updated : p
          ),
          champion: replaceIfMatch(currentBracket.champion),
          rounds: currentBracket.rounds.map((r) => ({
            ...r,
            matches: r.matches.map((m) => ({
              ...m,
              player1: replaceIfMatch(m.player1),
              player2: replaceIfMatch(m.player2),
            })),
          })),
        };
      }

      const nextFinale = {
        ...tournament.grandFinale,
        semifinals: tournament.grandFinale.semifinals.map((m) => ({
          ...m,
          player1: replaceIfMatch(m.player1),
          player2: replaceIfMatch(m.player2),
        })),
        final: {
          ...tournament.grandFinale.final,
          player1: replaceIfMatch(tournament.grandFinale.final.player1),
          player2: replaceIfMatch(tournament.grandFinale.final.player2),
        },
        thirdPlace: {
          ...tournament.grandFinale.thirdPlace,
          player1: replaceIfMatch(tournament.grandFinale.thirdPlace.player1),
          player2: replaceIfMatch(tournament.grandFinale.thirdPlace.player2),
        },
        champion: replaceIfMatch(tournament.grandFinale.champion),
        runnerUp: replaceIfMatch(tournament.grandFinale.runnerUp),
        third: replaceIfMatch(tournament.grandFinale.third),
      };

      updateTournament({
        ...tournament,
        players: updatedPlayers,
        gradeBrackets: nextBrackets,
        grandFinale: nextFinale,
      });
      return;
    }

    // Grade changed: rebuild old and new grade brackets
    const oldBracket = tournament.gradeBrackets[original.grade];
    const newBracket = tournament.gradeBrackets[updated.grade];
    const hasProgress = [oldBracket, newBracket].some((b) =>
      b?.rounds.some((r) => r.matches.some((m) => !m.isBye && m.winnerId !== null))
    );

    if (
      hasProgress &&
      !window.confirm(
        'Öğrencinin sınıf kademesi değiştiği için ilgili sınıfların kuraları yeniden oluşturulacak. Devam edilsin mi?'
      )
    ) {
      return;
    }

    const nextBrackets = { ...tournament.gradeBrackets };
    let nextOrder = [...tournament.gradeOrder];

    const oldRemaining = (oldBracket?.players || []).filter((p) => p.id !== updated.id);
    if (oldRemaining.length === 0) {
      delete nextBrackets[original.grade];
      nextOrder = nextOrder.filter((g) => g !== original.grade);
    } else {
      nextBrackets[original.grade] = generateGradeBracket(
        original.grade,
        oldRemaining,
        tournament.settings.avoidSameClassRound1
      );
    }

    const newGroup = [...(newBracket?.players || []), updated];
    nextBrackets[updated.grade] = generateGradeBracket(
      updated.grade,
      newGroup,
      tournament.settings.avoidSameClassRound1
    );
    if (!nextOrder.includes(updated.grade)) {
      nextOrder = [...nextOrder, updated.grade].sort((a, b) => Number(a) - Number(b));
    }

    const nextFinale = buildGrandFinale(
      nextBrackets,
      nextOrder,
      tournament.settings.finalePairing,
      tournament.grandFinale
    );

    updateTournament({
      ...tournament,
      players: updatedPlayers,
      gradeOrder: nextOrder,
      gradeBrackets: nextBrackets,
      grandFinale: nextFinale,
    });
  };

  const handleDeletePlayer = (target: Player) => {
    if (!tournament || !isAdmin) return;
    const bracket = tournament.gradeBrackets[target.grade];
    const hasProgress = bracket?.rounds.some((r) =>
      r.matches.some((m) => !m.isBye && m.winnerId !== null)
    );

    if (
      hasProgress &&
      !window.confirm(
        `${bracket?.label || target.grade} için girilmiş maç sonuçları var. Öğrenci çıkarıldığında bu sınıfın kurası yeniden oluşturulacak. Devam edilsin mi?`
      )
    ) {
      return;
    }

    const updatedPlayers = tournament.players.filter((p) => p.id !== target.id);
    const remainingInGrade = (bracket?.players || []).filter((p) => p.id !== target.id);

    const nextBrackets = { ...tournament.gradeBrackets };
    let nextOrder = [...tournament.gradeOrder];

    if (remainingInGrade.length === 0) {
      delete nextBrackets[target.grade];
      nextOrder = nextOrder.filter((g) => g !== target.grade);
    } else {
      nextBrackets[target.grade] = generateGradeBracket(
        target.grade,
        remainingInGrade,
        tournament.settings.avoidSameClassRound1
      );
    }

    const nextFinale = buildGrandFinale(
      nextBrackets,
      nextOrder,
      tournament.settings.finalePairing,
      tournament.grandFinale
    );

    updateTournament({
      ...tournament,
      players: updatedPlayers,
      gradeOrder: nextOrder,
      gradeBrackets: nextBrackets,
      grandFinale: nextFinale,
    });

    if (activeTab === target.grade && remainingInGrade.length === 0) {
      setActiveTab(nextOrder[0] || 'finale');
    }
  };

  const handleRedrawGrade = (grade: string) => {
    if (!tournament || !isAdmin) return;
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

    updateTournament({
      ...tournament,
      gradeBrackets: nextBrackets,
      grandFinale: nextFinale,
    });
  };

  const handleSelectGradeWinner = (grade: string, matchId: string, winnerId: string) => {
    if (!tournament || !isAdmin) return;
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

    updateTournament({
      ...tournament,
      gradeBrackets: nextBrackets,
      grandFinale: nextFinale,
    });
  };

  const handleSelectFinaleWinner = (matchId: string, winnerId: string) => {
    if (!tournament || !isAdmin) return;
    updateTournament({
      ...tournament,
      grandFinale: updateGrandFinaleWinner(tournament.grandFinale, matchId, winnerId),
    });
  };

  const handleSaveSettings = (nextSettings: TournamentSettings) => {
    if (!tournament || !isAdmin) return;
    const nextFinale = buildGrandFinale(
      tournament.gradeBrackets,
      tournament.gradeOrder,
      nextSettings.finalePairing,
      nextSettings.finalePairing === tournament.settings.finalePairing
        ? tournament.grandFinale
        : undefined
    );
    updateTournament({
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
    if (!isAdmin) return;
    try {
      const text = await file.text();
      const parsed = JSON.parse(text) as TournamentState;
      if (!parsed.gradeBrackets || !parsed.gradeOrder) {
        throw new Error('Geçersiz yedek dosyası.');
      }
      updateTournament(parsed);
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
      const { exportElementAsPng } = await import('./utils/exportUtils');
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
      const { exportElementAsPdf } = await import('./utils/exportUtils');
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

  const handleLogout = async () => {
    if (!supabase) return;
    await supabase.auth.signOut();
    setAdminEmail(null);
    if (screen === 'dashboard' && tournamentsList.length <= 1) {
      setScreen('tournament');
    }
  };

  if (loading && !tournament) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50">
        <div className="text-center space-y-3">
          <div className="w-10 h-10 border-4 border-emerald-600 border-t-transparent rounded-full animate-spin mx-auto" />
          <p className="text-sm font-semibold text-slate-600">
            Turnuva verileri online veritabanından yükleniyor...
          </p>
        </div>
      </div>
    );
  }

  const activeBracket =
    tournament && activeTab !== 'finale' ? tournament.gradeBrackets[activeTab] : null;

  return (
    <div className="min-h-screen flex flex-col bg-gradient-to-br from-emerald-50/60 via-slate-50 to-cyan-50/60 text-slate-900">
      {/* Hidden file inputs */}
      <input
        id="excel-upload-input"
        name="excelUpload"
        ref={fileInputRef}
        type="file"
        accept=".xlsx,.xls,.csv"
        className="hidden"
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (f) void handleExcelUpload(f);
          e.target.value = '';
        }}
      />
      <input
        id="json-import-input"
        name="jsonImport"
        ref={jsonInputRef}
        type="file"
        accept=".json"
        className="hidden"
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (f) void handleImportJsonBackup(f);
          e.target.value = '';
        }}
      />

      {/* Top Header */}
      <header className="no-print bg-white/90 backdrop-blur-md border-b border-slate-200/80 sticky top-0 z-30 shadow-xs">
        <div className="h-1 w-full bg-gradient-to-r from-emerald-500 via-teal-500 to-cyan-500" />
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-3.5 flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3.5">
            <div className="w-11 h-11 rounded-2xl bg-gradient-to-br from-emerald-500 via-teal-600 to-cyan-600 text-white flex items-center justify-center shadow-md shadow-emerald-500/20">
              <Trophy className="w-6 h-6" />
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="text-lg sm:text-xl font-extrabold text-slate-900 tracking-tight">
                  {screen === 'dashboard'
                    ? 'Okul Turnuva Sistemi'
                    : tournament?.settings.title || 'Okul Turnuva Sistemi'}
                </h1>

                {screen === 'tournament' && tournamentsList.length > 1 && (
                  <select
                    id="tournament-switcher"
                    name="tournamentId"
                    aria-label="Turnuva Seçin"
                    value={tournamentId}
                    onChange={(e) => handleSwitchTournament(e.target.value)}
                    className="px-2.5 py-1 rounded-lg border border-slate-200 bg-slate-50 text-xs font-bold text-slate-700 focus:outline-none focus:ring-2 focus:ring-emerald-500 cursor-pointer"
                  >
                    {tournamentsList.map((item) => (
                      <option key={item.id} value={item.id}>
                        {item.title}
                      </option>
                    ))}
                  </select>
                )}
              </div>
              <div className="flex flex-wrap items-center gap-x-3 gap-y-0.5 text-xs text-slate-500">
                {screen === 'dashboard' ? (
                  <span className="font-semibold text-slate-600">
                    Tüm Turnuvalar • Yönetim Paneli
                  </span>
                ) : (
                  <>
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
                  </>
                )}
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {isAdmin && screen === 'tournament' && hasPrevious && (
              <button
                type="button"
                onClick={() => void handleUndo()}
                title="Son yapılan değişikliği veritabanında geri al"
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 cursor-pointer"
              >
                <Undo2 className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Geri Al</span>
              </button>
            )}

            {screen === 'tournament' && (isAdmin || tournamentsList.length > 1) && (
              <button
                type="button"
                onClick={() => {
                  void refreshTournamentList();
                  setScreen('dashboard');
                }}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 cursor-pointer"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                Turnuvalar
              </button>
            )}

            {isAdmin ? (
              <>
                {screen === 'tournament' && (
                  <>
                    <button
                      type="button"
                      onClick={() => setShowAddPlayerModal(true)}
                      className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold border border-emerald-200 bg-emerald-50 text-emerald-700 hover:bg-emerald-100 cursor-pointer"
                    >
                      <UserPlus className="w-3.5 h-3.5" />
                      Öğrenci Ekle
                    </button>

                    <button
                      type="button"
                      onClick={() => setShowManagePlayersModal(true)}
                      className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold border border-indigo-200 bg-indigo-50 text-indigo-700 hover:bg-indigo-100 cursor-pointer"
                    >
                      <Users className="w-3.5 h-3.5" />
                      Öğrenci Düzenle / Sil
                    </button>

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
                  </>
                )}

                <button
                  type="button"
                  onClick={() => setShowAdminAccountModal(true)}
                  title="Yönetici İşlemleri (Kullanıcı Adı / Şifre Değiştir)"
                  aria-label="Yönetici İşlemleri"
                  className="inline-flex items-center justify-center w-9 h-9 rounded-xl border border-slate-200 bg-white text-slate-700 hover:bg-slate-100 hover:text-emerald-700 cursor-pointer"
                >
                  <UserCog className="w-4 h-4" />
                </button>

                <button
                  type="button"
                  onClick={() => void handleLogout()}
                  title={`Yönetici oturumunu kapat (${adminEmail})`}
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold border border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100 cursor-pointer"
                >
                  <ShieldCheck className="w-3.5 h-3.5 text-emerald-600" />
                  <LogOut className="w-3.5 h-3.5" />
                </button>

                {syncStatus === 'error' && tournament && (
                  <button
                    type="button"
                    onClick={handleRetrySave}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl text-[11px] font-bold bg-rose-600 text-white hover:bg-rose-700 cursor-pointer"
                  >
                    <RefreshCw className="w-3 h-3" />
                    Tekrar Kaydet
                  </button>
                )}

                {syncStatus !== 'idle' && (
                  <span
                    className={`inline-flex items-center justify-center w-8 h-8 rounded-xl border ${
                      syncStatus === 'saving'
                        ? 'bg-amber-50 text-amber-600 border-amber-200'
                        : syncStatus === 'saved'
                          ? 'bg-emerald-50 text-emerald-600 border-emerald-200'
                          : 'bg-rose-50 text-rose-600 border-rose-200'
                    }`}
                    title={
                      syncStatus === 'saving'
                        ? 'Çevrimiçi kaydediliyor...'
                        : syncStatus === 'saved'
                          ? 'Online veritabanına kayıtlı'
                          : 'Bağlantı hatası'
                    }
                  >
                    {syncStatus === 'saving' ? (
                      <Loader2 className="w-4 h-4 animate-spin" />
                    ) : syncStatus === 'saved' ? (
                      <Cloud className="w-4 h-4" />
                    ) : (
                      <CloudOff className="w-4 h-4" />
                    )}
                  </span>
                )}
              </>
            ) : null}
          </div>
        </div>

        {/* Grade Tabs */}
        {screen === 'tournament' && tournament && (
          <div className="max-w-7xl mx-auto px-4 sm:px-6 flex items-center gap-2 overflow-x-auto pb-2.5 border-t border-slate-100 pt-2.5">
            {tournament.gradeOrder.map((g) => {
              const b = tournament.gradeBrackets[g];
              const isActive = activeTab === g;
              return (
                <button
                  key={g}
                  type="button"
                  onClick={() => setActiveTab(g)}
                  className={`shrink-0 px-3.5 py-2 rounded-xl text-xs font-extrabold transition-all cursor-pointer flex items-center gap-2 ${
                    isActive
                      ? 'bg-gradient-to-r from-emerald-600 to-teal-600 text-white shadow-sm shadow-emerald-500/25'
                      : 'bg-slate-100/80 text-slate-600 hover:text-slate-900 hover:bg-slate-200/70'
                  }`}
                >
                  <span>{b.label}</span>
                  <span
                    className={`px-1.5 py-0.5 rounded-full text-[10px] ${
                      isActive
                        ? 'bg-white/25 text-white'
                        : 'bg-white text-slate-600 shadow-2xs'
                    }`}
                  >
                    {b.players.length}
                  </span>
                  {b.champion && (
                    <Crown className={`w-3.5 h-3.5 shrink-0 ${isActive ? 'text-amber-300' : 'text-amber-500'}`} />
                  )}
                </button>
              );
            })}

            <button
              type="button"
              onClick={() => setActiveTab('finale')}
              className={`shrink-0 px-3.5 py-2 rounded-xl text-xs font-extrabold transition-all cursor-pointer flex items-center gap-2 ${
                activeTab === 'finale'
                  ? 'bg-gradient-to-r from-amber-500 to-orange-500 text-white shadow-sm shadow-amber-500/25'
                  : 'bg-amber-50 text-amber-800 hover:bg-amber-100 border border-amber-200/70'
              }`}
            >
              <Crown className={`w-4 h-4 ${activeTab === 'finale' ? 'text-white' : 'text-amber-500'}`} />
              <span>Büyük Final (Şampiyonlar)</span>
            </button>
          </div>
        )}
      </header>

      {/* Main Content */}
      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 py-6 space-y-5">
        {errorMsg && (
          <div className="bg-rose-50 border border-rose-200 text-rose-800 px-4 py-3 rounded-xl text-sm font-medium flex items-center justify-between gap-3">
            <span>{errorMsg}</span>
            <button
              type="button"
              onClick={() => setErrorMsg(null)}
              className="text-xs font-bold underline cursor-pointer shrink-0"
            >
              Kapat
            </button>
          </div>
        )}

        {screen === 'dashboard' ? (
          <TournamentsDashboard
            tournaments={tournamentsList}
            activeTournamentId={tournamentId}
            isAdmin={isAdmin}
            loading={listLoading}
            onOpenTournament={handleOpenTournament}
            onDeleteTournament={handleDeleteTournament}
            onCreateNew={() => setShowNewTournamentModal(true)}
          />
        ) : (
          <>
            {tournament && activeTab === 'finale' && (
              <GrandFinaleView
                gradeBrackets={tournament.gradeBrackets}
                gradeOrder={tournament.gradeOrder}
                finale={tournament.grandFinale}
                settings={tournament.settings}
                onSelectWinner={handleSelectFinaleWinner}
                readOnly={!isAdmin}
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
                  id="player-search-input"
                  name="playerSearch"
                  type="text"
                  aria-label="Öğrenci adı, şube veya okul numarası ara"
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
                      onClick={() => void handleExportTreePng()}
                      className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 cursor-pointer disabled:opacity-50"
                    >
                      <ImageIcon className="w-3.5 h-3.5 text-indigo-600" />
                      Şema PNG
                    </button>
                    <button
                      type="button"
                      disabled={exportingTree}
                      onClick={() => void handleExportTreePdf()}
                      className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold bg-emerald-600 text-white hover:bg-emerald-700 cursor-pointer disabled:opacity-50"
                    >
                      <FileText className="w-3.5 h-3.5" />
                      Şema PDF
                    </button>
                  </>
                )}

                {isAdmin && screen === 'tournament' && (
                  <button
                    type="button"
                    onClick={() => handleRedrawGrade(activeBracket.grade)}
                    className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold border border-amber-200 bg-amber-50 text-amber-800 hover:bg-amber-100 cursor-pointer"
                  >
                    <Shuffle className="w-3.5 h-3.5" />
                    Yeniden Kura Çek
                  </button>
                )}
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
                readOnly={!isAdmin}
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
                readOnly={!isAdmin}
              />
            )}
          </>
        )}
          </>
        )}
      </main>

      {/* Footer */}
      <footer className="no-print border-t border-slate-200/80 bg-white/90 py-4 px-4 sm:px-6 text-xs text-slate-500">
        <div className="max-w-7xl mx-auto flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <span>
              {isAdmin
                ? 'Değişiklikler doğrudan online veritabanına kaydedilir. Kazananı seçmek için oyuncunun üzerine tıklayın.'
                : 'Canlı online turnuva fikstürü'}
            </span>
            {!isAdmin && (
              <button
                type="button"
                onClick={() => setShowAuthModal(true)}
                title="Yönetici Girişi"
                aria-label="Yönetici Girişi"
                className="inline-flex items-center justify-center w-6 h-6 rounded-lg text-slate-400 hover:text-emerald-600 hover:bg-emerald-50 transition-colors cursor-pointer"
              >
                <Lock className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
          {isAdmin && screen === 'tournament' && (
            <button
              type="button"
              onClick={() => void handleResetDefault()}
              className="inline-flex items-center gap-1.5 text-slate-600 hover:text-rose-600 font-semibold cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              Varsayılan Listeye Sıfırla
            </button>
          )}
        </div>
      </footer>

      {showSettings && tournament && isAdmin && (
        <SettingsModal
          settings={tournament.settings}
          onSave={handleSaveSettings}
          onClose={() => setShowSettings(false)}
        />
      )}

      {showAuthModal && (
        <AdminAuthModal
          onClose={() => setShowAuthModal(false)}
          onSuccess={() => setErrorMsg(null)}
        />
      )}

      {showNewTournamentModal && isAdmin && (
        <NewTournamentModal
          defaultSchoolName={tournament?.settings.schoolName || DEFAULT_SETTINGS.schoolName}
          onCreate={handleCreateNewTournament}
          onClose={() => setShowNewTournamentModal(false)}
        />
      )}

      {showAddPlayerModal && isAdmin && tournament && (
        <AddPlayerModal
          defaultGrade={activeTab}
          onAdd={handleAddSinglePlayer}
          onClose={() => setShowAddPlayerModal(false)}
        />
      )}

      {showManagePlayersModal && isAdmin && tournament && (
        <ManagePlayersModal
          players={tournament.players}
          gradeOrder={tournament.gradeOrder}
          defaultGrade={activeTab}
          onEditPlayer={handleEditPlayer}
          onDeletePlayer={handleDeletePlayer}
          onClose={() => setShowManagePlayersModal(false)}
        />
      )}

      {showAdminAccountModal && isAdmin && adminEmail && (
        <AdminAccountModal
          currentEmail={adminEmail}
          onClose={() => setShowAdminAccountModal(false)}
          onUpdated={(nextEmail) => setAdminEmail(nextEmail)}
        />
      )}
    </div>
  );
}

export default App;
