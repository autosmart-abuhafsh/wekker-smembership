import type { MemberCategory, PointSettingsRule } from './shared/loyalty.ts';

export type UserRole = 'owner' | 'admin' | 'kasir' | 'customer';

export interface AuthUser {
  id: number;
  name: string;
  email: string | null;
  phone: string;
  role: UserRole;
  status: 'active' | 'inactive';
  createdAt: string;
}

export interface MemberRecord {
  id: number;
  memberCode: string;
  userId: number | null;
  fullName: string;
  phone: string;
  email: string | null;
  gender: string | null;
  birthDate: string | null;
  address: string | null;
  joinDate: string;
  memberStatus: 'active' | 'inactive';
  qrToken: string;
  pointsBalance: number;
  totalTransactions: number;
  totalSpend: number;
  lastTransactionDate: string | null;
  category: MemberCategory;
}

export interface ProductItem {
  id: number;
  productName: string;
  category: string;
  price: number;
  image: string;
  status: 'active' | 'inactive';
  createdAt: string;
}

export interface TransactionItemRecord {
  id: number;
  transactionId: number;
  productId: number | null;
  productName: string;
  quantity: number;
  unitPrice: number;
  subtotal: number;
}

export interface TransactionRecord {
  id: number;
  transactionCode: string;
  memberId: number | null;
  memberCode: string | null;
  memberName: string | null;
  cashierId: number;
  cashierName: string;
  transactionDate: string;
  subtotal: number;
  discount: number;
  total: number;
  paymentMethod: 'Tunai' | 'Transfer' | 'QRIS' | 'Lainnya';
  status: 'completed' | 'cancelled';
  notes: string | null;
  cancelReason: string | null;
  pointsAwarded: number;
  items: TransactionItemRecord[];
}

export interface PointHistoryRecord {
  id: number;
  memberId: number;
  memberCode?: string;
  memberName?: string;
  transactionId: number | null;
  transactionCode?: string | null;
  redemptionId: number | null;
  pointType: 'earn' | 'redeem' | 'adjust' | 'revoke';
  points: number;
  balanceAfter: number;
  description: string;
  createdAt: string;
  createdBy: string;
}

export interface RewardRecord {
  id: number;
  rewardName: string;
  rewardType: string;
  description: string;
  terms: string;
  image: string;
  requiredPoints: number;
  quota: number;
  redeemedCount: number;
  validUntil: string;
  status: 'active' | 'inactive';
}

export interface RedemptionRecord {
  id: number;
  memberId: number;
  memberCode: string;
  memberName: string;
  memberPhone: string;
  rewardId: number;
  rewardName: string;
  redemptionCode: string;
  pointsUsed: number;
  redemptionStatus: 'pending' | 'approved' | 'used' | 'rejected';
  createdAt: string;
  verifiedBy: string | null;
  verifiedAt: string | null;
  notes: string | null;
}

export interface PromotionRecord {
  id: number;
  title: string;
  category: string;
  description: string;
  terms: string;
  image: string;
  startDate: string;
  endDate: string;
  status: 'published' | 'draft';
}

export interface ActivityLogRecord {
  id: number;
  userId: number | null;
  userName: string;
  userRole: string;
  activity: string;
  description: string;
  createdAt: string;
}

export interface BusinessSettings {
  businessName: string;
  brandName: string;
  tagline: string;
  establishedYear: string;
  address: string;
  city: string;
  whatsapp: string;
  instagram: string;
  openHours: string;
  newMemberDays: number;
  activeDays: number;
  loyalMinTransactions: number;
  loyalMinSpend: number;
}

export interface AnalyticsSummary {
  totalMembers: number;
  newMembersThisMonth: number;
  activeMembers: number;
  totalTransactions: number;
  totalRevenue: number;
  averageTransactionValue: number;
  totalPointsAwarded: number;
  totalPointsRedeemed: number;
  mostPopularReward: { name: string; count: number } | null;
  topFrequencyCustomer: { name: string; memberCode: string; count: number; spend: number } | null;
  monthlyMemberGrowth: { month: string; newMembers: number; cumulative: number }[];
  dailyTransactions: { date: string; count: number; revenue: number }[];
  monthlyRevenue: { month: string; revenue: number; transactions: number }[];
  newVsReturning: { name: string; value: number }[];
  top10BySpend: { memberCode: string; fullName: string; totalSpend: number; totalTransactions: number }[];
  top10ByFrequency: { memberCode: string; fullName: string; totalTransactions: number; totalSpend: number }[];
}

export interface PublicOverviewData {
  settings: BusinessSettings;
  pointSettings: PointSettingsRule;
  products: ProductItem[];
  promotions: PromotionRecord[];
  rewards: RewardRecord[];
}

export interface AppsScriptConfig {
  webAppUrl: string;
  hasSecret: boolean;
  autoSync: boolean;
  lastSyncAt: string | null;
  lastSyncStatus: string | null;
}

export interface AppsScriptTestResponse {
  ok: boolean;
  spreadsheetName?: string;
  sheetsCount?: number;
  secretConfigured?: boolean;
  message?: string;
}

export interface AppsScriptSyncResponse {
  ok: boolean;
  syncedAt: string;
  counts: Record<string, number>;
  message?: string;
}

export interface AppsScriptPullResponse {
  ok: boolean;
  spreadsheetName?: string;
  summary: Record<string, number>;
  message?: string;
}

