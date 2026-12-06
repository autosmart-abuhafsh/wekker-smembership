import React, { useCallback, useEffect, useState } from 'react';
import { Pencil, Plus, Save, SlidersHorizontal, X } from 'lucide-react';
import { apiFetch, resolveAssetUrl } from '../../utils/api.ts';
import { formatDateTimeID, formatRupiah, type PointSettingsRule } from '../../shared/loyalty.ts';
import type { MemberRecord, PointHistoryRecord, ProductItem, UserRole } from '../../types.ts';

const IMAGE_PRESETS = [
  { label: 'Ayam Kremes Rempah Spesial', url: '/src/assets/images/hero_ayam_kremes_1796481170086.jpg' },
  { label: 'Paket Lunch Box Wekker’s', url: '/src/assets/images/menu_lunch_box_1796481168151.jpg' },
  { label: 'Pelengkap & Es Teh Manis', url: '/src/assets/images/menu_sambal_drink_1796481168003.jpg' },
  { label: 'Paket Rame-Rame Keluarga', url: '/src/assets/images/promo_family_feast_1796481170154.jpg' },
];

const INPUT_CLASS =
  'mt-1 w-full rounded-lg border border-[#542719]/20 bg-white px-3 py-2 text-sm text-[#33231D] focus:border-[#C62828] focus:outline-none disabled:bg-[#FFF8E8] dark:border-[#FFC928]/25 dark:bg-[#291913] dark:text-[#F8EFE4] dark:disabled:bg-[#180E0A]';

