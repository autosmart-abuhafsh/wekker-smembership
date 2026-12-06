import React, { useCallback, useEffect, useState } from 'react';
import {
  Award,
  CreditCard,
  Gift,
  HelpCircle,
  Home,
  LogOut,
  MapPin,
  Megaphone,
  MessageCircle,
  Phone,
  Printer,
  Receipt,
  User,
  X,
} from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { apiFetch, resolveAssetUrl, toWhatsAppUrl } from '../utils/api.ts';
import { formatDateID, formatDateTimeID, formatRupiah } from '../shared/loyalty.ts';
import type { PointSettingsRule } from '../shared/loyalty.ts';
import type {
  AuthUser,
  BusinessSettings,
  MemberRecord,
  PointHistoryRecord,
  PromotionRecord,
  RedemptionRecord,
  RewardRecord,
  TransactionRecord,
} from '../types.ts';
import { DigitalMemberCard } from './DigitalMemberCard.tsx';
import { PWAInstallButton } from './PWAInstallButton.tsx';
import { ThemeToggle } from './ThemeToggle.tsx';

type CustomerTab = 'beranda' | 'kartu' | 'poin' | 'transaksi' | 'reward' | 'promo' | 'profil' | 'bantuan';

interface CustomerDashboardPayload {
  member: MemberRecord;
  transactions: TransactionRecord[];
  pointHistory: PointHistoryRecord[];
  rewards: RewardRecord[];
  redemptions: RedemptionRecord[];
  promotions: PromotionRecord[];
  pointSettings: PointSettingsRule;
  settings: BusinessSettings;
}

interface CustomerPortalProps {
  user: AuthUser;
  onLogout: () => void;
}

