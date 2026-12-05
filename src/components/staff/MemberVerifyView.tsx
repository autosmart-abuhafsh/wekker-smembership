import React, { useState } from 'react';
import { CheckCircle2, QrCode, Search, ShoppingBag } from 'lucide-react';
import { apiFetch } from '../../utils/api.ts';
import { formatDateTimeID, formatRupiah } from '../../shared/loyalty.ts';
import type { MemberRecord, RedemptionRecord } from '../../types.ts';
import { DigitalMemberCard } from '../DigitalMemberCard.tsx';

interface MemberVerifyViewProps {
  onStartTransaction: (member: MemberRecord) => void;
  onGoRedemptions: () => void;
}

export const MemberVerifyView: React.FC<MemberVerifyViewProps> = ({ onStartTransaction, onGoRedemptions }) => {
  const [code, setCode] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<{
    member: MemberRecord;
    pendingRedemptions: RedemptionRecord[];
  } | null>(null);

  const handleVerify = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!code.trim()) {
      setError('Masukkan ID Member atau hasil scan QR Code.');
      return;
    }
    setLoading(true);
    setError(null);
    setResult(null);
    try {
      const res = await apiFetch<{ verified: boolean; member: MemberRecord; pendingRedemptions: RedemptionRecord[] }>(
        '/api/members/verify-qr',
        {
          method: 'POST',
          body: JSON.stringify({ code: code.trim() }),
        },
      );
      setResult({ member: res.member, pendingRedemptions: res.pendingRedemptions });
    } catch (err: any) {
      setError(err.message || 'Kartu member tidak valid atau tidak ditemukan.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl font-extrabold text-[#33231D] dark:text-[#F8EFE4]">Verifikasi Kartu & Scan QR Member</h1>
        <p className="text-sm text-[#33231D]/75 dark:text-[#F5E6D3]/75">
          Pindai atau masukkan ID Member (<span className="font-mono-num">WKR-...</span>) maupun token QR untuk memverifikasi keanggotaan di kasir.
        </p>
      </div>

      <form onSubmit={handleVerify} className="rounded-2xl border border-[#542719]/12 bg-white p-5 sm:p-6 dark:border-[#FFC928]/15 dark:bg-[#1F130F]">
        <label htmlFor="qr-verify-input" className="block text-sm font-semibold text-[#33231D] dark:text-[#F8EFE4]">
          ID Member atau Payload QR Code
        </label>
        <div className="mt-2 flex flex-wrap gap-3">
          <div className="relative flex-1 min-w-[220px]">
            <QrCode className="pointer-events-none absolute left-3.5 top-3 h-4 w-4 text-[#542719]/50 dark:text-[#F5E6D3]/50" />
            <input
              id="qr-verify-input"
              type="text"
              value={code}
              onChange={(e) => setCode(e.target.value)}
              placeholder="Contoh: WKR-2026-0001 atau WEKKER:WKR-2026-0001:..."
              className="w-full rounded-lg border border-[#542719]/20 bg-white py-2.5 pl-10 pr-4 font-mono-num text-sm text-[#33231D] focus:border-[#C62828] focus:outline-none dark:border-[#FFC928]/25 dark:bg-[#291913] dark:text-[#F8EFE4]"
            />
          </div>
          <button
            type="submit"
            disabled={loading}
            className="inline-flex items-center gap-2 rounded-lg bg-[#C62828] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#8E1B1B] whitespace-nowrap shrink-0"
          >
            <Search className="w-4 h-4" />
            {loading ? 'Memverifikasi...' : 'Verifikasi Kartu'}
          </button>
        </div>

        {error && (
          <div role="alert" className="mt-4 rounded-xl border border-[#C62828]/30 bg-[#C62828]/10 px-4 py-3 text-sm text-[#8E1B1B] dark:border-[#FF7B72]/35 dark:bg-[#C62828]/20 dark:text-[#FCA5A5]">
            {error}
          </div>
        )}
      </form>

      {result && (
        <div className="space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-[#218838]/30 bg-[#218838]/8 p-5 dark:border-[#4ADE80]/30 dark:bg-[#218838]/15">
            <div className="flex items-center gap-3">
              <CheckCircle2 className="h-6 w-6 text-[#218838] dark:text-[#4ADE80] shrink-0" />
              <div>
                <p className="text-sm font-bold text-[#218838] dark:text-[#4ADE80]">Kartu Member Terverifikasi Sah</p>
                <p className="text-xs text-[#33231D]/80 dark:text-[#F5E6D3]/85">
                  {result.member.fullName} · {result.member.memberCode} · Total Belanja {formatRupiah(result.member.totalSpend)}
                </p>
              </div>
            </div>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => onStartTransaction(result.member)}
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#C62828] px-4 py-2 text-xs font-semibold text-white hover:bg-[#8E1B1B]"
              >
                <ShoppingBag className="w-4 h-4" />
                Input Transaksi Member Ini
              </button>
              {result.pendingRedemptions.length > 0 && (
                <button
                  type="button"
                  onClick={onGoRedemptions}
                  className="rounded-lg bg-[#542719] px-4 py-2 text-xs font-semibold text-[#FFF8E8] dark:bg-[#FFC928] dark:text-[#24100A]"
                >
                  Proses {result.pendingRedemptions.length} Voucher Menunggu
                </button>
              )}
            </div>
          </div>

          <DigitalMemberCard member={result.member} />

          {result.pendingRedemptions.length > 0 && (
            <div className="rounded-2xl border border-[#542719]/12 bg-white p-5 dark:border-[#FFC928]/15 dark:bg-[#1F130F]">
              <h2 className="font-display text-base font-bold text-[#33231D] dark:text-[#F8EFE4]">Voucher / Pengajuan Penukaran Aktif</h2>
              <div className="mt-3 divide-y divide-[#542719]/10 dark:divide-[#FFC928]/10 text-sm">
                {result.pendingRedemptions.map((rd) => (
                  <div key={rd.id} className="flex justify-between py-2.5">
                    <div>
                      <p className="font-mono-num text-xs font-bold text-[#C62828] dark:text-[#FFC928]">{rd.redemptionCode}</p>
                      <p className="font-semibold">{rd.rewardName}</p>
                    </div>
                    <div className="text-right text-xs">
                      <p className="font-bold">{rd.redemptionStatus === 'pending' ? 'Menunggu Persetujuan' : 'Siap Dipakai'}</p>
                      <p className="text-[#33231D]/65 dark:text-[#F5E6D3]/65">{formatDateTimeID(rd.createdAt)}</p>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
