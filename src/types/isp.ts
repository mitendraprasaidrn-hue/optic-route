export type BillingStatus = 'Active' | 'Due Soon' | 'Suspended' | 'Expired';
export type ConnectionType = 'PPPoE' | 'IPoE' | 'Static IP';

export type PaymentMethod =
  | 'Cash'
  | 'eSewa'
  | 'Khalti'
  | 'IME Pay'
  | 'Fonepay'
  | 'ConnectIPS'
  | 'Bank Transfer'
  | 'Wallet Balance';

export type PaymentTransactionType =
  | 'Subscription'
  | 'Recharge'
  | 'Plan Change'
  | 'Credit Transfer Out'
  | 'Credit Transfer In'
  | 'Balance Top-Up'
  | 'Adjustment';

export const NEPALI_PAYMENT_METHODS: PaymentMethod[] = [
  'Cash',
  'eSewa',
  'Khalti',
  'IME Pay',
  'Fonepay',
  'ConnectIPS',
  'Bank Transfer',
  'Wallet Balance',
];

export const CURRENCY_OPTIONS: {
  code: string;
  symbol: string;
  label: string;
}[] = [
  { code: 'NPR', symbol: 'Rs.', label: 'Nepali Rupee (NPR / Rs.)' },
  { code: 'INR', symbol: '₹', label: 'Indian Rupee (INR / ₹)' },
  { code: 'USD', symbol: '$', label: 'US Dollar (USD / $)' },
  { code: 'EUR', symbol: '€', label: 'Euro (EUR / €)' },
  { code: 'GBP', symbol: '£', label: 'British Pound (GBP / £)' },
  { code: 'AED', symbol: 'AED', label: 'UAE Dirham (AED)' },
  { code: 'BDT', symbol: '৳', label: 'Bangladeshi Taka (BDT / ৳)' },
];

export interface IspBillingSettings {
  ispName: string;
  address: string;
  phone: string;
  email: string;
  panVatNumber: string;
  supportHotline: string;
  currencyCode: string;
  currencySymbol: string;
  vatEnabled: boolean;
  vatPercent: number;
  tscEnabled?: boolean;
  tscPercent?: number | null;
  tscLabel?: string;
  defaultCycleDays: number;
  graceDays: number;
  invoicePrefix: string;
  autoSuspendOverdue: boolean;
  autoCoaDisconnect: boolean;
  receiptFooter: string;
  enabledPaymentMethods: PaymentMethod[];
  esewaMerchantRef: string;
  khaltiMerchantRef: string;
  imePayMerchantRef: string;
  fonepayMerchantRef: string;
  bankAccountInfo: string;
}

export interface ServicePlan {
  id: string;
  name: string;
  downMbps: number;
  upMbps: number;
  monthlyPrice: number;
  wholesalePrice?: number;
  validityDays?: number;
  vatIncluded?: boolean;
  currency: string;
  contentionRatio: string;
  poolName: string;
  vlanId: number;
  fupNote?: string;
}

export interface SubscriberRecord {
  id: string;
  accountCode: string;
  fullName: string;
  phone: string;
  email: string;
  address: string;
  zone: string;
  branchId?: string;
  branchName?: string;
  planId: string;
  connectionType: ConnectionType;
  username: string;
  password: string;
  ipAssignment: string;
  macAddress: string;
  deviceId: string;
  deviceName: string;
  ontSn: string;
  vlanId: number;
  status: BillingStatus;
  monthlyFee: number;
  walletBalance?: number;
  currency: string;
  installedDate: string;
  nextBillingDate: string;
  lastPaymentDate: string;
  pppoeBypass?: boolean;
  pppoeBypassReason?: string;
  pppoeBypassAt?: string;
  pppoeOnline?: boolean;
  pppoeUptime?: string;
  pppoeSessionIp?: string;
  pppoeCallerMac?: string;
  pppoeRxMbps?: number;
  pppoeTxMbps?: number;
  pppoeLastSeen?: string;
  notes: string;
}

export interface PaymentTransaction {
  id: string;
  invoiceNumber: string;
  subscriberId: string;
  accountCode: string;
  subscriberName: string;
  branchId?: string;
  branchName?: string;
  type: PaymentTransactionType;
  planName: string;
  durationMonths: number;
  subtotal: number;
  discount: number;
  tscAmount?: number;
  vatAmount: number;
  totalAmount: number;
  currency: string;
  method: PaymentMethod;
  reference: string;
  actor: string;
  timestamp: string;
  notes: string;
}

export type IpBlockRole =
  | 'Public IPv4'
  | 'CGNAT Pool'
  | 'Management'
  | 'Subscriber Pool'
  | 'P2P Transit'
  | 'Loopback';

export interface IpamBlock {
  id: string;
  cidr: string;
  name: string;
  role: IpBlockRole;
  vlanId: number | null;
  gateway: string;
  assignedDevice: string;
  allocatedHosts: number;
  notes: string;
}

export type TicketSeverity = 'Critical' | 'High' | 'Medium' | 'Low';
export type TicketStatus = 'Open' | 'In Progress' | 'Resolved';
export type TicketCategory =
  | 'Fiber Cut / LOS'
  | 'Slow Speed'
  | 'PPPoE / Auth'
  | 'Power / UPS'
  | 'BGP / Upstream'
  | 'Firewall / DDoS'
  | 'Billing / Suspend'
  | 'Hardware / Port';

export interface TicketNote {
  id: string;
  author: string;
  timestamp: string;
  text: string;
}

export interface IspTicket {
  id: string;
  ticketNumber: string;
  title: string;
  category: TicketCategory;
  severity: TicketSeverity;
  status: TicketStatus;
  deviceId: string;
  deviceName: string;
  subscriberRef: string;
  location: string;
  assignedTo: string;
  createdAt: string;
  updatedAt: string;
  description: string;
  notes: TicketNote[];
}

export interface IspSuiteState {
  ispName: string;
  currency: string;
  settings?: IspBillingSettings;
  plans: ServicePlan[];
  subscribers: SubscriberRecord[];
  payments?: PaymentTransaction[];
  ipBlocks: IpamBlock[];
  tickets: IspTicket[];
}

export function formatMoney(
  amount: number,
  currencyCode = 'NPR',
  symbolOverride?: string
): string {
  const match = CURRENCY_OPTIONS.find((c) => c.code === currencyCode);
  const symbol = symbolOverride || match?.symbol || currencyCode;
  const formatted = Number.isFinite(amount)
    ? amount.toLocaleString('en-US', {
        minimumFractionDigits: amount % 1 === 0 ? 0 : 2,
        maximumFractionDigits: 2,
      })
    : '0';
  return `${symbol} ${formatted}`;
}
