export type PackageCategory = "diamonds" | "memberships" | "passes";

export type PaymentMethod = "fonepay_qr";

export type OrderStatus = "pending" | "processing" | "completed" | "rejected";

export type GmailDeliveryStatus = "sent" | "not_configured" | "failed";

export type TeamRole = "owner" | "admin" | "staff";

export interface SessionUser {
  id: string;
  name: string;
  email: string;
  role: TeamRole;
}

export interface SafeTeamMember {
  id: string;
  name: string;
  email: string;
  role: TeamRole;
  createdAt: string;
}

export interface ServerCmsStatus {
  configured: boolean;
  repoHint: string | null;
  branch: string;
}

export interface TopUpPackage {
  id: string;
  name: string;
  diamonds: number;
  category: PackageCategory;
  priceNpr: number;
  deliveryTime: string;
  inStock: boolean;
  image: string;
}

export interface OrderStatusEvent {
  status: OrderStatus;
  note: string;
  timestamp: string;
}

export interface Order {
  id: string;
  packageId: string;
  packageName: string;
  category: PackageCategory;
  playerUid: string;
  playerIgn?: string;
  customerName: string;
  whatsapp: string;
  paymentMethod: PaymentMethod;
  amountNpr: number;
  transactionRef: string;
  /** Payment screenshots are sent directly to Gmail — never stored on the site. */
  screenshotFileName: string;
  gmailDeliveryStatus: GmailDeliveryStatus;
  gmailRecipient?: string;
  status: OrderStatus;
  statusNote?: string;
  createdAt: string;
  updatedAt: string;
  statusHistory: OrderStatusEvent[];
  isCustomerOwned?: boolean;
}

export interface CustomerNotification {
  id: string;
  orderId: string;
  status: OrderStatus;
  title: string;
  message: string;
  timestamp: string;
  read: boolean;
}

/** Public storefront settings only — zero admin passwords or GitHub tokens in client code. */
export interface StoreSettings {
  brandName: string;
  fonepayQrUrl: string;
  fonepayMerchantName: string;
  fonepayMerchantHint: string;
  phoneNumber: string;
  whatsappNumber: string;
  telegramHandle: string;
  facebookUrl: string;
  youtubeUrl: string;
  supportHours: string;
  orderGmail: string;
}

export type PublicStoreConfig = StoreSettings;
