import { toPng } from 'html-to-image';
import { jsPDF } from 'jspdf';
import type { GradeBracket, GrandFinale, Match, TournamentSettings } from '../types/tournament';

function slugifyTr(text: string): string {
  return text
    .toLocaleLowerCase('tr-TR')
    .replace(/ğ/g, 'g')
    .replace(/ü/g, 'u')
    .replace(/ş/g, 's')
    .replace(/ı/g, 'i')
    .replace(/ö/g, 'o')
    .replace(/ç/g, 'c')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/(^-|-$)/g, '');
}

interface Palette {
  gradStart: string;
  gradEnd: string;
  primary: string;
  softBg: string;
  softBorder: string;
  badgeBg: string;
  badgeText: string;
  vsBg: string;
  vsText: string;
}

function getPaletteForSection(sectionTitle: string): Palette {
  const s = sectionTitle.toLocaleLowerCase('tr-TR');
  if (s.includes('5.')) {
    return {
      gradStart: '#047857',
      gradEnd: '#0d9488',
      primary: '#059669',
      softBg: '#ecfdf5',
      softBorder: '#a7f3d0',
      badgeBg: '#d1fae5',
      badgeText: '#065f46',
      vsBg: '#fef3c7',
      vsText: '#b45309',
    };
  }
  if (s.includes('6.')) {
    return {
      gradStart: '#1d4ed8',
      gradEnd: '#4f46e5',
      primary: '#2563eb',
      softBg: '#eff6ff',
      softBorder: '#bfdbfe',
      badgeBg: '#dbeafe',
      badgeText: '#1e40af',
      vsBg: '#fce7f3',
      vsText: '#be185d',
    };
  }
  if (s.includes('7.')) {
    return {
      gradStart: '#6d28d9',
      gradEnd: '#9333ea',
      primary: '#7c3aed',
      softBg: '#f5f3ff',
      softBorder: '#ddd6fe',
      badgeBg: '#ede9fe',
      badgeText: '#5b21b6',
      vsBg: '#ffedd5',
      vsText: '#c2410c',
    };
  }
  if (s.includes('8.')) {
    return {
      gradStart: '#c2410c',
      gradEnd: '#e11d48',
      primary: '#ea580c',
      softBg: '#fff7ed',
      softBorder: '#fed7aa',
      badgeBg: '#ffedd5',
      badgeText: '#9a3412',
      vsBg: '#e0e7ff',
      vsText: '#3730a3',
    };
  }
  // Büyük Final / Varsayılan (Altın & Lacivert)
  return {
    gradStart: '#b45309',
    gradEnd: '#d97706',
    primary: '#d97706',
    softBg: '#fffbeb',
    softBorder: '#fde68a',
    badgeBg: '#fef3c7',
    badgeText: '#92400e',
    vsBg: '#fee2e2',
    vsText: '#b91c1c',
  };
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + w, y, x + w, y + h, radius);
  ctx.arcTo(x + w, y + h, x, y + h, radius);
  ctx.arcTo(x, y + h, x, y, radius);
  ctx.arcTo(x, y, x + w, y, radius);
  ctx.closePath();
}

function drawTruncatedText(
  ctx: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  maxWidth: number
) {
  if (ctx.measureText(text).width <= maxWidth) {
    ctx.fillText(text, x, y);
    return;
  }
  let truncated = text;
  while (truncated.length > 1 && ctx.measureText(truncated + '…').width > maxWidth) {
    truncated = truncated.slice(0, -1);
  }
  ctx.fillText(truncated + '…', x, y);
}

/**
 * Renders vibrant, middle-school friendly A4 Portrait (794x1123 @ 2x) PNG data URLs
 * for both PDF and PNG exports.
 */
