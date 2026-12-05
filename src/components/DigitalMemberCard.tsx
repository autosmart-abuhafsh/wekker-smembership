import React, { useEffect, useState } from 'react';
import QRCode from 'qrcode';
import {
  Download,
  Maximize2,
  Printer,
  QrCode,
  RefreshCw,
  Share2,
  ShieldCheck,
  Sparkles,
  X,
} from 'lucide-react';
import { formatDateID, formatRupiah } from '../shared/loyalty.ts';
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

export const DigitalMemberCard: React.FC<DigitalMemberCardProps> = ({ member, compact = false }) => {
  const [qrDataUrl, setQrDataUrl] = useState<string>('');
  const [flipped, setFlipped] = useState(false);
  const [modalMode, setModalMode] = useState<'none' | 'card' | 'qr'>('none');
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

  const handleDownloadPng = async () => {
    const canvas = document.createElement('canvas');
    canvas.width = 1200;
    canvas.height = 720;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const roundRectPath = (x: number, y: number, w: number, h: number, r: number) => {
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
    };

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

    // Logo with dual gold & cream ring
    const loadImg = (src: string) =>
      new Promise<HTMLImageElement>((resolve, reject) => {
        const img = new Image();
        img.crossOrigin = 'anonymous';
        img.onload = () => resolve(img);
        img.onerror = reject;
        img.src = src;
      });

    ctx.fillStyle = '#FFC928';
    ctx.beginPath();
    ctx.arc(104, 76, 52, 0, Math.PI * 2);
    ctx.fill();

    try {
      const logo = await loadImg('/assets/aistudio/WhatsApp_Image_2026-11-28_at_13.20.27_fd28f513.jpeg');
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
    roundRectPath(64, 206, 78, 56, 10);
    const chipGrad = ctx.createLinearGradient(64, 206, 142, 262);
    chipGrad.addColorStop(0, '#542719');
    chipGrad.addColorStop(0.5, '#7A3E2B');
    chipGrad.addColorStop(1, '#3D1B10');
    ctx.fillStyle = chipGrad;
    ctx.fill();
    ctx.strokeStyle = 'rgba(255, 228, 122, 0.75)';
    ctx.lineWidth = 2;
    ctx.stroke();

    // Chip circuit lines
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
    roundRectPath(834, 206, 306, 360, 22);
    ctx.fillStyle = '#FFFFFF';
    ctx.fill();
    ctx.strokeStyle = 'rgba(36, 16, 10, 0.25)';
    ctx.lineWidth = 3;
    ctx.stroke();

    if (qrDataUrl) {
      try {
        const qrImg = await loadImg(qrDataUrl);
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

    const pngUrl = canvas.toDataURL('image/png');
    const link = document.createElement('a');
    link.href = pngUrl;
    link.download = `Kartu-Member-${member.memberCode}.png`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const handlePrintPdf = () => {
    window.print();
  };

  const handleShare = async () => {
    const shareText = `Kartu Member Wekker's Lunch Box\nNama: ${member.fullName}\nID Member: ${member.memberCode}\nSaldo Poin: ${member.pointsBalance} Poin`;
    try {
      if (navigator.share) {
        await navigator.share({
          title: `Kartu Member Wekker's - ${member.fullName}`,
          text: shareText,
        });
        setShareFeedback('Kartu member berhasil dibagikan.');
      } else if (navigator.clipboard) {
        await navigator.clipboard.writeText(shareText);
        setShareFeedback('Info ID Member disalin ke clipboard.');
      }
    } catch {}
    window.setTimeout(() => setShareFeedback(null), 3000);
  };

  const renderFrontCard = (isLarge = false) => (
    <div
      className="relative overflow-hidden rounded-2xl border border-[#542719]/30 dark:border-[#FFC928]/35 bg-gradient-to-br from-[#FFE47A] via-[#FFC928] to-[#E2A114] text-[#24100A] shadow-xl"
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
                src="/assets/aistudio/WhatsApp_Image_2026-11-28_at_13.20.27_fd28f513.jpeg"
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
                <p className="font-mono-num text-sm font-extrabold tracking-wider text-[#8E1B1B] sm:text-base truncate">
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

  return (
    <div className="space-y-4">
      {/* Interactive Front / Back Card Surface */}
      <div>{flipped ? renderBackCard(false) : renderFrontCard(false)}</div>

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
          onClick={() => setModalMode('card')}
          className="inline-flex items-center gap-1.5 rounded-lg border border-[#542719]/20 bg-white px-3 py-2 text-xs font-semibold text-[#33231D] hover:bg-[#FFF8E8] dark:border-[#FFC928]/20 dark:bg-[#241611] dark:text-[#F8EFE4] dark:hover:bg-[#311E17] transition-colors whitespace-nowrap shrink-0"
        >
          <Maximize2 className="w-3.5 h-3.5" />
          Perbesar Kartu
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
          onClick={handleDownloadPng}
          className="inline-flex items-center gap-1.5 rounded-lg bg-[#C62828] px-3 py-2 text-xs font-semibold text-white hover:bg-[#8E1B1B] transition-colors whitespace-nowrap shrink-0"
        >
          <Download className="w-3.5 h-3.5" />
          Unduh PNG
        </button>
        <button
          type="button"
          onClick={handlePrintPdf}
          className="inline-flex items-center gap-1.5 rounded-lg border border-[#542719]/20 bg-white px-3 py-2 text-xs font-semibold text-[#33231D] hover:bg-[#FFF8E8] dark:border-[#FFC928]/20 dark:bg-[#241611] dark:text-[#F8EFE4] dark:hover:bg-[#311E17] transition-colors whitespace-nowrap shrink-0"
        >
          <Printer className="w-3.5 h-3.5" />
          Cetak / PDF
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

      {/* Enlarged Card Modal */}
      {modalMode === 'card' && (
        <div
          className="no-print fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
          aria-label="Kartu Member Digital Diperbesar"
        >
          <div className="w-full max-w-2xl space-y-4">
            <div className="flex items-center justify-between gap-2">
              <button
                type="button"
                onClick={() => setFlipped((f) => !f)}
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#24100A] px-3.5 py-2 text-xs font-semibold text-[#FFE47A] border border-[#FFC928]/40"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                {flipped ? 'Sisi Depan' : 'Balik Kartu'}
              </button>
              <button
                type="button"
                onClick={() => setModalMode('none')}
                aria-label="Tutup tampilan kartu"
                className="inline-flex items-center gap-1.5 rounded-lg bg-white px-3.5 py-2 text-xs font-semibold text-[#33231D] shadow-md hover:bg-[#FFF8E8] dark:bg-[#241611] dark:text-[#F8EFE4]"
              >
                <X className="w-4 h-4" />
                Tutup
              </button>
            </div>
            {flipped ? renderBackCard(true) : renderFrontCard(true)}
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
    </div>
  );
};
