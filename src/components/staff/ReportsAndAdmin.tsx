import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Check,
  CloudUpload,
  Copy,
  Database,
  Download,
  FileCode2,
  KeyRound,
  Lock,
  Plus,
  Printer,
  RefreshCw,
  Save,
  ShieldCheck,
  Unlock,
  UserCheck,
  Wifi,
  X,
} from 'lucide-react';
import { motion } from 'motion/react';
import { apiFetch, downloadCsv, getAuthToken } from '../../utils/api.ts';
import { formatDateID, formatDateTimeID, formatRupiah } from '../../shared/loyalty.ts';
import { APPS_SCRIPT_CODE_GS, APPS_SCRIPT_SETUP_GS } from '../../shared/appsScriptTemplates.ts';
import type {
  ActivityLogRecord,
  AnalyticsSummary,
  AppsScriptConfig,
  AppsScriptPullResponse,
  AppsScriptSyncResponse,
  AppsScriptTestResponse,
  AuthUser,
  BusinessSettings,
  MemberRecord,
  PointHistoryRecord,
  RedemptionRecord,
  TransactionRecord,
} from '../../types.ts';

type ReportKind =
  | 'members'
  | 'transactions'
  | 'revenue'
  | 'loyal_customers'
  | 'member_growth'
  | 'points'
  | 'redemptions';

const INPUT_CLASS =
  'mt-1 w-full rounded-lg border border-[#542719]/20 bg-white px-3 py-2 text-sm text-[#33231D] placeholder:text-[#542719]/45 focus:border-[#C62828] focus:outline-none dark:border-[#FFC928]/20 dark:bg-[#140C09] dark:text-[#F8EFE4] dark:placeholder:text-[#F8EFE4]/40';

const COMPACT_INPUT_CLASS =
  'mt-1 rounded-lg border border-[#542719]/20 bg-white px-3 py-1.5 text-xs text-[#33231D] focus:border-[#C62828] focus:outline-none dark:border-[#FFC928]/20 dark:bg-[#140C09] dark:text-[#F8EFE4]';