export const ProductManager: React.FC<{ role: UserRole }> = ({ role }) => {
  const [products, setProducts] = useState<ProductItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const [showModal, setShowModal] = useState(false);
  const [editing, setEditing] = useState<ProductItem | null>(null);
  const [form, setForm] = useState({
    productName: '',
    category: 'Lunch Box',
    price: 25000,
    image: IMAGE_PRESETS[1].url,
    status: 'active' as 'active' | 'inactive',
  });

  const loadProducts = useCallback(async () => {
    setLoading(true);
    try {
      const res = await apiFetch<{ products: ProductItem[] }>('/api/products');
      setProducts(res.products);
    } catch (err: any) {
      setError(err.message || 'Gagal memuat daftar menu.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadProducts();
  }, [loadProducts]);

  const canEdit = role === 'owner' || role === 'admin';

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    try {
      if (editing) {
        await apiFetch(`/api/products/${editing.id}`, { method: 'PUT', body: JSON.stringify(form) });
        setNotice(`Menu "${form.productName}" berhasil diperbarui.`);
      } else {
        await apiFetch('/api/products', { method: 'POST', body: JSON.stringify(form) });
        setNotice(`Menu baru "${form.productName}" ditambahkan.`);
      }
      setShowModal(false);
      await loadProducts();
    } catch (err: any) {
      setError(err.message || 'Gagal menyimpan produk.');
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-extrabold text-[#33231D] dark:text-[#F8EFE4]">Daftar Produk & Menu Wekker’s</h1>
          <p className="text-sm text-[#33231D]/75 dark:text-[#F5E6D3]/75">Kelola item menu Special Ayam Kremes Rempah yang tersedia di kasir.</p>
        </div>
        {canEdit && (
          <button
            type="button"
            onClick={() => {
              setEditing(null);
              setForm({
                productName: '',
                category: 'Lunch Box',
                price: 25000,
                image: IMAGE_PRESETS[1].url,
                status: 'active',
              });
              setShowModal(true);
            }}
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#C62828] px-4 py-2 text-xs font-semibold text-white hover:bg-[#8E1B1B]"
          >
            <Plus className="w-4 h-4" />
            Tambah Menu
          </button>
        )}
      </div>

      {notice && <div role="status" className="rounded-xl border border-[#218838]/30 bg-[#218838]/10 px-4 py-3 text-sm text-[#218838] dark:border-[#4ADE80]/30 dark:bg-[#218838]/20 dark:text-[#86EFAC]">{notice}</div>}
      {error && <div role="alert" className="rounded-xl border border-[#C62828]/30 bg-[#C62828]/10 px-4 py-3 text-sm text-[#8E1B1B] dark:border-[#FF7B72]/35 dark:bg-[#C62828]/20 dark:text-[#FCA5A5]">{error}</div>}

      {loading ? (
        <div className="text-sm text-[#33231D]/70 dark:text-[#F5E6D3]/70">Memuat menu...</div>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {products.map((p) => (
            <div key={p.id} className="overflow-hidden rounded-2xl border border-[#542719]/12 bg-white dark:border-[#FFC928]/15 dark:bg-[#1F130F] flex flex-col">
              <div className="aspect-[4/3] w-full overflow-hidden bg-[#FFF8E8] dark:bg-[#291913]">
                <img src={resolveAssetUrl(p.image)} alt={p.productName} className="h-full w-full object-cover transition-transform duration-300 hover:scale-105" referrerPolicy="no-referrer" />
              </div>
              <div className="flex flex-1 flex-col justify-between p-4">
                <div>
                  <p className="text-xs font-medium text-[#542719]/70 dark:text-[#F5E6D3]/65">
                    {p.category} ·{' '}
                    <span className={p.status === 'active' ? 'text-[#218838] dark:text-[#4ADE80] font-semibold' : 'text-[#C62828] dark:text-[#FF7B72] font-semibold'}>
                      {p.status === 'active' ? 'Aktif' : 'Nonaktif'}
                    </span>
                  </p>
                  <h2 className="mt-1 font-display text-base font-bold text-[#33231D] dark:text-[#F8EFE4]">{p.productName}</h2>
                </div>
                <div className="mt-3 flex items-center justify-between pt-2 border-t border-[#542719]/10 dark:border-[#FFC928]/15">
                  <span className="font-mono-num text-base font-extrabold text-[#C62828] dark:text-[#FFC928]">{formatRupiah(p.price)}</span>
                  {canEdit && (
                    <button
                      type="button"
                      onClick={() => {
                        setEditing(p);
                        setForm({
                          productName: p.productName,
                          category: p.category,
                          price: p.price,
                          image: p.image,
                          status: p.status,
                        });
                        setShowModal(true);
                      }}
                      className="inline-flex items-center gap-1 rounded-lg border border-[#542719]/20 px-2.5 py-1 text-xs font-semibold text-[#542719] hover:bg-[#FFF8E8] dark:border-[#FFC928]/25 dark:text-[#F8EFE4] dark:hover:bg-[#291913]"
                    >
                      <Pencil className="w-3.5 h-3.5" />
                      Ubah
                    </button>
                  )}
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {showModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 p-4" role="dialog" aria-modal="true">
          <div className="w-full max-w-md rounded-2xl border border-[#542719]/15 bg-white p-6 shadow-2xl dark:border-[#FFC928]/20 dark:bg-[#1F130F]">
            <div className="flex items-center justify-between border-b border-[#542719]/10 dark:border-[#FFC928]/15 pb-3">
              <h2 className="font-display text-lg font-bold text-[#33231D] dark:text-[#F8EFE4]">{editing ? 'Edit Menu' : 'Tambah Menu Baru'}</h2>
              <button type="button" onClick={() => setShowModal(false)} aria-label="Tutup modal produk" className="p-1.5 dark:text-[#F5E6D3]">
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleSave} className="mt-4 space-y-3.5">
              <div>
                <label htmlFor="p-name" className="block text-xs font-semibold">Nama Menu *</label>
                <input
                  id="p-name"
                  type="text"
                  required
                  value={form.productName}
                  onChange={(e) => setForm({ ...form, productName: e.target.value })}
                  className={INPUT_CLASS}
                />
              </div>
              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label htmlFor="p-cat" className="block text-xs font-semibold">Kategori</label>
                  <select
                    id="p-cat"
                    value={form.category}
                    onChange={(e) => setForm({ ...form, category: e.target.value })}
                    className={INPUT_CLASS}
                  >
                    <option value="Lunch Box">Lunch Box</option>
                    <option value="Menu Utama">Menu Utama</option>
                    <option value="Paket Rame-Rame">Paket Rame-Rame</option>
                    <option value="Pelengkap">Pelengkap</option>
                    <option value="Minuman">Minuman</option>
                  </select>
                </div>
                <div>
                  <label htmlFor="p-price" className="block text-xs font-semibold">Harga Satuan (Rp) *</label>
                  <input
                    id="p-price"
                    type="number"
                    min={500}
                    required
                    value={form.price}
                    onChange={(e) => setForm({ ...form, price: Number(e.target.value) || 0 })}
                    className={`${INPUT_CLASS} font-mono-num`}
                  />
                </div>
              </div>
              <div>
                <label htmlFor="p-img" className="block text-xs font-semibold">Foto Hidangan</label>
                <select
                  id="p-img"
                  value={form.image}
                  onChange={(e) => setForm({ ...form, image: e.target.value })}
                  className={INPUT_CLASS}
                >
                  {IMAGE_PRESETS.map((img) => (
                    <option key={img.url} value={img.url}>{img.label}</option>
                  ))}
                </select>
              </div>
              <div>
                <label htmlFor="p-status" className="block text-xs font-semibold">Status Menu</label>
                <select
                  id="p-status"
                  value={form.status}
                  onChange={(e) => setForm({ ...form, status: e.target.value as any })}
                  className={INPUT_CLASS}
                >
                  <option value="active">Aktif</option>
                  <option value="inactive">Nonaktif</option>
                </select>
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button type="button" onClick={() => setShowModal(false)} className="rounded-lg border border-[#542719]/20 px-4 py-2 text-xs font-semibold dark:border-[#FFC928]/25 dark:text-[#F8EFE4]">
                  Batal
                </button>
                <button type="submit" className="rounded-lg bg-[#C62828] px-4 py-2 text-xs font-semibold text-white">
                  Simpan Menu
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

export const LoyaltyManager: React.FC<{ role: UserRole }> = ({ role }) => {
  const [settings, setSettings] = useState<PointSettingsRule | null>(null);
  const [history, setHistory] = useState<PointHistoryRecord[]>([]);
  const [members, setMembers] = useState<MemberRecord[]>([]);
  const [adjustForm, setAdjustForm] = useState({ memberId: '', points: 0, reason: '' });
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const loadData = useCallback(async () => {
    try {
      const [sRes, hRes, mRes] = await Promise.all([
        apiFetch<{ pointSettings: PointSettingsRule }>('/api/loyalty/settings'),
        apiFetch<{ history: PointHistoryRecord[] }>('/api/loyalty/history'),
        apiFetch<{ members: MemberRecord[] }>('/api/members'),
      ]);
      setSettings(sRes.pointSettings);
      setHistory(hRes.history);
      setMembers(mRes.members);
    } catch (err: any) {
      setError(err.message || 'Gagal memuat aturan poin.');
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!settings) return;
    setError(null);
    try {
      const res = await apiFetch<{ pointSettings: PointSettingsRule }>('/api/loyalty/settings', {
        method: 'PUT',
        body: JSON.stringify(settings),
      });
      setSettings(res.pointSettings);
      setNotice('Pengaturan skema poin loyalitas berhasil diperbarui.');
    } catch (err: any) {
      setError(err.message || 'Gagal menyimpan pengaturan poin.');
    }
  };

  const handleAdjustPoints = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    try {
      await apiFetch('/api/loyalty/adjust', {
        method: 'POST',
        body: JSON.stringify({
          memberId: Number(adjustForm.memberId),
          points: Number(adjustForm.points),
          reason: adjustForm.reason,
        }),
      });
      setNotice('Penyesuaian poin manual tercatat di buku besar dan audit log.');
      setAdjustForm({ memberId: '', points: 0, reason: '' });
      await loadData();
    } catch (err: any) {
      setError(err.message || 'Gagal menyesuaikan poin.');
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl font-extrabold text-[#33231D] dark:text-[#F8EFE4]">Sistem Poin Loyalitas</h1>
        <p className="text-sm text-[#33231D]/75 dark:text-[#F5E6D3]/75">
          Konfigurasi rumus perolehan poin otomatis dan pantau seluruh mutasi buku besar poin pelanggan.
        </p>
      </div>

      {notice && <div role="status" className="rounded-xl border border-[#218838]/30 bg-[#218838]/10 px-4 py-3 text-sm text-[#218838] dark:border-[#4ADE80]/30 dark:bg-[#218838]/20 dark:text-[#86EFAC]">{notice}</div>}
      {error && <div role="alert" className="rounded-xl border border-[#C62828]/30 bg-[#C62828]/10 px-4 py-3 text-sm text-[#8E1B1B] dark:border-[#FF7B72]/35 dark:bg-[#C62828]/20 dark:text-[#FCA5A5]">{error}</div>}

      {settings && (
        <div className="grid gap-6 lg:grid-cols-12">
          <form onSubmit={handleSaveSettings} className="rounded-2xl border border-[#542719]/12 bg-white p-5 sm:p-6 space-y-4 dark:border-[#FFC928]/15 dark:bg-[#1F130F] lg:col-span-7">
            <div className="flex items-center justify-between border-b border-[#542719]/10 dark:border-[#FFC928]/15 pb-3">
              <h2 className="font-display text-base font-bold text-[#33231D] dark:text-[#F8EFE4]">Aturan Perolehan Poin</h2>
              <span className={`text-xs font-bold ${settings.activeStatus ? 'text-[#218838] dark:text-[#4ADE80]' : 'text-[#C62828] dark:text-[#FF7B72]'}`}>
                {settings.activeStatus ? 'Program Aktif' : 'Program Dijeda'}
              </span>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label htmlFor="ps-base" className="block text-xs font-semibold">Nominal Kelipatan (Rp)</label>
                <input
                  id="ps-base"
                  type="number"
                  min={1000}
                  disabled={role !== 'owner'}
                  value={settings.pointBaseAmount}
                  onChange={(e) => setSettings({ ...settings, pointBaseAmount: Number(e.target.value) || 25000 })}
                  className={`${INPUT_CLASS} font-mono-num`}
                />
              </div>
              <div>
                <label htmlFor="ps-val" className="block text-xs font-semibold">Poin per Kelipatan</label>
                <input
                  id="ps-val"
                  type="number"
                  min={1}
                  disabled={role !== 'owner'}
                  value={settings.pointValue}
                  onChange={(e) => setSettings({ ...settings, pointValue: Number(e.target.value) || 1 })}
                  className={`${INPUT_CLASS} font-mono-num`}
                />
              </div>
              <div>
                <label htmlFor="ps-min" className="block text-xs font-semibold">Minimal Transaksi (Rp)</label>
                <input
                  id="ps-min"
                  type="number"
                  min={0}
                  disabled={role !== 'owner'}
                  value={settings.minimumPurchase}
                  onChange={(e) => setSettings({ ...settings, minimumPurchase: Number(e.target.value) || 0 })}
                  className={`${INPUT_CLASS} font-mono-num`}
                />
              </div>
              <div>
                <label htmlFor="ps-max" className="block text-xs font-semibold">Maks. Poin / Transaksi (0 = tanpa batas)</label>
                <input
                  id="ps-max"
                  type="number"
                  min={0}
                  disabled={role !== 'owner'}
                  value={settings.maxPointsPerTx}
                  onChange={(e) => setSettings({ ...settings, maxPointsPerTx: Number(e.target.value) || 0 })}
                  className={`${INPUT_CLASS} font-mono-num`}
                />
              </div>
              <div>
                <label htmlFor="ps-rule" className="block text-xs font-semibold">Dasar Perhitungan Diskon</label>
                <select
                  id="ps-rule"
                  disabled={role !== 'owner'}
                  value={settings.calculationRule}
                  onChange={(e) => setSettings({ ...settings, calculationRule: e.target.value as any })}
                  className={INPUT_CLASS}
                >
                  <option value="after_discount">Setelah Diskon (Total Bayar)</option>
                  <option value="before_discount">Sebelum Diskon (Subtotal)</option>
                </select>
              </div>
              <div className="flex items-end">
                <label className="flex items-center gap-2 text-sm font-semibold text-[#33231D] dark:text-[#F8EFE4]">
                  <input
                    type="checkbox"
                    disabled={role !== 'owner'}
                    checked={settings.activeStatus}
                    onChange={(e) => setSettings({ ...settings, activeStatus: e.target.checked })}
                    className="h-4 w-4 accent-[#C62828]"
                  />
                  Aktifkan Program Poin
                </label>
              </div>
            </div>

            {role === 'owner' ? (
              <button
                type="submit"
                className="inline-flex items-center gap-2 rounded-lg bg-[#C62828] px-4 py-2.5 text-xs font-semibold text-white hover:bg-[#8E1B1B]"
              >
                <Save className="w-4 h-4" />
                Simpan Pengaturan Poin
              </button>
            ) : (
              <p className="text-xs text-[#542719]/75 dark:text-[#F5E6D3]/70">Hanya Owner yang dapat mengubah aturan perolehan poin.</p>
            )}
          </form>

          <div className="rounded-2xl border border-[#542719]/12 bg-white p-5 sm:p-6 dark:border-[#FFC928]/15 dark:bg-[#1F130F] lg:col-span-5">
            <h2 className="flex items-center gap-2 font-display text-base font-bold text-[#33231D] dark:text-[#F8EFE4]">
              <SlidersHorizontal className="w-4 h-4 text-[#C62828] dark:text-[#FFC928]" />
              Penyesuaian Poin Manual (Otoritas Owner)
            </h2>
            {role !== 'owner' ? (
              <p className="mt-3 text-sm text-[#33231D]/70 dark:text-[#F5E6D3]/70">
                Demi integritas saldo poin, penyesuaian manual hanya dapat dilakukan oleh akun Owner dengan alasan tercatat di audit log.
              </p>
            ) : (
              <form onSubmit={handleAdjustPoints} className="mt-4 space-y-3">
                <div>
                  <label htmlFor="adj-member" className="block text-xs font-semibold">Pilih Member</label>
                  <select
                    id="adj-member"
                    required
                    value={adjustForm.memberId}
                    onChange={(e) => setAdjustForm({ ...adjustForm, memberId: e.target.value })}
                    className={INPUT_CLASS}
                  >
                    <option value="">Pilih member...</option>
                    {members.map((m) => (
                      <option key={m.id} value={m.id}>
                        {m.memberCode} — {m.fullName} (Saldo: {m.pointsBalance})
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label htmlFor="adj-pts" className="block text-xs font-semibold">
                    Jumlah Poin (+ tambah / - kurang)
                  </label>
                  <input
                    id="adj-pts"
                    type="number"
                    required
                    value={adjustForm.points}
                    onChange={(e) => setAdjustForm({ ...adjustForm, points: Number(e.target.value) || 0 })}
                    className={`${INPUT_CLASS} font-mono-num`}
                  />
                </div>
                <div>
                  <label htmlFor="adj-reason" className="block text-xs font-semibold">Alasan Wajib (Audit Log)</label>
                  <input
                    id="adj-reason"
                    type="text"
                    required
                    minLength={4}
                    value={adjustForm.reason}
                    onChange={(e) => setAdjustForm({ ...adjustForm, reason: e.target.value })}
                    placeholder="Contoh: Bonus ulang tahun member / koreksi input"
                    className={INPUT_CLASS}
                  />
                </div>
                <button
                  type="submit"
                  className="w-full rounded-lg bg-[#542719] py-2.5 text-xs font-semibold text-[#FFF8E8] hover:bg-[#3b1b11] dark:bg-[#FFC928] dark:text-[#24100A] dark:hover:bg-[#FFD83D]"
                >
                  Terapkan Penyesuaian Poin
                </button>
              </form>
            )}
          </div>
        </div>
      )}

      {/* Point Ledger History */}
      <div className="rounded-2xl border border-[#542719]/12 bg-white p-5 sm:p-6 dark:border-[#FFC928]/15 dark:bg-[#1F130F]">
        <h2 className="font-display text-lg font-bold text-[#33231D] dark:text-[#F8EFE4]">Buku Besar Mutasi Poin</h2>
        {history.length === 0 ? (
          <p className="mt-3 text-sm text-[#33231D]/70 dark:text-[#F5E6D3]/70">Belum ada riwayat mutasi poin.</p>
        ) : (
          <div className="mt-4 overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-[#542719]/12 dark:border-[#FFC928]/15 text-xs font-semibold text-[#542719] dark:text-[#FFC928]">
                <tr>
                  <th className="py-2.5 pr-4">Waktu</th>
                  <th className="py-2.5 pr-4">Member</th>
                  <th className="py-2.5 pr-4">Jenis</th>
                  <th className="py-2.5 pr-4">Keterangan</th>
                  <th className="py-2.5 pr-4 text-right">Poin</th>
                  <th className="py-2.5 pr-4 text-right">Saldo Akhir</th>
                  <th className="py-2.5">Oleh</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#542719]/10 dark:divide-[#FFC928]/10">
                {history.map((ph) => (
                  <tr key={ph.id}>
                    <td className="py-2.5 pr-4 text-xs text-[#33231D]/75 dark:text-[#F5E6D3]/70 whitespace-nowrap">
                      {formatDateTimeID(ph.createdAt)}
                    </td>
                    <td className="py-2.5 pr-4 text-xs whitespace-nowrap">
                      <span className="font-semibold">{ph.memberName}</span> ·{' '}
                      <span className="font-mono-num text-[#8E1B1B] dark:text-[#FFC928]">{ph.memberCode}</span>
                    </td>
                    <td className="py-2.5 pr-4 text-xs uppercase font-semibold">{ph.pointType}</td>
                    <td className="py-2.5 pr-4 text-xs">{ph.description}</td>
                    <td className={`py-2.5 pr-4 text-right font-mono-num font-bold ${ph.points >= 0 ? 'text-[#218838] dark:text-[#4ADE80]' : 'text-[#C62828] dark:text-[#FF7B72]'}`}>
                      {ph.points >= 0 ? `+${ph.points}` : ph.points}
                    </td>
                    <td className="py-2.5 pr-4 text-right font-mono-num font-semibold">{ph.balanceAfter}</td>
                    <td className="py-2.5 text-xs text-[#542719]/80 dark:text-[#F5E6D3]/75">{ph.createdBy}</td>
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
