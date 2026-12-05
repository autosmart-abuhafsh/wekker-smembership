import React, { useCallback, useEffect, useState } from 'react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Line,
  LineChart,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { apiFetch } from '../../utils/api.ts';
import { formatRupiah } from '../../shared/loyalty.ts';
import { useTheme } from '../../hooks/useTheme.ts';
import type { AnalyticsSummary } from '../../types.ts';

type RangeKey = 'all' | 'today' | '7d' | 'month' | 'last_month' | 'year' | 'custom';

export const OwnerDashboard: React.FC = () => {
  const { isDark } = useTheme();
  const [range, setRange] = useState<RangeKey>('all');
  const [customStart, setCustomStart] = useState('');
  const [customEnd, setCustomEnd] = useState('');
  const [summary, setSummary] = useState<AnalyticsSummary | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadAnalytics = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const params = new URLSearchParams({ range });
      if (range === 'custom' && customStart && customEnd) {
        params.set('start', customStart);
        params.set('end', customEnd);
      }
      const res = await apiFetch<{ summary: AnalyticsSummary }>(`/api/analytics?${params.toString()}`);
      setSummary(res.summary);
    } catch (err: any) {
      setError(err.message || 'Gagal memuat analitik bisnis.');
    } finally {
      setLoading(false);
    }
  }, [range, customStart, customEnd]);

  useEffect(() => {
    if (range === 'custom' && (!customStart || !customEnd)) return;
    loadAnalytics();
  }, [loadAnalytics, range, customStart, customEnd]);

  const filterButtons: Array<{ key: RangeKey; label: string }> = [
    { key: 'all', label: 'Semua Waktu' },
    { key: 'today', label: 'Hari Ini' },
    { key: '7d', label: '7 Hari Terakhir' },
    { key: 'month', label: 'Bulan Ini' },
    { key: 'last_month', label: 'Bulan Lalu' },
    { key: 'year', label: 'Tahun Ini' },
    { key: 'custom', label: 'Rentang Khusus' },
  ];

  const gridStroke = isDark ? '#3D271E' : '#E5DEC9';
  const axisTickColor = isDark ? '#F5E6D3' : '#542719';
  const lineStroke = isDark ? '#FFC928' : '#542719';
  const tooltipStyle = isDark
    ? { backgroundColor: '#1F130F', borderColor: '#FFC92833', color: '#F8EFE4', borderRadius: '10px', fontSize: '12px' }
    : { backgroundColor: '#FFFFFF', borderColor: '#54271922', color: '#33231D', borderRadius: '10px', fontSize: '12px' };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-extrabold text-[#33231D] dark:text-[#F8EFE4]">Dashboard Analitik Bisnis</h1>
          <p className="text-sm text-[#33231D]/75 dark:text-[#F5E6D3]/75">
            Statistik aktual keanggotaan, omzet transaksi, poin loyalitas, dan retensi pelanggan Wekker’s.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-1.5 rounded-xl border border-[#542719]/12 bg-white p-1.5 dark:border-[#FFC928]/15 dark:bg-[#1F130F]">
          {filterButtons.map((btn) => (
            <button
              key={btn.key}
              type="button"
              onClick={() => setRange(btn.key)}
              className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                range === btn.key
                  ? 'bg-[#C62828] text-white'
                  : 'text-[#542719]/80 hover:bg-[#FFF8E8] dark:text-[#F5E6D3]/80 dark:hover:bg-[#291913]'
              }`}
            >
              {btn.label}
            </button>
          ))}
        </div>
      </div>

      {range === 'custom' && (
        <div className="flex flex-wrap items-end gap-3 rounded-xl border border-[#542719]/12 bg-white p-4 dark:border-[#FFC928]/15 dark:bg-[#1F130F]">
          <div>
            <label htmlFor="ana-start" className="block text-xs font-semibold text-[#542719] dark:text-[#FFC928]">
              Tanggal Mulai
            </label>
            <input
              id="ana-start"
              type="date"
              value={customStart}
              onChange={(e) => setCustomStart(e.target.value)}
              className="mt-1 rounded-lg border border-[#542719]/20 bg-white px-3 py-1.5 text-xs dark:border-[#FFC928]/25 dark:bg-[#291913] dark:text-[#F8EFE4]"
            />
          </div>
          <div>
            <label htmlFor="ana-end" className="block text-xs font-semibold text-[#542719] dark:text-[#FFC928]">
              Tanggal Akhir
            </label>
            <input
              id="ana-end"
              type="date"
              value={customEnd}
              onChange={(e) => setCustomEnd(e.target.value)}
              className="mt-1 rounded-lg border border-[#542719]/20 bg-white px-3 py-1.5 text-xs dark:border-[#FFC928]/25 dark:bg-[#291913] dark:text-[#F8EFE4]"
            />
          </div>
        </div>
      )}

      {error && (
        <div role="alert" className="rounded-xl border border-[#C62828]/30 bg-[#C62828]/10 px-4 py-3 text-sm text-[#8E1B1B] dark:border-[#FF7B72]/35 dark:bg-[#C62828]/20 dark:text-[#FCA5A5]">
          {error}
        </div>
      )}

      {loading || !summary ? (
        <div className="grid grid-cols-2 gap-4 lg:grid-cols-5">
          {Array.from({ length: 10 }).map((_, idx) => (
            <div key={idx} className="h-24 animate-pulse rounded-2xl bg-white dark:bg-[#1F130F]" />
          ))}
        </div>
      ) : (
        <>
          {/* 10 Live Business KPI Summary Cards */}
          <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-5">
            <div className="rounded-2xl border border-[#542719]/12 bg-white p-4 dark:border-[#FFC928]/15 dark:bg-[#1F130F]">
              <p className="text-xs font-medium text-[#542719]/70 dark:text-[#F5E6D3]/65">1. Total Member</p>
              <p className="mt-1 font-mono-num text-2xl font-extrabold text-[#33231D] dark:text-[#F8EFE4]">{summary.totalMembers}</p>
            </div>
            <div className="rounded-2xl border border-[#542719]/12 bg-white p-4 dark:border-[#FFC928]/15 dark:bg-[#1F130F]">
              <p className="text-xs font-medium text-[#542719]/70 dark:text-[#F5E6D3]/65">2. Member Baru Bulan Ini</p>
              <p className="mt-1 font-mono-num text-2xl font-extrabold text-[#218838] dark:text-[#4ADE80]">{summary.newMembersThisMonth}</p>
            </div>
            <div className="rounded-2xl border border-[#542719]/12 bg-white p-4 dark:border-[#FFC928]/15 dark:bg-[#1F130F]">
              <p className="text-xs font-medium text-[#542719]/70 dark:text-[#F5E6D3]/65">3. Member Aktif & Loyal</p>
              <p className="mt-1 font-mono-num text-2xl font-extrabold text-[#33231D] dark:text-[#F8EFE4]">{summary.activeMembers}</p>
            </div>
            <div className="rounded-2xl border border-[#542719]/12 bg-white p-4 dark:border-[#FFC928]/15 dark:bg-[#1F130F]">
              <p className="text-xs font-medium text-[#542719]/70 dark:text-[#F5E6D3]/65">4. Total Transaksi</p>
              <p className="mt-1 font-mono-num text-2xl font-extrabold text-[#33231D] dark:text-[#F8EFE4]">{summary.totalTransactions}</p>
            </div>
            <div className="col-span-2 sm:col-span-1 rounded-2xl border border-[#542719]/12 bg-white p-4 dark:border-[#FFC928]/15 dark:bg-[#1F130F]">
              <p className="text-xs font-medium text-[#542719]/70 dark:text-[#F5E6D3]/65">5. Total Omzet</p>
              <p className="mt-1 font-mono-num text-xl font-extrabold text-[#C62828] dark:text-[#FFC928]">{formatRupiah(summary.totalRevenue)}</p>
            </div>
            <div className="rounded-2xl border border-[#542719]/12 bg-white p-4 dark:border-[#FFC928]/15 dark:bg-[#1F130F]">
              <p className="text-xs font-medium text-[#542719]/70 dark:text-[#F5E6D3]/65">6. Rata-rata Transaksi</p>
              <p className="mt-1 font-mono-num text-lg sm:text-xl font-extrabold text-[#33231D] dark:text-[#F8EFE4]">
                {formatRupiah(summary.averageTransactionValue)}
              </p>
            </div>
            <div className="rounded-2xl border border-[#542719]/12 bg-white p-4 dark:border-[#FFC928]/15 dark:bg-[#1F130F]">
              <p className="text-xs font-medium text-[#542719]/70 dark:text-[#F5E6D3]/65">7. Poin Diberikan</p>
              <p className="mt-1 font-mono-num text-2xl font-extrabold text-[#218838] dark:text-[#4ADE80]">{summary.totalPointsAwarded}</p>
            </div>
            <div className="rounded-2xl border border-[#542719]/12 bg-white p-4 dark:border-[#FFC928]/15 dark:bg-[#1F130F]">
              <p className="text-xs font-medium text-[#542719]/70 dark:text-[#F5E6D3]/65">8. Poin Ditukarkan</p>
              <p className="mt-1 font-mono-num text-2xl font-extrabold text-[#C62828] dark:text-[#FFC928]">{summary.totalPointsRedeemed}</p>
            </div>
            <div className="rounded-2xl border border-[#542719]/12 bg-white p-4 dark:border-[#FFC928]/15 dark:bg-[#1F130F]">
              <p className="text-xs font-medium text-[#542719]/70 dark:text-[#F5E6D3]/65">9. Reward Terpopuler</p>
              <p className="mt-1 text-sm font-bold text-[#33231D] dark:text-[#F8EFE4] truncate">
                {summary.mostPopularReward ? `${summary.mostPopularReward.name} (${summary.mostPopularReward.count}x)` : 'Belum ada'}
              </p>
            </div>
            <div className="rounded-2xl border border-[#542719]/12 bg-white p-4 dark:border-[#FFC928]/15 dark:bg-[#1F130F]">
              <p className="text-xs font-medium text-[#542719]/70 dark:text-[#F5E6D3]/65">10. Member Terbanyak</p>
              <p className="mt-1 text-sm font-bold text-[#33231D] dark:text-[#F8EFE4] truncate">
                {summary.topFrequencyCustomer
                  ? `${summary.topFrequencyCustomer.name} (${summary.topFrequencyCustomer.count}x)`
                  : 'Belum ada'}
              </p>
            </div>
          </div>

          {/* Charts Grid */}
          <div className="grid gap-6 lg:grid-cols-2">
            <section className="min-w-0 rounded-2xl border border-[#542719]/12 bg-white p-5 dark:border-[#FFC928]/15 dark:bg-[#1F130F]">
              <h2 className="font-display text-base font-bold text-[#33231D] dark:text-[#F8EFE4]">Pertumbuhan Member per Bulan</h2>
              <div className="mt-4 h-64">
                {summary.monthlyMemberGrowth.length === 0 ? (
                  <div className="flex h-full items-center justify-center text-sm text-[#33231D]/60 dark:text-[#F5E6D3]/60">
                    Belum ada data pertumbuhan member.
                  </div>
                ) : (
                  <ResponsiveContainer width="100%" height="100%">
                    <AreaChart data={summary.monthlyMemberGrowth}>
                      <CartesianGrid strokeDasharray="3 3" stroke={gridStroke} />
                      <XAxis dataKey="month" tick={{ fontSize: 12, fill: axisTickColor }} />
                      <YAxis allowDecimals={false} tick={{ fontSize: 12, fill: axisTickColor }} />
                      <Tooltip contentStyle={tooltipStyle} />
                      <Area type="monotone" dataKey="cumulative" name="Total Kumulatif" stroke="#C62828" fill="#FFC928" fillOpacity={0.45} />
                    </AreaChart>
                  </ResponsiveContainer>
                )}
              </div>
            </section>

            <section className="min-w-0 rounded-2xl border border-[#542719]/12 bg-white p-5 dark:border-[#FFC928]/15 dark:bg-[#1F130F]">
              <h2 className="font-display text-base font-bold text-[#33231D] dark:text-[#F8EFE4]">Grafik Transaksi Harian</h2>
              <div className="mt-4 h-64">
                {summary.dailyTransactions.length === 0 ? (
                  <div className="flex h-full items-center justify-center text-sm text-[#33231D]/60 dark:text-[#F5E6D3]/60">
                    Belum ada transaksi pada rentang waktu ini.
                  </div>
                ) : (
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={summary.dailyTransactions}>
                      <CartesianGrid strokeDasharray="3 3" stroke={gridStroke} />
                      <XAxis dataKey="date" tick={{ fontSize: 11, fill: axisTickColor }} />
                      <YAxis allowDecimals={false} tick={{ fontSize: 12, fill: axisTickColor }} />
                      <Tooltip contentStyle={tooltipStyle} />
                      <Bar dataKey="count" name="Jumlah Transaksi" fill="#C62828" radius={[6, 6, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                )}
              </div>
            </section>

            <section className="min-w-0 rounded-2xl border border-[#542719]/12 bg-white p-5 dark:border-[#FFC928]/15 dark:bg-[#1F130F]">
              <h2 className="font-display text-base font-bold text-[#33231D] dark:text-[#F8EFE4]">Grafik Omzet Bulanan</h2>
              <div className="mt-4 h-64">
                {summary.monthlyRevenue.length === 0 ? (
                  <div className="flex h-full items-center justify-center text-sm text-[#33231D]/60 dark:text-[#F5E6D3]/60">
                    Belum ada data omzet bulanan.
                  </div>
                ) : (
                  <ResponsiveContainer width="100%" height="100%">
                    <LineChart data={summary.monthlyRevenue}>
                      <CartesianGrid strokeDasharray="3 3" stroke={gridStroke} />
                      <XAxis dataKey="month" tick={{ fontSize: 12, fill: axisTickColor }} />
                      <YAxis tick={{ fontSize: 11, fill: axisTickColor }} />
                      <Tooltip contentStyle={tooltipStyle} formatter={(v: any) => formatRupiah(Number(v))} />
                      <Line type="monotone" dataKey="revenue" name="Omzet" stroke={lineStroke} strokeWidth={3} dot={{ fill: '#FFC928', r: 4 }} />
                    </LineChart>
                  </ResponsiveContainer>
                )}
              </div>
            </section>

            <section className="min-w-0 rounded-2xl border border-[#542719]/12 bg-white p-5 dark:border-[#FFC928]/15 dark:bg-[#1F130F]">
              <h2 className="font-display text-base font-bold text-[#33231D] dark:text-[#F8EFE4]">Perbandingan Member Baru vs Aktif/Loyal</h2>
              <div className="mt-4 h-64">
                {summary.newVsReturning.every((x) => x.value === 0) ? (
                  <div className="flex h-full items-center justify-center text-sm text-[#33231D]/60 dark:text-[#F5E6D3]/60">
                    Belum ada data komposisi member.
                  </div>
                ) : (
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie
                        data={summary.newVsReturning}
                        dataKey="value"
                        nameKey="name"
                        cx="50%"
                        cy="50%"
                        outerRadius={82}
                        label={({ name, value }) => `${name}: ${value}`}
                      >
                        <Cell fill="#FFC928" />
                        <Cell fill="#C62828" />
                      </Pie>
                      <Tooltip contentStyle={tooltipStyle} />
                    </PieChart>
                  </ResponsiveContainer>
                )}
              </div>
            </section>
          </div>

          {/* Top 10 Tables */}
          <div className="grid gap-6 lg:grid-cols-2">
            <section className="min-w-0 rounded-2xl border border-[#542719]/12 bg-white p-5 dark:border-[#FFC928]/15 dark:bg-[#1F130F]">
              <h2 className="font-display text-base font-bold text-[#33231D] dark:text-[#F8EFE4]">Top 10 Pelanggan · Total Belanja</h2>
              {summary.top10BySpend.length === 0 ? (
                <p className="mt-4 text-sm text-[#33231D]/65 dark:text-[#F5E6D3]/65">Belum ada data belanja member.</p>
              ) : (
                <div className="mt-4 overflow-x-auto">
                  <table className="w-full text-left text-sm">
                    <thead className="border-b border-[#542719]/12 dark:border-[#FFC928]/15 text-xs font-semibold text-[#542719]/75 dark:text-[#FFC928]">
                      <tr>
                        <th className="py-2 pr-3">#</th>
                        <th className="py-2 pr-3">Member</th>
                        <th className="py-2 pr-3 text-right">Transaksi</th>
                        <th className="py-2 text-right">Total Belanja</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#542719]/10 dark:divide-[#FFC928]/10">
                      {summary.top10BySpend.map((m, idx) => (
                        <tr key={m.memberCode}>
                          <td className="py-2.5 pr-3 font-mono-num text-xs text-[#542719]/70 dark:text-[#F5E6D3]/65">{idx + 1}</td>
                          <td className="py-2.5 pr-3">
                            <p className="font-semibold text-[#33231D] dark:text-[#F8EFE4]">{m.fullName}</p>
                            <p className="font-mono-num text-xs text-[#542719]/70 dark:text-[#F5E6D3]/65">{m.memberCode}</p>
                          </td>
                          <td className="py-2.5 pr-3 text-right font-mono-num">{m.totalTransactions}x</td>
                          <td className="py-2.5 text-right font-mono-num font-bold text-[#C62828] dark:text-[#FFC928]">
                            {formatRupiah(m.totalSpend)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </section>

            <section className="min-w-0 rounded-2xl border border-[#542719]/12 bg-white p-5 dark:border-[#FFC928]/15 dark:bg-[#1F130F]">
              <h2 className="font-display text-base font-bold text-[#33231D] dark:text-[#F8EFE4]">Top 10 Pelanggan · Frekuensi Transaksi</h2>
              {summary.top10ByFrequency.length === 0 ? (
                <p className="mt-4 text-sm text-[#33231D]/65 dark:text-[#F5E6D3]/65">Belum ada data kunjungan member.</p>
              ) : (
                <div className="mt-4 overflow-x-auto">
                  <table className="w-full text-left text-sm">
                    <thead className="border-b border-[#542719]/12 dark:border-[#FFC928]/15 text-xs font-semibold text-[#542719]/75 dark:text-[#FFC928]">
                      <tr>
                        <th className="py-2 pr-3">#</th>
                        <th className="py-2 pr-3">Member</th>
                        <th className="py-2 pr-3 text-right">Frekuensi</th>
                        <th className="py-2 text-right">Total Belanja</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#542719]/10 dark:divide-[#FFC928]/10">
                      {summary.top10ByFrequency.map((m, idx) => (
                        <tr key={m.memberCode}>
                          <td className="py-2.5 pr-3 font-mono-num text-xs text-[#542719]/70 dark:text-[#F5E6D3]/65">{idx + 1}</td>
                          <td className="py-2.5 pr-3">
                            <p className="font-semibold text-[#33231D] dark:text-[#F8EFE4]">{m.fullName}</p>
                            <p className="font-mono-num text-xs text-[#542719]/70 dark:text-[#F5E6D3]/65">{m.memberCode}</p>
                          </td>
                          <td className="py-2.5 pr-3 text-right font-mono-num font-bold text-[#218838] dark:text-[#4ADE80]">
                            {m.totalTransactions}x
                          </td>
                          <td className="py-2.5 text-right font-mono-num">{formatRupiah(m.totalSpend)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </section>
          </div>
        </>
      )}
    </div>
  );
};
