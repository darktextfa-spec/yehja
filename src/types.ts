export type Role = 'customer' | 'seller' | 'admin' | 'owner'

export interface Address {
  id: string
  title: string
  province: string
  city: string
  line: string
  postal: string
  receiver: string
  phone: string
  isDefault: boolean
}

export interface User {
  id: string
  role: Role
  name: string
  email: string
  mobile: string
  password: string
  wallet: number
  blocked: boolean
  createdAt: number
  addresses: Address[]
  firstName?: string
  lastName?: string
  province?: string
  city?: string
  address?: string
  postalCode?: string
}

export interface Category {
  id: string
  name: string
  slug: string
  icon: string
  parentId?: string
  productIds?: string[]
}

export type ModelKind = 'watch' | 'backpack'

export interface Product {
  id: string
  title: string
  categorySlug: string
  price: number
  salePrice?: number
  stock: number
  sku: string
  rating: number
  reviewsCount: number
  sales: number
  featured: boolean
  bestseller: boolean
  model: ModelKind
  hue: [string, string]
  imageUrl?: string
  images?: string[]
  short: string
  description: string
  specs: { key: string; value: string }[]
  seoTitle: string
  seoDesc: string
  createdAt: number
}

export interface CartLine {
  productId: string
  qty: number
}

export type OrderStatus =
  | 'pending'
  | 'paid'
  | 'processing'
  | 'shipped'
  | 'delivered'
  | 'cancelled'
  | 'refunded'

export interface OrderItem {
  productId: string
  title: string
  qty: number
  unitPrice: number
}

export interface Order {
  id: string
  code: string
  userId: string
  items: OrderItem[]
  subtotal: number
  shippingCost: number
  shippingMethod: string
  discount: number
  total: number
  paymentMethod: string
  installment: boolean
  addressLine: string
  status: OrderStatus
  trackingCode: string
  note: string
  createdAt: number
}

export interface WalletTx {
  id: string
  userId: string
  type: 'charge' | 'purchase' | 'refund' | 'adjust'
  amount: number
  title: string
  createdAt: number
}

export interface Coupon {
  id: string
  code: string
  type: 'percent' | 'fixed'
  value: number
  min: number
  maxUses: number
  used: number
  active: boolean
  expiresAt: string
}

export interface Review {
  id: string
  productId: string
  userId: string
  userName: string
  rating: number
  title: string
  body: string
  status: 'approved' | 'pending'
  createdAt: number
}

export interface Ticket {
  id: string
  userId: string
  userName: string
  subject: string
  body: string
  status: 'open' | 'answered' | 'closed'
  createdAt: number
  replies: { from: 'user' | 'admin'; body: string; at: number }[]
}

export interface Txn {
  id: string
  orderId: string
  orderCode: string
  gateway: string
  amount: number
  refId: string
  status: 'success' | 'failed' | 'refunded'
  createdAt: number
}

export interface GatewaySetting {
  id: string
  name: string
  kind: 'sandbox' | 'zarinpal' | 'snappay' | 'digipay' | 'torobpay' | 'custom'
  installments: boolean
  active: boolean
  merchantId: string
  apiKey: string
  secret: string
  endpoint: string
}

export interface SiteContent {
  heroTitle: string
  heroSubtitle: string
  heroCta: string
  bannerTop: string
  aboutText: string
  contactPhone: string
  contactEmail: string
  contactAddress: string
  socials: { instagram: string; telegram: string; linkedin: string }
  seoTitle: string
  seoDesc: string
  freeShippingMin: number
}

export interface AuditLog {
  id: string
  at: number
  actor: string
  action: string
}