function renderMatchListA4Pages(
  settings: TournamentSettings,
  sectionTitle: string,
  roundTitle: string,
  matches: Match[],
  includeByes = true
): string[] {
  const rowsPerPage = 16;
  const targetMatches = includeByes ? matches : matches.filter((m) => !m.isBye);
  const chunks: Match[][] = [];
  for (let i = 0; i < targetMatches.length; i += rowsPerPage) {
    chunks.push(targetMatches.slice(i, i + rowsPerPage));
  }
  if (chunks.length === 0) chunks.push([]);

  const palette = getPaletteForSection(sectionTitle);
  const logicalW = 794;
  const logicalH = 1123;
  const scale = 2;

  const canvas = document.createElement('canvas');
  canvas.width = logicalW * scale;
  canvas.height = logicalH * scale;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Görsel oluşturmak için canvas bağlamı başlatılamadı.');
  }

  const fontFamily = '"Plus Jakarta Sans", "Segoe UI", Arial, sans-serif';
  const pages: string[] = [];

  for (let pageIdx = 0; pageIdx < chunks.length; pageIdx++) {
    const chunk = chunks[pageIdx];

    ctx.setTransform(scale, 0, 0, scale, 0, 0);

    // Subtle tinted background
    ctx.fillStyle = '#f8fafc';
    ctx.fillRect(0, 0, logicalW, logicalH);

    // Outer white card frame
    drawRoundedRect(ctx, 18, 18, logicalW - 36, logicalH - 36, 18);
    ctx.fillStyle = '#ffffff';
    ctx.fill();
    ctx.strokeStyle = '#e2e8f0';
    ctx.lineWidth = 1.5;
    ctx.stroke();

    const padX = 36;
    const contentW = logicalW - padX * 2;

    // Top colorful gradient banner
    const bannerY = 30;
    const bannerH = 98;
    const grad = ctx.createLinearGradient(padX, bannerY, padX + contentW, bannerY + bannerH);
    grad.addColorStop(0, palette.gradStart);
    grad.addColorStop(1, palette.gradEnd);

    drawRoundedRect(ctx, padX, bannerY, contentW, bannerH, 16);
    ctx.fillStyle = grad;
    ctx.fill();

    // Decorative circles inside banner
    ctx.save();
    ctx.beginPath();
    drawRoundedRect(ctx, padX, bannerY, contentW, bannerH, 16);
    ctx.clip();
    ctx.fillStyle = 'rgba(255, 255, 255, 0.10)';
    ctx.beginPath();
    ctx.arc(padX + contentW - 35, bannerY + 20, 58, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(padX + contentW - 110, bannerY + 95, 42, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // School pill in banner
    ctx.fillStyle = 'rgba(255, 255, 255, 0.20)';
    const schoolText = (settings.schoolName || 'Okul Turnuva Sistemi').toLocaleUpperCase('tr-TR');
    ctx.font = `700 10.5px ${fontFamily}`;
    const schoolPillW = Math.min(ctx.measureText(schoolText).width + 20, 380);
    drawRoundedRect(ctx, padX + 18, bannerY + 14, schoolPillW, 22, 11);
    ctx.fill();

    ctx.fillStyle = '#ffffff';
    drawTruncatedText(ctx, schoolText, padX + 28, bannerY + 29, schoolPillW - 16);

    // Tournament Title
    ctx.fillStyle = '#ffffff';
    ctx.font = `800 22px ${fontFamily}`;
    drawTruncatedText(ctx, settings.title, padX + 18, bannerY + 58, contentW - 185);

    // Section & Round subtitle
    ctx.fillStyle = 'rgba(255, 255, 255, 0.92)';
    ctx.font = `600 13.5px ${fontFamily}`;
    drawTruncatedText(ctx, `${sectionTitle}  •  ${roundTitle}`, padX + 18, bannerY + 80, contentW - 185);

    // Right info in banner
    ctx.textAlign = 'right';
    ctx.fillStyle = '#ffffff';
    ctx.font = `700 12px ${fontFamily}`;
    ctx.fillText(settings.dateText || '', padX + contentW - 18, bannerY + 32);

    ctx.fillStyle = 'rgba(255, 255, 255, 0.85)';
    ctx.font = `500 11px ${fontFamily}`;
    ctx.fillText(settings.subtitle || '', padX + contentW - 18, bannerY + 50);

    // Page pill
    const pageLabel = `Sayfa ${pageIdx + 1} / ${chunks.length}`;
    ctx.font = `700 11px ${fontFamily}`;
    const pagePillW = ctx.measureText(pageLabel).width + 20;
    ctx.fillStyle = 'rgba(255, 255, 255, 0.22)';
    drawRoundedRect(ctx, padX + contentW - 18 - pagePillW, bannerY + 62, pagePillW, 22, 11);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.fillText(pageLabel, padX + contentW - 28, bannerY + 77);
    ctx.textAlign = 'left';

    // Table Header
    let y = bannerY + bannerH + 16;
    const colNoW = 48;
    const colP1W = 246;
    const colVsW = 42;
    const colP2W = 246;
    const colResW = contentW - colNoW - colP1W - colVsW - colP2W;

    const headerH = 34;
    drawRoundedRect(ctx, padX, y, contentW, headerH, 10);
    ctx.fillStyle = palette.softBg;
    ctx.fill();
    ctx.strokeStyle = palette.softBorder;
    ctx.lineWidth = 1.2;
    ctx.stroke();

    ctx.fillStyle = palette.badgeText;
    ctx.font = `800 11.5px ${fontFamily}`;
    ctx.textAlign = 'center';
    ctx.fillText('MAÇ', padX + colNoW / 2, y + 21);
    ctx.textAlign = 'left';
    ctx.fillText('1. OYUNCU', padX + colNoW + 10, y + 21);
    ctx.fillText('2. OYUNCU', padX + colNoW + colP1W + colVsW + 10, y + 21);
    ctx.fillText('KAZANAN / İMZA', padX + colNoW + colP1W + colVsW + colP2W + 8, y + 21);

    y += headerH + 8;

    // Rows as colorful rounded cards
    const rowH = 48;
    const rowGap = 6;

    if (chunk.length === 0) {
      drawRoundedRect(ctx, padX, y, contentW, 64, 12);
      ctx.fillStyle = '#f8fafc';
      ctx.fill();
      ctx.strokeStyle = '#cbd5e1';
      ctx.stroke();
      ctx.fillStyle = '#64748b';
      ctx.font = `600 13px ${fontFamily}`;
      ctx.textAlign = 'center';
      ctx.fillText('Bu turda oynanacak maç bulunmuyor.', padX + contentW / 2, y + 36);
      ctx.textAlign = 'left';
    } else {
      chunk.forEach((m, idx) => {
        const isEven = idx % 2 === 0;
        drawRoundedRect(ctx, padX, y, contentW, rowH, 11);
        ctx.fillStyle = m.isBye ? '#fffbeb' : isEven ? '#ffffff' : '#f8fafc';
        ctx.fill();
        ctx.strokeStyle = m.isBye ? '#fde68a' : '#e2e8f0';
        ctx.lineWidth = 1;
        ctx.stroke();

        // Colorful Match # badge
        drawRoundedRect(ctx, padX + 8, y + 12, 32, 24, 8);
        ctx.fillStyle = palette.badgeBg;
        ctx.fill();
        ctx.fillStyle = palette.badgeText;
        ctx.font = `800 11.5px ${fontFamily}`;
        ctx.textAlign = 'center';
        ctx.fillText(`#${m.matchIndex + 1}`, padX + 24, y + 28);

        // Player 1
        ctx.textAlign = 'left';
        const p1X = padX + colNoW + 10;
        if (m.player1) {
          ctx.fillStyle = '#0f172a';
          ctx.font = `700 12px ${fontFamily}`;
          drawTruncatedText(ctx, m.player1.fullName, p1X, y + 20, colP1W - 14);

          // Class pill + schoolNo
          ctx.font = `700 10px ${fontFamily}`;
          const clsLabel = m.player1.className;
          const clsW = Math.max(26, ctx.measureText(clsLabel).width + 10);
          drawRoundedRect(ctx, p1X, y + 26, clsW, 16, 5);
          ctx.fillStyle = palette.badgeBg;
          ctx.fill();
          ctx.fillStyle = palette.badgeText;
          ctx.textAlign = 'center';
          ctx.fillText(clsLabel, p1X + clsW / 2, y + 37.5);
          ctx.textAlign = 'left';

          if (m.player1.schoolNo) {
            ctx.fillStyle = '#64748b';
            ctx.font = `600 10.5px ${fontFamily}`;
            ctx.fillText(`No: ${m.player1.schoolNo}`, p1X + clsW + 6, y + 37.5);
          }
        } else {
          ctx.fillStyle = '#94a3b8';
          ctx.font = `italic 11.5px ${fontFamily}`;
          drawTruncatedText(ctx, m.sourceLabel1 || 'Belirlenecek', p1X, y + 28, colP1W - 14);
        }

        // Colorful VS pill
        const vsCenterX = padX + colNoW + colP1W + colVsW / 2;
        ctx.beginPath();
        ctx.arc(vsCenterX, y + rowH / 2, 13, 0, Math.PI * 2);
        ctx.fillStyle = m.isBye ? '#fef3c7' : palette.vsBg;
        ctx.fill();
        ctx.fillStyle = m.isBye ? '#b45309' : palette.vsText;
        ctx.font = `800 10px ${fontFamily}`;
        ctx.textAlign = 'center';
        ctx.fillText('VS', vsCenterX, y + rowH / 2 + 3.5);

        // Player 2
        ctx.textAlign = 'left';
        const p2X = padX + colNoW + colP1W + colVsW + 10;
        if (m.isBye) {
          drawRoundedRect(ctx, p2X, y + 12, 178, 24, 12);
          ctx.fillStyle = '#fef3c7';
          ctx.fill();
          ctx.strokeStyle = '#fcd34d';
          ctx.stroke();
          ctx.fillStyle = '#92400e';
          ctx.font = `700 10.5px ${fontFamily}`;
          ctx.fillText('★ BAY (Doğrudan Üst Tur)', p2X + 12, y + 28);
        } else if (m.player2) {
          ctx.fillStyle = '#0f172a';
          ctx.font = `700 12px ${fontFamily}`;
          drawTruncatedText(ctx, m.player2.fullName, p2X, y + 20, colP2W - 14);

          ctx.font = `700 10px ${fontFamily}`;
          const clsLabel = m.player2.className;
          const clsW = Math.max(26, ctx.measureText(clsLabel).width + 10);
          drawRoundedRect(ctx, p2X, y + 26, clsW, 16, 5);
          ctx.fillStyle = palette.badgeBg;
          ctx.fill();
          ctx.fillStyle = palette.badgeText;
          ctx.textAlign = 'center';
          ctx.fillText(clsLabel, p2X + clsW / 2, y + 37.5);
          ctx.textAlign = 'left';

          if (m.player2.schoolNo) {
            ctx.fillStyle = '#64748b';
            ctx.font = `600 10.5px ${fontFamily}`;
            ctx.fillText(`No: ${m.player2.schoolNo}`, p2X + clsW + 6, y + 37.5);
          }
        } else {
          ctx.fillStyle = '#94a3b8';
          ctx.font = `italic 11.5px ${fontFamily}`;
          drawTruncatedText(ctx, m.sourceLabel2 || 'Belirlenecek', p2X, y + 28, colP2W - 14);
        }

        // Winner / Signature box
        const resX = padX + colNoW + colP1W + colVsW + colP2W + 8;
        const winnerName =
          m.winnerId && m.player1?.id === m.winnerId
            ? m.player1.fullName
            : m.winnerId && m.player2?.id === m.winnerId
              ? m.player2.fullName
              : '';
        if (winnerName) {
          drawRoundedRect(ctx, resX, y + 12, colResW - 14, 24, 8);
          ctx.fillStyle = '#d1fae5';
          ctx.fill();
          ctx.fillStyle = '#065f46';
          ctx.font = `700 11px ${fontFamily}`;
          drawTruncatedText(ctx, `✓ ${winnerName}`, resX + 8, y + 28, colResW - 26);
        } else {
          ctx.strokeStyle = '#cbd5e1';
          ctx.setLineDash([3, 3]);
          ctx.beginPath();
          ctx.moveTo(resX, y + 33);
          ctx.lineTo(resX + colResW - 14, y + 33);
          ctx.stroke();
          ctx.setLineDash([]);
        }

        y += rowH + rowGap;
      });
    }

    // Footer bar
    const footerY = logicalH - 42;
    drawRoundedRect(ctx, padX, footerY - 22, contentW, 32, 10);
    ctx.fillStyle = palette.softBg;
    ctx.fill();

    ctx.fillStyle = palette.badgeText;
    ctx.font = `700 11px ${fontFamily}`;
    ctx.fillText(`Toplam Eşleşme: ${targetMatches.length}`, padX + 14, footerY - 2);

    ctx.textAlign = 'right';
    ctx.fillStyle = '#475569';
    ctx.font = `600 11px ${fontFamily}`;
    ctx.fillText(
      'Turnuva Hakemi / Sorumlu Öğretmen İmza: ______________________',
      padX + contentW - 14,
      footerY - 2
    );
    ctx.textAlign = 'left';

    pages.push(canvas.toDataURL('image/png'));
  }

  return pages;
}

export async function exportMatchListPdf(
  settings: TournamentSettings,
  sectionTitle: string,
  roundTitle: string,
  matches: Match[],
  fileName: string,
  includeByes = true
): Promise<void> {
  const pages = renderMatchListA4Pages(
    settings,
    sectionTitle,
    roundTitle,
    matches,
    includeByes
  );

  const pdf = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  const pageW = pdf.internal.pageSize.getWidth();
  const pageH = pdf.internal.pageSize.getHeight();

  pages.forEach((dataUrl, idx) => {
    if (idx > 0) pdf.addPage();
    pdf.addImage(dataUrl, 'PNG', 0, 0, pageW, pageH);
  });

  pdf.save(`${slugifyTr(fileName)}.pdf`);
}

export async function exportMatchListPng(
  settings: TournamentSettings,
  sectionTitle: string,
  roundTitle: string,
  matches: Match[],
  fileName: string,
  includeByes = true
): Promise<void> {
  const pages = renderMatchListA4Pages(
    settings,
    sectionTitle,
    roundTitle,
    matches,
    includeByes
  );

  const base = slugifyTr(fileName);
  pages.forEach((dataUrl, idx) => {
    const link = document.createElement('a');
    link.download = pages.length > 1 ? `${base}-sayfa-${idx + 1}.png` : `${base}.png`;
    link.href = dataUrl;
    link.click();
  });
}

export async function exportElementAsPng(element: HTMLElement, fileName: string): Promise<void> {
  const rawUrl = await toPng(element, {
    pixelRatio: 2,
    backgroundColor: '#ffffff',
    skipFonts: true,
    style: { margin: '0' },
  });

  const img = new Image();
  img.src = rawUrl;
  await new Promise<void>((resolve, reject) => {
    img.onload = () => resolve();
    img.onerror = (e) => reject(e);
  });

  // Fit inside A4 Portrait (1588 x 2246) with colorful frame
  const canvasW = 1588;
  const canvasH = 2246;
  const canvas = document.createElement('canvas');
  canvas.width = canvasW;
  canvas.height = canvasH;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, canvasW, canvasH);

  const pad = 44;
  const maxW = canvasW - pad * 2;
  const maxH = canvasH - pad * 2;
  const ratio = Math.min(maxW / img.width, maxH / img.height);
  const drawW = img.width * ratio;
  const drawH = img.height * ratio;
  const x = (canvasW - drawW) / 2;
  const y = (canvasH - drawH) / 2;

  ctx.drawImage(img, x, y, drawW, drawH);

  const link = document.createElement('a');
  link.download = `${slugifyTr(fileName)}.png`;
  link.href = canvas.toDataURL('image/png');
  link.click();
}

