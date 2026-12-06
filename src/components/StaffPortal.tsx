import React, { useState } from 'react';
import {
  Activity,
  Award,
  BarChart3,
  CheckSquare,
  CreditCard,
  FileSpreadsheet,
  Gift,
  LogOut,
  Megaphone,
  Menu,
  QrCode,
  Receipt,
  Search,
  Settings,
  Shield,
  UserPlus,
  Users,
  UtensilsCrossed,
  X,
} from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { resolveAssetUrl } from '../utils/api.ts';
import type { AuthUser, MemberRecord } from '../types.ts';
import { PWAInstallButton } from './PWAInstallButton.tsx';
import { ThemeToggle } from './ThemeToggle.tsx';
import { OwnerDashboard } from './staff/OwnerDashboard.tsx';
import { MemberDatabase } from './staff/MemberDatabase.tsx';
import { MemberVerifyView } from './staff/MemberVerifyView.tsx';
import { TransactionManager } from './staff/TransactionManager.tsx';
import { LoyaltyManager, ProductManager } from './staff/CatalogAndLoyalty.tsx';
import { PromotionManager, RedemptionManager, RewardManager } from './staff/RewardsAndPromos.tsx';
import { ActivityLogsView, AdminManager, ReportsManager, SettingsManager } from './staff/ReportsAndAdmin.tsx';

type StaffSection =
  | 'dashboard'
  | 'members'
  | 'card_verify'
  | 'transactions'
  | 'products'
  | 'loyalty'
  | 'rewards'
  | 'redemptions'
  | 'promotions'
  | 'reports'
  | 'admins'
  | 'logs'
  | 'settings';

interface StaffPortalProps {
  user: AuthUser;
  onLogout: () => void;
}

