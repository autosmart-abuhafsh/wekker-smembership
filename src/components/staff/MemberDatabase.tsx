import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Download, Eye, Pencil, Plus, Printer, Search, X } from 'lucide-react';
import { apiFetch, downloadCsv } from '../../utils/api.ts';
import { formatDateID, formatDateTimeID, formatRupiah } from '../../shared/loyalty.ts';
import type { MemberRecord, PointHistoryRecord, TransactionRecord, UserRole } from '../../types.ts';
import { DigitalMemberCard } from '../DigitalMemberCard.tsx';

interface MemberDatabaseProps {
  role: UserRole;
  onStartTransactionForMember?: (member: MemberRecord) => void;
}

const CATEGORY_LABELS: Record<string, string> = {
  all: 'Semua Member',
  new: 'Member Baru',
  active: 'Member Aktif',
  loyal: 'Member Loyal',
  inactive: 'Member Tidak Aktif',
};

const INPUT_CLASS =
  'mt-1 w-full rounded-lg border border-[#542719]/20 bg-white px-3 py-2 text-sm text-[#33231D] focus:border-[#C62828] focus:outline-none dark:border-[#FFC928]/25 dark:bg-[#291913] dark:text-[#F8EFE4] dark:focus:border-[#FFC928]';

export const MemberDatabase: React.FC<MemberDatabaseProps> = ({ role, onStartTransactionForMember }) => {
  const [members, setMembers] = useState<MemberRecord[]>([]);
  const [category, setCategory] = useState<string>('all');
  const [search, setSearch] = useState('');
  const [sortBy, setSortBy] = useState<'newest' | 'points' | 'spend' | 'transactions'>('newest');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const [modalMode, setModalMode] = useState<'none' | 'add' | 'edit'>('none');
  const [editingMember, setEditingMember] = useState<MemberRecord | null>(null);
  const [form, setForm] = useState({
    fullName: '',
    phone: '',
    email: '',
    gender: '',
    birthDate: '',
    address: '',
    password: '',
    memberStatus: 'active' as 'active' | 'inactive',
  });
  const [saving, setSaving] = useState(false);

  const [detailData, setDetailData] = useState<{
    member: MemberRecord;
    transactions: TransactionRecord[];
    pointHistory: PointHistoryRecord[];
  } | null>(null);

  const loadMembers = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await apiFetch<{ members: MemberRecord[] }>('/api/members');
      setMembers(res.members);
    } catch (err: any) {
      setError(err.message || 'Gagal memuat database pelanggan.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadMembers();
  }, [loadMembers]);

  const filteredMembers = useMemo(() => {
    const q = search.trim().toLowerCase();
    let list = members.filter((m) => {
      if (category !== 'all' && m.category !== category) return false;
      if (q) {
        return (
          m.fullName.toLowerCase().includes(q) ||
          m.memberCode.toLowerCase().includes(q) ||
          m.phone.toLowerCase().includes(q) ||
          (m.email || '').toLowerCase().includes(q)
        );
      }
      return true;
    });

    list = [...list].sort((a, b) => {
      if (sortBy === 'points') return b.pointsBalance - a.pointsBalance;
      if (sortBy === 'spend') return b.totalSpend - a.totalSpend;
      if (sortBy === 'transactions') return b.totalTransactions - a.totalTransactions;
      return b.id - a.id;
    });
    return list;
  }, [members, category, search, sortBy]);

  const openAdd = () => {
    setEditingMember(null);
    setForm({
      fullName: '',
      phone: '',
      email: '',
      gender: '',
      birthDate: '',
      address: '',
      password: '',
      memberStatus: 'active',
    });
    setModalMode('add');
  };

  const openEdit = (m: MemberRecord) => {
    setEditingMember(m);
    setForm({
      fullName: m.fullName,
      phone: m.phone,
      email: m.email || '',
      gender: m.gender || '',
      birthDate: m.birthDate || '',
      address: m.address || '',
      password: '',
      memberStatus: m.memberStatus,
    });
    setModalMode('edit');
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError(null);
    try {
      if (modalMode === 'add') {
        await apiFetch('/api/members', {
          method: 'POST',
          body: JSON.stringify(form),
        });
        setNotice('Member baru berhasil didaftarkan.');
      } else if (modalMode === 'edit' && editingMember) {
        await apiFetch(`/api/members/${editingMember.id}`, {
          method: 'PUT',
          body: JSON.stringify(form),
        });
        setNotice(`Data member ${editingMember.memberCode} berhasil diperbarui.`);
      }
      setModalMode('none');
      await loadMembers();
    } catch (err: any) {
      setError(err.message || 'Gagal menyimpan data member.');
    } finally {
      setSaving(false);
    }
  };

  const openDetail = async (m: MemberRecord) => {
    try {
      const res = await apiFetch<{
        member: MemberRecord;
        transactions: TransactionRecord[];
        pointHistory: PointHistoryRecord[];
      }>(`/api/members/${m.id}`);
      setDetailData(res);
    } catch (err: any) {
      setError(err.message || 'Gagal memuat detail member.');
    }
  };

  const handleExportCsv = () => {
    downloadCsv(
      `wekkers-members-${new Date().toISOString().slice(0, 10)}.csv`,
      [
        'ID Member',
        'Nama Pelanggan',
        'Nomor WhatsApp',
        'Email',
        'Tanggal Bergabung',
        'Kategori',
        'Total Transaksi',
        'Total Belanja',
        'Saldo Poin',
        'Status',
      ],
      filteredMembers.map((m) => [
        m.memberCode,
        m.fullName,
        m.phone,
        m.email || '-',
        formatDateID(m.joinDate),
        CATEGORY_LABELS[m.category] || m.category,
        m.totalTransactions,
        m.totalSpend,
        m.pointsBalance,
        m.memberStatus === 'active' ? 'Aktif' : 'Nonaktif',
      ]),
    );
  };

  return (
    <div className="space-y-5">
      <div className="no-print flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-extrabold text-[#33231D] dark:text-[#F8EFE4]">Database Pelanggan Member</h1>
          <p className="text-sm text-[#33231D]/75 dark:text-[#F5E6D3]/75">
            Kelola seluruh anggota terdaftar, kategori loyalitas, riwayat belanja, dan saldo poin.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleExportCsv}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#542719]/20 bg-white px-3.5 py-2 text-xs font-semibold text-[#542719] hover:bg-[#FFF8E8] dark:border-[#FFC928]/25 dark:bg-[#241611] dark:text-[#F8EFE4] dark:hover:bg-[#311E17] whitespace-nowrap shrink-0"
          >
            <Download className="w-4 h-4" />
            Export CSV
          </button>
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#542719]/20 bg-white px-3.5 py-2 text-xs font-semibold text-[#542719] hover:bg-[#FFF8E8] dark:border-[#FFC928]/25 dark:bg-[#241611] dark:text-[#F8EFE4] dark:hover:bg-[#311E17] whitespace-nowrap shrink-0"
          >
            <Printer className="w-4 h-4" />
            Cetak
          </button>
          <button
            type="button"
            onClick={openAdd}
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#C62828] px-4 py-2 text-xs font-semibold text-white hover:bg-[#8E1B1B] whitespace-nowrap shrink-0"
          >
            <Plus className="w-4 h-4" />
            Tambah Member
          </button>
        </div>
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

      {/* Category Filter Tabs + Search + Sort */}
      <div className="no-print flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#542719]/12 bg-white p-4 dark:border-[#FFC928]/15 dark:bg-[#1F130F]">
        <div className="flex flex-wrap items-center gap-1.5">
          {Object.entries(CATEGORY_LABELS).map(([k, label]) => (
            <button
              key={k}
              type="button"
              onClick={() => setCategory(k)}
              className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                category === k
                  ? 'bg-[#542719] text-[#FFF8E8] dark:bg-[#FFC928] dark:text-[#24100A]'
                  : 'text-[#542719]/80 hover:bg-[#FFF8E8] dark:text-[#F5E6D3]/80 dark:hover:bg-[#291913]'
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-2 w-full sm:w-auto">
          <div className="relative flex-1 sm:flex-initial">
            <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-[#542719]/50 dark:text-[#F5E6D3]/50" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Cari nama, ID, WA..."
              aria-label="Cari member"
              className="w-full sm:w-52 rounded-lg border border-[#542719]/20 bg-white py-2 pl-9 pr-3 text-xs text-[#33231D] focus:border-[#C62828] focus:outline-none dark:border-[#FFC928]/25 dark:bg-[#291913] dark:text-[#F8EFE4]"
            />
          </div>
          <select
            aria-label="Urutkan member"
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value as any)}
            className="rounded-lg border border-[#542719]/20 bg-white px-3 py-2 text-xs font-medium text-[#33231D] dark:border-[#FFC928]/25 dark:bg-[#291913] dark:text-[#F8EFE4]"
          >
            <option value="newest">Terbaru Bergabung</option>
            <option value="spend">Total Belanja Tertinggi</option>
            <option value="points">Saldo Poin Tertinggi</option>
            <option value="transactions">Transaksi Terbanyak</option>
          </select>
        </div>
      </div>

      {/* Member Table */}
      <div className="overflow-hidden rounded-2xl border border-[#542719]/12 bg-white dark:border-[#FFC928]/15 dark:bg-[#1F130F]">
        {loading ? (
          <div className="p-6 text-sm text-[#33231D]/70 dark:text-[#F5E6D3]/70">Memuat data pelanggan...</div>
        ) : filteredMembers.length === 0 ? (
          <div className="p-8 text-center">
            <p className="text-sm font-medium text-[#33231D]/75 dark:text-[#F5E6D3]/75">Belum ada member sesuai filter ini.</p>
            <button
              type="button"
              onClick={openAdd}
              className="mt-3 rounded-lg bg-[#C62828] px-4 py-2 text-xs font-semibold text-white"
            >
              Daftarkan Member Pertama
            </button>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-[#542719]/12 bg-[#FFF8E8]/60 text-xs font-semibold text-[#542719] dark:border-[#FFC928]/15 dark:bg-[#291913] dark:text-[#FFC928]">
                <tr>
                  <th className="px-4 py-3">ID Member</th>
                  <th className="px-4 py-3">Pelanggan</th>
                  <th className="px-4 py-3">WhatsApp & Email</th>
                  <th className="px-4 py-3">Bergabung</th>
                  <th className="px-4 py-3 text-right">Transaksi</th>
                  <th className="px-4 py-3 text-right">Total Belanja</th>
                  <th className="px-4 py-3 text-right">Saldo Poin</th>
                  <th className="px-4 py-3">Kategori · Status</th>
                  <th className="no-print px-4 py-3 text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#542719]/10 dark:divide-[#FFC928]/10">
                {filteredMembers.map((m) => (
                  <tr key={m.id} className="hover:bg-[#FFF8E8]/40 dark:hover:bg-[#291913]/60">
                    <td className="px-4 py-3 font-mono-num text-xs font-bold text-[#8E1B1B] dark:text-[#FFC928] whitespace-nowrap">
                      {m.memberCode}
                    </td>
                    <td className="px-4 py-3 font-semibold text-[#33231D] dark:text-[#F8EFE4] whitespace-nowrap">{m.fullName}</td>
                    <td className="px-4 py-3 text-xs text-[#33231D]/80 dark:text-[#F5E6D3]/80">
                      <p className="font-mono-num">{m.phone}</p>
                      {m.email && <p className="text-[#542719]/65 dark:text-[#F5E6D3]/60">{m.email}</p>}
                    </td>
                    <td className="px-4 py-3 text-xs text-[#33231D]/75 dark:text-[#F5E6D3]/70 whitespace-nowrap">
                      {formatDateID(m.joinDate)}
                    </td>
                    <td className="px-4 py-3 text-right font-mono-num">{m.totalTransactions}x</td>
                    <td className="px-4 py-3 text-right font-mono-num font-semibold whitespace-nowrap">{formatRupiah(m.totalSpend)}</td>
                    <td className="px-4 py-3 text-right font-mono-num font-bold text-[#C62828] dark:text-[#FFC928]">{m.pointsBalance}</td>
                    <td className="px-4 py-3 text-xs whitespace-nowrap">
                      <span>{CATEGORY_LABELS[m.category]}</span>
                      <span className="mx-1.5" aria-hidden="true">·</span>
                      <span className={m.memberStatus === 'active' ? 'font-semibold text-[#218838] dark:text-[#4ADE80]' : 'text-[#C62828] dark:text-[#FF7B72]'}>
                        {m.memberStatus === 'active' ? 'Aktif' : 'Nonaktif'}
                      </span>
                    </td>
                    <td className="no-print px-4 py-3 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => openDetail(m)}
                          aria-label={`Lihat detail ${m.fullName}`}
                          className="rounded-lg p-1.5 text-[#542719] hover:bg-[#FFC928]/25 dark:text-[#FFC928] dark:hover:bg-[#311E17]"
                        >
                          <Eye className="w-4 h-4" />
                        </button>
                        {(role === 'owner' || role === 'admin') && (
                          <button
                            type="button"
                            onClick={() => openEdit(m)}
                            aria-label={`Edit data ${m.fullName}`}
                            className="rounded-lg p-1.5 text-[#542719] hover:bg-[#FFC928]/25 dark:text-[#FFC928] dark:hover:bg-[#311E17]"
                          >
                            <Pencil className="w-4 h-4" />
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

      {/* Add / Edit Member Modal */}
      {modalMode !== 'none' && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 p-4" role="dialog" aria-modal="true">
          <div className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-2xl border border-[#542719]/15 bg-white p-6 shadow-2xl dark:border-[#FFC928]/20 dark:bg-[#1F130F]">
            <div className="flex items-center justify-between border-b border-[#542719]/10 dark:border-[#FFC928]/15 pb-3">
              <h2 className="font-display text-lg font-bold text-[#33231D] dark:text-[#F8EFE4]">
                {modalMode === 'add' ? 'Tambah Pelanggan Member Baru' : `Edit Data ${editingMember?.memberCode}`}
              </h2>
              <button
                type="button"
                onClick={() => setModalMode('none')}
                aria-label="Tutup form member"
                className="rounded-lg p-1.5 text-[#542719]/70 hover:bg-[#FFF8E8] dark:text-[#F5E6D3]/70 dark:hover:bg-[#291913]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleSave} className="mt-4 grid gap-3.5 sm:grid-cols-2">
              <div className="sm:col-span-2">
                <label htmlFor="m-name" className="block text-xs font-semibold text-[#33231D] dark:text-[#F8EFE4]">
                  Nama Lengkap *
                </label>
                <input
                  id="m-name"
                  type="text"
                  required
                  value={form.fullName}
                  onChange={(e) => setForm({ ...form, fullName: e.target.value })}
                  className={INPUT_CLASS}
                />
              </div>
              <div>
                <label htmlFor="m-phone" className="block text-xs font-semibold text-[#33231D] dark:text-[#F8EFE4]">
                  Nomor WhatsApp *
                </label>
                <input
                  id="m-phone"
                  type="tel"
                  required
                  value={form.phone}
                  onChange={(e) => setForm({ ...form, phone: e.target.value })}
                  placeholder="0812xxxxxxxx"
                  className={INPUT_CLASS}
                />
              </div>
              <div>
                <label htmlFor="m-email" className="block text-xs font-semibold text-[#33231D] dark:text-[#F8EFE4]">
                  Email (Opsional)
                </label>
                <input
                  id="m-email"
                  type="email"
                  value={form.email}
                  onChange={(e) => setForm({ ...form, email: e.target.value })}
                  className={INPUT_CLASS}
                />
              </div>
              <div>
                <label htmlFor="m-gender" className="block text-xs font-semibold text-[#33231D] dark:text-[#F8EFE4]">
                  Jenis Kelamin
                </label>
                <select
                  id="m-gender"
                  value={form.gender}
                  onChange={(e) => setForm({ ...form, gender: e.target.value })}
                  className={INPUT_CLASS}
                >
                  <option value="">Pilih...</option>
                  <option value="Laki-laki">Laki-laki</option>
                  <option value="Perempuan">Perempuan</option>
                </select>
              </div>
              <div>
                <label htmlFor="m-birth" className="block text-xs font-semibold text-[#33231D] dark:text-[#F8EFE4]">
                  Tanggal Lahir
                </label>
                <input
                  id="m-birth"
                  type="date"
                  value={form.birthDate}
                  onChange={(e) => setForm({ ...form, birthDate: e.target.value })}
                  className={INPUT_CLASS}
                />
              </div>
              <div className="sm:col-span-2">
                <label htmlFor="m-addr" className="block text-xs font-semibold text-[#33231D] dark:text-[#F8EFE4]">
                  Alamat / Domisili
                </label>
                <input
                  id="m-addr"
                  type="text"
                  value={form.address}
                  onChange={(e) => setForm({ ...form, address: e.target.value })}
                  className={INPUT_CLASS}
                />
              </div>
              {modalMode === 'add' ? (
                <div className="sm:col-span-2">
                  <label htmlFor="m-pw" className="block text-xs font-semibold text-[#33231D] dark:text-[#F8EFE4]">
                    Password Awal Akun Member (opsional, default: wekkers2017)
                  </label>
                  <input
                    id="m-pw"
                    type="password"
                    value={form.password}
                    onChange={(e) => setForm({ ...form, password: e.target.value })}
                    className={INPUT_CLASS}
                  />
                </div>
              ) : (
                <div className="sm:col-span-2">
                  <label htmlFor="m-status" className="block text-xs font-semibold text-[#33231D] dark:text-[#F8EFE4]">
                    Status Keanggotaan
                  </label>
                  <select
                    id="m-status"
                    value={form.memberStatus}
                    onChange={(e) => setForm({ ...form, memberStatus: e.target.value as any })}
                    className={INPUT_CLASS}
                  >
                    <option value="active">Aktif</option>
                    <option value="inactive">Nonaktif</option>
                  </select>
                </div>
              )}

              <div className="sm:col-span-2 flex justify-end gap-2 pt-3">
                <button
                  type="button"
                  onClick={() => setModalMode('none')}
                  className="rounded-lg border border-[#542719]/20 px-4 py-2 text-xs font-semibold text-[#33231D] dark:border-[#FFC928]/25 dark:text-[#F8EFE4]"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="rounded-lg bg-[#C62828] px-4 py-2 text-xs font-semibold text-white hover:bg-[#8E1B1B]"
                >
                  {saving ? 'Menyimpan...' : 'Simpan Data'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Member Detail Modal */}
      {detailData && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 p-4" role="dialog" aria-modal="true">
          <div className="max-h-[90vh] w-full max-w-3xl overflow-y-auto rounded-2xl border border-[#542719]/15 bg-white p-5 sm:p-6 shadow-2xl space-y-5 dark:border-[#FFC928]/20 dark:bg-[#1F130F]">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#542719]/10 dark:border-[#FFC928]/15 pb-3">
              <div>
                <h2 className="font-display text-lg font-bold text-[#33231D] dark:text-[#F8EFE4]">
                  Detail Member · {detailData.member.fullName}
                </h2>
                <p className="font-mono-num text-xs text-[#C62828] dark:text-[#FFC928]">{detailData.member.memberCode}</p>
              </div>
              <div className="flex items-center gap-2">
                {onStartTransactionForMember && (
                  <button
                    type="button"
                    onClick={() => {
                      const target = detailData.member;
                      setDetailData(null);
                      onStartTransactionForMember(target);
                    }}
                    className="rounded-lg bg-[#C62828] px-3 py-1.5 text-xs font-semibold text-white"
                  >
                    Catat Transaksi
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setDetailData(null)}
                  aria-label="Tutup detail member"
                  className="rounded-lg p-1.5 text-[#542719]/70 hover:bg-[#FFF8E8] dark:text-[#F5E6D3]/70 dark:hover:bg-[#291913]"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            <DigitalMemberCard member={detailData.member} compact />

            <div className="grid gap-4 md:grid-cols-2">
              <div className="rounded-xl border border-[#542719]/12 dark:border-[#FFC928]/15 p-4">
                <h3 className="font-display text-sm font-bold text-[#33231D] dark:text-[#F8EFE4]">Riwayat Transaksi Terakhir</h3>
                {detailData.transactions.length === 0 ? (
                  <p className="mt-2 text-xs text-[#33231D]/65 dark:text-[#F5E6D3]/65">Belum ada transaksi.</p>
                ) : (
                  <div className="mt-2 divide-y divide-[#542719]/10 dark:divide-[#FFC928]/10 text-xs">
                    {detailData.transactions.slice(0, 6).map((t) => (
                      <div key={t.id} className="flex justify-between py-2">
                        <div>
                          <p className="font-mono-num font-bold text-[#542719] dark:text-[#FFC928]">{t.transactionCode}</p>
                          <p className="text-[#33231D]/65 dark:text-[#F5E6D3]/65">{formatDateTimeID(t.transactionDate)}</p>
                        </div>
                        <div className="text-right">
                          <p className="font-mono-num font-bold">{formatRupiah(t.total)}</p>
                          <p className="font-mono-num text-[#218838] dark:text-[#4ADE80]">+{t.pointsAwarded} poin</p>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div className="rounded-xl border border-[#542719]/12 dark:border-[#FFC928]/15 p-4">
                <h3 className="font-display text-sm font-bold text-[#33231D] dark:text-[#F8EFE4]">Mutasi Poin Terakhir</h3>
                {detailData.pointHistory.length === 0 ? (
                  <p className="mt-2 text-xs text-[#33231D]/65 dark:text-[#F5E6D3]/65">Belum ada mutasi poin.</p>
                ) : (
                  <div className="mt-2 divide-y divide-[#542719]/10 dark:divide-[#FFC928]/10 text-xs">
                    {detailData.pointHistory.slice(0, 6).map((ph) => (
                      <div key={ph.id} className="flex justify-between py-2">
                        <div className="pr-2">
                          <p className="font-medium text-[#33231D] dark:text-[#F8EFE4]">{ph.description}</p>
                          <p className="text-[#33231D]/65 dark:text-[#F5E6D3]/65">{formatDateTimeID(ph.createdAt)}</p>
                        </div>
                        <p className={`font-mono-num font-bold ${ph.points >= 0 ? 'text-[#218838] dark:text-[#4ADE80]' : 'text-[#C62828] dark:text-[#FF7B72]'}`}>
                          {ph.points >= 0 ? `+${ph.points}` : ph.points}
                        </p>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
