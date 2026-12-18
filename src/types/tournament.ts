export interface Player {
  id: string;
  className: string; // e.g., "5A", "6F"
  grade: string;     // e.g., "5", "6", "7", "8"
  schoolNo: string;  // e.g., "54"
  firstName: string;
  lastName: string;
  fullName: string;
}

export interface Match {
  id: string;
  roundIndex: number;
  matchIndex: number;
  player1: Player | null;
  player2: Player | null;
  isBye: boolean;
  winnerId: string | null;
  nextMatchId: string | null;
  nextSlot: 'player1' | 'player2' | null;
  sourceLabel1?: string; // e.g. "5. Sınıf Birincisi"
  sourceLabel2?: string;
}

export interface Round {
  index: number;
  name: string;
  subtitle?: string;
  matches: Match[];
}

export interface GradeBracket {
  grade: string;
  label: string; // e.g., "5. Sınıflar"
  players: Player[];
  rounds: Round[];
  champion: Player | null;
}

export interface GrandFinale {
  semifinals: Match[];
  final: Match;
  thirdPlace: Match;
  champion: Player | null;
  runnerUp: Player | null;
  third: Player | null;
}

export type FinalePairingMode = '5v6_7v8' | '5v7_6v8' | '5v8_6v7' | 'random';
export type ThemeColor = 'emerald' | 'indigo' | 'amber' | 'rose';

export interface TournamentSettings {
  title: string;
  schoolName: string;
  subtitle: string;
  dateText: string;
  avoidSameClassRound1: boolean;
  finalePairing: FinalePairingMode;
  includeThirdPlace: boolean;
  themeColor: ThemeColor;
}

export interface TournamentState {
  settings: TournamentSettings;
  players: Player[];
  gradeBrackets: Record<string, GradeBracket>;
  gradeOrder: string[];
  grandFinale: GrandFinale;
  createdAt: string;
  sourceFileName: string;
}
