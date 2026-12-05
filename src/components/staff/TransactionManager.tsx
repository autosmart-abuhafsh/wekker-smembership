import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Ban, Eye, Plus, Printer, Search, Trash2, X } from 'lucide-react';
import { apiFetch } from '../../utils/api.ts';
import {
  calculateEarnedPoints,
  computeTransactionTotals,
  formatDateTimeID,
  formatRupiah,
  type PointSettingsRule,
} from '../../shared/loyalty.ts';
import type { MemberRecord, ProductItem, TransactionRecord, UserRole } from '../../types.ts';

interface TransactionManagerProps {
  role: UserRole;
  preselectedMember?: MemberRecord | null;
  onClearPreselected?: () => void;
}

interface DraftItem {
  productId: number | null;
  productName: string;
  quantity: number;
  unitPrice: number;
}

const INPUT_CLASS =
  'mt-1 w-full rounded-lg border border-[#542719]/20 bg-white px-3 py-2 text-sm text-[#33231D] focus:border-[#C62828] focus:outline-none dark:border-[#FFC928]/25 dark:bg-[#291913] dark:text-[#F8EFE4]';

export const TransactionManager: React.FC<TransactionManagerProps> = ({
  role,
  preselectedMember,
  onClearPreselected,
}) => {
  const [transactions, setTransactions] = useState<TransactionRecord[]>([]);
  const [members, setMembers] = useState<MemberRecord[]>([]);
  const [products, setProducts] = useState<ProductItem[]>([]);
  const [pointSettings, setPointSettings] = useState<PointSettingsRule | null>(null);

  const [search, setSearch] = useState('');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const [showCreate, setShowCreate] = useState(false);
  const [memberId, setMemberId] = useState<string>('');
  const [txDate, setTxDate] = useState(() => new Date().toISOString().slice(0, 16));
  const [items, setItems] = useState<DraftItem[]>([]);
  const [discount, setDiscount] = useState<number>(0);
  const [paymentMethod, setPaymentMethod] = useState<'Tunai' | 'Transfer' | 'QRIS' | 'Lainnya'>('Tunai');
  const [notes, setNotes] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const [selectedTx, setSelectedTx] = useState<TransactionRecord | null>(null);
  const [cancelTarget, setCancelTarget] = useState<TransactionRecord | null>(null);
  const [cancelReason, setCancelReason] = useState('');

  const loadAll = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [txRes, memRes, prodRes, psRes] = await Promise.all([
        apiFetch<{ transactions: TransactionRecord[] }>('/api/transactions'),
        apiFetch<{ members: MemberRecord[] }>('/api/members'),
        apiFetch<{ products: ProductItem[] }>('/api/products'),
        apiFetch<{ pointSettings: PointSettingsRule }>('/api/loyalty/settings'),
      ]);
      setTransactions(txRes.transactions);
      setMembers(memRes.members);
      setProducts(prodRes.products.filter((p) => p.status === 'active'));
      setPointSettings(psRes.pointSettings);
    } catch (err: any) {
      setError(err.message || 'Gagal memuat data transaksi.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  useEffect(() => {
    if (preselectedMember) {
      setMemberId(String(preselectedMember.id));
      setShowCreate(true);
      onClearPreselected?.();
    }
  }, [preselectedMember, onClearPreselected]);

  const addProductLine = (p: ProductItem) => {
    setItems((prev) => {
      const existing = prev.find((it) => it.productId === p.id);
      if (existing) {
        return prev.map((it) => (it.productId === p.id ? { ...it, quantity: it.quantity + 1 } : it));
      }
      return [...prev, { productId: p.id, productName: p.productName, quantity: 1, unitPrice: p.price }];
    });
  };

  const totals = useMemo(() => computeTransactionTotals(items, discount), [items, discount]);

  const previewPoints = useMemo(() => {
    if (!memberId || !pointSettings) return 0;
    return calculateEarnedPoints({ subtotal: totals.subtotal, discount: totals.discount, status: 'completed' }, pointSettings);
  }, [memberId, pointSettings, totals]);

  const filteredTx = useMemo(() => {
    const q = search.trim().toLowerCase();
    return transactions.filter((t) => {
      if (startDate && t.transactionDate.slice(0, 10) < startDate) return false;
      if (endDate && t.transactionDate.slice(0, 10) > endDate) return false;
      if (q) {
        return (
          t.transactionCode.toLowerCase().includes(q) ||
          (t.memberName || '').toLowerCase().includes(q) ||
          (t.memberCode || '').toLowerCase().includes(q) ||
          t.cashierName.toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [transactions, search, startDate, endDate]);

  const handleCreateSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (items.length === 0) {
      setError('Tambahkan minimal 1 menu produk.');
      return;
    }
    setSubmitting(true);
    setError(null);
    try {
      const res = await apiFetch<{ transaction: TransactionRecord }>('/api/transactions', {
        method: 'POST',
        body: JSON.stringify({
          memberId: memberId ? Number(memberId) : null,
          transactionDate: txDate ? new Date(txDate).toISOString() : new Date().toISOString(),
          items,
          discount,
          paymentMethod,
          notes,
        }),
      });
      setNotice(
        `Transaksi ${res.transaction.transactionCode} berhasil disimpan${
          res.transaction.pointsAwarded > 0 ? ` (+${res.transaction.pointsAwarded} poin diberikan)` : ''
        }.`,
      );
      setShowCreate(false);
      setItems([]);
      setDiscount(0);
      setNotes('');
      setMemberId('');
      await loadAll();
    } catch (err: any) {
      setError(err.message || 'Gagal mencatat transaksi.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleCancelTransaction = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!cancelTarget) return;
    setSubmitting(true);
    setError(null);
    try {
      await apiFetch(`/api/transactions/${cancelTarget.id}/cancel`, {
        method: 'POST',
        body: JSON.stringify({ reason: cancelReason }),
      });
      setNotice(`Transaksi ${cancelTarget.transactionCode} berhasil dibatalkan dan poin terkait telah ditarik kembali.`);
      setCancelTarget(null);
      setCancelReason('');
      await loadAll();
    } catch (err: any) {
      setError(err.message || 'Gagal membatalkan transaksi.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-5">
      <div className="no-print flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-extrabold text-[#33231D] dark:text-[#F8EFE4]">Manajemen Transaksi Pembelian</h1>
          <p className="text-sm text-[#33231D]/75 dark:text-[#F5E6D3]/75">
            Catat pesanan pelanggan, hitung total & diskon, dan berikan poin loyalitas secara otomatis.
          </p>
        </div>

        <button
          type="button"
          onClick={() => {
            setError(null);
            setShowCreate(true);
          }}
          className="inline-flex items-center gap-1.5 rounded-lg bg-[#C62828] px-4 py-2.5 text-xs font-semibold text-white hover:bg-[#8E1B1B] whitespace-nowrap shrink-0"
        >
          <Plus className="w-4 h-4" />
          Catat Transaksi Baru
        </button>
      </div>

      {notice && (
        <div role="status" className="no-print rounded-xl border border-[#218838]/30 bg-[#218838]/10 px-4 py-3 text-sm font-medium text-[#218838] dark:border-[#4ADE80]/30 dark:bg-[#218838]/20 dark:text-[#86EFAC]">
          {notice}
        </div>
      )}
      {error && (
        <div role="alert" className="no-print rounded-xl border border-[#C62828]/30 bg-[#C62828]/10 px-4 py-3 text-sm font-medium text-[#8E1B1B] dark:border-[#FF7B72]/35 dark:bg-[#C62828]/20 dark:text-[#FCA5A5]">
          {error}
        </div>
      )}

      {/* Filters */}
      <div className="no-print flex flex-wrap items-end gap-3 rounded-2xl border border-[#542719]/12 bg-white p-4 dark:border-[#FFC928]/15 dark:bg-[#1F130F]">
        <div className="flex-1 min-w-[200px]">
          <label htmlFor="tx-search" className="block text-xs font-semibold text-[#542719] dark:text-[#FFC928]">
            Cari Transaksi / Member / Kasir
          </label>
          <div className="relative mt-1">
            <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-[#542719]/50 dark:text-[#F5E6D3]/50" />
            <input
              id="tx-search"
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="TRX-..., nama member, atau kasir..."
              className="w-full rounded-lg border border-[#542719]/20 bg-white py-2 pl-9 pr-3 text-xs text-[#33231D] dark:border-[#FFC928]/25 dark:bg-[#291913] dark:text-[#F8EFE4]"
            />
          </div>
        </div>
        <div>
          <label htmlFor="tx-start" className="block text-xs font-semibold text-[#542719] dark:text-[#FFC928]">
            Dari Tanggal
          </label>
          <input
            id="tx-start"
            type="date"
            value={startDate}
            onChange={(e) => setStartDate(e.target.value)}
            className="mt-1 rounded-lg border border-[#542719]/20 bg-white px-3 py-2 text-xs text-[#33231D] dark:border-[#FFC928]/25 dark:bg-[#291913] dark:text-[#F8EFE4]"
          />
        </div>
        <div>
          <label htmlFor="tx-end" className="block text-xs font-semibold text-[#542719] dark:text-[#FFC928]">
            Sampai Tanggal
          </label>
          <input
            id="tx-end"
            type="date"
            value={endDate}
            onChange={(e) => setEndDate(e.target.value)}
            className="mt-1 rounded-lg border border-[#542719]/20 bg-white px-3 py-2 text-xs text-[#33231D] dark:border-[#FFC928]/25 dark:bg-[#291913] dark:text-[#F8EFE4]"
          />
        </div>
      </div>

      {/* Transactions Table */}
      <div className="overflow-hidden rounded-2xl border border-[#542719]/12 bg-white dark:border-[#FFC928]/15 dark:bg-[#1F130F]">
        {loading ? (
          <div className="p-6 text-sm text-[#33231D]/70 dark:text-[#F5E6D3]/70">Memuat daftar transaksi...</div>
        ) : filteredTx.length === 0 ? (
          <div className="p-8 text-center">
            <p className="text-sm text-[#33231D]/70 dark:text-[#F5E6D3]/70">Belum ada transaksi tercatat sesuai filter.</p>
            <button
              type="button"
              onClick={() => setShowCreate(true)}
              className="mt-3 rounded-lg bg-[#C62828] px-4 py-2 text-xs font-semibold text-white"
            >
              Catat Transaksi Pertama
            </button>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-[#542719]/12 bg-[#FFF8E8]/60 text-xs font-semibold text-[#542719] dark:border-[#FFC928]/15 dark:bg-[#291913] dark:text-[#FFC928]">
                <tr>
                  <th className="px-4 py-3">No. Transaksi</th>
                  <th className="px-4 py-3">Tanggal</th>
                  <th className="px-4 py-3">Member</th>
                  <th className="px-4 py-3">Pembayaran</th>
                  <th className="px-4 py-3 text-right">Total</th>
                  <th className="px-4 py-3 text-right">Poin</th>
                  <th className="px-4 py-3">Kasir · Status</th>
                  <th className="no-print px-4 py-3 text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#542719]/10 dark:divide-[#FFC928]/10">
                {filteredTx.map((t) => (
                  <tr key={t.id} className="hover:bg-[#FFF8E8]/40 dark:hover:bg-[#291913]/60">
                    <td className="px-4 py-3 font-mono-num text-xs font-bold text-[#542719] dark:text-[#FFC928] whitespace-nowrap">
                      {t.transactionCode}
                    </td>
                    <td className="px-4 py-3 text-xs text-[#33231D]/75 dark:text-[#F5E6D3]/70 whitespace-nowrap">
                      {formatDateTimeID(t.transactionDate)}
                    </td>
                    <td className="px-4 py-3 text-xs">
                      {t.memberName ? (
                        <div>
                          <p className="font-semibold text-[#33231D] dark:text-[#F8EFE4]">{t.memberName}</p>
                          <p className="font-mono-num text-[#8E1B1B] dark:text-[#FFC928]">{t.memberCode}</p>
                        </div>
                      ) : (
                        <span className="text-[#33231D]/60 dark:text-[#F5E6D3]/60">Pelanggan Umum</span>
                      )}
                    </td>
                    <td className="px-4 py-3 text-xs">{t.paymentMethod}</td>
                    <td className="px-4 py-3 text-right font-mono-num font-bold whitespace-nowrap">{formatRupiah(t.total)}</td>
                    <td className="px-4 py-3 text-right font-mono-num font-bold text-[#218838] dark:text-[#4ADE80]">
                      {t.status === 'cancelled' ? '0' : `+${t.pointsAwarded}`}
                    </td>
                    <td className="px-4 py-3 text-xs whitespace-nowrap">
                      <span>{t.cashierName}</span>
                      <span className="mx-1.5" aria-hidden="true">·</span>
                      <span className={t.status === 'cancelled' ? 'font-bold text-[#C62828] dark:text-[#FF7B72]' : 'font-semibold text-[#218838] dark:text-[#4ADE80]'}>
                        {t.status === 'cancelled' ? 'Dibatalkan' : 'Selesai'}
                      </span>
                    </td>
                    <td className="no-print px-4 py-3 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => setSelectedTx(t)}
                          aria-label={`Lihat struk ${t.transactionCode}`}
                          className="rounded-lg p-1.5 text-[#542719] hover:bg-[#FFC928]/25 dark:text-[#FFC928] dark:hover:bg-[#311E17]"
                        >
                          <Eye className="w-4 h-4" />
                        </button>
                        {role === 'owner' && t.status === 'completed' && (
                          <button
                            type="button"
                            onClick={() => {
                              setCancelTarget(t);
                              setCancelReason('');
                            }}
                            aria-label={`Batalkan transaksi ${t.transactionCode}`}
                            className="rounded-lg p-1.5 text-[#C62828] hover:bg-[#C62828]/10 dark:text-[#FF7B72]"
                          >
                            <Ban className="w-4 h-4" />
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Create Transaction Modal */}
      {showCreate && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 p-4" role="dialog" aria-modal="true">
          <div className="max-h-[92vh] w-full max-w-3xl overflow-y-auto rounded-2xl border border-[#542719]/15 bg-white p-5 sm:p-6 shadow-2xl dark:border-[#FFC928]/20 dark:bg-[#1F130F]">
            <div className="flex items-center justify-between border-b border-[#542719]/10 dark:border-[#FFC928]/15 pb-3">
              <h2 className="font-display text-lg font-bold text-[#33231D] dark:text-[#F8EFE4]">Catat Transaksi Pembelian</h2>
              <button
                type="button"
                onClick={() => setShowCreate(false)}
                aria-label="Tutup form transaksi"
                className="rounded-lg p-1.5 text-[#542719]/70 hover:bg-[#FFF8E8] dark:text-[#F5E6D3]/70 dark:hover:bg-[#291913]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleCreateSubmit} className="mt-4 space-y-5">
              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label htmlFor="pos-member" className="block text-xs font-semibold text-[#33231D] dark:text-[#F8EFE4]">
                    Pilih Pelanggan / Member
                  </label>
                  <select
                    id="pos-member"
                    value={memberId}
                    onChange={(e) => setMemberId(e.target.value)}
                    className={INPUT_CLASS}
                  >
                    <option value="">Pelanggan Non-Member (Tanpa Poin)</option>
                    {members
                      .filter((m) => m.memberStatus === 'active')
                      .map((m) => (
                        <option key={m.id} value={m.id}>
                          {m.memberCode} — {m.fullName} ({m.phone})
                        </option>
                      ))}
                  </select>
                </div>
                <div>
                  <label htmlFor="pos-date" className="block text-xs font-semibold text-[#33231D] dark:text-[#F8EFE4]">
                    Tanggal & Waktu Transaksi
                  </label>
                  <input
                    id="pos-date"
                    type="datetime-local"
                    value={txDate}
                    onChange={(e) => setTxDate(e.target.value)}
                    className={INPUT_CLASS}
                  />
                </div>
              </div>

              {/* Menu Quick Picker */}
              <div>
                <p className="text-xs font-semibold text-[#33231D] dark:text-[#F8EFE4]">Pilih Menu Wekker’s</p>
                <div className="mt-2 grid gap-2 sm:grid-cols-2">
                  {products.map((p) => (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() => addProductLine(p)}
                      className="flex items-center justify-between rounded-xl border border-[#542719]/15 bg-[#FFF8E8]/50 px-3.5 py-2.5 text-left hover:bg-[#FFC928]/25 dark:border-[#FFC928]/20 dark:bg-[#291913] dark:hover:bg-[#3A241B] transition-colors"
                    >
                      <span className="text-xs font-semibold text-[#33231D] dark:text-[#F8EFE4] pr-2">{p.productName}</span>
                      <span className="font-mono-num text-xs font-bold text-[#C62828] dark:text-[#FFC928] whitespace-nowrap shrink-0">
                        + {formatRupiah(p.price)}
                      </span>
                    </button>
                  ))}
                </div>
              </div>

              {/* Selected Items */}
              <div className="rounded-xl border border-[#542719]/15 dark:border-[#FFC928]/20 p-4">
                <p className="text-xs font-bold text-[#542719] dark:text-[#FFC928]">Daftar Pesanan ({items.length} item)</p>
                {items.length === 0 ? (
                  <p className="mt-2 text-xs text-[#33231D]/65 dark:text-[#F5E6D3]/65">Klik menu di atas untuk menambahkan ke transaksi.</p>
                ) : (
                  <div className="mt-3 space-y-2.5">
                    {items.map((it, idx) => (
                      <div key={idx} className="flex flex-wrap items-center justify-between gap-2 border-b border-[#542719]/10 dark:border-[#FFC928]/10 pb-2 last:border-b-0 last:pb-0">
                        <div className="min-w-[160px] flex-1">
                          <p className="text-xs font-semibold text-[#33231D] dark:text-[#F8EFE4]">{it.productName}</p>
                          <p className="font-mono-num text-[11px] text-[#542719]/75 dark:text-[#F5E6D3]/70">{formatRupiah(it.unitPrice)} / porsi</p>
                        </div>
                        <div className="flex items-center gap-2">
                          <label className="sr-only" htmlFor={`qty-${idx}`}>Jumlah {it.productName}</label>
                          <input
                            id={`qty-${idx}`}
                            type="number"
                            min={1}
                            value={it.quantity}
                            onChange={(e) => {
                              const qty = Math.max(1, Number(e.target.value) || 1);
                              setItems((prev) => prev.map((row, i) => (i === idx ? { ...row, quantity: qty } : row)));
                            }}
                            className="w-16 rounded-lg border border-[#542719]/20 bg-white px-2 py-1 text-center font-mono-num text-xs dark:border-[#FFC928]/25 dark:bg-[#291913] dark:text-[#F8EFE4]"
                          />
                          <span className="w-24 text-right font-mono-num text-xs font-bold">
                            {formatRupiah(it.quantity * it.unitPrice)}
                          </span>
                          <button
                            type="button"
                            onClick={() => setItems((prev) => prev.filter((_, i) => i !== idx))}
                            aria-label={`Hapus ${it.productName}`}
                            className="rounded p-1 text-[#C62828] hover:bg-[#C62828]/10 dark:text-[#FF7B72]"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div className="grid gap-4 sm:grid-cols-3">
                <div>
                  <label htmlFor="pos-discount" className="block text-xs font-semibold text-[#33231D] dark:text-[#F8EFE4]">
                    Diskon (Rp)
                  </label>
                  <input
                    id="pos-discount"
                    type="number"
                    min={0}
                    value={discount}
                    onChange={(e) => setDiscount(Math.max(0, Number(e.target.value) || 0))}
                    className={`${INPUT_CLASS} font-mono-num`}
                  />
                </div>
                <div>
                  <label htmlFor="pos-payment" className="block text-xs font-semibold text-[#33231D] dark:text-[#F8EFE4]">
                    Metode Pembayaran
                  </label>
                  <select
                    id="pos-payment"
                    value={paymentMethod}
                    onChange={(e) => setPaymentMethod(e.target.value as any)}
                    className={INPUT_CLASS}
                  >
                    <option value="Tunai">Tunai</option>
                    <option value="QRIS">QRIS</option>
                    <option value="Transfer">Transfer</option>
                    <option value="Lainnya">Metode Lainnya</option>
                  </select>
                </div>
                <div>
                  <label htmlFor="pos-notes" className="block text-xs font-semibold text-[#33231D] dark:text-[#F8EFE4]">
                    Catatan Transaksi
                  </label>
                  <input
                    id="pos-notes"
                    type="text"
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                    placeholder="Dine-in / Lunch Box..."
                    className={INPUT_CLASS}
                  />
                </div>
              </div>

              {/* Totals Summary */}
              <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl bg-[#FFC928]/25 dark:bg-[#291913] border border-transparent dark:border-[#FFC928]/25 p-4">
                <div className="space-y-0.5 text-xs text-[#542719] dark:text-[#F5E6D3]">
                  <p>Subtotal: <span className="font-mono-num font-bold">{formatRupiah(totals.subtotal)}</span></p>
                  <p>Diskon: <span className="font-mono-num font-bold">-{formatRupiah(totals.discount)}</span></p>
                  <p className="text-base font-extrabold text-[#33231D] dark:text-[#F8EFE4]">
                    Total Pembayaran: <span className="font-mono-num text-[#C62828] dark:text-[#FFC928]">{formatRupiah(totals.total)}</span>
                  </p>
                </div>
                <div className="text-right">
                  <p className="text-xs font-semibold text-[#542719] dark:text-[#F5E6D3]/80">Estimasi Poin Otomatis</p>
                  <p className="font-mono-num text-xl font-extrabold text-[#218838] dark:text-[#4ADE80]">+{previewPoints} Poin</p>
                </div>
              </div>

              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowCreate(false)}
                  className="rounded-lg border border-[#542719]/20 px-4 py-2.5 text-xs font-semibold text-[#33231D] dark:border-[#FFC928]/25 dark:text-[#F8EFE4]"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={submitting || items.length === 0}
                  className="rounded-lg bg-[#C62828] px-5 py-2.5 text-xs font-semibold text-white hover:bg-[#8E1B1B] disabled:opacity-60"
                >
                  {submitting ? 'Menyimpan...' : 'Simpan & Proses Poin'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Cancel Transaction Modal (Owner Only) */}
      {cancelTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 p-4" role="dialog" aria-modal="true">
          <div className="w-full max-w-md rounded-2xl border border-[#542719]/15 bg-white p-6 shadow-2xl dark:border-[#FFC928]/20 dark:bg-[#1F130F]">
            <h2 className="font-display text-lg font-bold text-[#C62828] dark:text-[#FF7B72]">
              Batalkan Transaksi {cancelTarget.transactionCode}
            </h2>
            <p className="mt-1 text-xs text-[#33231D]/75 dark:text-[#F5E6D3]/75">
              Pembatalan akan dicatat dalam audit log dan menarik kembali {cancelTarget.pointsAwarded} poin yang diperoleh dari transaksi ini.
            </p>
            <form onSubmit={handleCancelTransaction} className="mt-4 space-y-4">
              <div>
                <label htmlFor="cancel-reason" className="block text-xs font-semibold text-[#33231D] dark:text-[#F8EFE4]">
                  Alasan Pembatalan *
                </label>
                <input
                  id="cancel-reason"
                  type="text"
                  required
                  minLength={3}
                  value={cancelReason}
                  onChange={(e) => setCancelReason(e.target.value)}
                  placeholder="Contoh: Kesalahan input nominal / pesanan dibatalkan"
                  className={INPUT_CLASS}
                />
              </div>
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setCancelTarget(null)}
                  className="rounded-lg border border-[#542719]/20 px-4 py-2 text-xs font-semibold dark:border-[#FFC928]/25 dark:text-[#F8EFE4]"
                >
                  Tutup
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="rounded-lg bg-[#C62828] px-4 py-2 text-xs font-semibold text-white hover:bg-[#8E1B1B]"
                >
                  {submitting ? 'Membatalkan...' : 'Konfirmasi Batalkan'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Receipt Detail Modal */}
      {selectedTx && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 p-4" role="dialog" aria-modal="true">
          <div className="w-full max-w-md rounded-2xl border border-[#542719]/15 bg-white p-6 shadow-2xl dark:border-[#FFC928]/20 dark:bg-[#1F130F]">
            <div className="no-print flex items-center justify-between border-b border-[#542719]/10 dark:border-[#FFC928]/15 pb-3">
              <h3 className="font-display text-base font-bold text-[#33231D] dark:text-[#F8EFE4]">Struk Transaksi</h3>
              <button
                type="button"
                onClick={() => setSelectedTx(null)}
                aria-label="Tutup struk"
                className="rounded-lg p-1.5 text-[#542719]/70 hover:bg-[#FFF8E8] dark:text-[#F5E6D3]/70 dark:hover:bg-[#291913]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="mt-4 space-y-3 text-sm">
              <div className="text-center">
                <p className="font-display font-extrabold text-[#542719] dark:text-[#FFC928]">Special Ayam Kremes Rempah Wekker’s</p>
                <p className="text-xs text-[#33231D]/70 dark:text-[#F5E6D3]/70">Ayamnya Lembut Rempahnya Melimpah! · Pemalang</p>
              </div>
              <div className="border-y border-dashed border-[#542719]/25 dark:border-[#FFC928]/25 py-2.5 text-xs space-y-1">
                <div className="flex justify-between">
                  <span>No. Transaksi</span>
                  <span className="font-mono-num font-bold">{selectedTx.transactionCode}</span>
                </div>
                <div className="flex justify-between">
                  <span>Tanggal</span>
                  <span>{formatDateTimeID(selectedTx.transactionDate)}</span>
                </div>
                <div className="flex justify-between">
                  <span>Pelanggan</span>
                  <span>{selectedTx.memberName ? `${selectedTx.memberName} (${selectedTx.memberCode})` : 'Umum'}</span>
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
              <div className="space-y-1.5 text-xs">
                {selectedTx.items.map((it) => (
                  <div key={it.id} className="flex justify-between">
                    <span>{it.productName} ({it.quantity}x)</span>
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
                <div className="flex justify-between text-sm font-extrabold">
                  <span>Total</span>
                  <span className="font-mono-num">{formatRupiah(selectedTx.total)}</span>
                </div>
                <div className="flex justify-between font-semibold text-[#218838] dark:text-[#4ADE80]">
                  <span>Poin Diberikan</span>
                  <span className="font-mono-num">+{selectedTx.pointsAwarded} Poin</span>
                </div>
                {selectedTx.status === 'cancelled' && (
                  <p className="pt-1 font-bold text-[#C62828] dark:text-[#FF7B72]">
                    STATUS: DIBATALKAN ({selectedTx.cancelReason})
                  </p>
                )}
              </div>
            </div>
            <div className="no-print mt-5 flex gap-2">
              <button
                type="button"
                onClick={() => window.print()}
                className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg bg-[#C62828] py-2.5 text-xs font-semibold text-white"
              >
                <Printer className="w-4 h-4" />
                Cetak Struk
              </button>
              <button
                type="button"
                onClick={() => setSelectedTx(null)}
                className="rounded-lg border border-[#542719]/20 px-4 py-2.5 text-xs font-semibold dark:border-[#FFC928]/25 dark:text-[#F8EFE4]"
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
