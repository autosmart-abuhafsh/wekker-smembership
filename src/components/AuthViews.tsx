import React, { useEffect, useState } from 'react';
import { ArrowLeft, KeyRound, Lock, ShieldCheck, UserPlus } from 'lucide-react';
import { apiFetch, setAuthToken } from '../utils/api.ts';
import type { AuthUser, MemberRecord } from '../types.ts';
import { ThemeToggle } from './ThemeToggle.tsx';

interface AuthSuccessPayload {
  user: AuthUser;
  member?: MemberRecord | null;
  token: string;
}

interface AuthViewsProps {
  mode: 'login' | 'register';
  onSwitchMode: (mode: 'login' | 'register') => void;
  onBackLanding: () => void;
  onSuccess: (payload: AuthSuccessPayload) => void;
}

const INPUT_CLASS =
  'mt-1.5 w-full rounded-lg border border-[#542719]/20 bg-white px-3.5 py-2.5 text-sm text-[#33231D] focus:border-[#C62828] focus:outline-none dark:border-[#FFC928]/25 dark:bg-[#291913] dark:text-[#F8EFE4] dark:placeholder:text-[#F5E6D3]/45 dark:focus:border-[#FFC928]';

export const AuthViews: React.FC<AuthViewsProps> = ({ mode, onSwitchMode, onBackLanding, onSuccess }) => {
  const [bootstrap, setBootstrap] = useState<{ ownerClaimed: boolean; hasPasscodeEnv: boolean }>({
    ownerClaimed: true,
    hasPasscodeEnv: false,
  });
  const [authTab, setAuthTab] = useState<'login' | 'claim_owner'>('login');

  // Login form state
  const [identifier, setIdentifier] = useState('');
  const [loginPassword, setLoginPassword] = useState('');

  // Claim Owner state
  const [ownerName, setOwnerName] = useState('');
  const [ownerPhone, setOwnerPhone] = useState('');
  const [ownerEmail, setOwnerEmail] = useState('');
  const [ownerPassword, setOwnerPassword] = useState('');
  const [ownerPasscode, setOwnerPasscode] = useState('');

  // Registration form state
  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [gender, setGender] = useState('');
  const [birthDate, setBirthDate] = useState('');
  const [address, setAddress] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [agreedPolicy, setAgreedPolicy] = useState(false);

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    apiFetch<{ ownerClaimed: boolean; hasPasscodeEnv: boolean }>('/api/auth/bootstrap-status')
      .then((res) => setBootstrap(res))
      .catch(() => {});
  }, []);

  const handleLoginSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!identifier.trim() || !loginPassword) {
      setError('Masukkan Nomor WhatsApp/Email dan password Anda.');
      return;
    }
    setLoading(true);
    try {
      const res = await apiFetch<AuthSuccessPayload>('/api/auth/login', {
        method: 'POST',
        body: JSON.stringify({ identifier: identifier.trim(), password: loginPassword }),
      });
      setAuthToken(res.token);
      onSuccess(res);
    } catch (err: any) {
      setError(err.message || 'Gagal masuk ke sistem.');
    } finally {
      setLoading(false);
    }
  };

  const handleClaimOwner = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!ownerName.trim() || !ownerPhone.trim() || ownerPassword.length < 6) {
      setError('Lengkapi nama Owner, nomor WhatsApp, dan password minimal 6 karakter.');
      return;
    }
    setLoading(true);
    try {
      const res = await apiFetch<AuthSuccessPayload>('/api/auth/claim-owner', {
        method: 'POST',
        body: JSON.stringify({
          name: ownerName.trim(),
          phone: ownerPhone.trim(),
          email: ownerEmail.trim() || null,
          password: ownerPassword,
          passcode: ownerPasscode.trim(),
        }),
      });
      setAuthToken(res.token);
      onSuccess(res);
    } catch (err: any) {
      setError(err.message || 'Gagal mengaktifkan akun Owner.');
    } finally {
      setLoading(false);
    }
  };

  const handleRegisterSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (fullName.trim().length < 2) {
      setError('Nama lengkap wajib diisi (minimal 2 karakter).');
      return;
    }
    if (!phone.trim()) {
      setError('Nomor WhatsApp wajib diisi.');
      return;
    }
    if (password.length < 6) {
      setError('Password minimal 6 karakter.');
      return;
    }
    if (password !== confirmPassword) {
      setError('Konfirmasi password tidak cocok.');
      return;
    }
    if (!agreedPolicy) {
      setError('Mohon centang persetujuan kebijakan privasi member Wekker’s.');
      return;
    }
    setLoading(true);
    try {
      const res = await apiFetch<AuthSuccessPayload>('/api/auth/register', {
        method: 'POST',
        body: JSON.stringify({
          fullName: fullName.trim(),
          phone: phone.trim(),
          email: email.trim() || null,
          gender: gender || null,
          birthDate: birthDate || null,
          address: address.trim() || null,
          password,
          confirmPassword,
          agreedPolicy,
        }),
      });
      setAuthToken(res.token);
      onSuccess(res);
    } catch (err: any) {
      setError(err.message || 'Gagal mendaftarkan akun member.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#FFF8E8] dark:bg-[#140C09] px-4 py-6 sm:px-6 sm:py-8 transition-colors duration-200">
      <div className="mx-auto max-w-xl">
        <div className="flex items-center justify-between gap-3">
          <button
            type="button"
            onClick={onBackLanding}
            className="inline-flex items-center gap-2 text-sm font-semibold text-[#542719] hover:text-[#C62828] dark:text-[#FFC928] dark:hover:text-[#FFE47A]"
          >
            <ArrowLeft className="w-4 h-4" />
            Kembali ke Beranda Wekker’s
          </button>
          <ThemeToggle />
        </div>

        <div className="mt-5 rounded-2xl border border-[#542719]/15 bg-white p-5 shadow-sm dark:border-[#FFC928]/20 dark:bg-[#1F130F] sm:p-8">
          <div className="flex items-center gap-4 border-b border-[#542719]/10 pb-5 dark:border-[#FFC928]/15">
            <img
              src="/assets/aistudio/WhatsApp_Image_2026-11-28_at_13.20.27_fd28f513.jpeg"
              alt="Logo Wekker's"
              className="h-14 w-14 rounded-full border-2 border-[#542719] dark:border-[#FFC928] object-cover shrink-0"
              referrerPolicy="no-referrer"
            />
            <div className="min-w-0">
              <h1 className="font-display text-xl font-extrabold text-[#33231D] dark:text-[#F8EFE4] sm:text-2xl">
                {mode === 'register'
                  ? 'Daftar Member Wekker’s'
                  : authTab === 'claim_owner'
                    ? 'Aktivasi Akun Owner Pertama'
                    : 'Masuk ke Wekker’s System'}
              </h1>
              <p className="text-xs font-medium text-[#542719]/75 dark:text-[#F5E6D3]/75 sm:text-sm">
                Special Ayam Kremes Rempah · Pemalang Sejak 2017
              </p>
            </div>
          </div>

          {error && (
            <div
              role="alert"
              className="mt-5 rounded-xl border border-[#C62828]/30 bg-[#C62828]/8 px-4 py-3 text-sm font-medium text-[#8E1B1B] dark:border-[#FF7B72]/35 dark:bg-[#C62828]/20 dark:text-[#FCA5A5]"
            >
              {error}
            </div>
          )}

          {mode === 'login' ? (
            <div className="mt-6 space-y-5">
              {!bootstrap.ownerClaimed && (
                <div className="rounded-xl border border-[#FFC928] bg-[#FFC928]/20 p-4 dark:bg-[#FFC928]/10">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <p className="text-sm font-bold text-[#542719] dark:text-[#FFC928]">Pengaturan Awal Pemilik Usaha</p>
                      <p className="text-xs text-[#33231D]/80 dark:text-[#F5E6D3]/80">
                        Belum ada akun Owner terdaftar. Aktifkan akun Owner utama Anda sekarang.
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        setError(null);
                        setAuthTab(authTab === 'login' ? 'claim_owner' : 'login');
                      }}
                      className="inline-flex items-center gap-1.5 rounded-lg bg-[#542719] px-3 py-2 text-xs font-semibold text-[#FFF8E8] hover:bg-[#3d1c12] dark:bg-[#FFC928] dark:text-[#24100A] whitespace-nowrap shrink-0"
                    >
                      <KeyRound className="w-3.5 h-3.5" />
                      {authTab === 'login' ? 'Aktivasi Akun Owner' : 'Kembali ke Login'}
                    </button>
                  </div>
                </div>
              )}

              {authTab === 'claim_owner' && !bootstrap.ownerClaimed ? (
                <form onSubmit={handleClaimOwner} className="space-y-4">
                  <div>
                    <label htmlFor="owner-name" className="block text-sm font-semibold text-[#33231D] dark:text-[#F8EFE4]">
                      Nama Pemilik Usaha (Owner) *
                    </label>
                    <input
                      id="owner-name"
                      type="text"
                      required
                      value={ownerName}
                      onChange={(e) => setOwnerName(e.target.value)}
                      placeholder="Contoh: H. Ahmad Wekker's"
                      className={INPUT_CLASS}
                    />
                  </div>
                  <div className="grid gap-4 sm:grid-cols-2">
                    <div>
                      <label htmlFor="owner-phone" className="block text-sm font-semibold text-[#33231D] dark:text-[#F8EFE4]">
                        Nomor WhatsApp *
                      </label>
                      <input
                        id="owner-phone"
                        type="tel"
                        required
                        value={ownerPhone}
                        onChange={(e) => setOwnerPhone(e.target.value)}
                        placeholder="0812xxxxxxxx"
                        className={INPUT_CLASS}
                      />
                    </div>
                    <div>
                      <label htmlFor="owner-email" className="block text-sm font-semibold text-[#33231D] dark:text-[#F8EFE4]">
                        Email (Opsional)
                      </label>
                      <input
                        id="owner-email"
                        type="email"
                        value={ownerEmail}
                        onChange={(e) => setOwnerEmail(e.target.value)}
                        placeholder="owner@wekkers.id"
                        className={INPUT_CLASS}
                      />
                    </div>
                  </div>
                  <div>
                    <label htmlFor="owner-pw" className="block text-sm font-semibold text-[#33231D] dark:text-[#F8EFE4]">
                      Password Owner (min. 6 karakter) *
                    </label>
                    <input
                      id="owner-pw"
                      type="password"
                      required
                      minLength={6}
                      value={ownerPassword}
                      onChange={(e) => setOwnerPassword(e.target.value)}
                      className={INPUT_CLASS}
                    />
                  </div>
                  {bootstrap.hasPasscodeEnv && (
                    <div>
                      <label htmlFor="owner-passcode" className="block text-sm font-semibold text-[#33231D] dark:text-[#F8EFE4]">
                        Passcode Aktivasi Server *
                      </label>
                      <input
                        id="owner-passcode"
                        type="password"
                        required
                        value={ownerPasscode}
                        onChange={(e) => setOwnerPasscode(e.target.value)}
                        className={INPUT_CLASS}
                      />
                    </div>
                  )}
                  <button
                    type="submit"
                    disabled={loading}
                    className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-[#C62828] py-3 text-sm font-semibold text-white hover:bg-[#8E1B1B] disabled:opacity-60"
                  >
                    <ShieldCheck className="w-4 h-4" />
                    {loading ? 'Mengaktifkan...' : 'Aktifkan & Masuk sebagai Owner'}
                  </button>
                </form>
              ) : (
                <form onSubmit={handleLoginSubmit} className="space-y-4">
                  <div>
                    <label htmlFor="login-identifier" className="block text-sm font-semibold text-[#33231D] dark:text-[#F8EFE4]">
                      Nomor WhatsApp atau Email
                    </label>
                    <input
                      id="login-identifier"
                      type="text"
                      required
                      value={identifier}
                      onChange={(e) => setIdentifier(e.target.value)}
                      placeholder="081234567890 atau nama@email.com"
                      className={INPUT_CLASS}
                    />
                  </div>

                  <div>
                    <label htmlFor="login-password" className="block text-sm font-semibold text-[#33231D] dark:text-[#F8EFE4]">
                      Password
                    </label>
                    <input
                      id="login-password"
                      type="password"
                      required
                      value={loginPassword}
                      onChange={(e) => setLoginPassword(e.target.value)}
                      placeholder="Masukkan password Anda"
                      className={INPUT_CLASS}
                    />
                  </div>

                  <button
                    type="submit"
                    disabled={loading}
                    className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-[#C62828] py-3 text-sm font-semibold text-white hover:bg-[#8E1B1B] disabled:opacity-60"
                  >
                    <Lock className="w-4 h-4" />
                    {loading ? 'Memproses...' : 'Masuk Sekarang'}
                  </button>

                  <p className="pt-2 text-center text-sm text-[#33231D]/75 dark:text-[#F5E6D3]/75">
                    Belum punya kartu member?{' '}
                    <button
                      type="button"
                      onClick={() => {
                        setError(null);
                        onSwitchMode('register');
                      }}
                      className="font-bold text-[#C62828] dark:text-[#FFC928] hover:underline"
                    >
                      Daftar Member Baru
                    </button>
                  </p>
                </form>
              )}
            </div>
          ) : (
            <form onSubmit={handleRegisterSubmit} className="mt-6 space-y-4">
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="sm:col-span-2">
                  <label htmlFor="reg-fullname" className="block text-sm font-semibold text-[#33231D] dark:text-[#F8EFE4]">
                    Nama Lengkap *
                  </label>
                  <input
                    id="reg-fullname"
                    type="text"
                    required
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    placeholder="Masukkan nama lengkap Anda"
                    className={INPUT_CLASS}
                  />
                </div>

                <div>
                  <label htmlFor="reg-phone" className="block text-sm font-semibold text-[#33231D] dark:text-[#F8EFE4]">
                    Nomor WhatsApp *
                  </label>
                  <input
                    id="reg-phone"
                    type="tel"
                    required
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="0812xxxxxxxx"
                    className={INPUT_CLASS}
                  />
                </div>

                <div>
                  <label htmlFor="reg-email" className="block text-sm font-semibold text-[#33231D] dark:text-[#F8EFE4]">
                    Email (Opsional)
                  </label>
                  <input
                    id="reg-email"
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="nama@email.com"
                    className={INPUT_CLASS}
                  />
                </div>

                <div>
                  <label htmlFor="reg-gender" className="block text-sm font-semibold text-[#33231D] dark:text-[#F8EFE4]">
                    Jenis Kelamin (Opsional)
                  </label>
                  <select
                    id="reg-gender"
                    value={gender}
                    onChange={(e) => setGender(e.target.value)}
                    className={INPUT_CLASS}
                  >
                    <option value="">Pilih...</option>
                    <option value="Laki-laki">Laki-laki</option>
                    <option value="Perempuan">Perempuan</option>
                  </select>
                </div>

                <div>
                  <label htmlFor="reg-birth" className="block text-sm font-semibold text-[#33231D] dark:text-[#F8EFE4]">
                    Tanggal Lahir (Opsional)
                  </label>
                  <input
                    id="reg-birth"
                    type="date"
                    value={birthDate}
                    onChange={(e) => setBirthDate(e.target.value)}
                    className={INPUT_CLASS}
                  />
                </div>

                <div className="sm:col-span-2">
                  <label htmlFor="reg-address" className="block text-sm font-semibold text-[#33231D] dark:text-[#F8EFE4]">
                    Alamat / Domisili (Opsional)
                  </label>
                  <input
                    id="reg-address"
                    type="text"
                    value={address}
                    onChange={(e) => setAddress(e.target.value)}
                    placeholder="Contoh: Kec. Pemalang, Kab. Pemalang"
                    className={INPUT_CLASS}
                  />
                </div>

                <div>
                  <label htmlFor="reg-password" className="block text-sm font-semibold text-[#33231D] dark:text-[#F8EFE4]">
                    Password (min. 6 karakter) *
                  </label>
                  <input
                    id="reg-password"
                    type="password"
                    required
                    minLength={6}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    className={INPUT_CLASS}
                  />
                </div>

                <div>
                  <label htmlFor="reg-confirm" className="block text-sm font-semibold text-[#33231D] dark:text-[#F8EFE4]">
                    Konfirmasi Password *
                  </label>
                  <input
                    id="reg-confirm"
                    type="password"
                    required
                    minLength={6}
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    className={INPUT_CLASS}
                  />
                </div>
              </div>

              <label className="flex items-start gap-2.5 pt-1 text-xs leading-relaxed text-[#33231D]/80 dark:text-[#F5E6D3]/80">
                <input
                  type="checkbox"
                  checked={agreedPolicy}
                  onChange={(e) => setAgreedPolicy(e.target.checked)}
                  className="mt-0.5 h-4 w-4 rounded border-[#542719]/30 accent-[#C62828]"
                />
                <span>
                  Saya menyetujui kebijakan privasi dan ketentuan keanggotaan digital Special Ayam Kremes Rempah Wekker’s.
                </span>
              </label>

              <button
                type="submit"
                disabled={loading}
                className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-[#C62828] py-3 text-sm font-semibold text-white hover:bg-[#8E1B1B] disabled:opacity-60"
              >
                <UserPlus className="w-4 h-4" />
                {loading ? 'Mendaftarkan...' : 'Daftar & Buat Kartu Member'}
              </button>

              <p className="pt-2 text-center text-sm text-[#33231D]/75 dark:text-[#F5E6D3]/75">
                Sudah terdaftar?{' '}
                <button
                  type="button"
                  onClick={() => {
                    setError(null);
                    onSwitchMode('login');
                  }}
                  className="font-bold text-[#C62828] dark:text-[#FFC928] hover:underline"
                >
                  Login Member
                </button>
              </p>
            </form>
          )}
        </div>
      </div>
    </div>
  );
};
