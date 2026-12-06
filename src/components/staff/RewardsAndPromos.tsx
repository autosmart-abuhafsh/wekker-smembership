import React, { useCallback, useEffect, useState } from 'react';
import { Check, Gift, Pencil, Plus, X } from 'lucide-react';
import { apiFetch, resolveAssetUrl } from '../../utils/api.ts';
import { formatDateID, formatDateTimeID } from '../../shared/loyalty.ts';
import type { MemberRecord, PromotionRecord, RedemptionRecord, RewardRecord, UserRole } from '../../types.ts';

const IMAGE_PRESETS = [
  { label: 'Ayam Kremes Rempah Spesial', url: '/src/assets/images/hero_ayam_kremes_1796481170086.jpg' },
  { label: 'Paket Lunch Box Wekker’s', url: '/src/assets/images/menu_lunch_box_1796481168151.jpg' },
  { label: 'Pelengkap & Es Teh Manis', url: '/src/assets/images/menu_sambal_drink_1796481168003.jpg' },
  { label: 'Paket Rame-Rame Keluarga', url: '/src/assets/images/promo_family_feast_1796481170154.jpg' },
];

const INPUT_CLASS =
  'mt-1 w-full rounded-lg border border-[#542719]/20 bg-white px-3 py-2 text-sm text-[#33231D] focus:border-[#C62828] focus:outline-none dark:border-[#FFC928]/25 dark:bg-[#291913] dark:text-[#F8EFE4]';