export const StaffPortal: React.FC<StaffPortalProps> = ({ user, onLogout }) => {
  const defaultSection: StaffSection = user.role === 'kasir' ? 'transactions' : 'dashboard';
  const [section, setSection] = useState<StaffSection>(defaultSection);
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [preselectedMember, setPreselectedMember] = useState<MemberRecord | null>(null);

  const menuItems: Array<{
    id: StaffSection;
    label: string;
    icon: React.ReactNode;
    roles: Array<'owner' | 'admin' | 'kasir'>;
  }> = [
    { id: 'dashboard', label: 'Dashboard', icon: <BarChart3 className="w-4 h-4" />, roles: ['owner', 'admin'] },
    { id: 'members', label: 'Data Member', icon: <Users className="w-4 h-4" />, roles: ['owner', 'admin', 'kasir'] },
    { id: 'card_verify', label: 'Kartu Member', icon: <CreditCard className="w-4 h-4" />, roles: ['owner', 'admin', 'kasir'] },
    { id: 'transactions', label: 'Transaksi', icon: <Receipt className="w-4 h-4" />, roles: ['owner', 'admin', 'kasir'] },
    { id: 'products', label: 'Produk/Menu', icon: <UtensilsCrossed className="w-4 h-4" />, roles: ['owner', 'admin', 'kasir'] },
    { id: 'loyalty', label: 'Loyalty Points', icon: <Award className="w-4 h-4" />, roles: ['owner', 'admin', 'kasir'] },
    { id: 'rewards', label: 'Reward', icon: <Gift className="w-4 h-4" />, roles: ['owner', 'admin', 'kasir'] },
    { id: 'redemptions', label: 'Penukaran Reward', icon: <CheckSquare className="w-4 h-4" />, roles: ['owner', 'admin', 'kasir'] },
    { id: 'promotions', label: 'Promosi', icon: <Megaphone className="w-4 h-4" />, roles: ['owner', 'admin', 'kasir'] },
    { id: 'reports', label: 'Laporan', icon: <FileSpreadsheet className="w-4 h-4" />, roles: ['owner', 'admin'] },
    { id: 'admins', label: 'Manajemen Admin', icon: <Shield className="w-4 h-4" />, roles: ['owner'] },
    { id: 'logs', label: 'Riwayat Aktivitas', icon: <Activity className="w-4 h-4" />, roles: ['owner', 'admin'] },
    { id: 'settings', label: 'Pengaturan', icon: <Settings className="w-4 h-4" />, roles: ['owner', 'admin'] },
  ];

  const allowedMenus = menuItems.filter((item) =>
    item.roles.includes(user.role as 'owner' | 'admin' | 'kasir'),
  );

  const handleStartTransaction = (member: MemberRecord) => {
    setPreselectedMember(member);
    setSection('transactions');
  };

  return (
    <div className="min-h-screen bg-[#FFF8E8] text-[#33231D] dark:bg-[#140C09] dark:text-[#F8EFE4] transition-colors duration-200">
      {/* Top Bar */}
      <header className="no-print sticky top-0 z-30 border-b border-[#542719]/10 bg-white dark:border-[#FFC928]/15 dark:bg-[#1B100C]">
        <div className="flex items-center justify-between gap-2 px-4 py-3 sm:px-6">
          <div className="flex items-center gap-2.5 sm:gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setSidebarOpen((v) => !v)}
              aria-label="Toggle menu navigasi staf"
              className="rounded-lg border border-[#542719]/15 p-2 text-[#542719] dark:border-[#FFC928]/25 dark:text-[#FFC928] lg:hidden shrink-0"
            >
              {sidebarOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
            <img
              src={resolveAssetUrl('/assets/aistudio/WhatsApp_Image_2026-11-28_at_13.20.27_fd28f513.jpeg')}
              alt="Logo Wekker's"
              className="h-9 w-9 rounded-full border border-[#542719] dark:border-[#FFC928] object-cover shrink-0"
              referrerPolicy="no-referrer"
            />
            <div className="min-w-0">
              <p className="font-display text-sm font-extrabold text-[#542719] dark:text-[#FFC928] sm:text-base truncate">
                Wekker’s Backoffice
              </p>
              <p className="text-[11px] font-medium text-[#542719]/75 dark:text-[#F5E6D3]/75 truncate">
                {user.name} · <span className="uppercase font-bold text-[#C62828] dark:text-[#FFC928]">{user.role}</span>
              </p>
            </div>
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

      <div className="relative flex">
        {/* Mobile/Tablet Drawer Backdrop */}
        {sidebarOpen && (
          <div
            aria-hidden="true"
            onClick={() => setSidebarOpen(false)}
            className="no-print fixed inset-0 top-[61px] z-20 bg-black/50 lg:hidden"
          />
        )}

        {/* Sidebar */}
        <aside
          className={`no-print fixed inset-y-0 left-0 top-[61px] z-30 w-64 overflow-y-auto border-r border-[#542719]/12 bg-white p-4 shadow-xl transition-transform dark:border-[#FFC928]/15 dark:bg-[#1B100C] lg:static lg:z-auto lg:shadow-none lg:translate-x-0 ${
            sidebarOpen ? 'translate-x-0' : '-translate-x-full'
          }`}
        >
          <nav aria-label="Menu Owner dan Admin" className="space-y-1">
            {allowedMenus.map((item) => {
              const active = section === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    setSection(item.id);
                    setSidebarOpen(false);
                  }}
                  className={`flex w-full items-center gap-2.5 rounded-xl px-3.5 py-2.5 text-sm font-semibold transition-colors ${
                    active
                      ? 'bg-[#C62828] text-white'
                      : 'text-[#33231D]/80 hover:bg-[#FFC928]/20 dark:text-[#F5E6D3]/80 dark:hover:bg-[#291913]'
                  }`}
                >
                  {item.icon}
                  <span className="truncate">{item.label}</span>
                </button>
              );
            })}
          </nav>
        </aside>

        {/* Main Workspace */}
        <main className="flex-1 min-w-0 p-4 sm:p-6 lg:p-8 space-y-6">
          {/* Kasir / Staff Quick Action Toolbar */}
          <div className="no-print flex flex-wrap items-center gap-2 rounded-2xl border border-[#542719]/12 bg-white p-3 dark:border-[#FFC928]/15 dark:bg-[#1F130F]">
            <span className="px-1.5 text-xs font-bold text-[#542719]/75 dark:text-[#FFC928]">Aksi Cepat Kasir:</span>
            <button
              type="button"
              onClick={() => setSection('members')}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#FFF8E8] px-3 py-1.5 text-xs font-semibold text-[#542719] hover:bg-[#FFC928]/35 dark:bg-[#291913] dark:text-[#F8EFE4] dark:hover:bg-[#3A241B] whitespace-nowrap shrink-0"
            >
              <Search className="w-3.5 h-3.5" />
              Cari Member
            </button>
            <button
              type="button"
              onClick={() => setSection('members')}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#FFF8E8] px-3 py-1.5 text-xs font-semibold text-[#542719] hover:bg-[#FFC928]/35 dark:bg-[#291913] dark:text-[#F8EFE4] dark:hover:bg-[#3A241B] whitespace-nowrap shrink-0"
            >
              <UserPlus className="w-3.5 h-3.5" />
              Tambah Member
            </button>
            <button
              type="button"
              onClick={() => setSection('card_verify')}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#FFF8E8] px-3 py-1.5 text-xs font-semibold text-[#542719] hover:bg-[#FFC928]/35 dark:bg-[#291913] dark:text-[#F8EFE4] dark:hover:bg-[#3A241B] whitespace-nowrap shrink-0"
            >
              <QrCode className="w-3.5 h-3.5" />
              Scan QR
            </button>
            <button
              type="button"
              onClick={() => setSection('transactions')}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#C62828] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#8E1B1B] whitespace-nowrap shrink-0"
            >
              <Receipt className="w-3.5 h-3.5" />
              Input Transaksi
            </button>
            <button
              type="button"
              onClick={() => setSection('redemptions')}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#542719] px-3 py-1.5 text-xs font-semibold text-[#FFF8E8] hover:bg-[#3c1b11] dark:bg-[#FFC928] dark:text-[#24100A] dark:hover:bg-[#FFD83D] whitespace-nowrap shrink-0"
            >
              <Gift className="w-3.5 h-3.5" />
              Tukar Reward
            </button>
          </div>

          <AnimatePresence mode="wait">
            <motion.div
              key={section}
              initial={{ opacity: 0, x: 18 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -12 }}
              transition={{ duration: 0.24, ease: [0.16, 1, 0.3, 1] }}
            >
              {section === 'dashboard' && <OwnerDashboard />}
              {section === 'members' && (
                <MemberDatabase role={user.role} onStartTransactionForMember={handleStartTransaction} />
              )}
              {section === 'card_verify' && (
                <MemberVerifyView
                  onStartTransaction={handleStartTransaction}
                  onGoRedemptions={() => setSection('redemptions')}
                />
              )}
              {section === 'transactions' && (
                <TransactionManager
                  role={user.role}
                  preselectedMember={preselectedMember}
                  onClearPreselected={() => setPreselectedMember(null)}
                />
              )}
              {section === 'products' && <ProductManager role={user.role} />}
              {section === 'loyalty' && <LoyaltyManager role={user.role} />}
              {section === 'rewards' && <RewardManager role={user.role} />}
              {section === 'redemptions' && <RedemptionManager />}
              {section === 'promotions' && <PromotionManager role={user.role} />}
              {section === 'reports' && <ReportsManager />}
              {section === 'admins' && <AdminManager />}
              {section === 'logs' && <ActivityLogsView />}
              {section === 'settings' && <SettingsManager />}
            </motion.div>
          </AnimatePresence>
        </main>
      </div>
    </div>
  );
};
