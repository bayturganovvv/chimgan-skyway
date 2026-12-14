import QRCode from 'qrcode';
import { fmtUzs } from '../data/chimganData';
import type { Lang, PassData } from '../types';

/**
 * Generates and downloads a branded Chimgan Skyway PNG boarding pass
 * (header, ticket ID, visit date, items, total, and scannable QR code).
 */
export async function downloadTicketPng(pass: PassData, lang: Lang): Promise<void> {
  const width = 680;
  const height = 900;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  // Deep night-mountain background
  const bg = ctx.createLinearGradient(0, 0, width, height);
  bg.addColorStop(0, '#070b14');
  bg.addColorStop(0.55, '#0c1b33');
  bg.addColorStop(1, '#070b14');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, width, height);

  // Outer ice border
  ctx.strokeStyle = 'rgba(98, 214, 245, 0.45)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.roundRect(24, 24, width - 48, height - 48, 28);
  ctx.stroke();

  // Header brand
  ctx.fillStyle = '#62d6f5';
  ctx.font = 'bold 28px sans-serif';
  ctx.fillText('CHIMGAN SKYWAY', 56, 86);

  ctx.fillStyle = 'rgba(255,255,255,0.72)';
  ctx.font = '18px sans-serif';
  const subtitle =
    lang === 'en'
      ? 'Digital Boarding Pass · 1,686 m → 3,309 m'
      : lang === 'ru'
        ? 'Электронный билет · 1 686 м → 3 309 м'
        : 'Elektron Kirish Bileti · 1,686 m → 3,309 m';
  ctx.fillText(subtitle, 56, 118);

  // Status pill
  const statusTxt = pass.status.toUpperCase();
  ctx.fillStyle = pass.status === 'paid' ? 'rgba(61, 220, 151, 0.2)' : 'rgba(255,255,255,0.14)';
  ctx.beginPath();
  ctx.roundRect(width - 178, 56, 122, 38, 19);
  ctx.fill();
  ctx.fillStyle = pass.status === 'paid' ? '#3ddc97' : '#ffffff';
  ctx.font = 'bold 16px monospace';
  ctx.textAlign = 'center';
  ctx.fillText(statusTxt, width - 117, 81);
  ctx.textAlign = 'left';

  // Ticket ID & Visit Date
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 34px monospace';
  ctx.fillText(pass.id, 56, 188);

  ctx.fillStyle = 'rgba(255,255,255,0.78)';
  ctx.font = '20px monospace';
  ctx.fillText(pass.dateLabel, 56, 224);

  // Items list
  let y = 278;
  ctx.fillStyle = 'rgba(255,255,255,0.9)';
  ctx.font = '20px sans-serif';
  for (const item of pass.items.slice(0, 5)) {
    const line = `${item.qty}× ${item.name[lang]}${item.detail ? ` (${item.detail})` : ''}`;
    ctx.fillText(line.slice(0, 44), 56, y);
    y += 32;
  }

  // Total
  ctx.fillStyle = '#62d6f5';
  ctx.font = 'bold 28px monospace';
  ctx.fillText(fmtUzs(pass.total), 56, Math.max(y + 18, 405));

  // Perforated tear-line ("tishli chiziq")
  const tearY = 460;
  ctx.strokeStyle = 'rgba(255,255,255,0.28)';
  ctx.lineWidth = 2;
  ctx.setLineDash([10, 8]);
  ctx.beginPath();
  ctx.moveTo(46, tearY);
  ctx.lineTo(width - 46, tearY);
  ctx.stroke();
  ctx.setLineDash([]);

  // Left & Right ticket notches
  ctx.fillStyle = '#070b14';
  ctx.beginPath();
  ctx.arc(24, tearY, 16, 0, Math.PI * 2);
  ctx.arc(width - 24, tearY, 16, 0, Math.PI * 2);
  ctx.fill();

  // QR Code centered below tear line
  const qrDataUrl = await QRCode.toDataURL(pass.id, {
    width: 310,
    margin: 2,
    color: { dark: '#070b14', light: '#ffffff' },
  });

  await new Promise<void>((resolve) => {
    const img = new Image();
    img.onload = () => {
      const qrSize = 310;
      const qrX = (width - qrSize) / 2;
      const qrY = 500;
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.roundRect(qrX - 16, qrY - 16, qrSize + 32, qrSize + 32, 22);
      ctx.fill();
      ctx.drawImage(img, qrX, qrY, qrSize, qrSize);
      resolve();
    };
    img.src = qrDataUrl;
  });

  ctx.fillStyle = 'rgba(255,255,255,0.65)';
  ctx.font = '16px monospace';
  ctx.textAlign = 'center';
  ctx.fillText('SCAN AT CHIMGAN SKYWAY TURNSTILE (0.5s)', width / 2, 862);

  const link = document.createElement('a');
  link.href = canvas.toDataURL('image/png');
  link.download = `chimgan-ticket-${pass.id}.png`;
  link.click();
}