export const RewardManager: React.FC<{ role: UserRole }> = ({ role }) => {
  const [rewards, setRewards] = useState<RewardRecord[]>([]);
  const [showModal, setShowModal] = useState(false);
  const [editing, setEditing] = useState<RewardRecord | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [form, setForm] = useState({
    rewardName: '',
    rewardType: 'Gratis Menu',
    description: '',
    terms: 'Tunjukkan kode voucher kepada kasir sebelum transaksi.',
    image: IMAGE_PRESETS[2].url,
    requiredPoints: 5,
    quota: 50,
    validUntil: '2027-12-31',
    status: 'active' as 'active' | 'inactive',
  });

  const loadRewards = useCallback(async () => {
    try {
      const res = await apiFetch<{ rewards: RewardRecord[] }>('/api/rewards');
      setRewards(res.rewards);
    } catch (err: any) {
      setError(err.message);
    }
  }, []);

  useEffect(() => {
    loadRewards();
  }, [loadRewards]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    try {
      if (editing) {
        await apiFetch(`/api/rewards/${editing.id}`, { method: 'PUT', body: JSON.stringify(form) });
        setNotice(`Reward "${form.rewardName}" diperbarui.`);
      } else {
        await apiFetch('/api/rewards', { method: 'POST', body: JSON.stringify(form) });
        setNotice(`Reward baru "${form.rewardName}" ditambahkan.`);
      }
      setShowModal(false);
      await loadRewards();
    } catch (err: any) {
      setError(err.message);
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-extrabold text-[#33231D] dark:text-[#F8EFE4]">Katalog Hadiah & Reward</h1>
          <p className="text-sm text-[#33231D]/75 dark:text-[#F5E6D3]/75">Kelola daftar hadiah penukaran poin member Wekker’s.</p>
        </div>
        {role === 'owner' && (
          <button
            type="button"
            onClick={() => {
              setEditing(null);
              setForm({
                rewardName: '',
                rewardType: 'Gratis Menu',
                description: '',
                terms: 'Tunjukkan kode voucher kepada kasir sebelum transaksi.',
                image: IMAGE_PRESETS[2].url,
                requiredPoints: 5,
                quota: 50,
                validUntil: '2027-12-31',
                status: 'active',
              });
              setShowModal(true);
            }}
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#C62828] px-4 py-2 text-xs font-semibold text-white hover:bg-[#8E1B1B]"
          >
            <Plus className="w-4 h-4" />
            Tambah Reward
          </button>
        )}
      </div>

      {notice && <div role="status" className="rounded-xl border border-[#218838]/30 bg-[#218838]/10 px-4 py-3 text-sm text-[#218838] dark:border-[#4ADE80]/30 dark:bg-[#218838]/20 dark:text-[#86EFAC]">{notice}</div>}
      {error && <div role="alert" className="rounded-xl border border-[#C62828]/30 bg-[#C62828]/10 px-4 py-3 text-sm text-[#8E1B1B] dark:border-[#FF7B72]/35 dark:bg-[#C62828]/20 dark:text-[#FCA5A5]">{error}</div>}

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {rewards.map((rw) => (
          <div key={rw.id} className="overflow-hidden rounded-2xl border border-[#542719]/12 bg-white dark:border-[#FFC928]/15 dark:bg-[#1F130F] flex flex-col">
            <div className="aspect-[16/9] w-full overflow-hidden bg-[#FFF8E8] dark:bg-[#291913]">
              <img src={resolveAssetUrl(rw.image)} alt={rw.rewardName} className="h-full w-full object-cover transition-transform duration-300 hover:scale-105" referrerPolicy="no-referrer" />
            </div>
            <div className="flex flex-1 flex-col justify-between p-4">
              <div>
                <p className="text-xs font-medium text-[#C62828] dark:text-[#FFC928]">
                  {rw.rewardType} · Terpakai {rw.redeemedCount}/{rw.quota} ·{' '}
                  <span className={rw.status === 'active' ? 'text-[#218838] dark:text-[#4ADE80]' : 'text-[#542719] dark:text-[#F5E6D3]/60'}>
                    {rw.status === 'active' ? 'Aktif' : 'Nonaktif'}
                  </span>
                </p>
                <h2 className="mt-1 font-display text-base font-bold text-[#33231D] dark:text-[#F8EFE4]">{rw.rewardName}</h2>
                <p className="mt-1 text-xs text-[#33231D]/75 dark:text-[#F5E6D3]/75">{rw.description}</p>
              </div>
              <div className="mt-4 flex items-center justify-between border-t border-[#542719]/10 dark:border-[#FFC928]/15 pt-3">
                <span className="font-mono-num text-sm font-extrabold text-[#542719] dark:text-[#FFE47A]">{rw.requiredPoints} Poin</span>
                {role === 'owner' && (
                  <button
                    type="button"
                    onClick={() => {
                      setEditing(rw);
                      setForm({
                        rewardName: rw.rewardName,
                        rewardType: rw.rewardType,
                        description: rw.description,
                        terms: rw.terms,
                        image: rw.image,
                        requiredPoints: rw.requiredPoints,
                        quota: rw.quota,
                        validUntil: rw.validUntil,
                        status: rw.status,
                      });
                      setShowModal(true);
                    }}
                    className="inline-flex items-center gap-1 rounded-lg border border-[#542719]/20 px-2.5 py-1 text-xs font-semibold text-[#542719] dark:border-[#FFC928]/25 dark:text-[#F8EFE4]"
                  >
                    <Pencil className="w-3.5 h-3.5" />
                    Edit
                  </button>
                )}
              </div>
            </div>
          </div>
        ))}
      </div>

      {showModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 p-4" role="dialog" aria-modal="true">
          <div className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-2xl border border-[#542719]/15 bg-white p-6 shadow-2xl dark:border-[#FFC928]/20 dark:bg-[#1F130F]">
            <div className="flex items-center justify-between border-b border-[#542719]/10 dark:border-[#FFC928]/15 pb-3">
              <h2 className="font-display text-lg font-bold">{editing ? 'Edit Reward' : 'Buat Reward Baru'}</h2>
              <button type="button" onClick={() => setShowModal(false)} aria-label="Tutup modal reward" className="p-1.5">
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleSave} className="mt-4 grid gap-3 sm:grid-cols-2">
              <div className="sm:col-span-2">
                <label htmlFor="rw-name" className="block text-xs font-semibold">Nama Hadiah *</label>
                <input
                  id="rw-name"
                  type="text"
                  required
                  value={form.rewardName}
                  onChange={(e) => setForm({ ...form, rewardName: e.target.value })}
                  className={INPUT_CLASS}
                />
              </div>
              <div>
                <label htmlFor="rw-type" className="block text-xs font-semibold">Jenis Reward</label>
                <select
                  id="rw-type"
                  value={form.rewardType}
                  onChange={(e) => setForm({ ...form, rewardType: e.target.value })}
                  className={INPUT_CLASS}
                >
                  <option value="Gratis Menu">Gratis Menu</option>
                  <option value="Diskon Pembelian">Diskon Pembelian</option>
                  <option value="Voucher Belanja">Voucher Belanja</option>
                  <option value="Promo Khusus Member">Promo Khusus Member</option>
                  <option value="Hadiah Loyalitas">Hadiah Loyalitas</option>
                </select>
              </div>
              <div>
                <label htmlFor="rw-pts" className="block text-xs font-semibold">Poin Dibutuhkan *</label>
                <input
                  id="rw-pts"
                  type="number"
                  min={1}
                  required
                  value={form.requiredPoints}
                  onChange={(e) => setForm({ ...form, requiredPoints: Number(e.target.value) || 1 })}
                  className={`${INPUT_CLASS} font-mono-num`}
                />
              </div>
              <div>
                <label htmlFor="rw-quota" className="block text-xs font-semibold">Kuota Total *</label>
                <input
                  id="rw-quota"
                  type="number"
                  min={1}
                  required
                  value={form.quota}
                  onChange={(e) => setForm({ ...form, quota: Number(e.target.value) || 1 })}
                  className={`${INPUT_CLASS} font-mono-num`}
                />
              </div>
              <div>
                <label htmlFor="rw-valid" className="block text-xs font-semibold">Berlaku Sampai *</label>
                <input
                  id="rw-valid"
                  type="date"
                  required
                  value={form.validUntil}
                  onChange={(e) => setForm({ ...form, validUntil: e.target.value })}
                  className={INPUT_CLASS}
                />
              </div>
              <div className="sm:col-span-2">
                <label htmlFor="rw-desc" className="block text-xs font-semibold">Deskripsi Hadiah *</label>
                <textarea
                  id="rw-desc"
                  rows={2}
                  required
                  value={form.description}
                  onChange={(e) => setForm({ ...form, description: e.target.value })}
                  className={INPUT_CLASS}
                />
              </div>
              <div className="sm:col-span-2">
                <label htmlFor="rw-terms" className="block text-xs font-semibold">Syarat Penukaran</label>
                <input
                  id="rw-terms"
                  type="text"
                  value={form.terms}
                  onChange={(e) => setForm({ ...form, terms: e.target.value })}
                  className={INPUT_CLASS}
                />
              </div>
              <div>
                <label htmlFor="rw-img" className="block text-xs font-semibold">Gambar Reward</label>
                <select
                  id="rw-img"
                  value={form.image}
                  onChange={(e) => setForm({ ...form, image: e.target.value })}
                  className={INPUT_CLASS}
                >
                  {IMAGE_PRESETS.map((i) => (
                    <option key={i.url} value={i.url}>{i.label}</option>
                  ))}
                </select>
              </div>
              <div>
                <label htmlFor="rw-status" className="block text-xs font-semibold">Status</label>
                <select
                  id="rw-status"
                  value={form.status}
                  onChange={(e) => setForm({ ...form, status: e.target.value as any })}
                  className={INPUT_CLASS}
                >
                  <option value="active">Aktif</option>
                  <option value="inactive">Nonaktif</option>
                </select>
              </div>
              <div className="sm:col-span-2 flex justify-end gap-2 pt-2">
                <button type="button" onClick={() => setShowModal(false)} className="rounded-lg border border-[#542719]/20 px-4 py-2 text-xs font-semibold dark:border-[#FFC928]/25 dark:text-[#F8EFE4]">
                  Batal
                </button>
                <button type="submit" className="rounded-lg bg-[#C62828] px-4 py-2 text-xs font-semibold text-white">
                  Simpan Reward
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

export const RedemptionManager: React.FC = () => {
  const [redemptions, setRedemptions] = useState<RedemptionRecord[]>([]);
  const [members, setMembers] = useState<MemberRecord[]>([]);
  const [rewards, setRewards] = useState<RewardRecord[]>([]);
  const [directForm, setDirectForm] = useState({ memberId: '', rewardId: '' });
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const loadAll = useCallback(async () => {
    try {
      const [rdRes, mRes, rwRes] = await Promise.all([
        apiFetch<{ redemptions: RedemptionRecord[] }>('/api/redemptions'),
        apiFetch<{ members: MemberRecord[] }>('/api/members'),
        apiFetch<{ rewards: RewardRecord[] }>('/api/rewards'),
      ]);
      setRedemptions(rdRes.redemptions);
      setMembers(mRes.members);
      setRewards(rwRes.rewards.filter((r) => r.status === 'active'));
    } catch (err: any) {
      setError(err.message);
    }
  }, []);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const handleVerify = async (id: number, action: 'approve' | 'use' | 'reject') => {
    setError(null);
    try {
      await apiFetch(`/api/redemptions/${id}/verify`, {
        method: 'POST',
        body: JSON.stringify({ action }),
      });
      setNotice(
        action === 'approve'
          ? 'Penukaran disetujui dan saldo poin member otomatis dipotong.'
          : action === 'use'
            ? 'Voucher reward ditandai sudah digunakan.'
            : 'Pengajuan penukaran ditolak.',
      );
      await loadAll();
    } catch (err: any) {
      setError(err.message);
    }
  };

  const handleDirectRedeem = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    try {
      const res = await apiFetch<{ redemptionCode: string }>('/api/redemptions/create-direct', {
        method: 'POST',
        body: JSON.stringify({ memberId: Number(directForm.memberId), rewardId: Number(directForm.rewardId) }),
      });
      setNotice(`Penukaran langsung di kasir berhasil (${res.redemptionCode}). Poin telah dipotong.`);
      setDirectForm({ memberId: '', rewardId: '' });
      await loadAll();
    } catch (err: any) {
      setError(err.message);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl font-extrabold text-[#33231D] dark:text-[#F8EFE4]">Verifikasi & Penukaran Reward</h1>
        <p className="text-sm text-[#33231D]/75 dark:text-[#F5E6D3]/75">
          Setujui pengajuan penukaran member atau proses penukaran poin langsung di meja kasir.
        </p>
      </div>

      {notice && <div role="status" className="rounded-xl border border-[#218838]/30 bg-[#218838]/10 px-4 py-3 text-sm text-[#218838] dark:border-[#4ADE80]/30 dark:bg-[#218838]/20 dark:text-[#86EFAC]">{notice}</div>}
      {error && <div role="alert" className="rounded-xl border border-[#C62828]/30 bg-[#C62828]/10 px-4 py-3 text-sm text-[#8E1B1B] dark:border-[#FF7B72]/35 dark:bg-[#C62828]/20 dark:text-[#FCA5A5]">{error}</div>}

      {/* Direct Cashier Redemption */}
      <form onSubmit={handleDirectRedeem} className="rounded-2xl border border-[#542719]/12 bg-white p-5 dark:border-[#FFC928]/15 dark:bg-[#1F130F]">
        <h2 className="flex items-center gap-2 font-display text-base font-bold text-[#33231D] dark:text-[#F8EFE4]">
          <Gift className="w-4 h-4 text-[#C62828] dark:text-[#FFC928]" />
          Tukar Reward Langsung di Kasir
        </h2>
        <div className="mt-3 grid gap-3 sm:grid-cols-3">
          <select
            aria-label="Pilih member untuk tukar reward"
            required
            value={directForm.memberId}
            onChange={(e) => setDirectForm({ ...directForm, memberId: e.target.value })}
            className="rounded-lg border border-[#542719]/20 bg-white px-3 py-2 text-sm text-[#33231D] dark:border-[#FFC928]/25 dark:bg-[#291913] dark:text-[#F8EFE4]"
          >
            <option value="">Pilih member...</option>
            {members.map((m) => (
              <option key={m.id} value={m.id}>
                {m.memberCode} — {m.fullName} ({m.pointsBalance} poin)
              </option>
            ))}
          </select>
          <select
            aria-label="Pilih reward"
            required
            value={directForm.rewardId}
            onChange={(e) => setDirectForm({ ...directForm, rewardId: e.target.value })}
            className="rounded-lg border border-[#542719]/20 bg-white px-3 py-2 text-sm text-[#33231D] dark:border-[#FFC928]/25 dark:bg-[#291913] dark:text-[#F8EFE4]"
          >
            <option value="">Pilih hadiah reward...</option>
            {rewards.map((r) => (
              <option key={r.id} value={r.id}>
                {r.rewardName} ({r.requiredPoints} poin)
              </option>
            ))}
          </select>
          <button
            type="submit"
            className="rounded-lg bg-[#C62828] px-4 py-2 text-xs font-semibold text-white hover:bg-[#8E1B1B]"
          >
            Proses Penukaran
          </button>
        </div>
      </form>

      {/* Queue Table */}
      <div className="overflow-hidden rounded-2xl border border-[#542719]/12 bg-white dark:border-[#FFC928]/15 dark:bg-[#1F130F]">
        {redemptions.length === 0 ? (
          <div className="p-8 text-center text-sm text-[#33231D]/70 dark:text-[#F5E6D3]/70">Belum ada pengajuan penukaran reward.</div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-[#542719]/12 bg-[#FFF8E8]/60 text-xs font-semibold text-[#542719] dark:border-[#FFC928]/15 dark:bg-[#291913] dark:text-[#FFC928]">
                <tr>
                  <th className="px-4 py-3">Kode Voucher</th>
                  <th className="px-4 py-3">Member</th>
                  <th className="px-4 py-3">Reward</th>
                  <th className="px-4 py-3 text-right">Poin</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3">Tanggal</th>
                  <th className="px-4 py-3 text-right">Aksi Verifikasi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#542719]/10 dark:divide-[#FFC928]/10">
                {redemptions.map((rd) => (
                  <tr key={rd.id}>
                    <td className="px-4 py-3 font-mono-num text-xs font-bold text-[#C62828] dark:text-[#FFC928] whitespace-nowrap">{rd.redemptionCode}</td>
                    <td className="px-4 py-3 text-xs whitespace-nowrap">
                      <p className="font-semibold">{rd.memberName}</p>
                      <p className="font-mono-num text-[#542719]/70 dark:text-[#F5E6D3]/65">{rd.memberCode}</p>
                    </td>
                    <td className="px-4 py-3 text-xs font-medium">{rd.rewardName}</td>
                    <td className="px-4 py-3 text-right font-mono-num font-bold">{rd.pointsUsed}</td>
                    <td className="px-4 py-3 text-xs font-bold whitespace-nowrap">
                      <span
                        className={
                          rd.redemptionStatus === 'approved' || rd.redemptionStatus === 'used'
                            ? 'text-[#218838] dark:text-[#4ADE80]'
                            : rd.redemptionStatus === 'rejected'
                              ? 'text-[#C62828] dark:text-[#FF7B72]'
                              : 'text-[#542719] dark:text-[#FFE47A]'
                        }
                      >
                        {rd.redemptionStatus === 'pending'
                          ? 'Menunggu Verifikasi'
                          : rd.redemptionStatus === 'approved'
                            ? 'Disetujui'
                            : rd.redemptionStatus === 'used'
                              ? 'Dipakai'
                              : 'Ditolak'}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-xs text-[#33231D]/70 dark:text-[#F5E6D3]/70 whitespace-nowrap">
                      {formatDateTimeID(rd.createdAt)}
                    </td>
                    <td className="px-4 py-3 text-right whitespace-nowrap">
                      {rd.redemptionStatus === 'pending' && (
                        <div className="inline-flex gap-1.5">
                          <button
                            type="button"
                            onClick={() => handleVerify(rd.id, 'approve')}
                            className="inline-flex items-center gap-1 rounded-lg bg-[#218838] px-2.5 py-1.5 text-xs font-semibold text-white hover:bg-[#19692c]"
                          >
                            <Check className="w-3.5 h-3.5" />
                            Setujui
                          </button>
                          <button
                            type="button"
                            onClick={() => handleVerify(rd.id, 'reject')}
                            className="rounded-lg border border-[#C62828]/30 px-2.5 py-1.5 text-xs font-semibold text-[#C62828] dark:border-[#FF7B72]/35 dark:text-[#FF7B72]"
                          >
                            Tolak
                          </button>
                        </div>
                      )}
                      {rd.redemptionStatus === 'approved' && (
                        <button
                          type="button"
                          onClick={() => handleVerify(rd.id, 'use')}
                          className="rounded-lg bg-[#542719] px-3 py-1.5 text-xs font-semibold text-[#FFF8E8] dark:bg-[#FFC928] dark:text-[#24100A]"
                        >
                          Tandai Dipakai
                        </button>
                      )}
                    </td>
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

export const PromotionManager: React.FC<{ role: UserRole }> = ({ role }) => {
  const [promos, setPromos] = useState<PromotionRecord[]>([]);
  const [showModal, setShowModal] = useState(false);
  const [editing, setEditing] = useState<PromotionRecord | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [form, setForm] = useState({
    title: '',
    category: 'Promo Menu',
    description: '',
    terms: 'Berlaku untuk member resmi Wekker’s.',
    image: IMAGE_PRESETS[3].url,
    startDate: new Date().toISOString().slice(0, 10),
    endDate: '2027-12-31',
    status: 'published' as 'published' | 'draft',
  });

  const loadPromos = useCallback(async () => {
    try {
      const res = await apiFetch<{ promotions: PromotionRecord[] }>('/api/promotions');
      setPromos(res.promotions);
    } catch (err: any) {
      setError(err.message);
    }
  }, []);

  useEffect(() => {
    loadPromos();
  }, [loadPromos]);

  const canEdit = role === 'owner' || role === 'admin';

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    try {
      if (editing) {
        await apiFetch(`/api/promotions/${editing.id}`, { method: 'PUT', body: JSON.stringify(form) });
        setNotice(`Promosi "${form.title}" diperbarui.`);
      } else {
        await apiFetch('/api/promotions', { method: 'POST', body: JSON.stringify(form) });
        setNotice(`Promosi baru "${form.title}" dibuat.`);
      }
      setShowModal(false);
      await loadPromos();
    } catch (err: any) {
      setError(err.message);
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-extrabold text-[#33231D] dark:text-[#F8EFE4]">Promosi & Pengumuman Member</h1>
          <p className="text-sm text-[#33231D]/75 dark:text-[#F5E6D3]/75">Publikasikan promo menu, diskon member, dan informasi restoran.</p>
        </div>
        {canEdit && (
          <button
            type="button"
            onClick={() => {
              setEditing(null);
              setForm({
                title: '',
                category: 'Promo Menu',
                description: '',
                terms: 'Berlaku untuk member resmi Wekker’s.',
                image: IMAGE_PRESETS[3].url,
                startDate: new Date().toISOString().slice(0, 10),
                endDate: '2027-12-31',
                status: 'published',
              });
              setShowModal(true);
            }}
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#C62828] px-4 py-2 text-xs font-semibold text-white hover:bg-[#8E1B1B]"
          >
            <Plus className="w-4 h-4" />
            Buat Promo Baru
          </button>
        )}
      </div>

      {notice && <div role="status" className="rounded-xl border border-[#218838]/30 bg-[#218838]/10 px-4 py-3 text-sm text-[#218838] dark:border-[#4ADE80]/30 dark:bg-[#218838]/20 dark:text-[#86EFAC]">{notice}</div>}
      {error && <div role="alert" className="rounded-xl border border-[#C62828]/30 bg-[#C62828]/10 px-4 py-3 text-sm text-[#8E1B1B] dark:border-[#FF7B72]/35 dark:bg-[#C62828]/20 dark:text-[#FCA5A5]">{error}</div>}

      <div className="grid gap-5 md:grid-cols-2">
        {promos.map((pr) => (
          <div key={pr.id} className="overflow-hidden rounded-2xl border border-[#542719]/12 bg-white dark:border-[#FFC928]/15 dark:bg-[#1F130F] flex flex-col">
            <div className="aspect-[16/9] w-full overflow-hidden bg-[#FFF8E8] dark:bg-[#291913]">
              <img src={resolveAssetUrl(pr.image)} alt={pr.title} className="h-full w-full object-cover transition-transform duration-300 hover:scale-105" referrerPolicy="no-referrer" />
            </div>
            <div className="flex flex-1 flex-col justify-between p-5">
              <div>
                <p className="text-xs font-semibold text-[#C62828] dark:text-[#FFC928]">
                  {pr.category} · {formatDateID(pr.startDate)} – {formatDateID(pr.endDate)} ·{' '}
                  <span className={pr.status === 'published' ? 'text-[#218838] dark:text-[#4ADE80]' : 'text-[#542719] dark:text-[#F5E6D3]/60'}>
                    {pr.status === 'published' ? 'Dipublikasikan' : 'Draft'}
                  </span>
                </p>
                <h2 className="mt-1 font-display text-lg font-bold text-[#33231D] dark:text-[#F8EFE4]">{pr.title}</h2>
                <p className="mt-2 text-sm text-[#33231D]/75 dark:text-[#F5E6D3]/75">{pr.description}</p>
              </div>
              {canEdit && (
                <div className="mt-4 flex justify-end border-t border-[#542719]/10 dark:border-[#FFC928]/15 pt-3">
                  <button
                    type="button"
                    onClick={() => {
                      setEditing(pr);
                      setForm({
                        title: pr.title,
                        category: pr.category,
                        description: pr.description,
                        terms: pr.terms,
                        image: pr.image,
                        startDate: pr.startDate,
                        endDate: pr.endDate,
                        status: pr.status,
                      });
                      setShowModal(true);
                    }}
                    className="inline-flex items-center gap-1 rounded-lg border border-[#542719]/20 px-3 py-1.5 text-xs font-semibold text-[#542719] dark:border-[#FFC928]/25 dark:text-[#F8EFE4]"
                  >
                    <Pencil className="w-3.5 h-3.5" />
                    Edit Promo
                  </button>
                </div>
              )}
            </div>
          </div>
        ))}
      </div>

      {showModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 p-4" role="dialog" aria-modal="true">
          <div className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-2xl border border-[#542719]/15 bg-white p-6 shadow-2xl dark:border-[#FFC928]/20 dark:bg-[#1F130F]">
            <div className="flex items-center justify-between border-b border-[#542719]/10 dark:border-[#FFC928]/15 pb-3">
              <h2 className="font-display text-lg font-bold">{editing ? 'Edit Promo' : 'Buat Promo & Pengumuman'}</h2>
              <button type="button" onClick={() => setShowModal(false)} aria-label="Tutup modal promo" className="p-1.5">
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleSave} className="mt-4 grid gap-3 sm:grid-cols-2">
              <div className="sm:col-span-2">
                <label htmlFor="pr-title" className="block text-xs font-semibold">Judul Promo *</label>
                <input
                  id="pr-title"
                  type="text"
                  required
                  value={form.title}
                  onChange={(e) => setForm({ ...form, title: e.target.value })}
                  className={INPUT_CLASS}
                />
              </div>
              <div>
                <label htmlFor="pr-cat" className="block text-xs font-semibold">Kategori Pengumuman</label>
                <select
                  id="pr-cat"
                  value={form.category}
                  onChange={(e) => setForm({ ...form, category: e.target.value })}
                  className={INPUT_CLASS}
                >
                  <option value="Promo Menu">Promo Menu</option>
                  <option value="Diskon Khusus Member">Diskon Khusus Member</option>
                  <option value="Reward Terbaru">Reward Terbaru</option>
                  <option value="Informasi Restoran">Informasi Restoran</option>
                  <option value="Program Loyalitas">Program Loyalitas</option>
                </select>
              </div>
              <div>
                <label htmlFor="pr-status" className="block text-xs font-semibold">Status Publikasi</label>
                <select
                  id="pr-status"
                  value={form.status}
                  onChange={(e) => setForm({ ...form, status: e.target.value as any })}
                  className={INPUT_CLASS}
                >
                  <option value="published">Dipublikasikan</option>
                  <option value="draft">Draft</option>
                </select>
              </div>
              <div>
                <label htmlFor="pr-start" className="block text-xs font-semibold">Tanggal Mulai</label>
                <input
                  id="pr-start"
                  type="date"
                  value={form.startDate}
                  onChange={(e) => setForm({ ...form, startDate: e.target.value })}
                  className={INPUT_CLASS}
                />
              </div>
              <div>
                <label htmlFor="pr-end" className="block text-xs font-semibold">Tanggal Berakhir</label>
                <input
                  id="pr-end"
                  type="date"
                  value={form.endDate}
                  onChange={(e) => setForm({ ...form, endDate: e.target.value })}
                  className={INPUT_CLASS}
                />
              </div>
              <div className="sm:col-span-2">
                <label htmlFor="pr-desc" className="block text-xs font-semibold">Deskripsi Promo *</label>
                <textarea
                  id="pr-desc"
                  rows={2}
                  required
                  value={form.description}
                  onChange={(e) => setForm({ ...form, description: e.target.value })}
                  className={INPUT_CLASS}
                />
              </div>
              <div className="sm:col-span-2">
                <label htmlFor="pr-terms" className="block text-xs font-semibold">Syarat & Ketentuan</label>
                <input
                  id="pr-terms"
                  type="text"
                  value={form.terms}
                  onChange={(e) => setForm({ ...form, terms: e.target.value })}
                  className={INPUT_CLASS}
                />
              </div>
              <div className="sm:col-span-2">
                <label htmlFor="pr-img" className="block text-xs font-semibold">Gambar Banner Promo</label>
                <select
                  id="pr-img"
                  value={form.image}
                  onChange={(e) => setForm({ ...form, image: e.target.value })}
                  className={INPUT_CLASS}
                >
                  {IMAGE_PRESETS.map((i) => (
                    <option key={i.url} value={i.url}>{i.label}</option>
                  ))}
                </select>
              </div>
              <div className="sm:col-span-2 flex justify-end gap-2 pt-2">
                <button type="button" onClick={() => setShowModal(false)} className="rounded-lg border border-[#542719]/20 px-4 py-2 text-xs font-semibold dark:border-[#FFC928]/25 dark:text-[#F8EFE4]">
                  Batal
                </button>
                <button type="submit" className="rounded-lg bg-[#C62828] px-4 py-2 text-xs font-semibold text-white">
                  Simpan Promo
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
