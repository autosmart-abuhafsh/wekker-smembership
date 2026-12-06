import React, { useEffect, useState } from 'react';
import { motion } from 'motion/react';
import { ArrowRight, MapPin, MessageCircle, Menu, Phone, ShieldCheck, UserCheck, X } from 'lucide-react';
import { apiFetch, resolveAssetUrl, toWhatsAppUrl } from '../utils/api.ts';
import { PUBLIC_FALLBACK_OVERVIEW } from '../utils/staticCatalog.ts';
import { formatDateID, formatRupiah } from '../shared/loyalty.ts';
import type { PublicOverviewData } from '../types.ts';
import { PWAInstallButton } from './PWAInstallButton.tsx';
import { ThemeToggle } from './ThemeToggle.tsx';

interface LandingPageProps {
  onGoRegister: () => void;
  onGoLoginMember: () => void;
  onGoLoginOwner: () => void;
}

const EASE_OUT = [0.16, 1, 0.3, 1] as const;

export const LandingPage: React.FC<LandingPageProps> = ({
  onGoRegister,
  onGoLoginMember,
  onGoLoginOwner,
}) => {
  const [data, setData] = useState<PublicOverviewData>(PUBLIC_FALLBACK_OVERVIEW);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  useEffect(() => {
    apiFetch<PublicOverviewData>('/api/public/overview')
      .then((res) => {
        if (res && res.settings && Array.isArray(res.products)) {
          setData(res);
        }
      })
      .catch(() => {
        // Retain static public catalog cleanly when hosted on static-only GitHub Pages.
      });
  }, []);

  const settings = data.settings;
  const pointSettings = data.pointSettings;
  const products = data.products || [];
  const promotions = data.promotions || [];
  const rewards = data.rewards || [];

  const whatsappHref = toWhatsAppUrl(
    settings?.whatsapp || '081228002017',
    "Halo Wekker's Pemalang, saya ingin bertanya tentang program member dan menu Special Ayam Kremes Rempah.",
  );

  return (
    <div className="min-h-screen bg-[#FFF8E8] text-[#33231D] dark:bg-[#140C09] dark:text-[#F8EFE4] transition-colors duration-200 overflow-x-hidden">
      {/* Top Bar Contract: 3 zones separated cleanly */}
      <header className="sticky top-0 z-30 border-b border-[#542719]/10 bg-[#FFF8E8]/95 backdrop-blur-sm dark:border-[#FFC928]/15 dark:bg-[#140C09]/95">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-4 py-3.5 sm:px-6">
          <a
            href="#beranda"
            className="font-display text-lg font-extrabold tracking-tight text-[#542719] dark:text-[#FFC928] whitespace-nowrap shrink-0"
          >
            Wekker’s
          </a>

          <nav className="hidden md:flex items-center gap-6 text-sm font-medium text-[#33231D]/80 dark:text-[#F5E6D3]/80">
            <a href="#keuntungan" className="hover:text-[#C62828] dark:hover:text-[#FFC928] transition-colors whitespace-nowrap shrink-0">
              Keuntungan
            </a>
            <a href="#menu" className="hover:text-[#C62828] dark:hover:text-[#FFC928] transition-colors whitespace-nowrap shrink-0">
              Menu Spesial
            </a>
            <a href="#promo" className="hover:text-[#C62828] dark:hover:text-[#FFC928] transition-colors whitespace-nowrap shrink-0">
              Info Promo
            </a>
            <a href="#lokasi" className="hover:text-[#C62828] dark:hover:text-[#FFC928] transition-colors whitespace-nowrap shrink-0">
              Lokasi
            </a>
          </nav>

          <div className="flex items-center gap-2 shrink-0">
            <ThemeToggle compact />
            <button
              type="button"
              onClick={onGoLoginMember}
              className="hidden sm:inline-flex rounded-lg border border-[#542719]/20 bg-white px-3.5 py-2 text-sm font-semibold text-[#542719] hover:bg-[#FFC928]/20 dark:border-[#FFC928]/25 dark:bg-[#1F130F] dark:text-[#FFE47A] dark:hover:bg-[#2B1B15] transition-colors whitespace-nowrap shrink-0"
            >
              Login Member
            </button>
            <button
              type="button"
              onClick={onGoRegister}
              className="hidden sm:inline-flex rounded-lg bg-[#C62828] px-4 py-2 text-sm font-semibold text-white hover:bg-[#8E1B1B] transition-colors whitespace-nowrap shrink-0"
            >
              Daftar Member
            </button>
            <button
              type="button"
              onClick={() => setMobileMenuOpen((v) => !v)}
              aria-label="Buka menu navigasi"
              className="inline-flex rounded-lg border border-[#542719]/15 bg-white p-2 text-[#542719] dark:border-[#FFC928]/25 dark:bg-[#241611] dark:text-[#FFC928] md:hidden"
            >
              {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
          </div>
        </div>

        {mobileMenuOpen && (
          <div className="border-t border-[#542719]/10 bg-white px-4 py-4 dark:border-[#FFC928]/15 dark:bg-[#1F130F] md:hidden">
            <div className="flex flex-col gap-3 text-sm font-medium">
              <a href="#keuntungan" onClick={() => setMobileMenuOpen(false)} className="py-1.5 hover:text-[#C62828] dark:hover:text-[#FFC928]">
                Keuntungan Member
              </a>
              <a href="#menu" onClick={() => setMobileMenuOpen(false)} className="py-1.5 hover:text-[#C62828] dark:hover:text-[#FFC928]">
                Menu Spesial
              </a>
              <a href="#promo" onClick={() => setMobileMenuOpen(false)} className="py-1.5 hover:text-[#C62828] dark:hover:text-[#FFC928]">
                Info Promo
              </a>
              <a href="#lokasi" onClick={() => setMobileMenuOpen(false)} className="py-1.5 hover:text-[#C62828] dark:hover:text-[#FFC928]">
                Lokasi & Kontak
              </a>
              <div className="grid grid-cols-2 gap-2 pt-2">
                <button
                  type="button"
                  onClick={onGoRegister}
                  className="rounded-lg bg-[#C62828] py-2.5 text-sm font-semibold text-white"
                >
                  Daftar Member
                </button>
                <button
                  type="button"
                  onClick={onGoLoginMember}
                  className="rounded-lg border border-[#542719]/20 py-2.5 text-sm font-semibold text-[#542719] dark:border-[#FFC928]/30 dark:text-[#FFC928]"
                >
                  Login Member
                </button>
              </div>
              <button
                type="button"
                onClick={onGoLoginOwner}
                className="inline-flex w-full items-center justify-center gap-1.5 rounded-lg bg-[#24100A] py-2.5 text-sm font-semibold text-[#FFE47A] dark:bg-[#FFC928] dark:text-[#24100A]"
              >
                <ShieldCheck className="w-4 h-4" />
                Login Owner / Staf
              </button>
            </div>
          </div>
        )}
      </header>

      <main id="beranda">
        {/* Hero Split */}
        <section className="mx-auto max-w-6xl px-4 py-8 sm:px-6 sm:py-12 lg:py-16">
          <div className="grid items-stretch gap-8 lg:grid-cols-12 lg:gap-10">
            {/* Left copy slides cleanly from left */}
            <div className="flex flex-col justify-center space-y-6 lg:col-span-6">
              <motion.div
                initial={{ opacity: 0, x: -36 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ duration: 0.65, ease: EASE_OUT }}
                className="flex items-center gap-4"
              >
                <img
                  src={resolveAssetUrl('/assets/aistudio/WhatsApp_Image_2026-11-28_at_13.20.27_fd28f513.jpeg')}
                  alt="Logo Special Ayam Kremes Rempah Wekker's"
                  className="h-16 w-16 rounded-full border-2 border-[#542719] dark:border-[#FFC928] object-cover shadow-sm sm:h-20 sm:w-20 shrink-0 transition-transform duration-300 hover:scale-105"
                  referrerPolicy="no-referrer"
                />
                <div className="text-xs font-semibold text-[#542719]/80 dark:text-[#FFC928]/90 sm:text-sm">
                  <span>{settings?.brandName || "Wekker's Lunch Box"}</span>
                  <span className="mx-2" aria-hidden="true">·</span>
                  <span>Sejak {settings?.establishedYear || '2017'}</span>
                  <span className="mx-2" aria-hidden="true">·</span>
                  <span>{settings?.city || 'Pemalang, Jawa Tengah'}</span>
                </div>
              </motion.div>

              <div className="space-y-3">
                <motion.h1
                  initial={{ opacity: 0, x: -40 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ duration: 0.7, delay: 0.08, ease: EASE_OUT }}
                  className="font-display text-3xl font-extrabold leading-tight tracking-tight text-[#33231D] dark:text-[#F8EFE4] sm:text-5xl [text-wrap:balance]"
                >
                  {settings?.businessName || "Special Ayam Kremes Rempah Wekker's"}
                </motion.h1>
                <motion.p
                  initial={{ opacity: 0, x: -34 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ duration: 0.68, delay: 0.16, ease: EASE_OUT }}
                  className="font-display text-lg font-bold text-[#C62828] dark:text-[#FFC928] sm:text-xl"
                >
                  “{settings?.tagline || 'Ayamnya Lembut Rempahnya Melimpah!'}”
                </motion.p>
                <motion.p
                  initial={{ opacity: 0, x: -28 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ duration: 0.68, delay: 0.24, ease: EASE_OUT }}
                  className="max-w-xl text-sm leading-relaxed text-[#33231D]/80 dark:text-[#F5E6D3]/80 sm:text-base"
                >
                  Gabung keanggotaan digital Wekker’s untuk memiliki Kartu Member QR pribadi, mengumpulkan poin otomatis dari setiap transaksi Lunch Box maupun makan di tempat, dan menukarkannya dengan menu gratis serta promo khusus member.
                </motion.p>
              </div>

              <motion.div
                initial={{ opacity: 0, x: -24 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ duration: 0.65, delay: 0.32, ease: EASE_OUT }}
                className="flex flex-wrap items-center gap-2.5 pt-1"
              >
                <button
                  type="button"
                  onClick={onGoRegister}
                  className="inline-flex items-center gap-2 rounded-lg bg-[#C62828] px-4 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-[#8E1B1B] hover:-translate-y-0.5 transition-all whitespace-nowrap shrink-0"
                >
                  Daftar Member
                  <ArrowRight className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={onGoLoginMember}
                  className="inline-flex items-center gap-2 rounded-lg border border-[#542719]/25 bg-white px-4 py-2.5 text-sm font-semibold text-[#542719] hover:bg-[#FFC928]/20 hover:-translate-y-0.5 dark:border-[#FFC928]/30 dark:bg-[#1F130F] dark:text-[#FFE47A] dark:hover:bg-[#2B1B15] transition-all whitespace-nowrap shrink-0"
                >
                  <UserCheck className="w-4 h-4" />
                  Login Member
                </button>
                <button
                  type="button"
                  onClick={onGoLoginOwner}
                  className="inline-flex items-center gap-2 rounded-lg bg-[#24100A] px-4 py-2.5 text-sm font-semibold text-[#FFE47A] hover:bg-[#3A1B11] hover:-translate-y-0.5 dark:bg-[#FFC928] dark:text-[#24100A] dark:hover:bg-[#FFD83D] transition-all whitespace-nowrap shrink-0"
                >
                  <ShieldCheck className="w-4 h-4" />
                  Login Owner
                </button>
                <a
                  href={whatsappHref}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-2 rounded-lg px-2.5 py-2.5 text-sm font-semibold text-[#542719] dark:text-[#F5E6D3] hover:underline whitespace-nowrap shrink-0"
                >
                  <MessageCircle className="w-4 h-4 text-[#218838] dark:text-[#4ADE80]" />
                  Hubungi Kami
                </a>
              </motion.div>
            </div>

            {/* Right visual slides cleanly from right with subtle ambient motion */}
            <motion.div
              initial={{ opacity: 0, x: 40 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ duration: 0.75, delay: 0.14, ease: EASE_OUT }}
              className="lg:col-span-6"
            >
              <div className="group relative h-64 overflow-hidden rounded-2xl border border-[#542719]/15 dark:border-[#FFC928]/20 bg-[#542719]/10 shadow-lg sm:h-96 lg:h-full lg:min-h-[420px]">
                <img
                  src={resolveAssetUrl('/src/assets/images/hero_ayam_kremes_1796481170086.jpg')}
                  alt="Hidangan Special Ayam Kremes Rempah Wekker's"
                  className="h-full w-full object-cover transition-transform duration-700 ease-out group-hover:scale-105"
                  referrerPolicy="no-referrer"
                />
                <motion.div
                  initial={{ opacity: 0, x: 28 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ duration: 0.7, delay: 0.35, ease: EASE_OUT }}
                  className="animate-float-gentle absolute inset-x-4 bottom-4 rounded-xl border border-[#FFC928]/35 bg-[#1B0D08]/88 px-5 py-4 text-white backdrop-blur-xs shadow-lg"
                >
                  <p className="text-xs font-medium text-[#FFC928]">
                    Skema Poin Aktif · Berlaku di Outlet Pemalang
                  </p>
                  <p className="mt-1 font-display text-base sm:text-lg font-bold">
                    Setiap {formatRupiah(pointSettings?.pointBaseAmount || 25000)} = {pointSettings?.pointValue || 1} Poin Loyalitas
                  </p>
                </motion.div>
              </div>
            </motion.div>
          </div>

          {/* 4-column summary strip below Hero split */}
          <div className="mt-10 grid grid-cols-2 gap-4 border-y border-[#542719]/12 dark:border-[#FFC928]/15 py-6 sm:grid-cols-4">
            {[
              { label: 'Berdiri Sejak', value: 'Tahun 2017', accent: false, fromLeft: true },
              {
                label: 'Perolehan Poin',
                value: `${formatRupiah(pointSettings?.pointBaseAmount || 25000)} / ${pointSettings?.pointValue || 1} Poin`,
                accent: true,
                fromLeft: true,
              },
              { label: 'Pilihan Reward', value: `${rewards.length} Hadiah Aktif`, accent: false, fromLeft: false },
              { label: 'Kartu Digital', value: 'QR Instan, PDF & Cetak', accent: false, fromLeft: false },
            ].map((stat, idx) => (
              <motion.div
                key={stat.label}
                initial={{ opacity: 0, x: stat.fromLeft ? -24 : 24 }}
                whileInView={{ opacity: 1, x: 0 }}
                viewport={{ once: true, amount: 0.2 }}
                transition={{ duration: 0.55, delay: idx * 0.06, ease: EASE_OUT }}
              >
                <p className="text-xs font-medium text-[#542719]/70 dark:text-[#F5E6D3]/65">{stat.label}</p>
                <p
                  className={`mt-1 font-display text-lg sm:text-xl font-extrabold tabular-nums ${
                    stat.accent ? 'text-[#C62828] dark:text-[#FFC928]' : 'text-[#33231D] dark:text-[#F8EFE4]'
                  }`}
                >
                  {stat.value}
                </p>
              </motion.div>
            ))}
          </div>
        </section>

        {/* Keuntungan Membership */}
        <section id="keuntungan" className="mx-auto max-w-6xl px-4 py-10 sm:px-6 sm:py-12">
          <div className="max-w-2xl space-y-2">
            <motion.h2
              initial={{ opacity: 0, x: -32 }}
              whileInView={{ opacity: 1, x: 0 }}
              viewport={{ once: true, amount: 0.25 }}
              transition={{ duration: 0.6, ease: EASE_OUT }}
              className="font-display text-2xl font-extrabold tracking-tight text-[#33231D] dark:text-[#F8EFE4] sm:text-3xl"
            >
              Keuntungan Menjadi Member Resmi Wekker’s
            </motion.h2>
            <motion.p
              initial={{ opacity: 0, x: 32 }}
              whileInView={{ opacity: 1, x: 0 }}
              viewport={{ once: true, amount: 0.25 }}
              transition={{ duration: 0.6, delay: 0.08, ease: EASE_OUT }}
              className="text-sm text-[#33231D]/75 dark:text-[#F5E6D3]/75 sm:text-base"
            >
              Dirancang agar setiap kunjungan dan pemesanan Lunch Box di Pemalang memberi penghargaan nyata.
            </motion.p>
          </div>

          <div className="mt-8 grid gap-5 md:grid-cols-2">
            {[
              {
                num: '01.',
                title: 'Kartu Member Digital & QR Unik',
                desc: 'Dapatkan ID Member otomatis (WKR-...) lengkap dengan QR Code aman yang bisa langsung dipindai kasir, dibalik, pratinjau dua sisi, dicetak, atau diunduh ke format PDF & PNG.',
              },
              {
                num: '02.',
                title: 'Poin Otomatis Setiap Transaksi',
                desc: `Setiap pembelian memenuhi minimal ${formatRupiah(
                  pointSettings?.minimumPurchase || 25000,
                )} langsung menambah saldo poin berdasarkan kelipatan nominal transaksi.`,
              },
              {
                num: '03.',
                title: 'Tukar Menu Gratis & Voucher Belanja',
                desc: 'Tukarkan poin dengan Es Teh Manis, Tahu/Tempe Kremes, potongan belanja, hingga Paket Lunch Box Ayam Kremes Rempah Komplit.',
              },
              {
                num: '04.',
                title: 'Riwayat Belanja & Info Promo Prioritas',
                desc: 'Pantau seluruh riwayat transaksi, mutasi perolehan poin, status voucher penukaran, dan promo terbaru langsung dari HP Anda.',
              },
            ].map((item, idx) => (
              <motion.div
                key={item.num}
                initial={{ opacity: 0, x: idx % 2 === 0 ? -32 : 32 }}
                whileInView={{ opacity: 1, x: 0 }}
                viewport={{ once: true, amount: 0.15 }}
                transition={{ duration: 0.6, delay: (idx % 2) * 0.08, ease: EASE_OUT }}
                className="rounded-2xl border border-[#542719]/12 bg-white p-6 shadow-xs transition-all duration-300 hover:-translate-y-1 hover:shadow-md dark:border-[#FFC928]/15 dark:bg-[#1F130F]"
              >
                <p className="font-mono-num text-sm font-bold text-[#C62828] dark:text-[#FFC928]">{item.num}</p>
                <h3 className="mt-2 font-display text-lg font-bold text-[#33231D] dark:text-[#F8EFE4]">{item.title}</h3>
                <p className="mt-2 text-sm leading-relaxed text-[#33231D]/75 dark:text-[#F5E6D3]/75">{item.desc}</p>
              </motion.div>
            ))}
          </div>
        </section>

        {/* Menu Spesial */}
        <section id="menu" className="mx-auto max-w-6xl px-4 py-10 sm:px-6 sm:py-12">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <motion.div
              initial={{ opacity: 0, x: -32 }}
              whileInView={{ opacity: 1, x: 0 }}
              viewport={{ once: true, amount: 0.25 }}
              transition={{ duration: 0.6, ease: EASE_OUT }}
            >
              <h2 className="font-display text-2xl font-extrabold tracking-tight text-[#33231D] dark:text-[#F8EFE4] sm:text-3xl">
                Menu Andalan Special Ayam Kremes Rempah
              </h2>
              <p className="mt-1 text-sm text-[#33231D]/75 dark:text-[#F5E6D3]/75">
                Daftar menu resmi yang tersinkronisasi langsung dengan sistem transaksi Wekker’s.
              </p>
            </motion.div>
            <motion.button
              type="button"
              initial={{ opacity: 0, x: 32 }}
              whileInView={{ opacity: 1, x: 0 }}
              viewport={{ once: true, amount: 0.25 }}
              transition={{ duration: 0.6, ease: EASE_OUT }}
              onClick={onGoRegister}
              className="text-sm font-semibold text-[#C62828] dark:text-[#FFC928] hover:underline whitespace-nowrap shrink-0"
            >
              Daftar untuk Kumpul Poin →
            </motion.button>
          </div>

          <div className="mt-7 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {products.slice(0, 8).map((prod, idx) => (
              <motion.article
                key={prod.id}
                initial={{ opacity: 0, x: idx % 2 === 0 ? -24 : 24 }}
                whileInView={{ opacity: 1, x: 0 }}
                viewport={{ once: true, amount: 0.15 }}
                transition={{ duration: 0.55, delay: (idx % 4) * 0.05, ease: EASE_OUT }}
                className="group overflow-hidden rounded-2xl border border-[#542719]/12 bg-white shadow-xs transition-all duration-300 hover:-translate-y-1.5 hover:shadow-lg dark:border-[#FFC928]/15 dark:bg-[#1F130F] flex flex-col"
              >
                <div className="aspect-[4/3] w-full overflow-hidden bg-[#FFF8E8] dark:bg-[#291913]">
                  <img
                    src={resolveAssetUrl(prod.image)}
                    alt={prod.productName}
                    className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
                    referrerPolicy="no-referrer"
                  />
                </div>
                <div className="flex flex-1 flex-col justify-between p-4">
                  <div>
                    <p className="text-xs font-medium text-[#542719]/65 dark:text-[#F5E6D3]/65">{prod.category}</p>
                    <h3 className="mt-1 font-display text-base font-bold text-[#33231D] dark:text-[#F8EFE4] leading-snug">
                      {prod.productName}
                    </h3>
                  </div>
                  <p className="mt-3 font-mono-num text-base font-bold text-[#C62828] dark:text-[#FFC928]">
                    {formatRupiah(prod.price)}
                  </p>
                </div>
              </motion.article>
            ))}
          </div>
        </section>

        {/* Info Promo Terbaru */}
        <section id="promo" className="mx-auto max-w-6xl px-4 py-10 sm:px-6 sm:py-12">
          <div className="max-w-2xl">
            <motion.h2
              initial={{ opacity: 0, x: -32 }}
              whileInView={{ opacity: 1, x: 0 }}
              viewport={{ once: true, amount: 0.25 }}
              transition={{ duration: 0.6, ease: EASE_OUT }}
              className="font-display text-2xl font-extrabold tracking-tight text-[#33231D] dark:text-[#F8EFE4] sm:text-3xl"
            >
              Promo & Pengumuman Member
            </motion.h2>
            <motion.p
              initial={{ opacity: 0, x: 32 }}
              whileInView={{ opacity: 1, x: 0 }}
              viewport={{ once: true, amount: 0.25 }}
              transition={{ duration: 0.6, delay: 0.08, ease: EASE_OUT }}
              className="mt-1 text-sm text-[#33231D]/75 dark:text-[#F5E6D3]/75"
            >
              Penawaran spesial untuk pelanggan terdaftar Wekker’s Lunch Box Pemalang.
            </motion.p>
          </div>

          <div className="mt-7 grid gap-6 md:grid-cols-3">
            {promotions.map((promo, idx) => (
              <motion.article
                key={promo.id}
                initial={{ opacity: 0, x: idx === 0 ? -30 : idx === 2 ? 30 : 0, y: idx === 1 ? 24 : 0 }}
                whileInView={{ opacity: 1, x: 0, y: 0 }}
                viewport={{ once: true, amount: 0.15 }}
                transition={{ duration: 0.6, delay: idx * 0.07, ease: EASE_OUT }}
                className="group overflow-hidden rounded-2xl border border-[#542719]/12 bg-white shadow-xs transition-all duration-300 hover:-translate-y-1.5 hover:shadow-lg dark:border-[#FFC928]/15 dark:bg-[#1F130F] flex flex-col"
              >
                <div className="aspect-[16/9] w-full overflow-hidden bg-[#FFF8E8] dark:bg-[#291913]">
                  <img
                    src={resolveAssetUrl(promo.image)}
                    alt={promo.title}
                    className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
                    referrerPolicy="no-referrer"
                  />
                </div>
                <div className="flex flex-1 flex-col justify-between p-5">
                  <div>
                    <p className="text-xs font-medium text-[#C62828] dark:text-[#FFC928]">
                      {promo.category} · Berlaku s/d {formatDateID(promo.endDate)}
                    </p>
                    <h3 className="mt-1.5 font-display text-lg font-bold text-[#33231D] dark:text-[#F8EFE4]">{promo.title}</h3>
                    <p className="mt-2 text-sm leading-relaxed text-[#33231D]/75 dark:text-[#F5E6D3]/75">{promo.description}</p>
                  </div>
                  <p className="mt-4 border-t border-[#542719]/10 dark:border-[#FFC928]/15 pt-3 text-xs text-[#542719]/70 dark:text-[#F5E6D3]/65">
                    {promo.terms}
                  </p>
                </div>
              </motion.article>
            ))}
          </div>
        </section>

        {/* Lokasi, Kontak & PWA */}
        <section id="lokasi" className="mx-auto max-w-6xl px-4 py-10 sm:px-6 sm:py-12">
          <div className="grid gap-6 rounded-2xl border border-[#542719]/15 bg-white p-5 sm:p-8 dark:border-[#FFC928]/15 dark:bg-[#1F130F] lg:grid-cols-12">
            <motion.div
              initial={{ opacity: 0, x: -32 }}
              whileInView={{ opacity: 1, x: 0 }}
              viewport={{ once: true, amount: 0.2 }}
              transition={{ duration: 0.65, ease: EASE_OUT }}
              className="space-y-4 lg:col-span-7"
            >
              <h2 className="font-display text-2xl font-extrabold text-[#33231D] dark:text-[#F8EFE4]">
                Kunjungi Outlet Special Ayam Kremes Rempah Wekker’s
              </h2>
              <p className="text-sm leading-relaxed text-[#33231D]/75 dark:text-[#F5E6D3]/75">
                Melayani makan di tempat, pesanan Lunch Box acara kantor/keluarga, dan pencatatan poin langsung di kasir Pemalang.
              </p>
              <div className="space-y-2.5 text-sm text-[#33231D] dark:text-[#F8EFE4]">
                <p className="flex items-start gap-2.5">
                  <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-[#C62828] dark:text-[#FFC928]" />
                  <span>{settings?.address || 'Jl. Jend. Sudirman, Pemalang, Jawa Tengah'}</span>
                </p>
                <p className="flex items-start gap-2.5">
                  <Phone className="mt-0.5 h-4 w-4 shrink-0 text-[#C62828] dark:text-[#FFC928]" />
                  <span>
                    WhatsApp: {settings?.whatsapp || '0812-2800-2017'} · {settings?.openHours || 'Setiap Hari · 09.00 – 21.00 WIB'}
                  </span>
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-3 pt-2">
                <a
                  href={whatsappHref}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-2 rounded-lg bg-[#218838] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#19692c] transition-colors whitespace-nowrap shrink-0"
                >
                  <MessageCircle className="w-4 h-4" />
                  Chat WhatsApp Kami
                </a>
                <PWAInstallButton variant="primary" />
              </div>
            </motion.div>

            <motion.div
              initial={{ opacity: 0, x: 32 }}
              whileInView={{ opacity: 1, x: 0 }}
              viewport={{ once: true, amount: 0.2 }}
              transition={{ duration: 0.65, delay: 0.08, ease: EASE_OUT }}
              className="flex flex-col justify-between rounded-xl bg-[#FFC928]/25 dark:bg-[#2C1B14] border border-transparent dark:border-[#FFC928]/20 p-6 lg:col-span-5"
            >
              <div>
                <p className="text-xs font-semibold text-[#8E1B1B] dark:text-[#FFC928] uppercase">Akses Portal Keanggotaan</p>
                <h3 className="mt-1 font-display text-xl font-bold text-[#33231D] dark:text-[#F8EFE4]">
                  Buka Kartu Member & Saldo Poin Anda
                </h3>
                <p className="mt-2 text-sm text-[#33231D]/80 dark:text-[#F5E6D3]/80">
                  Masuk sebagai Member untuk melihat QR Code, riwayat transaksi, dan penukaran reward, atau gunakan Portal Owner untuk pengelola outlet.
                </p>
              </div>
              <div className="mt-5 flex flex-wrap gap-2.5">
                <button
                  type="button"
                  onClick={onGoLoginMember}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-[#542719] px-4 py-2.5 text-sm font-semibold text-[#FFF8E8] hover:bg-[#3c1b11] dark:bg-[#FFC928] dark:text-[#24100A] dark:hover:bg-[#FFD83D] transition-colors whitespace-nowrap shrink-0"
                >
                  <UserCheck className="w-4 h-4" />
                  Login Member
                </button>
                <button
                  type="button"
                  onClick={onGoRegister}
                  className="rounded-lg bg-white px-4 py-2.5 text-sm font-semibold text-[#542719] border border-[#542719]/20 hover:bg-[#FFF8E8] dark:bg-[#1F130F] dark:text-[#F8EFE4] dark:border-[#FFC928]/25 dark:hover:bg-[#2D1B14] transition-colors whitespace-nowrap shrink-0"
                >
                  Daftar Baru
                </button>
                <button
                  type="button"
                  onClick={onGoLoginOwner}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-[#24100A] px-3.5 py-2.5 text-sm font-semibold text-[#FFE47A] hover:bg-[#3A1B11] transition-colors whitespace-nowrap shrink-0"
                >
                  <ShieldCheck className="w-4 h-4" />
                  Login Owner
                </button>
              </div>
            </motion.div>
          </div>
        </section>
      </main>

      {/* Quiet Footer */}
      <footer className="border-t border-[#542719]/12 bg-white dark:border-[#FFC928]/15 dark:bg-[#1B100C]">
        <div className="mx-auto flex max-w-6xl flex-col items-start justify-between gap-4 px-4 py-6 text-xs text-[#542719]/75 dark:text-[#F5E6D3]/70 sm:flex-row sm:items-center sm:px-6">
          <p>
            © {new Date().getFullYear()} Special Ayam Kremes Rempah Wekker’s · Pemalang, Jawa Tengah · Sejak 2017
          </p>
          <div className="flex flex-wrap items-center gap-4">
            <button
              type="button"
              onClick={onGoLoginMember}
              className="inline-flex items-center gap-1.5 font-semibold text-[#C62828] hover:underline dark:text-[#FFE47A]"
            >
              <UserCheck className="w-3.5 h-3.5" />
              Portal Login Member
            </button>
            <button
              type="button"
              onClick={onGoLoginOwner}
              className="inline-flex items-center gap-1.5 font-semibold text-[#542719] hover:text-[#C62828] dark:text-[#FFC928] dark:hover:text-[#FFE47A]"
            >
              <ShieldCheck className="w-3.5 h-3.5" />
              Portal Login Owner
            </button>
          </div>
        </div>
      </footer>
    </div>
  );
};