export async function exportElementAsPdf(
  element: HTMLElement,
  fileName: string,
  title: string,
  subtitle?: string
): Promise<void> {
  const dataUrl = await toPng(element, {
    pixelRatio: 2,
    backgroundColor: '#ffffff',
    skipFonts: true,
  });

  const img = new Image();
  img.src = dataUrl;
  await new Promise<void>((resolve, reject) => {
    img.onload = () => resolve();
    img.onerror = (e) => reject(e);
  });

  // Always A4 Portrait as requested
  const pdf = new jsPDF({
    orientation: 'portrait',
    unit: 'mm',
    format: 'a4',
  });

  const pageW = pdf.internal.pageSize.getWidth();
  const pageH = pdf.internal.pageSize.getHeight();
  const margin = 10;
  const maxW = pageW - margin * 2;
  const maxH = pageH - margin * 2;

  const ratio = Math.min(maxW / img.width, maxH / img.height);
  const drawW = img.width * ratio;
  const drawH = img.height * ratio;
  const x = (pageW - drawW) / 2;
  const y = (pageH - drawH) / 2;

  pdf.setProperties({
    title: `${title}${subtitle ? ' - ' + subtitle : ''}`,
  });
  pdf.addImage(dataUrl, 'PNG', x, y, drawW, drawH);
  pdf.save(`${slugifyTr(fileName)}.pdf`);
}

