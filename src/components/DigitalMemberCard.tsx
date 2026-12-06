import React, { useEffect, useState } from 'react';
import { createPortal, flushSync } from 'react-dom';
import { jsPDF } from 'jspdf';
import QRCode from 'qrcode';
import {
  Download,
  Eye,
  FileText,
  Printer,
  QrCode,
  RefreshCw,
  Share2,
  ShieldCheck,
  Sparkles,
  X,
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { buildMemberCardPdfFilename, formatDateID, formatRupiah } from '../shared/loyalty.ts';
import { resolveAssetUrl } from '../utils/api.ts';
import type { MemberRecord } from '../types.ts';

interface DigitalMemberCardProps {
  member: MemberRecord;
  compact?: boolean;
}

const TIER_META: Record<
  MemberRecord['category'],
  { label: string; subtitle: string; sealColor: string }
> = {
  loyal: {
    label: 'PRIORITY LOYAL',
    subtitle: 'Pelanggan Prioritas Wekker’s',
    sealColor: '#C62828',
  },
  active: {
    label: 'MEMBER AKTIF',
    subtitle: 'Anggota Resmi Terverifikasi',
    sealColor: '#218838',
  },
  new: {
    label: 'MEMBER BARU',
    subtitle: 'Selamat Bergabung di Wekker’s',
    sealColor: '#8E1B1B',
  },
  inactive: {
    label: 'PERLU AKTIVASI',
    subtitle: 'Kunjungi Outlet untuk Aktif Kembali',
    sealColor: '#542719',
  },
};

function drawRoundRectPath(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r);
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}

function loadCanvasImage(src: string) {
  return new Promise<HTMLImageElement>((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = reject;
    img.src = src;
  });
}