export const ReportsManager: React.FC = () => {
  const [reportType, setReportType] = useState<ReportKind>('members');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');

  const [members, setMembers] = useState<MemberRecord[]>([]);
  const [transactions, setTransactions] = useState<TransactionRecord[]>([]);
  const [pointHistory, setPointHistory] = useState<PointHistoryRecord[]>([]);
  const [redemptions, setRedemptions] = useState<RedemptionRecord[]>([]);
  const [analytics, setAnalytics] = useState<AnalyticsSummary | null>(null);

  useEffect(() => {
    Promise.all([
      apiFetch<{ members: MemberRecord[] }>('/api/members'),
      apiFetch<{ transactions: TransactionRecord[] }>('/api/transactions'),
      apiFetch<{ history: PointHistoryRecord[] }>('/api/loyalty/history'),
      apiFetch<{ redemptions: RedemptionRecord[] }>('/api/redemptions'),
      apiFetch<{ summary: AnalyticsSummary }>('/api/analytics?range=all'),
    ])
      .then(([m, t, p, r, a]) => {
        setMembers(m.members);
        setTransactions(t.transactions);
        setPointHistory(p.history);
        setRedemptions(r.redemptions);
        setAnalytics(a.summary);
      })
      .catch(() => {});
  }, []);

  const reportData = useMemo(() => {
    const inDateRange = (iso: string) => {
      const d = iso.slice(0, 10);
      if (startDate && d < startDate) return false;
      if (endDate && d > endDate) return false;
      return true;
    };

    if (reportType === 'members') {
      const rows = members.filter(
        (m) => (statusFilter === 'all' ? true : m.memberStatus === statusFilter) && inDateRange(m.joinDate),
      );
      return {
        title: 'Laporan Database Member',
        headers: ['ID Member', 'Nama', 'WhatsApp', 'Bergabung', 'Kategori', 'Transaksi', 'Total Belanja', 'Saldo Poin'],
        rows: rows.map((m) => [
          m.memberCode,
          m.fullName,
          m.phone,
          formatDateID(m.joinDate),
          m.category,
          `${m.totalTransactions}x`,
          formatRupiah(m.totalSpend),
          String(m.pointsBalance),
        ]),
      };
    }

    if (reportType === 'transactions') {
      const rows = transactions.filter(
        (t) => (statusFilter === 'all' ? true : t.status === statusFilter) && inDateRange(t.transactionDate),
      );
      return {
        title: 'Laporan Transaksi Penjualan',
        headers: ['Kode', 'Tanggal', 'Member', 'Kasir', 'Metode', 'Total', 'Poin', 'Status'],
        rows: rows.map((t) => [
          t.transactionCode,
          formatDateTimeID(t.transactionDate),
          t.memberName ? `${t.memberName} (${t.memberCode})` : 'Umum',
          t.cashierName,
          t.paymentMethod,
          formatRupiah(t.total),
          String(t.pointsAwarded),
          t.status === 'completed' ? 'Selesai' : 'Dibatalkan',
        ]),
      };
    }

    if (reportType === 'revenue') {
      const rows = analytics?.monthlyRevenue || [];
      return {
        title: 'Laporan Omzet Bulanan',
        headers: ['Bulan', 'Jumlah Transaksi', 'Total Omzet'],
        rows: rows.map((r) => [r.month, `${r.transactions}x`, formatRupiah(r.revenue)]),
      };
    }

    if (reportType === 'loyal_customers') {
      const rows = [...members]
        .filter((m) => m.totalTransactions > 0)
        .sort((a, b) => b.totalSpend - a.totalSpend);
      return {
        title: 'Laporan Pelanggan Loyal',
        headers: ['ID Member', 'Nama', 'Kategori', 'Frekuensi', 'Total Belanja', 'Saldo Poin'],
        rows: rows.map((m) => [
          m.memberCode,
          m.fullName,
          m.category,
          `${m.totalTransactions}x`,
          formatRupiah(m.totalSpend),
          String(m.pointsBalance),
        ]),
      };
    }

    if (reportType === 'member_growth') {
      const rows = analytics?.monthlyMemberGrowth || [];
      return {
        title: 'Laporan Pertumbuhan Member',
        headers: ['Bulan', 'Member Baru', 'Total Kumulatif'],
        rows: rows.map((g) => [g.month, String(g.newMembers), String(g.cumulative)]),
      };
    }

    if (reportType === 'points') {
      const rows = pointHistory.filter((ph) => inDateRange(ph.createdAt));
      return {
        title: 'Laporan Mutasi Poin Loyalitas',
        headers: ['Tanggal', 'Member', 'Jenis', 'Perubahan Poin', 'Saldo Akhir', 'Keterangan', 'Oleh'],
        rows: rows.map((ph) => [
          formatDateTimeID(ph.createdAt),
          `${ph.memberName || '-'} (${ph.memberCode || '-'})`,
          ph.pointType,
          ph.points >= 0 ? `+${ph.points}` : String(ph.points),
          String(ph.balanceAfter),
          ph.description,
          ph.createdBy,
        ]),
      };
    }

    const rows = redemptions.filter(
      (rd) => (statusFilter === 'all' ? true : rd.redemptionStatus === statusFilter) && inDateRange(rd.createdAt),
    );
    return {
      title: 'Laporan Penukaran Reward',
      headers: ['Kode Voucher', 'Tanggal', 'Member', 'Reward', 'Poin', 'Status', 'Diverifikasi Oleh'],
      rows: rows.map((rd) => [
        rd.redemptionCode,
        formatDateTimeID(rd.createdAt),
        `${rd.memberName} (${rd.memberCode})`,
        rd.rewardName,
        String(rd.pointsUsed),
        rd.redemptionStatus,
        rd.verifiedBy || '-',
      ]),
    };
  }, [reportType, startDate, endDate, statusFilter, members, transactions, pointHistory, redemptions, analytics]);

  const reportTabs: Array<{ id: ReportKind; label: string }> = [
    { id: 'members', label: 'Database Member' },
    { id: 'transactions', label: 'Transaksi' },
    { id: 'revenue', label: 'Omzet' },
    { id: 'loyal_customers', label: 'Pelanggan Loyal' },
    { id: 'member_growth', label: 'Pertumbuhan Member' },
    { id: 'points', label: 'Poin' },
    { id: 'redemptions', label: 'Penukaran Reward' },
  ];

  return (
    <div className="space-y-5 min-w-0">
      <div className="no-print flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-extrabold text-[#33231D] dark:text-[#FFF8E8]">
            Pusat Laporan & Ekspor
          </h1>
          <p className="text-sm text-[#33231D]/75 dark:text-[#F8EFE4]/70">
            Evaluasi operasional bisnis dengan ekspor CSV/Excel dan cetak PDF siap pakai.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() =>
              downloadCsv(
                `laporan-${reportType}-${new Date().toISOString().slice(0, 10)}.csv`,
                reportData.headers,
                reportData.rows,
              )
            }
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#218838] px-4 py-2 text-xs font-semibold text-white hover:bg-[#19692c]"
          >
            <Download className="w-4 h-4" />
            Export CSV / Excel
          </button>
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#C62828] px-4 py-2 text-xs font-semibold text-white hover:bg-[#8E1B1B]"
          >
            <Printer className="w-4 h-4" />
            Cetak / PDF
          </button>
        </div>
      </div>

      <div className="no-print flex items-center gap-1.5 overflow-x-auto rounded-2xl border border-[#542719]/12 bg-white p-2 dark:border-[#FFC928]/15 dark:bg-[#231610]">
        {reportTabs.map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => {
              setReportType(t.id);
              setStatusFilter('all');
            }}
            className={`rounded-lg px-3 py-1.5 text-xs font-semibold whitespace-nowrap shrink-0 transition-colors ${
              reportType === t.id
                ? 'bg-[#542719] text-[#FFF8E8] dark:bg-[#FFC928] dark:text-[#33231D]'
                : 'text-[#542719]/80 hover:bg-[#FFF8E8] dark:text-[#F8EFE4]/80 dark:hover:bg-[#311E16]'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      <div className="no-print flex flex-wrap items-end gap-3 rounded-2xl border border-[#542719]/12 bg-white p-4 dark:border-[#FFC928]/15 dark:bg-[#231610]">
        <div>
          <label htmlFor="rep-start" className="block text-xs font-semibold text-[#542719] dark:text-[#FFE47A]">
            Dari Tanggal
          </label>
          <input
            id="rep-start"
            type="date"
            value={startDate}
            onChange={(e) => setStartDate(e.target.value)}
            className={COMPACT_INPUT_CLASS}
          />
        </div>
        <div>
          <label htmlFor="rep-end" className="block text-xs font-semibold text-[#542719] dark:text-[#FFE47A]">
            Sampai Tanggal
          </label>
          <input
            id="rep-end"
            type="date"
            value={endDate}
            onChange={(e) => setEndDate(e.target.value)}
            className={COMPACT_INPUT_CLASS}
          />
        </div>
        <div>
          <label htmlFor="rep-status" className="block text-xs font-semibold text-[#542719] dark:text-[#FFE47A]">
            Filter Status
          </label>
          <select
            id="rep-status"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className={COMPACT_INPUT_CLASS}
          >
            <option value="all">Semua Status</option>
            {reportType === 'members' && (
              <>
                <option value="active">Aktif</option>
                <option value="inactive">Nonaktif</option>
              </>
            )}
            {reportType === 'transactions' && (
              <>
                <option value="completed">Selesai</option>
                <option value="cancelled">Dibatalkan</option>
              </>
            )}
            {reportType === 'redemptions' && (
              <>
                <option value="pending">Pending</option>
                <option value="approved">Disetujui</option>
                <option value="used">Dipakai</option>
                <option value="rejected">Ditolak</option>
              </>
            )}
          </select>
        </div>
      </div>

      <div className="rounded-2xl border border-[#542719]/12 bg-white p-5 dark:border-[#FFC928]/15 dark:bg-[#231610]">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2 border-b border-[#542719]/10 pb-3 dark:border-[#FFC928]/15">
          <div>
            <h2 className="font-display text-lg font-bold text-[#33231D] dark:text-[#FFF8E8]">{reportData.title}</h2>
            <p className="text-xs text-[#33231D]/70 dark:text-[#F8EFE4]/65">
              Special Ayam Kremes Rempah Wekker’s · Dicetak {formatDateTimeID(new Date())}
            </p>
          </div>
          <span className="font-mono-num text-xs font-bold text-[#542719] dark:text-[#FFC928]">
            {reportData.rows.length} baris
          </span>
        </div>

        {reportData.rows.length === 0 ? (
          <p className="py-6 text-center text-sm text-[#33231D]/65 dark:text-[#F8EFE4]/65">
            Tidak ada data laporan untuk filter yang dipilih.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[640px] text-left text-xs">
              <thead className="border-b border-[#542719]/12 bg-[#FFF8E8]/60 font-semibold text-[#542719] dark:border-[#FFC928]/15 dark:bg-[#19100C] dark:text-[#FFE47A]">
                <tr>
                  {reportData.headers.map((h) => (
                    <th key={h} className="px-3 py-2.5 whitespace-nowrap">
                      {h}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-[#542719]/10 dark:divide-[#FFC928]/10">
                {reportData.rows.map((row, idx) => (
                  <tr key={idx} className="hover:bg-[#FFF8E8]/40 dark:hover:bg-[#2B1B13]">
                    {row.map((cell, cIdx) => (
                      <td key={cIdx} className="px-3 py-2.5 font-mono-num text-[#33231D] dark:text-[#F8EFE4]">
                        {cell}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
};

export const AdminManager: React.FC = () => {
  const [unlockToken, setUnlockToken] = useState<string | null>(null);
  const [usesEnvOverride, setUsesEnvOverride] = useState(false);
  const [gatePassword, setGatePassword] = useState('');
  const [verifyingGate, setVerifyingGate] = useState(false);
  const [gateError, setGateError] = useState<string | null>(null);

  const [staff, setStaff] = useState<AuthUser[]>([]);
  const [showAdd, setShowAdd] = useState(false);
  const [resetTarget, setResetTarget] = useState<AuthUser | null>(null);
  const [newPassword, setNewPassword] = useState('');
  const [form, setForm] = useState({ name: '', phone: '', email: '', role: 'kasir', password: '' });
  const [newGatePassword, setNewGatePassword] = useState('');
  const [confirmGatePassword, setConfirmGatePassword] = useState('');
  const [changingPin, setChangingPin] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const handleLockedResponse = (err: any) => {
    if (err?.status === 403) {
      setUnlockToken(null);
      setStaff([]);
      setGateError(err.message || 'Sesi kunci Manajemen Akun berakhir. Masukkan password kembali.');
      return true;
    }
    return false;
  };

  const loadStaff = useCallback(async (token: string) => {
    try {
      const res = await apiFetch<{ staff: AuthUser[] }>('/api/staff', {
        headers: { 'X-Admin-Token': token },
      });
      setStaff(res.staff);
    } catch (err: any) {
      if (err?.status === 403) {
        setUnlockToken(null);
        setGateError(err.message || 'Sesi kunci Manajemen Akun berakhir. Masukkan password kembali.');
      } else {
        setError(err.message);
      }
    }
  }, []);

  useEffect(() => {
    if (unlockToken) {
      loadStaff(unlockToken);
    }
  }, [unlockToken, loadStaff]);

  const handleVerifyGate = async (e: React.FormEvent) => {
    e.preventDefault();
    setGateError(null);
    if (!gatePassword.trim()) {
      setGateError('Masukkan password Manajemen Akun terlebih dahulu.');
      return;
    }
    setVerifyingGate(true);
    try {
      const res = await apiFetch<{ unlocked: boolean; unlockToken: string; usesEnvOverride?: boolean }>(
        '/api/staff/verify-password',
        {
          method: 'POST',
          body: JSON.stringify({ password: gatePassword.trim() }),
        },
      );
      setUnlockToken(res.unlockToken);
      setUsesEnvOverride(Boolean(res.usesEnvOverride));
      setGatePassword('');
    } catch (err: any) {
      setGateError(err.message || 'Password Manajemen Akun tidak sesuai.');
    } finally {
      setVerifyingGate(false);
    }
  };

  const handleLockAdmin = () => {
    setUnlockToken(null);
    setStaff([]);
    setShowAdd(false);
    setResetTarget(null);
    setNotice(null);
    setError(null);
    setGateError(null);
  };

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!unlockToken) return;
    setError(null);
    try {
      await apiFetch('/api/staff', {
        method: 'POST',
        headers: { 'X-Admin-Token': unlockToken },
        body: JSON.stringify(form),
      });
      setNotice(`Akun staf ${form.name} (${form.role}) berhasil dibuat.`);
      setShowAdd(false);
      setForm({ name: '', phone: '', email: '', role: 'kasir', password: '' });
      await loadStaff(unlockToken);
    } catch (err: any) {
      if (!handleLockedResponse(err)) setError(err.message);
    }
  };

  const handleToggleStatus = async (u: AuthUser) => {
    if (!unlockToken) return;
    setError(null);
    try {
      await apiFetch(`/api/staff/${u.id}`, {
        method: 'PUT',
        headers: { 'X-Admin-Token': unlockToken },
        body: JSON.stringify({ status: u.status === 'active' ? 'inactive' : 'active' }),
      });
      await loadStaff(unlockToken);
    } catch (err: any) {
      if (!handleLockedResponse(err)) setError(err.message);
    }
  };

  const handleResetPw = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!resetTarget || !unlockToken) return;
    setError(null);
    try {
      await apiFetch(`/api/staff/${resetTarget.id}/reset-password`, {
        method: 'POST',
        headers: { 'X-Admin-Token': unlockToken },
        body: JSON.stringify({ newPassword }),
      });
      setNotice(`Password untuk ${resetTarget.name} berhasil direset.`);
      setResetTarget(null);
      setNewPassword('');
    } catch (err: any) {
      if (!handleLockedResponse(err)) setError(err.message);
    }
  };

  const handleChangeAccessPin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!unlockToken) return;
    setError(null);
    setNotice(null);
    const trimmed = newGatePassword.trim();
    if (trimmed.length < 4 || trimmed.length > 64) {
      setError('Password Manajemen Akun baru minimal 4 karakter.');
      return;
    }
    if (trimmed !== confirmGatePassword.trim()) {
      setError('Konfirmasi password Manajemen Akun baru tidak cocok.');
      return;
    }
    setChangingPin(true);
    try {
      await apiFetch('/api/staff/access-password', {
        method: 'PUT',
        headers: { 'X-Admin-Token': unlockToken },
        body: JSON.stringify({ newPassword: trimmed }),
      });
      setNewGatePassword('');
      setConfirmGatePassword('');
      setNotice('Password akses menu Manajemen Admin berhasil diperbarui.');
    } catch (err: any) {
      if (!handleLockedResponse(err)) setError(err.message);
    } finally {
      setChangingPin(false);
    }
  };

  if (!unlockToken) {
    return (
      <motion.div
        initial={{ opacity: 0, x: 24 }}
        animate={{ opacity: 1, x: 0 }}
        transition={{ duration: 0.4, ease: [0.16, 1, 0.3, 1] }}
        className="mx-auto max-w-lg py-6 sm:py-10"
      >
        <div
          data-testid="admin-password-gate"
          className="overflow-hidden rounded-2xl border border-[#542719]/15 bg-white shadow-lg dark:border-[#FFC928]/20 dark:bg-[#231610]"
        >
          <div className="bg-gradient-to-r from-[#24100A] via-[#3A1B11] to-[#542719] px-6 py-5 text-[#FFF8E8] border-b-2 border-[#FFC928]">
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#FFC928]/20 text-[#FFC928]">
                <Lock className="w-5 h-5" />
              </div>
              <div>
                <h1 className="font-display text-lg font-extrabold text-[#FFE47A]">
                  Verifikasi Password Manajemen Akun
                </h1>
                <p className="text-xs text-[#F5E6D3]/80">
                  Menu Manajemen Admin &amp; Kasir dilindungi password keamanan sebelum mengelola akun staf.
                </p>
              </div>
            </div>
          </div>

          <form onSubmit={handleVerifyGate} className="space-y-4 p-6">
            {gateError && (
              <div
                role="alert"
                className="rounded-xl border border-[#C62828]/30 bg-[#C62828]/10 px-4 py-3 text-sm font-medium text-[#8E1B1B] dark:border-red-500/30 dark:bg-red-950/50 dark:text-red-300"
              >
                {gateError}
              </div>
            )}

            <div>
              <label htmlFor="admin-gate-password" className="block text-xs font-semibold text-[#542719] dark:text-[#FFE47A]">
                Masukkan Password Manajemen Akun
              </label>
              <input
                id="admin-gate-password"
                type="password"
                autoComplete="off"
                autoFocus
                required
                value={gatePassword}
                onChange={(e) => setGatePassword(e.target.value)}
                placeholder="Masukkan password akses..."
                className={`${INPUT_CLASS} font-mono`}
              />
            </div>

            <button
              type="submit"
              disabled={verifyingGate}
              className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-[#C62828] py-2.5 text-sm font-semibold text-white hover:bg-[#8E1B1B] disabled:opacity-60"
            >
              <Unlock className="w-4 h-4" />
              {verifyingGate ? 'Memverifikasi...' : 'Buka Manajemen Akun'}
            </button>
          </form>
        </div>
      </motion.div>
    );
  }

  return (
    <div className="space-y-5 min-w-0">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-extrabold text-[#33231D] dark:text-[#FFF8E8]">
            Manajemen Admin &amp; Kasir
          </h1>
          <p className="text-sm text-[#33231D]/75 dark:text-[#F8EFE4]/70">
            Kelola akun staf restoran, peran akses, status aktif, dan reset password.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={handleLockAdmin}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#542719]/25 bg-[#24100A] px-3.5 py-2 text-xs font-semibold text-[#FFE47A] hover:bg-[#3A1B11]"
          >
            <Lock className="w-3.5 h-3.5" />
            Kunci Manajemen Akun
          </button>
          <button
            type="button"
            onClick={() => setShowAdd(true)}
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#C62828] px-4 py-2 text-xs font-semibold text-white hover:bg-[#8E1B1B]"
          >
            <Plus className="w-4 h-4" />
            Tambah Admin / Kasir
          </button>
        </div>
      </div>

      {notice && (
        <div
          role="status"
          className="rounded-xl border border-[#218838]/30 bg-[#218838]/10 px-4 py-3 text-sm text-[#218838] dark:border-emerald-500/30 dark:bg-emerald-950/50 dark:text-emerald-300"
        >
          {notice}
        </div>
      )}
      {error && (
        <div
          role="alert"
          className="rounded-xl border border-[#C62828]/30 bg-[#C62828]/10 px-4 py-3 text-sm text-[#8E1B1B] dark:border-red-500/30 dark:bg-red-950/50 dark:text-red-300"
        >
          {error}
        </div>
      )}

      <div className="overflow-hidden rounded-2xl border border-[#542719]/12 bg-white dark:border-[#FFC928]/15 dark:bg-[#231610]">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[640px] text-left text-sm">
            <thead className="border-b border-[#542719]/12 bg-[#FFF8E8]/60 text-xs font-semibold text-[#542719] dark:border-[#FFC928]/15 dark:bg-[#19100C] dark:text-[#FFE47A]">
              <tr>
                <th className="px-4 py-3">Nama</th>
                <th className="px-4 py-3">WhatsApp & Email</th>
                <th className="px-4 py-3">Role</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3 text-right">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#542719]/10 dark:divide-[#FFC928]/10">
              {staff.map((s) => (
                <tr key={s.id} className="hover:bg-[#FFF8E8]/40 dark:hover:bg-[#2B1B13]">
                  <td className="px-4 py-3 font-semibold text-[#33231D] dark:text-[#FFF8E8]">{s.name}</td>
                  <td className="px-4 py-3 text-xs">
                    <p className="font-mono-num text-[#33231D] dark:text-[#F8EFE4]">{s.phone}</p>
                    {s.email && <p className="text-[#542719]/70 dark:text-[#F8EFE4]/60">{s.email}</p>}
                  </td>
                  <td className="px-4 py-3 text-xs font-bold uppercase text-[#542719] dark:text-[#FFC928]">{s.role}</td>
                  <td className="px-4 py-3 text-xs font-semibold">
                    <span className={s.status === 'active' ? 'text-[#218838] dark:text-emerald-400' : 'text-[#C62828] dark:text-red-400'}>
                      {s.status === 'active' ? 'Aktif' : 'Nonaktif'}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-right whitespace-nowrap">
                    <div className="inline-flex gap-2">
                      <button
                        type="button"
                        onClick={() => setResetTarget(s)}
                        className="inline-flex items-center gap-1 rounded-lg border border-[#542719]/20 px-2.5 py-1 text-xs font-semibold text-[#542719] hover:bg-[#FFF8E8] dark:border-[#FFC928]/25 dark:text-[#FFE47A] dark:hover:bg-[#311E16]"
                      >
                        <KeyRound className="w-3.5 h-3.5" />
                        Reset Password
                      </button>
                      {s.role !== 'owner' && (
                        <button
                          type="button"
                          onClick={() => handleToggleStatus(s)}
                          className="inline-flex items-center gap-1 rounded-lg border border-[#542719]/20 px-2.5 py-1 text-xs font-semibold text-[#542719] hover:bg-[#FFF8E8] dark:border-[#FFC928]/25 dark:text-[#FFE47A] dark:hover:bg-[#311E16]"
                        >
                          <UserCheck className="w-3.5 h-3.5" />
                          {s.status === 'active' ? 'Nonaktifkan' : 'Aktifkan'}
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {showAdd && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4" role="dialog" aria-modal="true">
          <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-2xl dark:border dark:border-[#FFC928]/20 dark:bg-[#231610]">
            <div className="flex items-center justify-between border-b border-[#542719]/10 pb-3 dark:border-[#FFC928]/15">
              <h2 className="font-display text-lg font-bold text-[#33231D] dark:text-[#FFF8E8]">Tambah Akun Staf</h2>
              <button
                type="button"
                onClick={() => setShowAdd(false)}
                aria-label="Tutup modal staf"
                className="rounded-lg p-1.5 text-[#542719] hover:bg-[#FFF8E8] dark:text-[#F8EFE4] dark:hover:bg-[#311E16]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleAdd} className="mt-4 space-y-3">
              <div>
                <label htmlFor="st-name" className="block text-xs font-semibold text-[#542719] dark:text-[#FFE47A]">
                  Nama Lengkap *
                </label>
                <input
                  id="st-name"
                  type="text"
                  required
                  value={form.name}
                  onChange={(e) => setForm({ ...form, name: e.target.value })}
                  className={INPUT_CLASS}
                />
              </div>
              <div>
                <label htmlFor="st-phone" className="block text-xs font-semibold text-[#542719] dark:text-[#FFE47A]">
                  Nomor WhatsApp *
                </label>
                <input
                  id="st-phone"
                  type="tel"
                  required
                  value={form.phone}
                  onChange={(e) => setForm({ ...form, phone: e.target.value })}
                  className={INPUT_CLASS}
                />
              </div>
              <div>
                <label htmlFor="st-email" className="block text-xs font-semibold text-[#542719] dark:text-[#FFE47A]">
                  Email (Opsional)
                </label>
                <input
                  id="st-email"
                  type="email"
                  value={form.email}
                  onChange={(e) => setForm({ ...form, email: e.target.value })}
                  className={INPUT_CLASS}
                />
              </div>
              <div>
                <label htmlFor="st-role" className="block text-xs font-semibold text-[#542719] dark:text-[#FFE47A]">
                  Hak Akses / Role *
                </label>
                <select
                  id="st-role"
                  value={form.role}
                  onChange={(e) => setForm({ ...form, role: e.target.value })}
                  className={INPUT_CLASS}
                >
                  <option value="kasir">Kasir</option>
                  <option value="admin">Admin Restoran</option>
                </select>
              </div>
              <div>
                <label htmlFor="st-pw" className="block text-xs font-semibold text-[#542719] dark:text-[#FFE47A]">
                  Password Awal (min. 6 karakter) *
                </label>
                <input
                  id="st-pw"
                  type="password"
                  required
                  minLength={6}
                  value={form.password}
                  onChange={(e) => setForm({ ...form, password: e.target.value })}
                  className={INPUT_CLASS}
                />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowAdd(false)}
                  className="rounded-lg border border-[#542719]/20 px-4 py-2 text-xs font-semibold text-[#542719] dark:border-[#FFC928]/25 dark:text-[#F8EFE4]"
                >
                  Batal
                </button>
                <button type="submit" className="rounded-lg bg-[#C62828] px-4 py-2 text-xs font-semibold text-white">
                  Buat Akun
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {resetTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4" role="dialog" aria-modal="true">
          <div className="w-full max-w-sm rounded-2xl bg-white p-6 shadow-2xl dark:border dark:border-[#FFC928]/20 dark:bg-[#231610]">
            <h2 className="font-display text-base font-bold text-[#33231D] dark:text-[#FFF8E8]">
              Reset Password · {resetTarget.name}
            </h2>
            <form onSubmit={handleResetPw} className="mt-4 space-y-3">
              <div>
                <label htmlFor="rst-pw" className="block text-xs font-semibold text-[#542719] dark:text-[#FFE47A]">
                  Password Baru (min. 6 karakter)
                </label>
                <input
                  id="rst-pw"
                  type="password"
                  required
                  minLength={6}
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  className={INPUT_CLASS}
                />
              </div>
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setResetTarget(null)}
                  className="rounded-lg border border-[#542719]/20 px-4 py-2 text-xs font-semibold text-[#542719] dark:border-[#FFC928]/25 dark:text-[#F8EFE4]"
                >
                  Batal
                </button>
                <button type="submit" className="rounded-lg bg-[#C62828] px-4 py-2 text-xs font-semibold text-white">
                  Simpan Password
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {!usesEnvOverride && (
        <form
          onSubmit={handleChangeAccessPin}
          className="rounded-2xl border border-[#542719]/12 bg-white p-5 space-y-4 dark:border-[#FFC928]/15 dark:bg-[#231610]"
        >
          <div>
            <h2 className="font-display text-base font-bold text-[#33231D] dark:text-[#FFF8E8]">
              Keamanan Akses Menu Manajemen Akun
            </h2>
            <p className="text-xs text-[#33231D]/70 dark:text-[#F8EFE4]/70">
              Ubah password yang diminta setiap kali membuka menu Manajemen Admin.
            </p>
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="admin-new-pin" className="block text-xs font-semibold text-[#542719] dark:text-[#FFE47A]">
                Password Baru (min. 4 karakter)
              </label>
              <input
                id="admin-new-pin"
                type="password"
                minLength={4}
                maxLength={64}
                value={newGatePassword}
                onChange={(e) => setNewGatePassword(e.target.value)}
                placeholder="Masukkan password baru"
                className={`${INPUT_CLASS} font-mono`}
              />
            </div>
            <div>
              <label htmlFor="admin-confirm-pin" className="block text-xs font-semibold text-[#542719] dark:text-[#FFE47A]">
                Konfirmasi Password Baru
              </label>
              <input
                id="admin-confirm-pin"
                type="password"
                minLength={4}
                maxLength={64}
                value={confirmGatePassword}
                onChange={(e) => setConfirmGatePassword(e.target.value)}
                placeholder="Ulangi password baru"
                className={`${INPUT_CLASS} font-mono`}
              />
            </div>
          </div>
          <button
            type="submit"
            disabled={changingPin}
            className="inline-flex items-center gap-2 rounded-lg border border-[#542719]/25 bg-[#542719] px-4 py-2 text-xs font-semibold text-[#FFF8E8] hover:bg-[#3A1B11] disabled:opacity-60 dark:border-[#FFC928]/25 dark:bg-[#FFC928] dark:text-[#24100A]"
          >
            <KeyRound className="w-4 h-4" />
            {changingPin ? 'Menyimpan...' : 'Perbarui Password Manajemen Akun'}
          </button>
        </form>
      )}
    </div>
  );
};

export const ActivityLogsView: React.FC = () => {
  const [logs, setLogs] = useState<ActivityLogRecord[]>([]);

  useEffect(() => {
    apiFetch<{ logs: ActivityLogRecord[] }>('/api/activity-logs')
      .then((res) => setLogs(res.logs))
      .catch(() => {});
  }, []);

  return (
    <div className="space-y-5 min-w-0">
      <div>
        <h1 className="font-display text-2xl font-extrabold text-[#33231D] dark:text-[#FFF8E8]">
          Riwayat Aktivitas & Audit Log
        </h1>
        <p className="text-sm text-[#33231D]/75 dark:text-[#F8EFE4]/70">
          Catatan keamanan seluruh login, transaksi, mutasi poin, dan penukaran reward.
        </p>
      </div>
      <div className="overflow-hidden rounded-2xl border border-[#542719]/12 bg-white dark:border-[#FFC928]/15 dark:bg-[#231610]">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[680px] text-left text-xs">
            <thead className="border-b border-[#542719]/12 bg-[#FFF8E8]/60 font-semibold text-[#542719] dark:border-[#FFC928]/15 dark:bg-[#19100C] dark:text-[#FFE47A]">
              <tr>
                <th className="px-4 py-3">Waktu</th>
                <th className="px-4 py-3">Pengguna</th>
                <th className="px-4 py-3">Role</th>
                <th className="px-4 py-3">Aktivitas</th>
                <th className="px-4 py-3">Keterangan</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#542719]/10 dark:divide-[#FFC928]/10">
              {logs.map((l) => (
                <tr key={l.id} className="hover:bg-[#FFF8E8]/40 dark:hover:bg-[#2B1B13]">
                  <td className="px-4 py-3 font-mono-num text-[#33231D]/70 whitespace-nowrap dark:text-[#F8EFE4]/65">
                    {formatDateTimeID(l.createdAt)}
                  </td>
                  <td className="px-4 py-3 font-semibold text-[#33231D] dark:text-[#FFF8E8]">{l.userName}</td>
                  <td className="px-4 py-3 uppercase font-bold text-[#542719] dark:text-[#FFC928]">{l.userRole}</td>
                  <td className="px-4 py-3 font-semibold text-[#C62828] dark:text-[#FF8A80]">{l.activity}</td>
                  <td className="px-4 py-3 text-[#33231D] dark:text-[#F8EFE4]/85">{l.description}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};

export const SettingsManager: React.FC = () => {
  const [unlockToken, setUnlockToken] = useState<string | null>(null);
  const [usesEnvOverride, setUsesEnvOverride] = useState(false);
  const [gatePassword, setGatePassword] = useState('');
  const [verifyingGate, setVerifyingGate] = useState(false);
  const [gateError, setGateError] = useState<string | null>(null);

  const [settings, setSettings] = useState<BusinessSettings | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  // Change Settings Password form state
  const [newGatePassword, setNewGatePassword] = useState('');
  const [confirmGatePassword, setConfirmGatePassword] = useState('');
  const [changingPin, setChangingPin] = useState(false);

  // Demo seed helper state
  const [showDemoPanel, setShowDemoPanel] = useState(false);
  const [demoPasswordInput, setDemoPasswordInput] = useState('');
  const [seedingDemo, setSeedingDemo] = useState(false);
  const [createdDemoAccounts, setCreatedDemoAccounts] = useState<
    Array<{ role: string; name: string; phone: string; email: string | null; memberCode?: string; password: string }>
  >([]);

  // Google Apps Script database integration state
  const [appsConfig, setAppsConfig] = useState<AppsScriptConfig | null>(null);
  const [webAppUrl, setWebAppUrl] = useState('');
  const [secretTokenInput, setSecretTokenInput] = useState('');
  const [autoSync, setAutoSync] = useState(false);
  const [appsBusy, setAppsBusy] = useState<null | 'save' | 'test' | 'sync' | 'pull'>(null);
  const [appsNotice, setAppsNotice] = useState<string | null>(null);
  const [appsError, setAppsError] = useState<string | null>(null);
  const [remoteSummary, setRemoteSummary] = useState<{ spreadsheetName?: string; summary: Record<string, number> } | null>(null);
  const [activeCodeFile, setActiveCodeFile] = useState<'code.gs' | 'setup.gs'>('code.gs');
  const [copiedFile, setCopiedFile] = useState<null | 'code.gs' | 'setup.gs'>(null);

  const loadSettingsAndAppsScript = useCallback(async (token: string) => {
    try {
      const [settingsRes, appsRes] = await Promise.all([
        apiFetch<{ settings: BusinessSettings }>('/api/settings'),
        apiFetch<{ config: AppsScriptConfig }>('/api/integrations/apps-script', {
          headers: { 'X-Settings-Token': token },
        }),
      ]);
      setSettings(settingsRes.settings);
      setAppsConfig(appsRes.config);
      setWebAppUrl(appsRes.config.webAppUrl || '');
      setAutoSync(Boolean(appsRes.config.autoSync));
    } catch (err: any) {
      if (err?.status === 403) {
        setUnlockToken(null);
        setGateError(err.message);
      } else {
        setError(err.message);
      }
    }
  }, []);

  useEffect(() => {
    if (unlockToken) {
      loadSettingsAndAppsScript(unlockToken);
    }
  }, [unlockToken, loadSettingsAndAppsScript]);

  const handleVerifyGate = async (e: React.FormEvent) => {
    e.preventDefault();
    setGateError(null);
    if (!gatePassword.trim()) {
      setGateError('Masukkan password Pengaturan terlebih dahulu.');
      return;
    }
    setVerifyingGate(true);
    try {
      const res = await apiFetch<{ unlocked: boolean; unlockToken: string; usesEnvOverride?: boolean }>(
        '/api/settings/verify-password',
        {
          method: 'POST',
          body: JSON.stringify({ password: gatePassword.trim() }),
        },
      );
      setUnlockToken(res.unlockToken);
      setUsesEnvOverride(Boolean(res.usesEnvOverride));
      setGatePassword('');
    } catch (err: any) {
      setGateError(err.message || 'Password Pengaturan salah.');
    } finally {
      setVerifyingGate(false);
    }
  };

  const handleLockSettings = () => {
    setUnlockToken(null);
    setSettings(null);
    setAppsConfig(null);
    setNotice(null);
    setError(null);
    setAppsNotice(null);
    setAppsError(null);
    setGateError(null);
  };

  const handleLockedResponse = (err: any, setTargetErr: (msg: string) => void) => {
    if (err?.status === 403) {
      setUnlockToken(null);
      setGateError(err.message || 'Sesi kunci Pengaturan berakhir. Masukkan password kembali.');
      return;
    }
    setTargetErr(err?.message || 'Terjadi kesalahan.');
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!settings || !unlockToken) return;
    setError(null);
    setNotice(null);
    try {
      const res = await apiFetch<{ settings: BusinessSettings }>('/api/settings', {
        method: 'PUT',
        headers: { 'X-Settings-Token': unlockToken },
        body: JSON.stringify(settings),
      });
      setSettings(res.settings);
      setNotice('Pengaturan identitas usaha & kategori member berhasil disimpan.');
    } catch (err: any) {
      handleLockedResponse(err, (m) => setError(m));
    }
  };

  const handleChangeGatePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!unlockToken) return;
    setError(null);
    setNotice(null);
    if (newGatePassword.trim().length < 4) {
      setError('Password Pengaturan baru minimal 4 karakter.');
      return;
    }
    if (newGatePassword.trim() !== confirmGatePassword.trim()) {
      setError('Konfirmasi password Pengaturan tidak cocok.');
      return;
    }
    setChangingPin(true);
    try {
      await apiFetch('/api/settings/access-password', {
        method: 'PUT',
        headers: { 'X-Settings-Token': unlockToken },
        body: JSON.stringify({ newPassword: newGatePassword.trim() }),
      });
      setNewGatePassword('');
      setConfirmGatePassword('');
      setNotice('Password akses menu Pengaturan berhasil diperbarui.');
    } catch (err: any) {
      handleLockedResponse(err, (m) => setError(m));
    } finally {
      setChangingPin(false);
    }
  };

  const handleDownloadBackup = async () => {
    if (!unlockToken) return;
    setError(null);
    try {
      const headers = new Headers({
        'X-Requested-With': 'WekkersApp',
        'X-Settings-Token': unlockToken,
      });
      const token = getAuthToken();
      if (token) headers.set('Authorization', `Bearer ${token}`);
      const res = await fetch('/api/backup/export', { headers, credentials: 'same-origin' });
      if (!res.ok) {
        if (res.status === 403) {
          setUnlockToken(null);
          setGateError('Sesi kunci Pengaturan berakhir. Masukkan password kembali.');
          return;
        }
        throw new Error('Gagal mengunduh backup database.');
      }
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `wekkers-backup-${new Date().toISOString().slice(0, 10)}.json`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      URL.revokeObjectURL(url);
      setNotice('Backup JSON seluruh data Wekker’s berhasil diunduh.');
    } catch (err: any) {
      setError(err.message || 'Gagal mengunduh backup database.');
    }
  };

  const handleSeedDemo = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (!unlockToken) return;
    setError(null);
    setNotice(null);
    const trimmedDemoPw = demoPasswordInput.trim();
    if (trimmedDemoPw && (trimmedDemoPw.length < 6 || trimmedDemoPw.length > 64)) {
      setError('Password akun demo harus 6–64 karakter (atau kosongkan agar dibuat acak otomatis).');
      return;
    }
    setSeedingDemo(true);
    try {
      const res = await apiFetch<{
        membersCreated?: number;
        transactionsCreated?: number;
        createdAccounts?: Array<{
          role: string;
          name: string;
          phone: string;
          email: string | null;
          memberCode?: string;
          password: string;
        }>;
      }>('/api/admin/seed-demo', {
        method: 'POST',
        headers: { 'X-Settings-Token': unlockToken },
        body: JSON.stringify({ demoPassword: trimmedDemoPw || undefined }),
      });
      setCreatedDemoAccounts(Array.isArray(res.createdAccounts) ? res.createdAccounts : []);
      setShowDemoPanel(false);
      setDemoPasswordInput('');
      setNotice(
        `Data demo berhasil dimuat (${res.membersCreated ?? 8} member dan ${res.transactionsCreated ?? 20} transaksi simulasi).`,
      );
    } catch (err: any) {
      handleLockedResponse(err, (m) => setError(m || 'Data demo sudah tersedia atau gagal dimuat.'));
    } finally {
      setSeedingDemo(false);
    }
  };

  const handleSaveAppsScript = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!unlockToken) return;
    setAppsError(null);
    setAppsNotice(null);
    setAppsBusy('save');
    try {
      const res = await apiFetch<{ config: AppsScriptConfig }>('/api/integrations/apps-script', {
        method: 'PUT',
        headers: { 'X-Settings-Token': unlockToken },
        body: JSON.stringify({
          webAppUrl,
          secretToken: secretTokenInput.trim() || undefined,
          autoSync,
        }),
      });
      setAppsConfig(res.config);
      setWebAppUrl(res.config.webAppUrl);
      setAutoSync(res.config.autoSync);
      setSecretTokenInput('');
      setAppsNotice('Konfigurasi Google Apps Script berhasil disimpan dengan aman di server.');
    } catch (err: any) {
      handleLockedResponse(err, (m) => setAppsError(m));
    } finally {
      setAppsBusy(null);
    }
  };

  const handleTestAppsScript = async () => {
    if (!unlockToken) return;
    setAppsError(null);
    setAppsNotice(null);
    setAppsBusy('test');
    try {
      const res = await apiFetch<AppsScriptTestResponse>('/api/integrations/apps-script/test', {
        method: 'POST',
        headers: { 'X-Settings-Token': unlockToken },
      });
      setAppsNotice(
        `${res.message || 'Koneksi berhasil!'} Spreadsheet: "${res.spreadsheetName || '-'}" (${res.sheetsCount ?? 0} tab).`,
      );
    } catch (err: any) {
      handleLockedResponse(err, (m) => setAppsError(m));
    } finally {
      setAppsBusy(null);
    }
  };

  const handleSyncAppsScript = async () => {
    if (!unlockToken) return;
    setAppsError(null);
    setAppsNotice(null);
    setAppsBusy('sync');
    try {
      const res = await apiFetch<AppsScriptSyncResponse & { config?: AppsScriptConfig }>(
        '/api/integrations/apps-script/sync',
        {
          method: 'POST',
          headers: { 'X-Settings-Token': unlockToken },
        },
      );
      if (res.config) setAppsConfig(res.config);
      const totalSynced = Object.values(res.counts || {}).reduce((acc, n) => acc + Number(n || 0), 0);
      setAppsNotice(`${res.message || 'Sinkronisasi berhasil.'} Total ${totalSynced} baris data dikirim ke Google Sheets.`);
    } catch (err: any) {
      handleLockedResponse(err, (m) => setAppsError(m));
    } finally {
      setAppsBusy(null);
    }
  };

  const handlePullAppsScript = async () => {
    if (!unlockToken) return;
    setAppsError(null);
    setAppsNotice(null);
    setAppsBusy('pull');
    try {
      const res = await apiFetch<AppsScriptPullResponse>('/api/integrations/apps-script/pull', {
        method: 'POST',
        headers: { 'X-Settings-Token': unlockToken },
      });
      setRemoteSummary({ spreadsheetName: res.spreadsheetName, summary: res.summary });
      setAppsNotice(res.message || 'Ringkasan data Google Sheets berhasil dimuat.');
    } catch (err: any) {
      handleLockedResponse(err, (m) => setAppsError(m));
    } finally {
      setAppsBusy(null);
    }
  };

  const handleCopyCode = async (fileName: 'code.gs' | 'setup.gs') => {
    const content = fileName === 'code.gs' ? APPS_SCRIPT_CODE_GS : APPS_SCRIPT_SETUP_GS;
    try {
      await navigator.clipboard.writeText(content);
      setCopiedFile(fileName);
      setTimeout(() => setCopiedFile(null), 2200);
    } catch {
      setAppsError('Browser menolak akses clipboard otomatis. Silakan blok teks kode secara manual.');
    }
  };

  const handleDownloadCodeFile = (fileName: 'code.gs' | 'setup.gs') => {
    const content = fileName === 'code.gs' ? APPS_SCRIPT_CODE_GS : APPS_SCRIPT_SETUP_GS;
    const blob = new Blob([content], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = fileName;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  const displayedCode = activeCodeFile === 'code.gs' ? APPS_SCRIPT_CODE_GS : APPS_SCRIPT_SETUP_GS;

  if (!unlockToken) {
    return (
      <motion.div
        initial={{ opacity: 0, x: 24 }}
        animate={{ opacity: 1, x: 0 }}
        transition={{ duration: 0.4, ease: [0.16, 1, 0.3, 1] }}
        className="mx-auto max-w-lg py-6 sm:py-10"
      >
        <div
          data-testid="settings-password-gate"
          className="overflow-hidden rounded-2xl border border-[#542719]/15 bg-white shadow-lg dark:border-[#FFC928]/20 dark:bg-[#231610]"
        >
          <div className="bg-gradient-to-r from-[#24100A] via-[#3A1B11] to-[#542719] px-6 py-5 text-[#FFF8E8] border-b-2 border-[#FFC928]">
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#FFC928]/20 text-[#FFC928]">
                <Lock className="w-5 h-5" />
              </div>
              <div>
                <h1 className="font-display text-lg font-extrabold text-[#FFE47A]">
                  Verifikasi Password Pengaturan
                </h1>
                <p className="text-xs text-[#F5E6D3]/80">
                  Menu Pengaturan, Backup JSON &amp; Integrasi Apps Script dilindungi password keamanan.
                </p>
              </div>
            </div>
          </div>

          <form onSubmit={handleVerifyGate} className="space-y-4 p-6">
            {gateError && (
              <div
                role="alert"
                className="rounded-xl border border-[#C62828]/30 bg-[#C62828]/10 px-4 py-3 text-sm font-medium text-[#8E1B1B] dark:border-red-500/30 dark:bg-red-950/50 dark:text-red-300"
              >
                {gateError}
              </div>
            )}

            <div>
              <label htmlFor="settings-gate-password" className="block text-xs font-semibold text-[#542719] dark:text-[#FFE47A]">
                Masukkan Password Pengaturan
              </label>
              <input
                id="settings-gate-password"
                type="password"
                autoComplete="off"
                autoFocus
                required
                value={gatePassword}
                onChange={(e) => setGatePassword(e.target.value)}
                placeholder="Masukkan password akses..."
                className={`${INPUT_CLASS} font-mono`}
              />
            </div>

            <button
              type="submit"
              disabled={verifyingGate}
              className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-[#C62828] py-2.5 text-sm font-semibold text-white hover:bg-[#8E1B1B] disabled:opacity-60"
            >
              <Unlock className="w-4 h-4" />
              {verifyingGate ? 'Memverifikasi...' : 'Buka Pengaturan'}
            </button>
          </form>
        </div>
      </motion.div>
    );
  }

  return (
    <div className="space-y-6 min-w-0">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-extrabold text-[#33231D] dark:text-[#FFF8E8]">
            Pengaturan Aplikasi & Database
          </h1>
          <p className="text-sm text-[#33231D]/75 dark:text-[#F8EFE4]/70">
            Atur identitas usaha Wekker’s, ambang kategori member, backup JSON, dan integrasi database Google Apps Script.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={handleLockSettings}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#542719]/25 bg-[#24100A] px-3.5 py-2 text-xs font-semibold text-[#FFE47A] hover:bg-[#3A1B11]"
          >
            <Lock className="w-3.5 h-3.5" />
            Kunci Pengaturan
          </button>
          <button
            type="button"
            onClick={() => setShowDemoPanel((v) => !v)}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#542719]/20 bg-white px-4 py-2 text-xs font-semibold text-[#542719] hover:bg-[#FFF8E8] dark:border-[#FFC928]/25 dark:bg-[#231610] dark:text-[#FFE47A] dark:hover:bg-[#311E16]"
          >
            Muat Data Demo
          </button>
          <button
            type="button"
            onClick={handleDownloadBackup}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#542719]/20 bg-white px-4 py-2 text-xs font-semibold text-[#542719] hover:bg-[#FFF8E8] dark:border-[#FFC928]/25 dark:bg-[#231610] dark:text-[#FFE47A] dark:hover:bg-[#311E16]"
          >
            <Download className="w-4 h-4" />
            Unduh Backup JSON
          </button>
        </div>
      </div>

      {showDemoPanel && (
        <form
          onSubmit={handleSeedDemo}
          className="rounded-2xl border border-[#FFC928]/45 bg-[#FFF8E8] p-4 sm:p-5 space-y-3 dark:border-[#FFC928]/25 dark:bg-[#2A1B14]"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <p className="text-sm font-bold text-[#542719] dark:text-[#FFE47A]">
                Muat 8 Akun Member Demo &amp; Staf Simulasi
              </p>
              <p className="text-xs text-[#33231D]/75 dark:text-[#F8EFE4]/75">
                Tentukan password untuk akun demo yang akan dibuat (min. 6 karakter), atau kosongkan untuk dibuat otomatis oleh server.
              </p>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <input
              type="text"
              value={demoPasswordInput}
              onChange={(e) => setDemoPasswordInput(e.target.value)}
              placeholder="Contoh password akun demo (min. 6 karakter)"
              className="flex-1 min-w-[220px] rounded-lg border border-[#542719]/20 bg-white px-3 py-2 text-sm text-[#33231D] focus:border-[#C62828] focus:outline-none dark:border-[#FFC928]/25 dark:bg-[#1B100C] dark:text-[#F8EFE4]"
            />
            <button
              type="submit"
              disabled={seedingDemo}
              className="rounded-lg bg-[#C62828] px-4 py-2 text-xs font-semibold text-white hover:bg-[#8E1B1B] disabled:opacity-60"
            >
              {seedingDemo ? 'Memuat...' : 'Buat Data Demo Sekarang'}
            </button>
            <button
              type="button"
              onClick={() => setShowDemoPanel(false)}
              className="rounded-lg border border-[#542719]/20 px-3 py-2 text-xs font-semibold text-[#542719] dark:border-[#FFC928]/20 dark:text-[#F8EFE4]"
            >
              Batal
            </button>
          </div>
        </form>
      )}

      {notice && (
        <div
          role="status"
          className="rounded-xl border border-[#218838]/30 bg-[#218838]/10 px-4 py-3 text-sm text-[#218838] dark:border-emerald-500/30 dark:bg-emerald-950/50 dark:text-emerald-300"
        >
          {notice}
        </div>
      )}
      {error && (
        <div
          role="alert"
          className="rounded-xl border border-[#C62828]/30 bg-[#C62828]/10 px-4 py-3 text-sm text-[#8E1B1B] dark:border-red-500/30 dark:bg-red-950/50 dark:text-red-300"
        >
          {error}
        </div>
      )}

      {createdDemoAccounts.length > 0 && (
        <div className="rounded-2xl border border-[#218838]/30 bg-white p-5 space-y-3 dark:border-emerald-500/30 dark:bg-[#231610]">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="font-display text-base font-bold text-[#33231D] dark:text-[#FFF8E8]">
                Daftar ID &amp; Password Akun Demo yang Baru Dibuat
              </h2>
              <p className="text-xs text-[#33231D]/70 dark:text-[#F8EFE4]/70">
                Catat detail login di bawah ini (ditampilkan sekali saja setelah muat data demo).
              </p>
            </div>
            <button
              type="button"
              onClick={() => setCreatedDemoAccounts([])}
              className="text-xs font-semibold text-[#542719]/70 hover:text-[#C62828] dark:text-[#FFE47A]/70"
            >
              Tutup
            </button>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-[#542719]/12 text-[#542719]/75 dark:border-[#FFC928]/15 dark:text-[#FFE47A]/80">
                  <th className="py-2 pr-3 font-semibold">Peran</th>
                  <th className="py-2 pr-3 font-semibold">Nama</th>
                  <th className="py-2 pr-3 font-semibold">ID Login (WhatsApp / Email)</th>
                  <th className="py-2 font-semibold">Password</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#542719]/10 dark:divide-[#FFC928]/10">
                {createdDemoAccounts.map((acc) => (
                  <tr key={`${acc.role}-${acc.phone}`}>
                    <td className="py-2 pr-3 font-semibold uppercase text-[#C62828] dark:text-[#FFC928]">
                      {acc.role === 'customer' ? 'Member' : acc.role}
                    </td>
                    <td className="py-2 pr-3 text-[#33231D] dark:text-[#F8EFE4]">
                      {acc.name} {acc.memberCode ? `(${acc.memberCode})` : ''}
                    </td>
                    <td className="py-2 pr-3 font-mono text-[#33231D] dark:text-[#F8EFE4]">
                      {acc.phone}
                      {acc.email ? ` / ${acc.email}` : ''}
                    </td>
                    <td className="py-2 font-mono font-semibold text-[#218838] dark:text-emerald-300">
                      {acc.password}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {settings && (
        <form
          onSubmit={handleSave}
          className="rounded-2xl border border-[#542719]/12 bg-white p-5 sm:p-6 space-y-5 dark:border-[#FFC928]/15 dark:bg-[#231610]"
        >
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="s-bname" className="block text-xs font-semibold text-[#542719] dark:text-[#FFE47A]">
                Nama Usaha
              </label>
              <input
                id="s-bname"
                type="text"
                value={settings.businessName}
                onChange={(e) => setSettings({ ...settings, businessName: e.target.value })}
                className={INPUT_CLASS}
              />
            </div>
            <div>
              <label htmlFor="s-brand" className="block text-xs font-semibold text-[#542719] dark:text-[#FFE47A]">
                Nama Brand
              </label>
              <input
                id="s-brand"
                type="text"
                value={settings.brandName}
                onChange={(e) => setSettings({ ...settings, brandName: e.target.value })}
                className={INPUT_CLASS}
              />
            </div>
            <div className="sm:col-span-2">
              <label htmlFor="s-tag" className="block text-xs font-semibold text-[#542719] dark:text-[#FFE47A]">
                Tagline
              </label>
              <input
                id="s-tag"
                type="text"
                value={settings.tagline}
                onChange={(e) => setSettings({ ...settings, tagline: e.target.value })}
                className={INPUT_CLASS}
              />
            </div>
            <div>
              <label htmlFor="s-addr" className="block text-xs font-semibold text-[#542719] dark:text-[#FFE47A]">
                Alamat Outlet
              </label>
              <input
                id="s-addr"
                type="text"
                value={settings.address}
                onChange={(e) => setSettings({ ...settings, address: e.target.value })}
                className={INPUT_CLASS}
              />
            </div>
            <div>
              <label htmlFor="s-wa" className="block text-xs font-semibold text-[#542719] dark:text-[#FFE47A]">
                Nomor WhatsApp Outlet
              </label>
              <input
                id="s-wa"
                type="text"
                value={settings.whatsapp}
                onChange={(e) => setSettings({ ...settings, whatsapp: e.target.value })}
                className={INPUT_CLASS}
              />
            </div>
            <div>
              <label htmlFor="s-hours" className="block text-xs font-semibold text-[#542719] dark:text-[#FFE47A]">
                Jam Operasional
              </label>
              <input
                id="s-hours"
                type="text"
                value={settings.openHours}
                onChange={(e) => setSettings({ ...settings, openHours: e.target.value })}
                className={INPUT_CLASS}
              />
            </div>
            <div>
              <label htmlFor="s-ig" className="block text-xs font-semibold text-[#542719] dark:text-[#FFE47A]">
                Instagram
              </label>
              <input
                id="s-ig"
                type="text"
                value={settings.instagram}
                onChange={(e) => setSettings({ ...settings, instagram: e.target.value })}
                className={INPUT_CLASS}
              />
            </div>
          </div>

          <div className="border-t border-[#542719]/10 pt-4 dark:border-[#FFC928]/15">
            <h2 className="font-display text-sm font-bold text-[#33231D] dark:text-[#FFF8E8]">
              Kriteria Klasifikasi Member
            </h2>
            <div className="mt-3 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <div>
                <label htmlFor="s-newd" className="block text-xs font-semibold text-[#542719] dark:text-[#FFE47A]">
                  Batas Member Baru (Hari)
                </label>
                <input
                  id="s-newd"
                  type="number"
                  min={1}
                  value={settings.newMemberDays}
                  onChange={(e) => setSettings({ ...settings, newMemberDays: Number(e.target.value) || 30 })}
                  className={`${INPUT_CLASS} font-mono-num`}
                />
              </div>
              <div>
                <label htmlFor="s-actd" className="block text-xs font-semibold text-[#542719] dark:text-[#FFE47A]">
                  Batas Aktif (Hari)
                </label>
                <input
                  id="s-actd"
                  type="number"
                  min={1}
                  value={settings.activeDays}
                  onChange={(e) => setSettings({ ...settings, activeDays: Number(e.target.value) || 60 })}
                  className={`${INPUT_CLASS} font-mono-num`}
                />
              </div>
              <div>
                <label htmlFor="s-loytx" className="block text-xs font-semibold text-[#542719] dark:text-[#FFE47A]">
                  Min. Transaksi Loyal
                </label>
                <input
                  id="s-loytx"
                  type="number"
                  min={1}
                  value={settings.loyalMinTransactions}
                  onChange={(e) => setSettings({ ...settings, loyalMinTransactions: Number(e.target.value) || 5 })}
                  className={`${INPUT_CLASS} font-mono-num`}
                />
              </div>
              <div>
                <label htmlFor="s-loysp" className="block text-xs font-semibold text-[#542719] dark:text-[#FFE47A]">
                  Min. Belanja Loyal (Rp)
                </label>
                <input
                  id="s-loysp"
                  type="number"
                  min={0}
                  value={settings.loyalMinSpend}
                  onChange={(e) => setSettings({ ...settings, loyalMinSpend: Number(e.target.value) || 250000 })}
                  className={`${INPUT_CLASS} font-mono-num`}
                />
              </div>
            </div>
          </div>

          <button
            type="submit"
            className="inline-flex items-center gap-2 rounded-lg bg-[#C62828] px-5 py-2.5 text-xs font-semibold text-white hover:bg-[#8E1B1B]"
          >
            <Save className="w-4 h-4" />
            Simpan Pengaturan Sistem
          </button>
        </form>
      )}

      {/* Password Pengaturan Security Section */}
      {!usesEnvOverride && (
        <form
          onSubmit={handleChangeGatePassword}
          className="rounded-2xl border border-[#542719]/12 bg-white p-5 sm:p-6 space-y-4 dark:border-[#FFC928]/15 dark:bg-[#231610]"
        >
          <div className="flex items-center gap-2">
            <KeyRound className="w-4 h-4 text-[#C62828] dark:text-[#FFC928]" />
            <h2 className="font-display text-sm font-bold text-[#33231D] dark:text-[#FFF8E8]">
              Keamanan Akses Menu Pengaturan
            </h2>
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="s-newpin" className="block text-xs font-semibold text-[#542719] dark:text-[#FFE47A]">
                Password Pengaturan Baru (min. 4 karakter)
              </label>
              <input
                id="s-newpin"
                type="password"
                minLength={4}
                value={newGatePassword}
                onChange={(e) => setNewGatePassword(e.target.value)}
                placeholder="Kosongkan jika tidak ingin diubah"
                className={`${INPUT_CLASS} font-mono`}
              />
            </div>
            <div>
              <label htmlFor="s-confpin" className="block text-xs font-semibold text-[#542719] dark:text-[#FFE47A]">
                Konfirmasi Password Pengaturan Baru
              </label>
              <input
                id="s-confpin"
                type="password"
                minLength={4}
                value={confirmGatePassword}
                onChange={(e) => setConfirmGatePassword(e.target.value)}
                placeholder="Ulangi password baru"
                className={`${INPUT_CLASS} font-mono`}
              />
            </div>
          </div>
          <button
            type="submit"
            disabled={changingPin || !newGatePassword.trim()}
            className="inline-flex items-center gap-2 rounded-lg bg-[#542719] px-4 py-2 text-xs font-semibold text-[#FFF8E8] hover:bg-[#3c1b11] disabled:opacity-50 dark:bg-[#FFC928] dark:text-[#24100A]"
          >
            <KeyRound className="w-3.5 h-3.5" />
            {changingPin ? 'Menyimpan...' : 'Perbarui Password Pengaturan'}
          </button>
        </form>
      )}

      {/* GOOGLE APPS SCRIPT DATABASE INTEGRATION (2 SEPARATE FILES: code.gs & setup.gs) */}
      <section
        aria-labelledby="apps-script-heading"
        className="rounded-2xl border border-[#542719]/12 bg-white p-5 sm:p-6 space-y-5 dark:border-[#FFC928]/20 dark:bg-[#231610]"
      >
        <div className="flex flex-wrap items-start justify-between gap-4 border-b border-[#542719]/10 pb-4 dark:border-[#FFC928]/15">
          <div className="flex items-start gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#FFC928]/20 text-[#542719] dark:bg-[#FFC928]/15 dark:text-[#FFC928]">
              <Database className="w-5 h-5" />
            </div>
            <div>
              <h2 id="apps-script-heading" className="font-display text-lg font-extrabold text-[#33231D] dark:text-[#FFF8E8]">
                Integrasi Server Database Google Apps Script
              </h2>
              <p className="text-xs text-[#33231D]/75 dark:text-[#F8EFE4]/70 mt-0.5">
                Hubungkan aplikasi ke Google Sheets melalui Web App Apps Script dengan dua file terpisah (
                <code className="font-mono font-semibold text-[#C62828] dark:text-[#FFE47A]">code.gs</code> &{' '}
                <code className="font-mono font-semibold text-[#C62828] dark:text-[#FFE47A]">setup.gs</code>). Ideal
                untuk persistensi data cloud saat deploy di Vercel.
              </p>
            </div>
          </div>
          {appsConfig?.lastSyncAt && (
            <div className="text-right text-xs">
              <p className="font-semibold text-[#218838] dark:text-emerald-400">
                Sinkron Terakhir: {formatDateTimeID(appsConfig.lastSyncAt)}
              </p>
              {appsConfig.lastSyncStatus && (
                <p className="text-[11px] text-[#33231D]/70 dark:text-[#F8EFE4]/65">{appsConfig.lastSyncStatus}</p>
              )}
            </div>
          )}
        </div>

        {appsNotice && (
          <div
            role="status"
            className="rounded-xl border border-[#218838]/30 bg-[#218838]/10 px-4 py-3 text-sm text-[#218838] dark:border-emerald-500/30 dark:bg-emerald-950/50 dark:text-emerald-300"
          >
            {appsNotice}
          </div>
        )}
        {appsError && (
          <div
            role="alert"
            className="rounded-xl border border-[#C62828]/30 bg-[#C62828]/10 px-4 py-3 text-sm text-[#8E1B1B] dark:border-red-500/30 dark:bg-red-950/50 dark:text-red-300"
          >
            {appsError}
          </div>
        )}

        <form onSubmit={handleSaveAppsScript} className="space-y-4">
          <div className="grid gap-4 lg:grid-cols-2">
            <div>
              <label htmlFor="as-url" className="block text-xs font-semibold text-[#542719] dark:text-[#FFE47A]">
                URL Web App Google Apps Script
              </label>
              <input
                id="as-url"
                type="url"
                placeholder="https://script.google.com/macros/s/AKfycb.../exec"
                value={webAppUrl}
                onChange={(e) => setWebAppUrl(e.target.value)}
                className={`${INPUT_CLASS} font-mono text-xs`}
              />
              <p className="mt-1 text-[11px] text-[#33231D]/65 dark:text-[#F8EFE4]/60">
                Wajib HTTPS dari domain resmi Google (<code className="font-mono">script.google.com</code>).
              </p>
            </div>
            <div>
              <div className="flex items-center justify-between gap-2">
                <label htmlFor="as-secret" className="block text-xs font-semibold text-[#542719] dark:text-[#FFE47A]">
                  Secret Token Sync (WEKKERS_API_SECRET)
                </label>
                {appsConfig?.hasSecret && (
                  <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#218838] dark:text-emerald-400">
                    <ShieldCheck className="w-3.5 h-3.5" />
                    Tersimpan di server
                  </span>
                )}
              </div>
              <input
                id="as-secret"
                type="password"
                autoComplete="new-password"
                placeholder={
                  appsConfig?.hasSecret
                    ? 'Biarkan kosong untuk tetap memakai token tersimpan'
                    : 'Tempel token dari hasil setupWekkersDatabase()'
                }
                value={secretTokenInput}
                onChange={(e) => setSecretTokenInput(e.target.value)}
                className={`${INPUT_CLASS} font-mono text-xs`}
              />
              <p className="mt-1 text-[11px] text-[#33231D]/65 dark:text-[#F8EFE4]/60">
                Disimpan privat di server dan tidak dikirim kembali ke browser.
              </p>
            </div>
          </div>

          <label className="flex items-center gap-2.5 text-xs font-medium text-[#33231D] dark:text-[#F8EFE4] cursor-pointer">
            <input
              type="checkbox"
              checked={autoSync}
              onChange={(e) => setAutoSync(e.target.checked)}
              className="h-4 w-4 accent-[#C62828]"
            />
            Sinkronkan otomatis ke Google Sheets setiap ada transaksi, registrasi member, atau penukaran reward baru
          </label>

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="submit"
              disabled={appsBusy !== null}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#542719] px-4 py-2 text-xs font-semibold text-[#FFF8E8] hover:bg-[#3e1c11] disabled:opacity-60 dark:bg-[#FFC928] dark:text-[#33231D] dark:hover:bg-[#FFD83D]"
            >
              <Save className="w-4 h-4" />
              {appsBusy === 'save' ? 'Menyimpan...' : 'Simpan Konfigurasi'}
            </button>
            <button
              type="button"
              onClick={handleTestAppsScript}
              disabled={appsBusy !== null || !appsConfig?.webAppUrl}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#542719]/20 bg-white px-4 py-2 text-xs font-semibold text-[#542719] hover:bg-[#FFF8E8] disabled:opacity-50 dark:border-[#FFC928]/25 dark:bg-[#19100C] dark:text-[#FFE47A] dark:hover:bg-[#311E16]"
            >
              <Wifi className="w-4 h-4" />
              {appsBusy === 'test' ? 'Menguji...' : 'Test Koneksi'}
            </button>
            <button
              type="button"
              onClick={handleSyncAppsScript}
              disabled={appsBusy !== null || !appsConfig?.webAppUrl || !appsConfig?.hasSecret}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#218838] px-4 py-2 text-xs font-semibold text-white hover:bg-[#19692c] disabled:opacity-50"
            >
              <CloudUpload className="w-4 h-4" />
              {appsBusy === 'sync' ? 'Menyinkronkan...' : 'Sinkronkan Semua Data'}
            </button>
            <button
              type="button"
              onClick={handlePullAppsScript}
              disabled={appsBusy !== null || !appsConfig?.webAppUrl || !appsConfig?.hasSecret}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#542719]/20 bg-white px-4 py-2 text-xs font-semibold text-[#542719] hover:bg-[#FFF8E8] disabled:opacity-50 dark:border-[#FFC928]/25 dark:bg-[#19100C] dark:text-[#FFE47A] dark:hover:bg-[#311E16]"
            >
              <RefreshCw className="w-4 h-4" />
              {appsBusy === 'pull' ? 'Memeriksa...' : 'Cek Isi Google Sheets'}
            </button>
          </div>
        </form>

        {remoteSummary && (
          <div className="rounded-xl border border-[#218838]/25 bg-[#FFF8E8]/60 p-4 dark:border-emerald-500/25 dark:bg-[#19100C]">
            <p className="text-xs font-bold text-[#33231D] dark:text-[#FFE47A]">
              Ringkasan Baris di Google Sheets ({remoteSummary.spreadsheetName || 'Spreadsheet'}):
            </p>
            <div className="mt-2 grid grid-cols-2 gap-2 sm:grid-cols-4 lg:grid-cols-6">
              {Object.entries(remoteSummary.summary).map(([sheet, count]) => (
                <div
                  key={sheet}
                  className="rounded-lg border border-[#542719]/10 bg-white px-3 py-2 text-xs dark:border-[#FFC928]/15 dark:bg-[#231610]"
                >
                  <p className="font-mono text-[11px] text-[#542719]/75 dark:text-[#F8EFE4]/65">{sheet}</p>
                  <p className="font-mono-num text-sm font-bold text-[#33231D] dark:text-[#FFC928]">{count} baris</p>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Dual Apps Script File Viewer: code.gs & setup.gs */}
        <div className="rounded-2xl border border-[#542719]/15 bg-[#FFF8E8]/55 p-4 sm:p-5 space-y-4 dark:border-[#FFC928]/20 dark:bg-[#19100C]">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2" role="tablist" aria-label="File Script Google Apps Script">
              <button
                type="button"
                role="tab"
                aria-selected={activeCodeFile === 'code.gs'}
                onClick={() => setActiveCodeFile('code.gs')}
                className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-bold transition-colors ${
                  activeCodeFile === 'code.gs'
                    ? 'bg-[#C62828] text-white shadow-sm'
                    : 'bg-white text-[#542719] border border-[#542719]/15 hover:bg-[#FFF8E8] dark:bg-[#231610] dark:text-[#F8EFE4] dark:border-[#FFC928]/20'
                }`}
              >
                <FileCode2 className="w-4 h-4" />
                code.gs (API & Sync Handler)
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={activeCodeFile === 'setup.gs'}
                onClick={() => setActiveCodeFile('setup.gs')}
                className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-bold transition-colors ${
                  activeCodeFile === 'setup.gs'
                    ? 'bg-[#C62828] text-white shadow-sm'
                    : 'bg-white text-[#542719] border border-[#542719]/15 hover:bg-[#FFF8E8] dark:bg-[#231610] dark:text-[#F8EFE4] dark:border-[#FFC928]/20'
                }`}
              >
                <FileCode2 className="w-4 h-4" />
                setup.gs (Setup Tabel & Menu)
              </button>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => handleCopyCode(activeCodeFile)}
                className="inline-flex items-center gap-1.5 rounded-lg border border-[#542719]/20 bg-white px-3 py-1.5 text-xs font-semibold text-[#542719] hover:bg-[#FFF8E8] dark:border-[#FFC928]/25 dark:bg-[#231610] dark:text-[#FFE47A] dark:hover:bg-[#311E16]"
              >
                {copiedFile === activeCodeFile ? (
                  <>
                    <Check className="w-3.5 h-3.5 text-[#218838] dark:text-emerald-400" />
                    Tersalin ({activeCodeFile})
                  </>
                ) : (
                  <>
                    <Copy className="w-3.5 h-3.5" />
                    Salin {activeCodeFile}
                  </>
                )}
              </button>
              <button
                type="button"
                onClick={() => handleDownloadCodeFile('code.gs')}
                className="inline-flex items-center gap-1.5 rounded-lg border border-[#542719]/20 bg-white px-3 py-1.5 text-xs font-semibold text-[#542719] hover:bg-[#FFF8E8] dark:border-[#FFC928]/25 dark:bg-[#231610] dark:text-[#F8EFE4] dark:hover:bg-[#311E16]"
              >
                <Download className="w-3.5 h-3.5" />
                Unduh code.gs
              </button>
              <button
                type="button"
                onClick={() => handleDownloadCodeFile('setup.gs')}
                className="inline-flex items-center gap-1.5 rounded-lg border border-[#542719]/20 bg-white px-3 py-1.5 text-xs font-semibold text-[#542719] hover:bg-[#FFF8E8] dark:border-[#FFC928]/25 dark:bg-[#231610] dark:text-[#F8EFE4] dark:hover:bg-[#311E16]"
              >
                <Download className="w-3.5 h-3.5" />
                Unduh setup.gs
              </button>
            </div>
          </div>

          <pre
            data-testid="apps-script-code-viewer"
            className="max-h-80 overflow-auto rounded-xl border border-[#542719]/20 bg-[#180E0A] p-4 font-mono text-[11px] leading-relaxed text-[#FFF8E8]"
          >
            <code>{displayedCode}</code>
          </pre>

          <div className="grid gap-3 text-xs text-[#33231D]/80 dark:text-[#F8EFE4]/75 sm:grid-cols-2 lg:grid-cols-4">
            <div className="rounded-xl bg-white p-3 border border-[#542719]/10 dark:bg-[#231610] dark:border-[#FFC928]/15">
              <p className="font-bold text-[#542719] dark:text-[#FFC928]">1. Buat Google Sheets</p>
              <p className="mt-1">Buka Google Sheets baru lalu pilih menu Extensions &gt; Apps Script.</p>
            </div>
            <div className="rounded-xl bg-white p-3 border border-[#542719]/10 dark:bg-[#231610] dark:border-[#FFC928]/15">
              <p className="font-bold text-[#542719] dark:text-[#FFC928]">2. Tempel 2 File Script</p>
              <p className="mt-1">
                Tempel kode ke file <strong>code.gs</strong> dan buat file baru bernama <strong>setup.gs</strong>.
              </p>
            </div>
            <div className="rounded-xl bg-white p-3 border border-[#542719]/10 dark:bg-[#231610] dark:border-[#FFC928]/15">
              <p className="font-bold text-[#542719] dark:text-[#FFC928]">3. Jalankan Setup</p>
              <p className="mt-1">
                Pilih fungsi <code className="font-mono">setupWekkersDatabase</code> di <strong>setup.gs</strong> lalu
                klik Run &amp; salin Token-nya.
              </p>
            </div>
            <div className="rounded-xl bg-white p-3 border border-[#542719]/10 dark:bg-[#231610] dark:border-[#FFC928]/15">
              <p className="font-bold text-[#542719] dark:text-[#FFC928]">4. Deploy Web App</p>
              <p className="mt-1">
                Deploy &gt; New deployment &gt; Web app (Execute as: Me, Access: Anyone), lalu tempel URL &amp; Token di
                atas.
              </p>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
};