export async function exportGrandFinalePdf(
  settings: TournamentSettings,
  finale: GrandFinale
): Promise<void> {
  const allMatches = [...finale.semifinals, finale.final];
  if (settings.includeThirdPlace) {
    allMatches.push(finale.thirdPlace);
  }
  await exportMatchListPdf(
    settings,
    'Büyük Final (Sınıf Birincileri)',
    'Yarı Final ve Final Eşleşmeleri',
    allMatches,
    `${settings.title}-buyuk-final`,
    true
  );
}

export async function exportGrandFinalePng(
  settings: TournamentSettings,
  finale: GrandFinale
): Promise<void> {
  const allMatches = [...finale.semifinals, finale.final];
  if (settings.includeThirdPlace) {
    allMatches.push(finale.thirdPlace);
  }
  await exportMatchListPng(
    settings,
    'Büyük Final (Sınıf Birincileri)',
    'Yarı Final ve Final Eşleşmeleri',
    allMatches,
    `${settings.title}-buyuk-final`,
    true
  );
}

export async function exportGradeRoundPdf(
  settings: TournamentSettings,
  bracket: GradeBracket,
  roundIndex: number,
  includeByes = true
): Promise<void> {
  const round = bracket.rounds[roundIndex];
  if (!round) return;
  await exportMatchListPdf(
    settings,
    bracket.label,
    round.name,
    round.matches,
    `${settings.title}-${bracket.label}-${round.name}`,
    includeByes
  );
}

export async function exportGradeRoundPng(
  settings: TournamentSettings,
  bracket: GradeBracket,
  roundIndex: number,
  includeByes = true
): Promise<void> {
  const round = bracket.rounds[roundIndex];
  if (!round) return;
  await exportMatchListPng(
    settings,
    bracket.label,
    round.name,
    round.matches,
    `${settings.title}-${bracket.label}-${round.name}`,
    includeByes
  );
}
