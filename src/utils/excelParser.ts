import * as XLSX from 'xlsx';
import type { Player } from '../types/tournament';

function normalizeHeader(value: unknown): string {
  return String(value ?? '')
    .trim()
    .toLocaleLowerCase('tr-TR')
    .replace(/\s+/g, ' ');
}

function cleanText(value: unknown): string {
  return String(value ?? '')
    .trim()
    .replace(/\s+/g, ' ');
}

export function extractGrade(className: string): string {
  const match = className.match(/^(\d+)/);
  if (match) return match[1];
  return 'Diğer';
}

export async function parseExcelBuffer(buffer: ArrayBuffer): Promise<Player[]> {
  const workbook = XLSX.read(buffer, { type: 'array' });
  const firstSheetName = workbook.SheetNames[0];
  if (!firstSheetName) {
    throw new Error('Excel dosyasında çalışma sayfası bulunamadı.');
  }

  const sheet = workbook.Sheets[firstSheetName];
  const rows = XLSX.utils.sheet_to_json<unknown[]>(sheet, { header: 1, defval: '' });

  if (rows.length < 2) {
    throw new Error('Excel dosyasında yeterli katılımcı satırı yok.');
  }

  const headerRow = rows[0].map(normalizeHeader);

  let classCol = headerRow.findIndex(
    (h) => h.includes('sıra') || h.includes('sınıf') || h.includes('şube') || h.includes('sinif') || h.includes('sube')
  );
  let noCol = headerRow.findIndex(
    (h) => h.includes('okul no') || h === 'no' || h.includes('numara')
  );
  let firstNameCol = headerRow.findIndex(
    (h) => h === 'ad' || h === 'adı' || h === 'isim' || h.includes('ad ')
  );
  let lastNameCol = headerRow.findIndex(
    (h) => h === 'soyad' || h === 'soyadı' || h.includes('soyad')
  );
  const fullNameCol = headerRow.findIndex(
    (h) => h.includes('ad soyad') || h.includes('adı soyadı') || h.includes('öğrenci')
  );

  // Fallback to default A, B, C, D columns if headers don't match
  if (classCol === -1) classCol = 0;
  if (noCol === -1) noCol = 1;
  if (firstNameCol === -1 && fullNameCol === -1) firstNameCol = 2;
  if (lastNameCol === -1 && fullNameCol === -1) lastNameCol = 3;

  const players: Player[] = [];
  const seenIds = new Set<string>();

  for (let i = 1; i < rows.length; i++) {
    const row = rows[i];
    if (!row || row.every((cell) => cleanText(cell) === '')) continue;

    const className = cleanText(row[classCol]).toLocaleUpperCase('tr-TR');
    const schoolNo = cleanText(row[noCol]);

    let firstName = '';
    let lastName = '';

    if (fullNameCol !== -1 && firstNameCol === -1) {
      const full = cleanText(row[fullNameCol]);
      const parts = full.split(' ');
      if (parts.length > 1) {
        lastName = parts.pop() || '';
        firstName = parts.join(' ');
      } else {
        firstName = full;
      }
    } else {
      firstName = cleanText(row[firstNameCol]);
      lastName = lastNameCol !== -1 ? cleanText(row[lastNameCol]) : '';
    }

    const fullName = `${firstName} ${lastName}`.trim();
    if (!fullName) continue;

    const grade = extractGrade(className);
    let id = `${grade}-${className}-${schoolNo || i}-${i}`;
    while (seenIds.has(id)) {
      id = `${id}-${Math.random().toString(36).slice(2, 6)}`;
    }
    seenIds.add(id);

    players.push({
      id,
      className: className || `${grade}`,
      grade,
      schoolNo,
      firstName,
      lastName,
      fullName,
    });
  }

  if (players.length === 0) {
    throw new Error('Excel dosyasında geçerli öğrenci verisi bulunamadı.');
  }

  return players;
}

export async function parseExcelFile(file: File): Promise<Player[]> {
  const buffer = await file.arrayBuffer();
  return parseExcelBuffer(buffer);
}

export async function loadDefaultExcel(): Promise<Player[]> {
  const response = await fetch('/varsayilan-liste.xlsx');
  if (!response.ok) {
    throw new Error('Varsayılan katılımcı listesi yüklenemedi.');
  }
  const buffer = await response.arrayBuffer();
  return parseExcelBuffer(buffer);
}
