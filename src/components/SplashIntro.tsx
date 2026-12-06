import React, { useEffect } from 'react';
import { motion } from 'motion/react';
import { resolveAssetUrl } from '../utils/api.ts';

interface SplashIntroProps {
  onComplete: () => void;
}

export const SplashIntro: React.FC<SplashIntroProps> = ({ onComplete }) => {
  useEffect(() => {
    const timer = window.setTimeout(() => {
      onComplete();
    }, 3600);
    return () => window.clearTimeout(timer);
  }, [onComplete]);

  return (
    <motion.div
      initial={{ opacity: 1 }}
      exit={{ opacity: 0, transition: { duration: 0.45, ease: [0.16, 1, 0.3, 1] } }}
      className="fixed inset-0 z-50 flex flex-col items-center justify-center overflow-hidden bg-[#FFF8E8] dark:bg-[#140C09] px-6"
      data-testid="splash-intro"
    >
      {/* Subtle warm radial culinary backdrop */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 opacity-100 dark:opacity-25"
        style={{
          background:
            'radial-gradient(circle at 50% 42%, rgba(255, 201, 40, 0.32) 0%, rgba(255, 248, 232, 0.95) 58%, #FFF8E8 100%)',
        }}
      />

      <div className="relative z-10 flex max-w-md flex-col items-center text-center">
        {/* Rotating concentric spice ring */}
        <div className="relative flex items-center justify-center">
          <motion.div
            initial={{ scale: 0.72, opacity: 0, rotate: -18 }}
            animate={{ scale: 1, opacity: 1, rotate: 0 }}
            transition={{ duration: 0.85, ease: [0.16, 1, 0.3, 1] }}
            className="absolute h-52 w-52 rounded-full border-2 border-dashed border-[#C62828]/35 dark:border-[#FFC928]/45 sm:h-60 sm:w-60"
          />
          <motion.div
            initial={{ scale: 0.82, opacity: 0 }}
            animate={{ scale: [0.82, 1.04, 1], opacity: 1 }}
            transition={{ duration: 1.1, ease: [0.16, 1, 0.3, 1] }}
            className="relative overflow-hidden rounded-full border-4 border-[#542719] dark:border-[#FFC928] bg-[#FFC928] p-1 shadow-xl"
          >
            <img
              src={resolveAssetUrl('/assets/aistudio/WhatsApp_Image_2026-11-28_at_13.20.27_fd28f513.jpeg')}
              alt="Logo Resmi Special Ayam Kremes Rempah Wekker's"
              className="h-40 w-40 rounded-full object-cover sm:h-48 sm:w-48"
              referrerPolicy="no-referrer"
            />
          </motion.div>
        </div>

        {/* Brand Title & Tagline */}
        <motion.div
          initial={{ y: 18, opacity: 0 }}
          animate={{ y: 0, opacity: 1 }}
          transition={{ delay: 0.55, duration: 0.65, ease: [0.16, 1, 0.3, 1] }}
          className="mt-7 space-y-2"
        >
          <p className="text-xs font-semibold tracking-widest text-[#C62828] dark:text-[#FFC928] uppercase">
            Pemalang · Sejak 2017
          </p>
          <h1 className="font-display text-2xl font-extrabold tracking-tight text-[#33231D] dark:text-[#F8EFE4] sm:text-3xl">
            Wekker’s Membership System
          </h1>
          <p className="text-sm font-medium text-[#542719]/85 dark:text-[#F5E6D3]/80 sm:text-base">
            Ayamnya Lembut Rempahnya Melimpah!
          </p>
        </motion.div>

        {/* Smooth 3.5s Progress Sweep */}
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ delay: 0.7, duration: 0.4 }}
          className="mt-8 w-56 sm:w-64"
        >
          <div className="h-1.5 w-full overflow-hidden rounded-full bg-[#542719]/12 dark:bg-[#FFC928]/20">
            <motion.div
              initial={{ scaleX: 0 }}
              animate={{ scaleX: 1 }}
              transition={{ duration: 2.8, delay: 0.3, ease: [0.22, 1, 0.36, 1] }}
              style={{ transformOrigin: 'left center' }}
              className="h-full w-full rounded-full bg-gradient-to-r from-[#FFC928] via-[#C62828] to-[#542719]"
            />
          </div>
          <div className="mt-4 flex justify-center">
            <button
              type="button"
              onClick={onComplete}
              className="rounded-lg px-3.5 py-1.5 text-xs font-semibold text-[#542719]/75 hover:bg-[#542719]/8 hover:text-[#542719] dark:text-[#F5E6D3]/75 dark:hover:bg-white/10 dark:hover:text-[#FFC928] transition-colors"
            >
              Lewati Animasi
            </button>
          </div>
        </motion.div>
      </div>
    </motion.div>
  );
};