export const CustomerPortal: React.FC<CustomerPortalProps> = ({ onLogout }) => {
  const [tab, setTab] = useState<CustomerTab>('beranda');
  const [data, setData] = useState<CustomerDashboardPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [selectedTx, setSelectedTx] = useState<TransactionRecord | null>(null);
  const [redeemingId, setRedeemingId] = useState<number | null>(null);

  const [profileForm, setProfileForm] = useState({
    fullName: '',
    email: '',
    gender: '',
    birthDate: '',
    address: '',
  });
  const [savingProfile, setSavingProfile] = useState(false);

  const loadDashboard = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await apiFetch<CustomerDashboardPayload>('/api/customer/dashboard');
      setData(res);
      setProfileForm({
        fullName: res.member.fullName || '',
        email: res.member.email || '',
        gender: res.member.gender || '',
        birthDate: res.member.birthDate || '',
        address: res.member.address || '',
      });
    } catch (err: any) {
      setError(err.message || 'Gagal memuat dashboard member.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadDashboard();
  }, [loadDashboard]);

  const showNotice = (msg: string) => {
    setNotice(msg);
    window.setTimeout(() => setNotice(null), 4000);
  };

  const handleRedeem = async (reward: RewardRecord) => {
    setError(null);
    setRedeemingId(reward.id);
    try {
      const res = await apiFetch<{ redemption: RedemptionRecord }>('/api/customer/redemptions', {
        method: 'POST',
        body: JSON.stringify({ rewardId: reward.id }),
      });
      showNotice(
        `Pengajuan penukaran ${reward.rewardName} berhasil (${res.redemption.redemptionCode}). Tunjukkan kode ke kasir untuk verifikasi.`,
      );
      await loadDashboard();
    } catch (err: any) {
      setError(err.message || 'Gagal mengajukan penukaran reward.');
    } finally {
      setRedeemingId(null);
    }
  };

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSavingProfile(true);
    try {
      await apiFetch('/api/customer/profile', {
        method: 'PUT',
        body: JSON.stringify(profileForm),
      });
      showNotice('Profil pribadi berhasil diperbarui.');
      await loadDashboard();
    } catch (err: any) {
      setError(err.message || 'Gagal menyimpan profil.');
    } finally {
      setSavingProfile(false);
    }
  };

  const navItems: Array<{ id: CustomerTab; label: string; icon: React.ReactNode }> = [
    { id: 'beranda', label: 'Beranda', icon: <Home className="w-4 h-4" /> },
    { id: 'kartu', label: 'Kartu Member', icon: <CreditCard className="w-4 h-4" /> },
    { id: 'poin', label: 'Poin Saya', icon: <Award className="w-4 h-4" /> },
    { id: 'transaksi', label: 'Riwayat Transaksi', icon: <Receipt className="w-4 h-4" /> },
    { id: 'reward', label: 'Reward', icon: <Gift className="w-4 h-4" /> },
    { id: 'promo', label: 'Promo', icon: <Megaphone className="w-4 h-4" /> },
    { id: 'profil', label: 'Profil Saya', icon: <User className="w-4 h-4" /> },
    { id: 'bantuan', label: 'Bantuan', icon: <HelpCircle className="w-4 h-4" /> },
  ];

  const member = data?.member;

  const inputClass =
    'mt-1.5 w-full rounded-lg border border-[#542719]/20 bg-white px-3.5 py-2.5 text-sm text-[#33231D] focus:border-[#C62828] focus:outline-none dark:border-[#FFC928]/25 dark:bg-[#291913] dark:text-[#F8EFE4] dark:focus:border-[#FFC928]';

  return (
    <div className="min-h-screen bg-[#FFF8E8] text-[#33231D] dark:bg-[#140C09] dark:text-[#F8EFE4] transition-colors duration-200">
      {/* Top Header */}
      <header className="no-print sticky top-0 z-30 border-b border-[#542719]/10 bg-white dark:border-[#FFC928]/15 dark:bg-[#1B100C]">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-2 px-4 py-3 sm:px-6">
          <div className="flex items-center gap-2.5 min-w-0">
            <img
              src={resolveAssetUrl('/assets/aistudio/WhatsApp_Image_2026-11-28_at_13.20.27_fd28f513.jpeg')}
              alt="Wekker's"
              className="h-9 w-9 rounded-full border border-[#542719] dark:border-[#FFC928] object-cover shrink-0"
              referrerPolicy="no-referrer"
            />
            <span className="font-display text-sm sm:text-base font-extrabold text-[#542719] dark:text-[#FFC928] truncate">
              Wekker’s Member
            </span>
          </div>

          <div className="flex items-center gap-1.5 sm:gap-2.5 shrink-0">
            <ThemeToggle compact />
            <PWAInstallButton />
            <button
              type="button"
              onClick={onLogout}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#542719]/20 px-2.5 sm:px-3 py-2 text-xs font-semibold text-[#542719] hover:bg-[#FFF8E8] dark:border-[#FFC928]/25 dark:text-[#F8EFE4] dark:hover:bg-[#291913] whitespace-nowrap shrink-0"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Keluar</span>
            </button>
          </div>
        </div>
      </header>

      <div className="mx-auto grid max-w-6xl gap-5 px-4 py-5 sm:px-6 lg:grid-cols-12 lg:gap-6 lg:py-6">
        {/* Sidebar Navigation (Desktop) & Horizontal Scroll Tabs (Mobile/Tablet) */}
        <aside className="no-print min-w-0 lg:col-span-3">
          <nav aria-label="Menu Member" className="flex gap-1.5 overflow-x-auto pb-2 lg:flex-col lg:pb-0">
            {navItems.map((item) => {
              const active = tab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setTab(item.id)}
                  className={`inline-flex items-center gap-2.5 rounded-xl px-3.5 py-2.5 text-sm font-semibold transition-colors whitespace-nowrap shrink-0 lg:w-full ${
                    active
                      ? 'bg-[#C62828] text-white shadow-sm'
                      : 'bg-white text-[#33231D]/80 border border-[#542719]/10 hover:bg-[#FFC928]/20 dark:bg-[#1F130F] dark:text-[#F5E6D3]/80 dark:border-[#FFC928]/15 dark:hover:bg-[#2C1B14]'
                  }`}
                >
                  {item.icon}
                  <span>{item.label}</span>
                </button>
              );
            })}
          </nav>
        </aside>

        {/* Main Content */}
        <main className="min-w-0 lg:col-span-9 space-y-6">
          {notice && (
            <div
              role="status"
              className="no-print rounded-xl border border-[#218838]/30 bg-[#218838]/10 px-4 py-3 text-sm font-medium text-[#218838] dark:border-[#4ADE80]/30 dark:bg-[#218838]/20 dark:text-[#86EFAC]"
            >
              {notice}
            </div>
          )}
          {error && (
            <div
              role="alert"
              className="no-print rounded-xl border border-[#C62828]/30 bg-[#C62828]/10 px-4 py-3 text-sm font-medium text-[#8E1B1B] dark:border-[#FF7B72]/35 dark:bg-[#C62828]/20 dark:text-[#FCA5A5]"
            >
              {error}
            </div>
          )}

          {loading || !data || !member ? (
            <div className="space-y-4">
              <div className="h-32 animate-pulse rounded-2xl bg-white/80 dark:bg-[#1F130F]" />
              <div className="h-56 animate-pulse rounded-2xl bg-white/80 dark:bg-[#1F130F]" />
            </div>
          ) : (
            <AnimatePresence mode="wait">
              <motion.div
                key={tab}
                initial={{ opacity: 0, x: 18 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: -14 }}
                transition={{ duration: 0.24, ease: [0.16, 1, 0.3, 1] }}
              >
              {tab === 'beranda' && (
                <div className="space-y-6">
                  {/* Greeting + 3 KPI Summary */}
                  <section className="rounded-2xl border border-[#542719]/12 bg-white p-5 sm:p-6 dark:border-[#FFC928]/15 dark:bg-[#1F130F]">
                    <p className="text-xs font-semibold text-[#C62828] dark:text-[#FFC928]">
                      ID Member: <span className="font-mono-num">{member.memberCode}</span> · Status{' '}
                      {member.memberStatus === 'active' ? 'Aktif' : 'Nonaktif'}
                    </p>
                    <h1 className="mt-1 font-display text-2xl font-extrabold text-[#33231D] dark:text-[#F8EFE4]">
                      Halo, {member.fullName}!
                    </h1>
                    <p className="mt-1 text-sm text-[#33231D]/75 dark:text-[#F5E6D3]/75">
                      Selamat datang di portal loyalitas {data.settings.businessName}.
                    </p>

                    <div className="mt-5 grid grid-cols-1 gap-4 border-t border-[#542719]/10 dark:border-[#FFC928]/15 pt-5 sm:grid-cols-3">
                      <div>
                        <p className="text-xs font-medium text-[#542719]/70 dark:text-[#F5E6D3]/65">Saldo Poin Anda</p>
                        <p className="mt-1 font-mono-num text-2xl font-extrabold text-[#C62828] dark:text-[#FFC928]">
                          {member.pointsBalance} Poin
                        </p>
                      </div>
                      <div>
                        <p className="text-xs font-medium text-[#542719]/70 dark:text-[#F5E6D3]/65">Total Kunjungan / Transaksi</p>
                        <p className="mt-1 font-mono-num text-2xl font-extrabold text-[#33231D] dark:text-[#F8EFE4]">
                          {member.totalTransactions}x
                        </p>
                      </div>
                      <div>
                        <p className="text-xs font-medium text-[#542719]/70 dark:text-[#F5E6D3]/65">Total Belanja Tercatat</p>
                        <p className="mt-1 font-mono-num text-2xl font-extrabold text-[#33231D] dark:text-[#F8EFE4]">
                          {formatRupiah(member.totalSpend)}
                        </p>
                      </div>
                    </div>
                  </section>

                  {/* Digital Card Preview */}
                  <section className="space-y-3">
                    <div className="flex items-center justify-between">
                      <h2 className="font-display text-lg font-bold text-[#33231D] dark:text-[#F8EFE4]">Kartu Member Digital</h2>
                      <button
                        type="button"
                        onClick={() => setTab('kartu')}
                        className="text-xs font-semibold text-[#C62828] dark:text-[#FFC928] hover:underline"
                      >
                        Buka Layar Penuh →
                      </button>
                    </div>
                    <DigitalMemberCard member={member} compact />
                  </section>

                  {/* Available Rewards & Latest Promos */}
                  <div className="grid gap-6 md:grid-cols-2">
                    <section className="rounded-2xl border border-[#542719]/12 bg-white p-5 dark:border-[#FFC928]/15 dark:bg-[#1F130F]">
                      <div className="flex items-center justify-between">
                        <h2 className="font-display text-base font-bold text-[#33231D] dark:text-[#F8EFE4]">Reward Tersedia</h2>
                        <button
                          type="button"
                          onClick={() => setTab('reward')}
                          className="text-xs font-semibold text-[#C62828] dark:text-[#FFC928] hover:underline"
                        >
                          Lihat Semua
                        </button>
                      </div>
                      <div className="mt-4 divide-y divide-[#542719]/10 dark:divide-[#FFC928]/15">
                        {data.rewards.slice(0, 3).map((r) => (
                          <div key={r.id} className="flex items-center justify-between gap-3 py-3 first:pt-0 last:pb-0">
                            <div className="min-w-0">
                              <p className="truncate text-sm font-semibold text-[#33231D] dark:text-[#F8EFE4]">{r.rewardName}</p>
                              <p className="font-mono-num text-xs font-bold text-[#C62828] dark:text-[#FFC928]">
                                {r.requiredPoints} Poin
                              </p>
                            </div>
                            <button
                              type="button"
                              onClick={() => setTab('reward')}
                              className="rounded-lg border border-[#542719]/20 px-3 py-1.5 text-xs font-semibold text-[#542719] hover:bg-[#FFF8E8] dark:border-[#FFC928]/25 dark:text-[#FFC928] dark:hover:bg-[#291913] whitespace-nowrap shrink-0"
                            >
                              Tukar
                            </button>
                          </div>
                        ))}
                      </div>
                    </section>

                    <section className="rounded-2xl border border-[#542719]/12 bg-white p-5 dark:border-[#FFC928]/15 dark:bg-[#1F130F]">
                      <div className="flex items-center justify-between">
                        <h2 className="font-display text-base font-bold text-[#33231D] dark:text-[#F8EFE4]">Promo Terbaru</h2>
                        <button
                          type="button"
                          onClick={() => setTab('promo')}
                          className="text-xs font-semibold text-[#C62828] dark:text-[#FFC928] hover:underline"
                        >
                          Lihat Semua
                        </button>
                      </div>
                      <div className="mt-4 divide-y divide-[#542719]/10 dark:divide-[#FFC928]/15">
                        {data.promotions.slice(0, 3).map((pr) => (
                          <div key={pr.id} className="py-3 first:pt-0 last:pb-0">
                            <p className="text-xs font-medium text-[#C62828] dark:text-[#FFC928]">{pr.category}</p>
                            <p className="mt-0.5 text-sm font-semibold text-[#33231D] dark:text-[#F8EFE4]">{pr.title}</p>
                            <p className="mt-1 text-xs text-[#33231D]/70 dark:text-[#F5E6D3]/70 line-clamp-2">{pr.description}</p>
                          </div>
                        ))}
                      </div>
                    </section>
                  </div>
                </div>
              )}

              {tab === 'kartu' && (
                <section className="space-y-4">
                  <div>
                    <h1 className="font-display text-2xl font-extrabold text-[#33231D] dark:text-[#F8EFE4]">Kartu Member Digital</h1>
                    <p className="text-sm text-[#33231D]/75 dark:text-[#F5E6D3]/75">
                      Tunjukkan kartu atau QR Code kepada kasir Special Ayam Kremes Rempah Wekker’s saat bertransaksi.
                    </p>
                  </div>
                  <DigitalMemberCard member={member} />
                </section>
              )}

              {tab === 'poin' && (
                <section className="space-y-5">
                  <div className="rounded-2xl border border-[#542719]/12 bg-white p-5 sm:p-6 dark:border-[#FFC928]/15 dark:bg-[#1F130F]">
                    <div className="flex flex-wrap items-center justify-between gap-4">
                      <div>
                        <p className="text-xs font-semibold text-[#542719]/70 dark:text-[#F5E6D3]/65 uppercase">Saldo Poin Loyalitas</p>
                        <p className="mt-1 font-mono-num text-3xl font-extrabold text-[#C62828] dark:text-[#FFC928]">
                          {member.pointsBalance} Poin
                        </p>
                      </div>
                      <div className="rounded-xl bg-[#FFC928]/25 dark:bg-[#291913] border border-transparent dark:border-[#FFC928]/20 px-4 py-3 text-xs text-[#542719] dark:text-[#FFE47A]">
                        <p className="font-bold">Aturan Perolehan Poin Saat Ini</p>
                        <p className="mt-0.5">
                          {data.pointSettings.activeStatus
                            ? `Setiap ${formatRupiah(data.pointSettings.pointBaseAmount)} = ${
                                data.pointSettings.pointValue
                              } poin (min. transaksi ${formatRupiah(data.pointSettings.minimumPurchase)})`
                            : 'Program perolehan poin sedang dijeda sementara.'}
                        </p>
                      </div>
                    </div>
                  </div>

                  <div className="rounded-2xl border border-[#542719]/12 bg-white p-5 sm:p-6 dark:border-[#FFC928]/15 dark:bg-[#1F130F]">
                    <h2 className="font-display text-lg font-bold text-[#33231D] dark:text-[#F8EFE4]">Riwayat Perolehan & Penukaran Poin</h2>
                    {data.pointHistory.length === 0 ? (
                      <p className="mt-4 text-sm text-[#33231D]/70 dark:text-[#F5E6D3]/70">
                        Belum ada mutasi poin. Lakukan pembelian di outlet Wekker’s untuk mulai mengumpulkan poin.
                      </p>
                    ) : (
                      <div className="mt-4 overflow-x-auto">
                        <table className="w-full text-left text-sm">
                          <thead className="border-b border-[#542719]/12 dark:border-[#FFC928]/15 text-xs font-semibold text-[#542719] dark:text-[#FFC928]">
                            <tr>
                              <th className="py-2.5 pr-4">Tanggal</th>
                              <th className="py-2.5 pr-4">Keterangan</th>
                              <th className="py-2.5 pr-4 text-right">Perubahan</th>
                              <th className="py-2.5 text-right">Saldo Akhir</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-[#542719]/10 dark:divide-[#FFC928]/10">
                            {data.pointHistory.map((ph) => (
                              <tr key={ph.id}>
                                <td className="py-3 pr-4 text-xs text-[#33231D]/75 dark:text-[#F5E6D3]/70 whitespace-nowrap">
                                  {formatDateTimeID(ph.createdAt)}
                                </td>
                                <td className="py-3 pr-4 font-medium text-[#33231D] dark:text-[#F8EFE4]">{ph.description}</td>
                                <td
                                  className={`py-3 pr-4 text-right font-mono-num font-bold ${
                                    ph.points >= 0 ? 'text-[#218838] dark:text-[#4ADE80]' : 'text-[#C62828] dark:text-[#FF7B72]'
                                  }`}
                                >
                                  {ph.points >= 0 ? `+${ph.points}` : ph.points}
                                </td>
                                <td className="py-3 text-right font-mono-num font-semibold text-[#33231D] dark:text-[#F8EFE4]">
                                  {ph.balanceAfter}
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    )}
                  </div>
                </section>
              )}

              {tab === 'transaksi' && (
                <section className="rounded-2xl border border-[#542719]/12 bg-white p-5 sm:p-6 dark:border-[#FFC928]/15 dark:bg-[#1F130F]">
                  <h1 className="font-display text-xl font-extrabold text-[#33231D] dark:text-[#F8EFE4]">Riwayat Transaksi Anda</h1>
                  <p className="mt-1 text-sm text-[#33231D]/75 dark:text-[#F5E6D3]/75">
                    Seluruh pembelian Anda yang tercatat atas ID Member {member.memberCode}.
                  </p>
                  {data.transactions.length === 0 ? (
                    <p className="mt-6 text-sm text-[#33231D]/70 dark:text-[#F5E6D3]/70">
                      Belum ada transaksi tercatat. Tunjukkan Kartu Member QR Anda di kasir saat memesan.
                    </p>
                  ) : (
                    <div className="mt-5 overflow-x-auto">
                      <table className="w-full text-left text-sm">
                        <thead className="border-b border-[#542719]/12 dark:border-[#FFC928]/15 text-xs font-semibold text-[#542719] dark:text-[#FFC928]">
                          <tr>
                            <th className="py-2.5 pr-4">Kode</th>
                            <th className="py-2.5 pr-4">Tanggal</th>
                            <th className="py-2.5 pr-4">Metode</th>
                            <th className="py-2.5 pr-4 text-right">Total</th>
                            <th className="py-2.5 pr-4 text-right">Poin</th>
                            <th className="py-2.5 pr-4">Status</th>
                            <th className="py-2.5 text-right">Aksi</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-[#542719]/10 dark:divide-[#FFC928]/10">
                          {data.transactions.map((tx) => (
                            <tr key={tx.id}>
                              <td className="py-3 pr-4 font-mono-num text-xs font-bold text-[#542719] dark:text-[#FFC928] whitespace-nowrap">
                                {tx.transactionCode}
                              </td>
                              <td className="py-3 pr-4 text-xs text-[#33231D]/75 dark:text-[#F5E6D3]/70 whitespace-nowrap">
                                {formatDateTimeID(tx.transactionDate)}
                              </td>
                              <td className="py-3 pr-4 text-xs">{tx.paymentMethod}</td>
                              <td className="py-3 pr-4 text-right font-mono-num font-bold whitespace-nowrap">
                                {formatRupiah(tx.total)}
                              </td>
                              <td className="py-3 pr-4 text-right font-mono-num font-bold text-[#218838] dark:text-[#4ADE80]">
                                {tx.status === 'cancelled' ? '0' : `+${tx.pointsAwarded}`}
                              </td>
                              <td className="py-3 pr-4 text-xs font-semibold whitespace-nowrap">
                                <span className={tx.status === 'cancelled' ? 'text-[#C62828] dark:text-[#FF7B72]' : 'text-[#218838] dark:text-[#4ADE80]'}>
                                  {tx.status === 'cancelled' ? 'Dibatalkan' : 'Selesai'}
                                </span>
                              </td>
                              <td className="py-3 text-right">
                                <button
                                  type="button"
                                  onClick={() => setSelectedTx(tx)}
                                  className="text-xs font-semibold text-[#C62828] dark:text-[#FFC928] hover:underline"
                                >
                                  Detail
                                </button>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </section>
              )}

              {tab === 'reward' && (
                <section className="space-y-6">
                  <div className="rounded-2xl border border-[#542719]/12 bg-white p-5 sm:p-6 dark:border-[#FFC928]/15 dark:bg-[#1F130F]">
                    <div className="flex flex-wrap items-center justify-between gap-4">
                      <div>
                        <h1 className="font-display text-xl font-extrabold text-[#33231D] dark:text-[#F8EFE4]">Katalog Reward Member</h1>
                        <p className="text-sm text-[#33231D]/75 dark:text-[#F5E6D3]/75">
                          Tukarkan poin loyalitas Anda dengan menu gratis atau voucher Wekker’s.
                        </p>
                      </div>
                      <p className="font-mono-num text-lg font-extrabold text-[#C62828] dark:text-[#FFC928]">
                        Saldo Anda: {member.pointsBalance} Poin
                      </p>
                    </div>

                    <div className="mt-6 grid gap-5 sm:grid-cols-2">
                      {data.rewards.map((rw) => {
                        const remainingQuota = rw.quota - rw.redeemedCount;
                        const enoughPoints = member.pointsBalance >= rw.requiredPoints;
                        return (
                          <div
                            key={rw.id}
                            className="flex flex-col justify-between overflow-hidden rounded-2xl border border-[#542719]/12 bg-[#FFF8E8]/50 dark:border-[#FFC928]/15 dark:bg-[#291913]"
                          >
                            <div>
                              <div className="aspect-[16/9] w-full overflow-hidden bg-white dark:bg-[#140C09]">
                                <img
                                  src={resolveAssetUrl(rw.image)}
                                  alt={rw.rewardName}
                                  className="h-full w-full object-cover transition-transform duration-300 hover:scale-105"
                                  referrerPolicy="no-referrer"
                                />
                              </div>
                              <div className="p-4">
                                <p className="text-xs font-medium text-[#C62828] dark:text-[#FFC928]">
                                  {rw.rewardType} · Sisa Kuota {remainingQuota} · Berlaku s/d {formatDateID(rw.validUntil)}
                                </p>
                                <h3 className="mt-1 font-display text-base font-bold text-[#33231D] dark:text-[#F8EFE4]">
                                  {rw.rewardName}
                                </h3>
                                <p className="mt-1.5 text-xs leading-relaxed text-[#33231D]/75 dark:text-[#F5E6D3]/75">{rw.description}</p>
                              </div>
                            </div>
                            <div className="flex items-center justify-between border-t border-[#542719]/10 bg-white px-4 py-3 dark:border-[#FFC928]/15 dark:bg-[#1F130F]">
                              <span className="font-mono-num text-sm font-extrabold text-[#542719] dark:text-[#FFE47A]">
                                {rw.requiredPoints} Poin
                              </span>
                              <button
                                type="button"
                                disabled={!enoughPoints || remainingQuota <= 0 || redeemingId === rw.id}
                                onClick={() => handleRedeem(rw)}
                                className="rounded-lg bg-[#C62828] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#8E1B1B] disabled:bg-[#542719]/20 disabled:text-[#33231D]/50 dark:disabled:bg-white/10 dark:disabled:text-[#F5E6D3]/40 whitespace-nowrap shrink-0"
                              >
                                {redeemingId === rw.id
                                  ? 'Memproses...'
                                  : remainingQuota <= 0
                                    ? 'Kuota Habis'
                                    : enoughPoints
                                      ? 'Tukar Reward'
                                      : 'Poin Kurang'}
                              </button>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>

                  {/* Redemption History */}
                  <div className="rounded-2xl border border-[#542719]/12 bg-white p-5 sm:p-6 dark:border-[#FFC928]/15 dark:bg-[#1F130F]">
                    <h2 className="font-display text-lg font-bold text-[#33231D] dark:text-[#F8EFE4]">Voucher & Riwayat Penukaran Anda</h2>
                    {data.redemptions.length === 0 ? (
                      <p className="mt-3 text-sm text-[#33231D]/70 dark:text-[#F5E6D3]/70">Belum ada penukaran reward.</p>
                    ) : (
                      <div className="mt-4 space-y-3">
                        {data.redemptions.map((rd) => (
                          <div
                            key={rd.id}
                            className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#542719]/12 dark:border-[#FFC928]/15 p-4"
                          >
                            <div>
                              <p className="font-mono-num text-xs font-bold text-[#C62828] dark:text-[#FFC928]">{rd.redemptionCode}</p>
                              <p className="font-display text-sm font-bold text-[#33231D] dark:text-[#F8EFE4]">{rd.rewardName}</p>
                              <p className="text-xs text-[#33231D]/70 dark:text-[#F5E6D3]/70">
                                {formatDateTimeID(rd.createdAt)} · {rd.pointsUsed} Poin
                              </p>
                            </div>
                            <div className="text-right">
                              <p
                                className={`text-xs font-bold ${
                                  rd.redemptionStatus === 'approved' || rd.redemptionStatus === 'used'
                                    ? 'text-[#218838] dark:text-[#4ADE80]'
                                    : rd.redemptionStatus === 'rejected'
                                      ? 'text-[#C62828] dark:text-[#FF7B72]'
                                      : 'text-[#542719] dark:text-[#FFE47A]'
                                }`}
                              >
                                {rd.redemptionStatus === 'pending'
                                  ? 'Menunggu Verifikasi Kasir'
                                  : rd.redemptionStatus === 'approved'
                                    ? 'Disetujui — Siap Dipakai'
                                    : rd.redemptionStatus === 'used'
                                      ? 'Sudah Digunakan'
                                      : 'Ditolak'}
                              </p>
                              {rd.notes && <p className="mt-0.5 text-xs text-[#33231D]/65 dark:text-[#F5E6D3]/65">{rd.notes}</p>}
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </section>
              )}

              {tab === 'promo' && (
                <section className="space-y-4">
                  <h1 className="font-display text-xl font-extrabold text-[#33231D] dark:text-[#F8EFE4]">Promo & Pengumuman Wekker’s</h1>
                  <div className="grid gap-5 md:grid-cols-2">
                    {data.promotions.map((pr) => (
                      <article key={pr.id} className="overflow-hidden rounded-2xl border border-[#542719]/12 bg-white dark:border-[#FFC928]/15 dark:bg-[#1F130F]">
                        <div className="aspect-[16/9] w-full overflow-hidden bg-[#FFF8E8] dark:bg-[#291913]">
                          <img
                            src={resolveAssetUrl(pr.image)}
                            alt={pr.title}
                            className="h-full w-full object-cover transition-transform duration-300 hover:scale-105"
                            referrerPolicy="no-referrer"
                          />
                        </div>
                        <div className="p-5">
                          <p className="text-xs font-semibold text-[#C62828] dark:text-[#FFC928]">
                            {pr.category} · {formatDateID(pr.startDate)} – {formatDateID(pr.endDate)}
                          </p>
                          <h2 className="mt-1 font-display text-lg font-bold text-[#33231D] dark:text-[#F8EFE4]">{pr.title}</h2>
                          <p className="mt-2 text-sm text-[#33231D]/75 dark:text-[#F5E6D3]/75">{pr.description}</p>
                          <p className="mt-3 border-t border-[#542719]/10 dark:border-[#FFC928]/15 pt-3 text-xs text-[#542719]/75 dark:text-[#F5E6D3]/65">
                            Syarat: {pr.terms}
                          </p>
                        </div>
                      </article>
                    ))}
                  </div>
                </section>
              )}

              {tab === 'profil' && (
                <section className="rounded-2xl border border-[#542719]/12 bg-white p-5 sm:p-6 dark:border-[#FFC928]/15 dark:bg-[#1F130F]">
                  <h1 className="font-display text-xl font-extrabold text-[#33231D] dark:text-[#F8EFE4]">Profil Pribadi Member</h1>
                  <p className="mt-1 text-xs text-[#33231D]/75 dark:text-[#F5E6D3]/75">
                    ID Member <span className="font-mono-num font-bold text-[#C62828] dark:text-[#FFC928]">{member.memberCode}</span> · Nomor WhatsApp{' '}
                    <span className="font-mono-num font-bold">{member.phone}</span> (Hubungi admin jika ingin mengganti nomor WhatsApp).
                  </p>

                  <form onSubmit={handleSaveProfile} className="mt-5 grid gap-4 sm:grid-cols-2">
                    <div className="sm:col-span-2">
                      <label htmlFor="prof-name" className="block text-sm font-semibold text-[#33231D] dark:text-[#F8EFE4]">
                        Nama Lengkap
                      </label>
                      <input
                        id="prof-name"
                        type="text"
                        required
                        value={profileForm.fullName}
                        onChange={(e) => setProfileForm({ ...profileForm, fullName: e.target.value })}
                        className={inputClass}
                      />
                    </div>
                    <div>
                      <label htmlFor="prof-email" className="block text-sm font-semibold text-[#33231D] dark:text-[#F8EFE4]">
                        Email
                      </label>
                      <input
                        id="prof-email"
                        type="email"
                        value={profileForm.email}
                        onChange={(e) => setProfileForm({ ...profileForm, email: e.target.value })}
                        className={inputClass}
                      />
                    </div>
                    <div>
                      <label htmlFor="prof-gender" className="block text-sm font-semibold text-[#33231D] dark:text-[#F8EFE4]">
                        Jenis Kelamin
                      </label>
                      <select
                        id="prof-gender"
                        value={profileForm.gender}
                        onChange={(e) => setProfileForm({ ...profileForm, gender: e.target.value })}
                        className={inputClass}
                      >
                        <option value="">Pilih...</option>
                        <option value="Laki-laki">Laki-laki</option>
                        <option value="Perempuan">Perempuan</option>
                      </select>
                    </div>
                    <div>
                      <label htmlFor="prof-birth" className="block text-sm font-semibold text-[#33231D] dark:text-[#F8EFE4]">
                        Tanggal Lahir
                      </label>
                      <input
                        id="prof-birth"
                        type="date"
                        value={profileForm.birthDate}
                        onChange={(e) => setProfileForm({ ...profileForm, birthDate: e.target.value })}
                        className={inputClass}
                      />
                    </div>
                    <div>
                      <label htmlFor="prof-addr" className="block text-sm font-semibold text-[#33231D] dark:text-[#F8EFE4]">
                        Alamat / Domisili
                      </label>
                      <input
                        id="prof-addr"
                        type="text"
                        value={profileForm.address}
                        onChange={(e) => setProfileForm({ ...profileForm, address: e.target.value })}
                        className={inputClass}
                      />
                    </div>
                    <div className="sm:col-span-2 pt-2">
                      <button
                        type="submit"
                        disabled={savingProfile}
                        className="rounded-lg bg-[#C62828] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#8E1B1B] disabled:opacity-60"
                      >
                        {savingProfile ? 'Menyimpan...' : 'Simpan Perubahan Profil'}
                      </button>
                    </div>
                  </form>
                </section>
              )}

              {tab === 'bantuan' && (
                <section className="space-y-5 rounded-2xl border border-[#542719]/12 bg-white p-5 sm:p-6 dark:border-[#FFC928]/15 dark:bg-[#1F130F]">
                  <h1 className="font-display text-xl font-extrabold text-[#33231D] dark:text-[#F8EFE4]">Bantuan & Informasi Wekker’s</h1>
                  <div className="space-y-4 text-sm text-[#33231D]/80 dark:text-[#F5E6D3]/80">
                    <div>
                      <h2 className="font-display font-bold text-[#33231D] dark:text-[#F8EFE4]">Cara Mengumpulkan Poin</h2>
                      <p className="mt-1">
                        Tunjukkan Kartu Member Digital atau sebutkan nomor WhatsApp terdaftar kepada kasir sebelum pembayaran. Poin dihitung otomatis sesuai aturan aktif ({formatRupiah(data.pointSettings.pointBaseAmount)} = {data.pointSettings.pointValue} poin).
                      </p>
                    </div>
                    <div>
                      <h2 className="font-display font-bold text-[#33231D] dark:text-[#F8EFE4]">Cara Menukar Reward</h2>
                      <p className="mt-1">
                        Pilih hadiah pada menu Reward jika poin mencukupi. Sistem menerbitkan kode penukaran (RDM-...), lalu tunjukkan kepada kasir Wekker’s untuk verifikasi dan pengambilan hadiah.
                      </p>
                    </div>
                    <div className="border-t border-[#542719]/10 dark:border-[#FFC928]/15 pt-4 space-y-2">
                      <p className="flex items-center gap-2 font-semibold text-[#33231D] dark:text-[#F8EFE4]">
                        <MapPin className="w-4 h-4 text-[#C62828] dark:text-[#FFC928]" />
                        {data.settings.address}
                      </p>
                      <p className="flex items-center gap-2 font-semibold text-[#33231D] dark:text-[#F8EFE4]">
                        <Phone className="w-4 h-4 text-[#C62828] dark:text-[#FFC928]" />
                        {data.settings.whatsapp} · {data.settings.openHours}
                      </p>
                    </div>
                    <a
                      href={toWhatsAppUrl(
                        data.settings.whatsapp,
                        `Halo Wekker's, saya member ${member.memberCode} (${member.fullName}) butuh bantuan.`,
                      )}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-2 rounded-lg bg-[#218838] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#19692c]"
                    >
                      <MessageCircle className="w-4 h-4" />
                      Hubungi Customer Care via WhatsApp
                    </a>
                  </div>
                </section>
              )}
              </motion.div>
            </AnimatePresence>
          )}
        </main>
      </div>

      {/* Transaction Detail / Print Receipt Modal */}
      {selectedTx && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Detail Struk Transaksi"
        >
          <div className="w-full max-w-md rounded-2xl border border-[#542719]/15 bg-white p-6 shadow-2xl dark:border-[#FFC928]/20 dark:bg-[#1F130F]">
            <div className="no-print flex items-center justify-between border-b border-[#542719]/10 dark:border-[#FFC928]/15 pb-3">
              <h3 className="font-display text-base font-bold text-[#33231D] dark:text-[#F8EFE4]">Detail Struk Transaksi</h3>
              <button
                type="button"
                onClick={() => setSelectedTx(null)}
                aria-label="Tutup detail transaksi"
                className="rounded-lg p-1.5 text-[#542719]/70 hover:bg-[#FFF8E8] dark:text-[#F5E6D3]/70 dark:hover:bg-[#291913]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="mt-4 space-y-3 text-sm">
              <div className="text-center">
                <p className="font-display font-extrabold text-[#542719] dark:text-[#FFC928]">Special Ayam Kremes Rempah Wekker’s</p>
                <p className="text-xs text-[#33231D]/70 dark:text-[#F5E6D3]/70">Pemalang, Jawa Tengah</p>
              </div>
              <div className="border-y border-dashed border-[#542719]/25 dark:border-[#FFC928]/25 py-2.5 text-xs space-y-1">
                <div className="flex justify-between">
                  <span>Kode Transaksi</span>
                  <span className="font-mono-num font-bold">{selectedTx.transactionCode}</span>
                </div>
                <div className="flex justify-between">
                  <span>Tanggal</span>
                  <span>{formatDateTimeID(selectedTx.transactionDate)}</span>
                </div>
                <div className="flex justify-between">
                  <span>Kasir</span>
                  <span>{selectedTx.cashierName}</span>
                </div>
                <div className="flex justify-between">
                  <span>Pembayaran</span>
                  <span>{selectedTx.paymentMethod}</span>
                </div>
              </div>
              <div className="space-y-1.5">
                {selectedTx.items.map((it) => (
                  <div key={it.id} className="flex justify-between text-xs">
                    <span>
                      {it.productName} ({it.quantity}x)
                    </span>
                    <span className="font-mono-num font-semibold">{formatRupiah(it.subtotal)}</span>
                  </div>
                ))}
              </div>
              <div className="border-t border-dashed border-[#542719]/25 dark:border-[#FFC928]/25 pt-2.5 text-xs space-y-1">
                <div className="flex justify-between">
                  <span>Subtotal</span>
                  <span className="font-mono-num">{formatRupiah(selectedTx.subtotal)}</span>
                </div>
                <div className="flex justify-between">
                  <span>Diskon</span>
                  <span className="font-mono-num">-{formatRupiah(selectedTx.discount)}</span>
                </div>
                <div className="flex justify-between text-sm font-extrabold text-[#33231D] dark:text-[#F8EFE4]">
                  <span>Total Bayar</span>
                  <span className="font-mono-num">{formatRupiah(selectedTx.total)}</span>
                </div>
                <div className="flex justify-between font-semibold text-[#218838] dark:text-[#4ADE80]">
                  <span>Poin Diperoleh</span>
                  <span className="font-mono-num">
                    {selectedTx.status === 'cancelled' ? '0' : `+${selectedTx.pointsAwarded} Poin`}
                  </span>
                </div>
              </div>
            </div>
            <div className="no-print mt-5 flex gap-2">
              <button
                type="button"
                onClick={() => window.print()}
                className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg bg-[#C62828] py-2.5 text-xs font-semibold text-white hover:bg-[#8E1B1B]"
              >
                <Printer className="w-4 h-4" />
                Cetak Struk
              </button>
              <button
                type="button"
                onClick={() => setSelectedTx(null)}
                className="rounded-lg border border-[#542719]/20 px-4 py-2.5 text-xs font-semibold text-[#33231D] dark:border-[#FFC928]/25 dark:text-[#F8EFE4]"
              >
                Tutup
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
