import type {
  FinalePairingMode,
  GradeBracket,
  GrandFinale,
  Match,
  Player,
  Round,
  TournamentSettings,
  TournamentState,
} from '../types/tournament';

function shuffleArray<T>(arr: T[]): T[] {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

function getRoundName(roundIndex: number, totalRounds: number, roundSize: number): string {
  const fromEnd = totalRounds - 1 - roundIndex;
  if (fromEnd === 0) return 'Final';
  if (fromEnd === 1) return 'Yarı Final';
  if (fromEnd === 2) return 'Çeyrek Final';
  if (roundSize === 16) return 'Son 16';
  if (roundSize === 32) return 'Son 32';
  if (roundSize === 64) return 'Son 64';
  if (roundSize === 128) return 'Son 128';
  return `${roundIndex + 1}. Tur`;
}

export function getGradeLabel(grade: string): string {
  if (/^\d+$/.test(grade)) {
    return `${grade}. Sınıflar`;
  }
  return grade;
}

/**
 * Generates evenly spaced indices for BYE slots across `totalMatches` Round 1 matches,
 * so BYEs are distributed fairly throughout the bracket.
 */
function getEvenlyDistributedByeIndices(totalMatches: number, byeCount: number): Set<number> {
  const indices = new Set<number>();
  if (byeCount <= 0) return indices;
  if (byeCount >= totalMatches) {
    for (let i = 0; i < totalMatches; i++) indices.add(i);
    return indices;
  }
  for (let k = 0; k < byeCount; k++) {
    const idx = Math.floor(((k + 0.5) * totalMatches) / byeCount);
    indices.add(Math.min(idx, totalMatches - 1));
  }
  // Fill any collision just in case
  let cursor = 0;
  while (indices.size < byeCount && cursor < totalMatches) {
    indices.add(cursor++);
  }
  return indices;
}

/**
 * Reorders players who play in Round 1 real matches to minimize same-class pairings.
 */
function arrangePairsAvoidingSameClass(players: Player[]): Player[] {
  const list = [...players];
  for (let i = 0; i < list.length - 1; i += 2) {
    if (list[i].className === list[i + 1].className) {
      // Find a candidate in remaining slots to swap with list[i + 1]
      for (let j = i + 2; j < list.length; j++) {
        const partnerIdx = j % 2 === 0 ? j + 1 : j - 1;
        const jPartner = list[partnerIdx];
        if (
          list[j].className !== list[i].className &&
          (!jPartner || jPartner.className !== list[i + 1].className)
        ) {
          [list[i + 1], list[j]] = [list[j], list[i + 1]];
          break;
        }
      }
    }
  }
  return list;
}

export function generateGradeBracket(
  grade: string,
  players: Player[],
  avoidSameClassRound1: boolean
): GradeBracket {
  const label = getGradeLabel(grade);
  const shuffled = shuffleArray(players);
  const n = shuffled.length;

  if (n === 0) {
    return { grade, label, players: [], rounds: [], champion: null };
  }

  if (n === 1) {
    return {
      grade,
      label,
      players: shuffled,
      rounds: [
        {
          index: 0,
          name: 'Final',
          subtitle: 'Tek Katılımcı (Doğrudan Şampiyon)',
          matches: [
            {
              id: `g${grade}-r0-m0`,
              roundIndex: 0,
              matchIndex: 0,
              player1: shuffled[0],
              player2: null,
              isBye: true,
              winnerId: shuffled[0].id,
              nextMatchId: null,
              nextSlot: null,
            },
          ],
        },
      ],
      champion: shuffled[0],
    };
  }

  const bracketSize = Math.pow(2, Math.ceil(Math.log2(n)));
  const totalRounds = Math.log2(bracketSize);
  const byeCount = bracketSize - n;
  const round1MatchCount = bracketSize / 2;
  const realMatchCount = round1MatchCount - byeCount;

  const byeMatchIndices = getEvenlyDistributedByeIndices(round1MatchCount, byeCount);

  // Split shuffled players into:
  // 1) byePlayers (get a free pass in Round 1)
  // 2) activePlayers (play actual Round 1 matches)
  const byePlayers = shuffled.slice(0, byeCount);
  let activePlayers = shuffled.slice(byeCount);
  if (avoidSameClassRound1 && activePlayers.length >= 4) {
    activePlayers = arrangePairsAvoidingSameClass(activePlayers);
  }

  const rounds: Round[] = [];

  // Create empty shells for all rounds first so nextMatchId links are known
  for (let r = 0; r < totalRounds; r++) {
    const matchCount = bracketSize / Math.pow(2, r + 1);
    const roundSize = matchCount * 2;
    const matches: Match[] = [];

    for (let m = 0; m < matchCount; m++) {
      const hasNext = r < totalRounds - 1;
      matches.push({
        id: `g${grade}-r${r}-m${m}`,
        roundIndex: r,
        matchIndex: m,
        player1: null,
        player2: null,
        isBye: false,
        winnerId: null,
        nextMatchId: hasNext ? `g${grade}-r${r + 1}-m${Math.floor(m / 2)}` : null,
        nextSlot: hasNext ? (m % 2 === 0 ? 'player1' : 'player2') : null,
      });
    }

    let subtitle = `${matchCount} Maç`;
    if (r === 0 && byeCount > 0) {
      subtitle = `${realMatchCount} Maç • ${byeCount} Bay (Doğrudan Üst Tur)`;
    }

    rounds.push({
      index: r,
      name: getRoundName(r, totalRounds, roundSize),
      subtitle,
      matches,
    });
  }

  // Populate Round 1
  let byeCursor = 0;
  let activeCursor = 0;
  const round1 = rounds[0];

  for (let m = 0; m < round1MatchCount; m++) {
    const match = round1.matches[m];
    if (byeMatchIndices.has(m)) {
      const p1 = byePlayers[byeCursor++] || null;
      match.player1 = p1;
      match.player2 = null;
      match.isBye = true;
      match.winnerId = p1 ? p1.id : null;

      // Auto-advance BYE player into Round 2
      if (p1 && match.nextMatchId && match.nextSlot && rounds[1]) {
        const nextMatch = rounds[1].matches.find((nm) => nm.id === match.nextMatchId);
        if (nextMatch) {
          nextMatch[match.nextSlot] = p1;
        }
      }
    } else {
      const p1 = activePlayers[activeCursor++] || null;
      const p2 = activePlayers[activeCursor++] || null;
      match.player1 = p1;
      match.player2 = p2;
      match.isBye = false;
    }
  }

  return {
    grade,
    label,
    players: shuffled,
    rounds,
    champion: null,
  };
}

function clearDownstream(rounds: Round[], startMatch: Match) {
  let current: Match | undefined = startMatch;
  while (current && current.nextMatchId && current.nextSlot) {
    const nextRound: Round | undefined = rounds[current.roundIndex + 1];
    if (!nextRound) break;
    const nextMatch: Match | undefined = nextRound.matches.find(
      (m: Match) => m.id === current!.nextMatchId
    );
    if (!nextMatch) break;

    nextMatch[current.nextSlot] = null;
    nextMatch.winnerId = null;
    current = nextMatch;
  }
}

export function updateGradeMatchWinner(
  bracket: GradeBracket,
  matchId: string,
  winnerId: string
): GradeBracket {
  const clonedRounds: Round[] = bracket.rounds.map((r) => ({
    ...r,
    matches: r.matches.map((m) => ({ ...m })),
  }));

  let targetMatch: Match | undefined;
  for (const r of clonedRounds) {
    targetMatch = r.matches.find((m) => m.id === matchId);
    if (targetMatch) break;
  }

  if (!targetMatch || targetMatch.isBye) return bracket;

  const isUndo = targetMatch.winnerId === winnerId;
  const winnerPlayer =
    targetMatch.player1?.id === winnerId
      ? targetMatch.player1
      : targetMatch.player2?.id === winnerId
        ? targetMatch.player2
        : null;

  if (!isUndo && !winnerPlayer) return bracket;

  // Clear downstream matches first so stale winners don't linger
  clearDownstream(clonedRounds, targetMatch);

  if (isUndo) {
    targetMatch.winnerId = null;
  } else {
    targetMatch.winnerId = winnerId;
    if (targetMatch.nextMatchId && targetMatch.nextSlot) {
      const nextRound = clonedRounds[targetMatch.roundIndex + 1];
      const nextMatch = nextRound?.matches.find((m) => m.id === targetMatch!.nextMatchId);
      if (nextMatch) {
        nextMatch[targetMatch.nextSlot] = winnerPlayer;
      }
    }
  }

  const finalRound = clonedRounds[clonedRounds.length - 1];
  const finalMatch = finalRound?.matches[0];
  let champion: Player | null = null;
  if (finalMatch?.winnerId) {
    champion =
      finalMatch.player1?.id === finalMatch.winnerId
        ? finalMatch.player1
        : finalMatch.player2?.id === finalMatch.winnerId
          ? finalMatch.player2
          : null;
  }

  return {
    ...bracket,
    rounds: clonedRounds,
    champion,
  };
}

function getPairingPairs(
  grades: string[],
  mode: FinalePairingMode
): [[string, string], [string, string]] {
  const g = grades.length >= 4 ? grades.slice(0, 4) : ['5', '6', '7', '8'];
  if (mode === '5v7_6v8') {
    return [
      [g[0], g[2]],
      [g[1], g[3]],
    ];
  }
  if (mode === '5v8_6v7') {
    return [
      [g[0], g[3]],
      [g[1], g[2]],
    ];
  }
  if (mode === 'random') {
    const s = shuffleArray(g);
    return [
      [s[0], s[1]],
      [s[2], s[3]],
    ];
  }
  // Default '5v6_7v8'
  return [
    [g[0], g[1]],
    [g[2], g[3]],
  ];
}

export function buildGrandFinale(
  gradeBrackets: Record<string, GradeBracket>,
  gradeOrder: string[],
  pairingMode: FinalePairingMode,
  existing?: GrandFinale
): GrandFinale {
  const [[gA, gB], [gC, gD]] = getPairingPairs(gradeOrder, pairingMode);

  const champA = gradeBrackets[gA]?.champion || null;
  const champB = gradeBrackets[gB]?.champion || null;
  const champC = gradeBrackets[gC]?.champion || null;
  const champD = gradeBrackets[gD]?.champion || null;

  const prevSf1 = existing?.semifinals[0];
  const prevSf2 = existing?.semifinals[1];

  const sf1WinnerValid =
    prevSf1?.winnerId &&
    (prevSf1.winnerId === champA?.id || prevSf1.winnerId === champB?.id)
      ? prevSf1.winnerId
      : null;

  const sf2WinnerValid =
    prevSf2?.winnerId &&
    (prevSf2.winnerId === champC?.id || prevSf2.winnerId === champD?.id)
      ? prevSf2.winnerId
      : null;

  const sf1: Match = {
    id: 'finale-sf-0',
    roundIndex: 0,
    matchIndex: 0,
    player1: champA,
    player2: champB,
    isBye: false,
    winnerId: sf1WinnerValid,
    nextMatchId: 'finale-final',
    nextSlot: 'player1',
    sourceLabel1: `${gA}. Sınıf Birincisi`,
    sourceLabel2: `${gB}. Sınıf Birincisi`,
  };

  const sf2: Match = {
    id: 'finale-sf-1',
    roundIndex: 0,
    matchIndex: 1,
    player1: champC,
    player2: champD,
    isBye: false,
    winnerId: sf2WinnerValid,
    nextMatchId: 'finale-final',
    nextSlot: 'player2',
    sourceLabel1: `${gC}. Sınıf Birincisi`,
    sourceLabel2: `${gD}. Sınıf Birincisi`,
  };

  const sf1Winner =
    sf1.winnerId === champA?.id ? champA : sf1.winnerId === champB?.id ? champB : null;
  const sf1Loser =
    sf1.winnerId === champA?.id ? champB : sf1.winnerId === champB?.id ? champA : null;

  const sf2Winner =
    sf2.winnerId === champC?.id ? champC : sf2.winnerId === champD?.id ? champD : null;
  const sf2Loser =
    sf2.winnerId === champC?.id ? champD : sf2.winnerId === champD?.id ? champC : null;

  const prevFinalWinner = existing?.final.winnerId;
  const finalWinnerValid =
    prevFinalWinner &&
    (prevFinalWinner === sf1Winner?.id || prevFinalWinner === sf2Winner?.id)
      ? prevFinalWinner
      : null;

  const finalMatch: Match = {
    id: 'finale-final',
    roundIndex: 1,
    matchIndex: 0,
    player1: sf1Winner,
    player2: sf2Winner,
    isBye: false,
    winnerId: finalWinnerValid,
    nextMatchId: null,
    nextSlot: null,
    sourceLabel1: '1. Yarı Final Galibi',
    sourceLabel2: '2. Yarı Final Galibi',
  };

  const prevThirdWinner = existing?.thirdPlace.winnerId;
  const thirdWinnerValid =
    prevThirdWinner &&
    (prevThirdWinner === sf1Loser?.id || prevThirdWinner === sf2Loser?.id)
      ? prevThirdWinner
      : null;

  const thirdPlaceMatch: Match = {
    id: 'finale-third',
    roundIndex: 1,
    matchIndex: 1,
    player1: sf1Loser,
    player2: sf2Loser,
    isBye: false,
    winnerId: thirdWinnerValid,
    nextMatchId: null,
    nextSlot: null,
    sourceLabel1: '1. Yarı Final Mağlubu',
    sourceLabel2: '2. Yarı Final Mağlubu',
  };

  const champion =
    finalMatch.winnerId === sf1Winner?.id
      ? sf1Winner
      : finalMatch.winnerId === sf2Winner?.id
        ? sf2Winner
        : null;

  const runnerUp =
    finalMatch.winnerId === sf1Winner?.id
      ? sf2Winner
      : finalMatch.winnerId === sf2Winner?.id
        ? sf1Winner
        : null;

  const third =
    thirdPlaceMatch.winnerId === sf1Loser?.id
      ? sf1Loser
      : thirdPlaceMatch.winnerId === sf2Loser?.id
        ? sf2Loser
        : null;

  return {
    semifinals: [sf1, sf2],
    final: finalMatch,
    thirdPlace: thirdPlaceMatch,
    champion,
    runnerUp,
    third,
  };
}

export function updateGrandFinaleWinner(
  finale: GrandFinale,
  matchId: string,
  winnerId: string
): GrandFinale {
  const next: GrandFinale = {
    ...finale,
    semifinals: finale.semifinals.map((m) => ({ ...m })),
    final: { ...finale.final },
    thirdPlace: { ...finale.thirdPlace },
  };

  if (matchId === 'finale-sf-0' || matchId === 'finale-sf-1') {
    const idx = matchId === 'finale-sf-0' ? 0 : 1;
    const sf = next.semifinals[idx];
    const isUndo = sf.winnerId === winnerId;
    sf.winnerId = isUndo ? null : winnerId;

    const sf1 = next.semifinals[0];
    const sf2 = next.semifinals[1];

    const sf1W = sf1.winnerId === sf1.player1?.id ? sf1.player1 : sf1.winnerId === sf1.player2?.id ? sf1.player2 : null;
    const sf1L = sf1.winnerId === sf1.player1?.id ? sf1.player2 : sf1.winnerId === sf1.player2?.id ? sf1.player1 : null;
    const sf2W = sf2.winnerId === sf2.player1?.id ? sf2.player1 : sf2.winnerId === sf2.player2?.id ? sf2.player2 : null;
    const sf2L = sf2.winnerId === sf2.player1?.id ? sf2.player2 : sf2.winnerId === sf2.player2?.id ? sf2.player1 : null;

    next.final.player1 = sf1W;
    next.final.player2 = sf2W;
    next.final.winnerId = null;

    next.thirdPlace.player1 = sf1L;
    next.thirdPlace.player2 = sf2L;
    next.thirdPlace.winnerId = null;
  } else if (matchId === 'finale-final') {
    next.final.winnerId = next.final.winnerId === winnerId ? null : winnerId;
  } else if (matchId === 'finale-third') {
    next.thirdPlace.winnerId = next.thirdPlace.winnerId === winnerId ? null : winnerId;
  }

  const f = next.final;
  next.champion =
    f.winnerId === f.player1?.id ? f.player1 : f.winnerId === f.player2?.id ? f.player2 : null;
  next.runnerUp =
    f.winnerId === f.player1?.id ? f.player2 : f.winnerId === f.player2?.id ? f.player1 : null;

  const t = next.thirdPlace;
  next.third =
    t.winnerId === t.player1?.id ? t.player1 : t.winnerId === t.player2?.id ? t.player2 : null;

  return next;
}

export function createTournamentFromPlayers(
  players: Player[],
  settings: TournamentSettings,
  sourceFileName: string
): TournamentState {
  const grouped: Record<string, Player[]> = {};
  for (const p of players) {
    if (!grouped[p.grade]) grouped[p.grade] = [];
    grouped[p.grade].push(p);
  }

  const gradeOrder = Object.keys(grouped).sort((a, b) => {
    const na = Number(a);
    const nb = Number(b);
    if (!Number.isNaN(na) && !Number.isNaN(nb)) return na - nb;
    return a.localeCompare(b, 'tr-TR');
  });

  const gradeBrackets: Record<string, GradeBracket> = {};
  for (const grade of gradeOrder) {
    gradeBrackets[grade] = generateGradeBracket(
      grade,
      grouped[grade],
      settings.avoidSameClassRound1
    );
  }

  const grandFinale = buildGrandFinale(gradeBrackets, gradeOrder, settings.finalePairing);

  return {
    settings,
    players,
    gradeBrackets,
    gradeOrder,
    grandFinale,
    createdAt: new Date().toISOString(),
    sourceFileName,
  };
}