export const DigitalMemberCard: React.FC<DigitalMemberCardProps> = ({ member, compact = false }) => {
  const [qrDataUrl, setQrDataUrl] = useState<string>('');
  const [flipped, setFlipped] = useState(false);
  const [modalMode, setModalMode] = useState<'none' | 'preview' | 'qr'>('none');
  const [exportingPdf, setExportingPdf] = useState(false);
  const [printingActive, setPrintingActive] = useState(false);
  const [shareFeedback, setShareFeedback] = useState<string | null>(null);

  const qrPayload = `WEKKER:${member.memberCode}:${member.qrToken}`;
  const tier = TIER_META[member.category] || TIER_META.active;

  useEffect(() => {
    let active = true;
    QRCode.toDataURL(qrPayload, {
      width: 400,
      margin: 2,
      color: {
        dark: '#24100A',
        light: '#FFFFFF',
      },
    })
      .then((url) => {
        if (active) setQrDataUrl(url);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [qrPayload]);

  const showStatusNotice = (msg: string) => {
    setShareFeedback(msg);
    window.setTimeout(() => setShareFeedback(null), 3200);
  };

  const renderFrontCardCanvas = async (): Promise<HTMLCanvasElement> => {
    const canvas = document.createElement('canvas');
    canvas.width = 1200;
    canvas.height = 720;
    const ctx = canvas.getContext('2d');
    if (!ctx) return canvas;

    // Outer metallic saffron-gold card foil
    const foilGrad = ctx.createLinearGradient(0, 0, 1200, 720);
    foilGrad.addColorStop(0, '#FFE47A');
    foilGrad.addColorStop(0.45, '#FFC928');
    foilGrad.addColorStop(1, '#DF9F12');
    ctx.fillStyle = foilGrad;
    ctx.fillRect(0, 0, 1200, 720);

    // Subtle diagonal spice filigree lines
    ctx.save();
    ctx.strokeStyle = 'rgba(84, 39, 25, 0.08)';
    ctx.lineWidth = 1.5;
    for (let x = -400; x < 1600; x += 48) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x + 420, 720);
      ctx.stroke();
    }
    ctx.restore();

    // Executive deep roasted espresso top header
    const headerGrad = ctx.createLinearGradient(0, 0, 1200, 152);
    headerGrad.addColorStop(0, '#1E0E09');
    headerGrad.addColorStop(0.65, '#351810');
    headerGrad.addColorStop(1, '#4A2116');
    ctx.fillStyle = headerGrad;
    ctx.fillRect(0, 0, 1200, 152);

    // Crimson + Gold double divider ribbon
    ctx.fillStyle = '#C62828';
    ctx.fillRect(0, 152, 1200, 8);
    ctx.fillStyle = '#FFE47A';
    ctx.fillRect(0, 160, 1200, 3);

    // Logo with gold ring
    ctx.fillStyle = '#FFC928';
    ctx.beginPath();
    ctx.arc(104, 76, 52, 0, Math.PI * 2);
    ctx.fill();

    try {
      const logo = await loadCanvasImage(
        resolveAssetUrl('/assets/aistudio/WhatsApp_Image_2026-11-28_at_13.20.27_fd28f513.jpeg'),
      );
      ctx.save();
      ctx.beginPath();
      ctx.arc(104, 76, 47, 0, Math.PI * 2);
      ctx.closePath();
      ctx.clip();
      ctx.drawImage(logo, 57, 29, 94, 94);
      ctx.restore();
    } catch {}

    // Header brand title
    ctx.fillStyle = '#FFE47A';
    ctx.font = 'bold 38px sans-serif';
    ctx.fillText("WEKKER'S LUNCH BOX", 184, 68);
    ctx.fillStyle = '#F5E6D3';
    ctx.font = '500 20px sans-serif';
    ctx.fillText('Special Ayam Kremes Rempah · Pemalang Sejak 2017', 184, 104);

    // Top-right Tier & Points Showcase inside dark header
    ctx.textAlign = 'right';
    ctx.fillStyle = '#FFC928';
    ctx.font = 'bold 20px sans-serif';
    ctx.fillText(tier.label, 1140, 58);
    ctx.fillStyle = '#FFFFFF';
    ctx.font = 'bold 42px sans-serif';
    ctx.fillText(`${member.pointsBalance} Poin`, 1140, 110);
    ctx.textAlign = 'left';

    // Executive Smart Chip graphic
    drawRoundRectPath(ctx, 64, 206, 78, 56, 10);
    const chipGrad = ctx.createLinearGradient(64, 206, 142, 262);
    chipGrad.addColorStop(0, '#542719');
    chipGrad.addColorStop(0.5, '#7A3E2B');
    chipGrad.addColorStop(1, '#3D1B10');
    ctx.fillStyle = chipGrad;
    ctx.fill();
    ctx.strokeStyle = 'rgba(255, 228, 122, 0.75)';
    ctx.lineWidth = 2;
    ctx.stroke();

    ctx.strokeStyle = 'rgba(255, 228, 122, 0.65)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(90, 206);
    ctx.lineTo(90, 262);
    ctx.moveTo(116, 206);
    ctx.lineTo(116, 262);
    ctx.moveTo(64, 234);
    ctx.lineTo(142, 234);
    ctx.stroke();

    // Serial next to chip
    ctx.fillStyle = '#542719';
    ctx.font = '600 18px sans-serif';
    ctx.fillText('KARTU KEANGGOTAAN DIGITAL RESMI', 162, 226);
    ctx.fillStyle = '#8E1B1B';
    ctx.font = 'bold 28px monospace';
    ctx.fillText(member.memberCode, 162, 258);

    // Member Full Name
    ctx.fillStyle = '#542719';
    ctx.font = '600 19px sans-serif';
    ctx.fillText('PEMILIK KARTU', 64, 326);
    ctx.fillStyle = '#24100A';
    ctx.font = 'bold 54px sans-serif';
    ctx.fillText(member.fullName.slice(0, 26), 64, 386);

    // Bottom info columns
    ctx.fillStyle = '#542719';
    ctx.font = '600 18px sans-serif';
    ctx.fillText('BERGABUNG SEJAK', 64, 472);
    ctx.fillText('KUNJUNGAN', 330, 472);
    ctx.fillText('KATEGORI', 530, 472);

    ctx.fillStyle = '#24100A';
    ctx.font = 'bold 28px sans-serif';
    ctx.fillText(formatDateID(member.joinDate), 64, 512);
    ctx.fillText(`${member.totalTransactions}x Transaksi`, 330, 512);
    ctx.fillStyle = '#8E1B1B';
    ctx.fillText(tier.label, 530, 512);

    // QR Code Pedestal Card
    drawRoundRectPath(ctx, 834, 206, 306, 360, 22);
    ctx.fillStyle = '#FFFFFF';
    ctx.fill();
    ctx.strokeStyle = 'rgba(36, 16, 10, 0.25)';
    ctx.lineWidth = 3;
    ctx.stroke();

    if (qrDataUrl) {
      try {
        const qrImg = await loadCanvasImage(qrDataUrl);
        ctx.drawImage(qrImg, 857, 226, 260, 260);
      } catch {}
    }
    ctx.textAlign = 'center';
    ctx.fillStyle = '#24100A';
    ctx.font = 'bold 20px monospace';
    ctx.fillText(member.memberCode, 987, 518);
    ctx.fillStyle = '#8E1B1B';
    ctx.font = '600 16px sans-serif';
    ctx.fillText('PINDAI QR DI KASIR', 987, 545);
    ctx.textAlign = 'left';

    // Executive Dark Espresso Footer Ribbon
    ctx.fillStyle = '#24100A';
    ctx.fillRect(0, 646, 1200, 74);
    ctx.fillStyle = '#FFE47A';
    ctx.font = '600 21px sans-serif';
    ctx.fillText('“Ayamnya Lembut Rempahnya Melimpah!”', 64, 691);
    ctx.textAlign = 'right';
    ctx.fillStyle = '#F5E6D3';
    ctx.font = '600 19px monospace';
    ctx.fillText(`PEMALANG · ${member.qrToken}`, 1140, 691);
    ctx.textAlign = 'left';

    return canvas;
  };

  const renderBackCardCanvas = (): HTMLCanvasElement => {
    const canvas = document.createElement('canvas');
    canvas.width = 1200;
    canvas.height = 720;
    const ctx = canvas.getContext('2d');
    if (!ctx) return canvas;

    // Deep roasted espresso gradient
    const bgGrad = ctx.createLinearGradient(0, 0, 1200, 720);
    bgGrad.addColorStop(0, '#24100A');
    bgGrad.addColorStop(0.55, '#1B0B07');
    bgGrad.addColorStop(1, '#32170F');
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, 1200, 720);

    // Subtle border
    ctx.strokeStyle = 'rgba(255, 201, 40, 0.35)';
    ctx.lineWidth = 4;
    ctx.strokeRect(2, 2, 1196, 716);

    // Crimson magnetic ribbon
    ctx.fillStyle = '#8E1B1B';
    ctx.fillRect(0, 56, 1200, 80);
    ctx.fillStyle = '#FFFFFF';
    ctx.font = 'bold 26px monospace';
    ctx.fillText(member.memberCode, 64, 105);
    ctx.textAlign = 'right';
    ctx.fillStyle = '#FFE47A';
    ctx.fillText(member.qrToken, 1136, 105);
    ctx.textAlign = 'left';

    // Section heading
    ctx.fillStyle = '#FFC928';
    ctx.font = 'bold 20px sans-serif';
    ctx.fillText('HAK & KETENTUAN KEANGGOTAAN', 64, 210);
    ctx.fillStyle = '#FFFFFF';
    ctx.font = 'bold 36px sans-serif';
    ctx.fillText(tier.subtitle, 64, 258);

    // Divider line
    ctx.strokeStyle = 'rgba(255, 201, 40, 0.25)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(64, 290);
    ctx.lineTo(1136, 290);
    ctx.stroke();

    // Terms bullets
    ctx.fillStyle = '#F5E6D3';
    ctx.font = '500 24px sans-serif';
    const bullets = [
      '• Tunjukkan QR Code di kasir sebelum pembayaran untuk mendapatkan poin otomatis.',
      '• Poin dapat ditukarkan dengan menu gratis, voucher belanja, dan hadiah spesial.',
      `• Terikat pada akun resmi atas nama ${member.fullName.slice(0, 28)} (${member.phone}).`,
      '• Berlaku di outlet Special Ayam Kremes Rempah Wekker’s Pemalang.',
    ];
    bullets.forEach((line, idx) => {
      ctx.fillText(line, 64, 355 + idx * 54);
    });

    // Bottom divider & heritage stamp
    ctx.strokeStyle = 'rgba(255, 201, 40, 0.25)';
    ctx.beginPath();
    ctx.moveTo(64, 608);
    ctx.lineTo(1136, 608);
    ctx.stroke();

    ctx.fillStyle = 'rgba(245, 230, 211, 0.78)';
    ctx.font = '500 21px sans-serif';
    ctx.fillText('Special Ayam Kremes Rempah Wekker’s · Sejak 2017', 64, 662);
    ctx.textAlign = 'right';
    ctx.fillStyle = '#FFC928';
    ctx.font = 'bold 22px monospace';
    ctx.fillText(`STATUS: ${member.memberStatus === 'active' ? 'AKTIF' : 'NONAKTIF'}`, 1136, 662);
    ctx.textAlign = 'left';

    return canvas;
  };

  const handleDownloadPng = async () => {
    const canvas = await renderFrontCardCanvas();
    const pngUrl = canvas.toDataURL('image/png');
    const link = document.createElement('a');
    link.href = pngUrl;
    link.download = `Kartu-Member-${member.memberCode}.png`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    showStatusNotice(`Gambar PNG Kartu-Member-${member.memberCode}.png berhasil diunduh.`);
  };

  const handleDownloadPdf = async () => {
    if (exportingPdf) return;
    setExportingPdf(true);
    try {
      const [frontCanvas, backCanvas] = await Promise.all([
        renderFrontCardCanvas(),
        Promise.resolve(renderBackCardCanvas()),
      ]);
      const frontImg = frontCanvas.toDataURL('image/jpeg', 0.93);
      const backImg = backCanvas.toDataURL('image/jpeg', 0.93);

      const doc = new jsPDF({
        orientation: 'portrait',
        unit: 'mm',
        format: 'a4',
      });

      const pageWidth = doc.internal.pageSize.getWidth(); // 210mm

      // Brand header band
      doc.setFillColor(36, 16, 10);
      doc.rect(0, 0, pageWidth, 26, 'F');
      doc.setFillColor(198, 40, 40);
      doc.rect(0, 26, pageWidth, 2.2, 'F');

      doc.setTextColor(255, 201, 40);
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(14);
      doc.text("WEKKER'S LUNCH BOX — KARTU MEMBER DIGITAL", 15, 12);

      doc.setTextColor(245, 230, 211);
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(9.5);
      doc.text("Special Ayam Kremes Rempah Wekker's · Pemalang Sejak 2017", 15, 19);

      // Member identity block
      doc.setTextColor(51, 35, 29);
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(11);
      doc.text(`Nama Member : ${member.fullName}`, 15, 38);
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(10);
      doc.text(
        `ID Member : ${member.memberCode}   |   Kategori : ${tier.label}   |   Saldo Poin : ${member.pointsBalance} Poin`,
        15,
        44.5,
      );

      const cardWidthMm = 148;
      const cardHeightMm = Math.round((cardWidthMm * 720) / 1200 * 10) / 10; // ~88.8mm
      const cardX = (pageWidth - cardWidthMm) / 2;

      // Front face
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(9.5);
      doc.setTextColor(84, 39, 25);
      doc.text('SISI DEPAN (KARTU & QR VERIFIKASI)', cardX, 55);
      doc.setDrawColor(142, 27, 27);
      doc.setLineDashPattern([2, 1.5], 0);
      doc.rect(cardX - 1.5, 57.5, cardWidthMm + 3, cardHeightMm + 3);
      doc.addImage(frontImg, 'JPEG', cardX, 59, cardWidthMm, cardHeightMm, undefined, 'FAST');

      // Back face
      const backLabelY = 59 + cardHeightMm + 12;
      doc.setLineDashPattern([], 0);
      doc.setTextColor(84, 39, 25);
      doc.text('SISI BELAKANG (KETENTUAN KEANGGOTAAN)', cardX, backLabelY);
      doc.setDrawColor(84, 39, 25);
      doc.setLineDashPattern([2, 1.5], 0);
      doc.rect(cardX - 1.5, backLabelY + 2.5, cardWidthMm + 3, cardHeightMm + 3);
      doc.addImage(backImg, 'JPEG', cardX, backLabelY + 4, cardWidthMm, cardHeightMm, undefined, 'FAST');

      // Footer
      doc.setLineDashPattern([], 0);
      doc.setTextColor(100, 75, 65);
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(8.5);
      doc.text(
        `Token Verifikasi: ${member.qrToken} · Dicetak pada ${formatDateID(new Date())} · Ayamnya Lembut Rempahnya Melimpah!`,
        pageWidth / 2,
        282,
        { align: 'center' },
      );

      const fileName = buildMemberCardPdfFilename(member.memberCode);
      doc.save(fileName);
      showStatusNotice(`File PDF ${fileName} berhasil diunduh.`);
    } finally {
      setExportingPdf(false);
    }
  };

  const handleDirectPrint = () => {
    flushSync(() => {
      setPrintingActive(true);
    });
    document.body.classList.add('printing-member-card');

    const cleanup = () => {
      document.body.classList.remove('printing-member-card');
      setPrintingActive(false);
      window.removeEventListener('afterprint', cleanup);
    };

    window.addEventListener('afterprint', cleanup);
    window.print();
    window.setTimeout(cleanup, 1500);
  };

  const handleShare = async () => {
    const shareText = `Kartu Member Wekker's Lunch Box\nNama: ${member.fullName}\nID Member: ${member.memberCode}\nSaldo Poin: ${member.pointsBalance} Poin`;
    try {
      if (navigator.share) {
        await navigator.share({
          title: `Kartu Member Wekker's - ${member.fullName}`,
          text: shareText,
        });
        showStatusNotice('Kartu member berhasil dibagikan.');
      } else if (navigator.clipboard) {
        await navigator.clipboard.writeText(shareText);
        showStatusNotice('Info ID Member disalin ke clipboard.');
      }
    } catch {}
  };

  const renderFrontCard = (isLarge = false) => (
    <div
      className="card-sheen-hover relative overflow-hidden rounded-2xl border border-[#542719]/30 dark:border-[#FFC928]/35 bg-gradient-to-br from-[#FFE47A] via-[#FFC928] to-[#E2A114] text-[#24100A] shadow-xl transition-shadow duration-300 hover:shadow-2xl"
      data-testid="digital-card-front"
    >
      {/* Bespoke geometric rempah / batik guilloche SVG watermark */}
      <svg
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 h-full w-full opacity-[0.11]"
        viewBox="0 0 600 360"
        preserveAspectRatio="xMidYMid slice"
      >
        <defs>
          <pattern id="wekkers-filigree" width="64" height="64" patternUnits="userSpaceOnUse">
            <circle cx="32" cy="32" r="24" fill="none" stroke="#542719" strokeWidth="1.2" />
            <circle cx="32" cy="32" r="10" fill="none" stroke="#8E1B1B" strokeWidth="1" />
            <path d="M32 4 L38 26 L60 32 L38 38 L32 60 L26 38 L4 32 L26 26 Z" fill="none" stroke="#542719" strokeWidth="0.9" />
          </pattern>
        </defs>
        <rect width="600" height="360" fill="url(#wekkers-filigree)" />
      </svg>

      {/* Top Executive Roasted Espresso Header */}
      <div className={`relative bg-gradient-to-r from-[#1E0E09] via-[#34170F] to-[#4A2015] text-[#FFF8E8] border-b-[3px] border-[#C62828] ${isLarge ? 'px-6 py-5 sm:px-8' : 'px-4 py-3.5 sm:px-6 sm:py-4'}`}>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <div className="rounded-full p-0.5 bg-gradient-to-tr from-[#FFC928] to-[#FFE47A] shrink-0 shadow-md">
              <img
                src={resolveAssetUrl('/assets/aistudio/WhatsApp_Image_2026-11-28_at_13.20.27_fd28f513.jpeg')}
                alt="Logo Wekker's"
                className={`${isLarge ? 'h-14 w-14' : 'h-11 w-11 sm:h-12 sm:w-12'} rounded-full object-cover border border-[#24100A]`}
                referrerPolicy="no-referrer"
              />
            </div>
            <div className="min-w-0">
              <p className="font-display text-sm font-extrabold tracking-wide text-[#FFE47A] sm:text-lg truncate">
                WEKKER’S LUNCH BOX
              </p>
              <p className="text-[11px] font-medium text-[#F5E6D3]/85 truncate">
                Special Ayam Kremes Rempah · Sejak 2017
              </p>
            </div>
          </div>

          <div className="text-right shrink-0">
            <p className="text-[10px] font-bold tracking-[0.18em] text-[#FFC928] uppercase">
              {tier.label}
            </p>
            <p className={`font-mono-num font-extrabold text-white ${isLarge ? 'text-2xl' : 'text-lg sm:text-xl'}`}>
              {member.pointsBalance} <span className="text-xs font-semibold text-[#FFE47A]">Poin</span>
            </p>
          </div>
        </div>
      </div>

      {/* Main Metallic Foil Body */}
      <div className={`relative ${isLarge ? 'p-6 sm:p-8' : compact ? 'p-4 sm:p-5' : 'p-5 sm:p-6'}`}>
        <div className="flex flex-col justify-between gap-5 sm:flex-row sm:items-end">
          <div className="space-y-3.5 min-w-0 flex-1">
            {/* Smart Chip + Serial Number */}
            <div className="flex items-center gap-3">
              <svg
                aria-hidden="true"
                viewBox="0 0 46 34"
                className="h-8 w-11 shrink-0 rounded-md shadow-sm"
              >
                <defs>
                  <linearGradient id="chip-metal" x1="0" y1="0" x2="1" y2="1">
                    <stop offset="0%" stopColor="#542719" />
                    <stop offset="50%" stopColor="#7C3F2C" />
                    <stop offset="100%" stopColor="#32150D" />
                  </linearGradient>
                </defs>
                <rect x="0.5" y="0.5" width="45" height="33" rx="5" fill="url(#chip-metal)" stroke="#FFE47A" strokeWidth="1" />
                <line x1="15" y1="1" x2="15" y2="33" stroke="#FFE47A" strokeOpacity="0.55" strokeWidth="1" />
                <line x1="31" y1="1" x2="31" y2="33" stroke="#FFE47A" strokeOpacity="0.55" strokeWidth="1" />
                <line x1="1" y1="17" x2="45" y2="17" stroke="#FFE47A" strokeOpacity="0.55" strokeWidth="1" />
                <rect x="16" y="10" width="14" height="14" rx="2" fill="none" stroke="#FFE47A" strokeOpacity="0.8" strokeWidth="1" />
              </svg>
              <div className="min-w-0">
                <p className="text-[10px] font-bold tracking-[0.16em] text-[#542719]/80 uppercase">
                  ID Keanggotaan Resmi
                </p>
                <p className="font-mono-num text-sm font-extrabold tracking-wider text-[#8E1B1B] sm:text-base whitespace-nowrap">
                  {member.memberCode}
                </p>
              </div>
            </div>

            {/* Member Name */}
            <div className="min-w-0">
              <p className="text-[10px] font-bold tracking-[0.16em] text-[#542719]/75 uppercase">
                Pemilik Kartu Member
              </p>
              <p className={`font-display font-extrabold tracking-tight text-[#24100A] truncate ${isLarge ? 'text-2xl sm:text-3xl' : 'text-xl sm:text-2xl'}`}>
                {member.fullName}
              </p>
            </div>

            {/* Metadata Row */}
            <div className="grid grid-cols-2 gap-x-5 gap-y-2 pt-1 sm:flex sm:flex-wrap sm:items-center">
              <div>
                <p className="text-[10px] font-bold tracking-[0.14em] text-[#542719]/75 uppercase">Bergabung</p>
                <p className="text-xs font-bold text-[#24100A] sm:text-sm">{formatDateID(member.joinDate)}</p>
              </div>
              <div>
                <p className="text-[10px] font-bold tracking-[0.14em] text-[#542719]/75 uppercase">Kunjungan</p>
                <p className="font-mono-num text-xs font-bold text-[#24100A] sm:text-sm">
                  {member.totalTransactions}x Transaksi
                </p>
              </div>
              <div className="col-span-2 sm:col-span-1">
                <p className="text-[10px] font-bold tracking-[0.14em] text-[#542719]/75 uppercase">Total Belanja</p>
                <p className="font-mono-num text-xs font-bold text-[#8E1B1B] sm:text-sm">
                  {formatRupiah(member.totalSpend)}
                </p>
              </div>
            </div>
          </div>

          {/* Framed QR Pedestal */}
          <button
            type="button"
            onClick={() => setModalMode('qr')}
            aria-label="Perbesar QR Code Kartu Member"
            className="group flex flex-col items-center self-start rounded-xl border-2 border-[#24100A]/20 bg-white p-2.5 shadow-md transition-transform hover:scale-[1.03] sm:self-end shrink-0"
          >
            {qrDataUrl ? (
              <img
                src={qrDataUrl}
                alt={`QR Code ${member.memberCode}`}
                className={`${isLarge ? 'h-32 w-32' : 'h-24 w-24 sm:h-28 sm:w-28'} block rounded`}
              />
            ) : (
              <div className="flex h-24 w-24 items-center justify-center text-xs text-[#542719]">Memuat QR...</div>
            )}
            <span className="mt-1.5 font-mono-num text-[10px] font-bold tracking-wider text-[#542719]">
              SCAN QR KASIR
            </span>
          </button>
        </div>
      </div>

      {/* Bottom Executive Heritage Bar */}
      <div className="relative flex flex-wrap items-center justify-between gap-2 bg-[#24100A] px-4 py-2.5 text-[11px] font-medium text-[#FFE47A] sm:px-6">
        <span className="flex items-center gap-1.5">
          <Sparkles className="h-3.5 w-3.5 text-[#FFC928] shrink-0" />
          Ayamnya Lembut Rempahnya Melimpah!
        </span>
        <span className="font-mono-num text-[#F5E6D3]/85">PEMALANG · JAWA TENGAH</span>
      </div>
    </div>
  );

  const renderBackCard = (isLarge = false) => (
    <div
      className="relative overflow-hidden rounded-2xl border border-[#FFC928]/35 bg-gradient-to-br from-[#24100A] via-[#1B0B07] to-[#32170F] text-[#F8EFE4] shadow-xl"
      data-testid="digital-card-back"
    >
      {/* Magnetic / Signature Crimson Ribbon */}
      <div className="mt-5 flex items-center justify-between bg-[#8E1B1B] px-5 py-2.5 text-xs font-semibold text-white">
        <span className="font-mono-num tracking-wider">{member.memberCode}</span>
        <span className="font-mono-num text-[#FFE47A]">{member.qrToken}</span>
      </div>

      <div className={`${isLarge ? 'p-6 sm:p-8' : 'p-5 sm:p-6'} space-y-4`}>
        <div className="flex items-start justify-between gap-4 border-b border-[#FFC928]/20 pb-3.5">
          <div>
            <p className="text-[10px] font-bold tracking-[0.18em] text-[#FFC928] uppercase">
              Hak & Ketentuan Keanggotaan
            </p>
            <h3 className="mt-1 font-display text-base font-bold text-white sm:text-lg">
              {tier.subtitle}
            </h3>
          </div>
          <ShieldCheck className="h-6 w-6 text-[#FFC928] shrink-0" />
        </div>

        <ul className="space-y-2 text-xs leading-relaxed text-[#F5E6D3]/85">
          <li>• Tunjukkan QR Code di kasir sebelum pembayaran untuk mendapatkan poin loyalitas otomatis.</li>
          <li>• Poin dapat ditukarkan langsung dengan menu gratis, voucher belanja, dan hadiah spesial Wekker’s.</li>
          <li>• Kartu ini terikat dengan akun terdaftar atas nama <strong className="text-[#FFE47A]">{member.fullName}</strong> ({member.phone}).</li>
        </ul>

        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#FFC928]/20 pt-3 text-[11px] text-[#F5E6D3]/75">
          <span>Special Ayam Kremes Rempah Wekker’s · Sejak 2017</span>
          <span className="font-mono-num text-[#FFC928]">Status: {member.memberStatus === 'active' ? 'AKTIF' : 'NONAKTIF'}</span>
        </div>
      </div>
    </div>
  );

  const renderPrintableSheetBody = () => (
    <div className="mx-auto max-w-xl space-y-5 text-[#24100A]">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b-2 border-[#C62828] pb-3">
        <div>
          <p className="font-display text-sm font-extrabold text-[#542719] sm:text-base">
            WEKKER’S LUNCH BOX — LEMBAR KARTU MEMBER RESMI
          </p>
          <p className="text-xs text-[#542719]/80">
            Special Ayam Kremes Rempah Wekker’s · Pemalang Sejak 2017
          </p>
        </div>
        <div className="text-right font-mono-num text-xs">
          <p className="font-bold text-[#8E1B1B]">{member.memberCode}</p>
          <p className="text-[#542719]">{member.fullName}</p>
        </div>
      </div>

      <div className="space-y-5">
        <div className="space-y-2">
          <p className="text-[11px] font-bold tracking-wider text-[#542719] uppercase">
            Sisi Depan (Identitas & QR Kasir)
          </p>
          <div className="rounded-2xl border-2 border-dashed border-[#C62828]/45 p-2.5 bg-[#FFF8E8]">
            {renderFrontCard(false)}
          </div>
        </div>
        <div className="space-y-2">
          <p className="text-[11px] font-bold tracking-wider text-[#542719] uppercase">
            Sisi Belakang (Ketentuan & Token)
          </p>
          <div className="rounded-2xl border-2 border-dashed border-[#542719]/40 p-2.5 bg-[#FFF8E8]">
            {renderBackCard(false)}
          </div>
        </div>
      </div>

      <p className="border-t border-[#542719]/15 pt-3 text-center text-[11px] text-[#542719]/75">
        Gunting mengikuti garis putus-putus untuk mencetak kartu fisik dua sisi · Token: {member.qrToken}
      </p>
    </div>
  );

  return (
    <div className="space-y-4">
      {/* Interactive Front / Back Card Surface */}
      <AnimatePresence mode="wait">
        <motion.div
          key={flipped ? 'back' : 'front'}
          initial={{ opacity: 0, rotateY: flipped ? -14 : 14, scale: 0.985 }}
          animate={{ opacity: 1, rotateY: 0, scale: 1 }}
          exit={{ opacity: 0, rotateY: flipped ? 14 : -14, scale: 0.985 }}
          transition={{ duration: 0.28, ease: [0.16, 1, 0.3, 1] }}
        >
          {flipped ? renderBackCard(false) : renderFrontCard(false)}
        </motion.div>
      </AnimatePresence>

      {/* Action Toolbar */}
      <div className="no-print flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={() => setFlipped((f) => !f)}
          className="inline-flex items-center gap-1.5 rounded-lg border border-[#542719]/25 bg-[#24100A] px-3 py-2 text-xs font-semibold text-[#FFE47A] hover:bg-[#381A10] dark:border-[#FFC928]/35 transition-colors whitespace-nowrap shrink-0"
        >
          <RefreshCw className="w-3.5 h-3.5" />
          {flipped ? 'Lihat Sisi Depan' : 'Balik Kartu'}
        </button>
        <button
          type="button"
          onClick={() => setModalMode('preview')}
          className="inline-flex items-center gap-1.5 rounded-lg border border-[#542719]/20 bg-white px-3 py-2 text-xs font-semibold text-[#33231D] hover:bg-[#FFF8E8] dark:border-[#FFC928]/20 dark:bg-[#241611] dark:text-[#F8EFE4] dark:hover:bg-[#311E17] transition-colors whitespace-nowrap shrink-0"
        >
          <Eye className="w-3.5 h-3.5" />
          Pratinjau Kartu
        </button>
        <button
          type="button"
          onClick={() => setModalMode('qr')}
          className="inline-flex items-center gap-1.5 rounded-lg border border-[#542719]/20 bg-white px-3 py-2 text-xs font-semibold text-[#33231D] hover:bg-[#FFF8E8] dark:border-[#FFC928]/20 dark:bg-[#241611] dark:text-[#F8EFE4] dark:hover:bg-[#311E17] transition-colors whitespace-nowrap shrink-0"
        >
          <QrCode className="w-3.5 h-3.5" />
          Tampilkan QR
        </button>
        <button
          type="button"
          onClick={handleDownloadPdf}
          disabled={exportingPdf}
          className="inline-flex items-center gap-1.5 rounded-lg bg-[#C62828] px-3 py-2 text-xs font-semibold text-white hover:bg-[#8E1B1B] disabled:opacity-60 transition-colors whitespace-nowrap shrink-0"
        >
          <FileText className="w-3.5 h-3.5" />
          {exportingPdf ? 'Menyiapkan PDF...' : 'Unduh PDF'}
        </button>
        <button
          type="button"
          onClick={handleDownloadPng}
          className="inline-flex items-center gap-1.5 rounded-lg border border-[#542719]/20 bg-white px-3 py-2 text-xs font-semibold text-[#33231D] hover:bg-[#FFF8E8] dark:border-[#FFC928]/20 dark:bg-[#241611] dark:text-[#F8EFE4] dark:hover:bg-[#311E17] transition-colors whitespace-nowrap shrink-0"
        >
          <Download className="w-3.5 h-3.5" />
          Unduh PNG
        </button>
        <button
          type="button"
          onClick={handleDirectPrint}
          className="inline-flex items-center gap-1.5 rounded-lg border border-[#542719]/20 bg-white px-3 py-2 text-xs font-semibold text-[#33231D] hover:bg-[#FFF8E8] dark:border-[#FFC928]/20 dark:bg-[#241611] dark:text-[#F8EFE4] dark:hover:bg-[#311E17] transition-colors whitespace-nowrap shrink-0"
        >
          <Printer className="w-3.5 h-3.5" />
          Cetak Langsung
        </button>
        <button
          type="button"
          onClick={handleShare}
          className="inline-flex items-center gap-1.5 rounded-lg border border-[#542719]/20 bg-white px-3 py-2 text-xs font-semibold text-[#33231D] hover:bg-[#FFF8E8] dark:border-[#FFC928]/20 dark:bg-[#241611] dark:text-[#F8EFE4] dark:hover:bg-[#311E17] transition-colors whitespace-nowrap shrink-0"
        >
          <Share2 className="w-3.5 h-3.5" />
          Bagikan
        </button>
      </div>

      {shareFeedback && (
        <p role="status" className="text-xs font-medium text-[#218838] dark:text-[#4ADE80]">
          {shareFeedback}
        </p>
      )}

      {/* Print & PDF Two-Sided Preview Modal */}
      {modalMode === 'preview' && (
        <div
          className="no-print fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-3 sm:p-6 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
          aria-label="Pratinjau Kartu Member Siap Cetak & PDF"
          data-testid="card-preview-modal"
        >
          <div className="flex max-h-[92vh] w-full max-w-5xl flex-col overflow-hidden rounded-2xl border border-[#FFC928]/30 bg-white shadow-2xl dark:bg-[#1B100C]">
            {/* Modal Header */}
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#542719]/12 bg-[#FFF8E8] px-4 py-3 sm:px-6 dark:border-[#FFC928]/15 dark:bg-[#241611]">
              <div>
                <h3 className="font-display text-sm font-extrabold text-[#33231D] sm:text-base dark:text-[#FFE47A]">
                  Pratinjau Kartu Member (Sisi Depan & Belakang)
                </h3>
                <p className="text-xs text-[#542719]/75 dark:text-[#F5E6D3]/75">
                  Periksa tata letak kartu sebelum mengunduh PDF atau mencetak langsung.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={handleDownloadPdf}
                  disabled={exportingPdf}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-[#C62828] px-3 py-2 text-xs font-semibold text-white hover:bg-[#8E1B1B] disabled:opacity-60 whitespace-nowrap"
                >
                  <FileText className="w-3.5 h-3.5" />
                  {exportingPdf ? 'Menyiapkan PDF...' : 'Unduh PDF'}
                </button>
                <button
                  type="button"
                  onClick={handleDirectPrint}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-[#542719] px-3 py-2 text-xs font-semibold text-[#FFF8E8] hover:bg-[#3c1b11] dark:bg-[#FFC928] dark:text-[#24100A] whitespace-nowrap"
                >
                  <Printer className="w-3.5 h-3.5" />
                  Cetak Langsung
                </button>
                <button
                  type="button"
                  onClick={handleDownloadPng}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-[#542719]/20 bg-white px-3 py-2 text-xs font-semibold text-[#33231D] hover:bg-[#FFF8E8] dark:border-[#FFC928]/25 dark:bg-[#1B100C] dark:text-[#F8EFE4] whitespace-nowrap"
                >
                  <Download className="w-3.5 h-3.5" />
                  Unduh PNG
                </button>
                <button
                  type="button"
                  onClick={() => setModalMode('none')}
                  aria-label="Tutup pratinjau kartu"
                  className="inline-flex items-center gap-1 rounded-lg border border-[#542719]/20 bg-white p-2 text-[#33231D] hover:bg-[#FFF8E8] dark:border-[#FFC928]/25 dark:bg-[#1B100C] dark:text-[#F8EFE4]"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            {/* Print Sheet Preview Canvas */}
            <div className="overflow-y-auto bg-[#F4EAD2] p-4 sm:p-6 dark:bg-[#120A07]">
              <div className="mx-auto max-w-4xl rounded-xl border border-[#542719]/20 bg-white p-4 shadow-lg sm:p-7">
                {renderPrintableSheetBody()}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Enlarged QR Modal */}
      {modalMode === 'qr' && (
        <div
          className="no-print fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
          aria-label="QR Code Verifikasi Member"
        >
          <div className="w-full max-w-sm rounded-2xl border border-[#542719]/15 bg-white p-6 text-center shadow-2xl dark:border-[#FFC928]/25 dark:bg-[#1F130F]">
            <div className="flex items-center justify-between border-b border-[#542719]/10 pb-3 dark:border-[#FFC928]/15">
              <h3 className="font-display text-base font-bold text-[#33231D] dark:text-[#F8EFE4]">
                QR Code Verifikasi Kasir
              </h3>
              <button
                type="button"
                onClick={() => setModalMode('none')}
                aria-label="Tutup QR Code"
                className="rounded-lg p-1.5 text-[#542719]/70 hover:bg-[#FFF8E8] dark:text-[#F5E6D3]/70 dark:hover:bg-[#2D1B14]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="mt-5 flex justify-center">
              {qrDataUrl && (
                <div className="rounded-2xl border-2 border-[#FFC928] bg-white p-3 shadow-inner">
                  <img
                    src={qrDataUrl}
                    alt={`QR Verifikasi ${member.memberCode}`}
                    className="h-56 w-56 rounded-lg"
                  />
                </div>
              )}
            </div>
            <p className="mt-4 font-mono-num text-base font-extrabold text-[#C62828] dark:text-[#FFC928]">
              {member.memberCode}
            </p>
            <p className="mt-1 text-sm font-semibold text-[#33231D] dark:text-[#F8EFE4]">{member.fullName}</p>
            <p className="mt-2 text-xs text-[#33231D]/70 dark:text-[#F5E6D3]/70">
              Tunjukkan QR Code ini kepada kasir Wekker’s untuk verifikasi transaksi dan penukaran poin.
            </p>
          </div>
        </div>
      )}

      {/* Isolated Print-Only Portal (Prints Only This Member Card Sheet) */}
      {printingActive &&
        typeof document !== 'undefined' &&
        createPortal(
          <div className="member-card-print-portal" data-testid="member-card-print-sheet">
            {renderPrintableSheetBody()}
          </div>,
          document.body,
        )}
    </div>
  );
};
