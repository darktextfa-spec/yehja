// Phase 1: pure display derivations for the owner Service Command Center.
// The server (admin-api) remains the source of truth: customerAvailable is computed
// server-side. These helpers only mirror the same rules for honest labels/prerequisites
// in the owner UI and in unit tests. No secret value is ever involved here.

export type ServiceStatusLike = {
  mode: string
  enabled: boolean
  commercialStatus: string
  verificationStatus: string
}

export function isCustomerAvailable(s: ServiceStatusLike): boolean {
  return s.mode === 'live'
    && s.enabled === true
    && s.commercialStatus === 'active'
    && s.verificationStatus === 'live_verified'
}

export function verificationLabelFa(v: string): string {
  switch (v) {
    case 'sandbox_verified': return 'تأیید عملیاتی (Sandbox)'
    case 'live_verified': return 'تأیید عملیاتی (Live)'
    case 'config_checked': return 'فقط بررسی پیکربندی — اتصال واقعی تأیید نشده'
    case 'failed': return 'ناموفق (پیکربندی ناقص)'
    default: return 'تأیید نشده'
  }
}

export function commercialLabelFa(v: string): string {
  switch (v) {
    case 'active': return 'فعال تجاری'
    case 'pending': return 'در انتظار قرارداد/تأیید'
    case 'suspended': return 'تعلیق‌شده'
    case 'not_active': return 'غیرفعال تجاری'
    default: return v
  }
}

export type ServicePrerequisite = { key: string; label: string; ok: boolean }

export function servicePrerequisites(s: ServiceStatusLike): ServicePrerequisite[] {
  return [
    { key: 'live_mode', label: 'محیط Live انتخاب شده است', ok: s.mode === 'live' },
    { key: 'enabled', label: 'سرویس فعال است', ok: s.enabled === true },
    { key: 'commercial_active', label: 'وضعیت تجاری «فعال» است', ok: s.commercialStatus === 'active' },
    { key: 'live_verified', label: 'تأیید عملیاتی Live ثبت شده است', ok: s.verificationStatus === 'live_verified' },
  ]
}

export type PaymentServiceLike = ServiceStatusLike & {
  customerVisible?: boolean
  contractVerified?: boolean
  configured?: boolean
}

// Checkout availability for payment providers is computed server-side the same way:
// contract verified + credentials configured + enabled + customer-visible +
// commercial active + live environment. A settled live transaction is itself the
// operational-verification evidence (displayed separately), not a precondition.
export function paymentCheckoutAvailable(s: PaymentServiceLike): boolean {
  return s.mode === 'live'
    && s.enabled === true
    && s.commercialStatus === 'active'
    && s.customerVisible === true
    && s.contractVerified === true
    && s.configured === true
}

export function paymentCheckoutPrerequisites(s: PaymentServiceLike): ServicePrerequisite[] {
  return [
    { key: 'contract_verified', label: 'قرارداد رسمی API تأیید شده است', ok: s.contractVerified === true },
    { key: 'credentials_configured', label: 'کلیدهای ضروری ارائه‌دهنده موجود است', ok: s.configured === true },
    { key: 'live_mode', label: 'محیط Live انتخاب شده است', ok: s.mode === 'live' },
    { key: 'enabled', label: 'ارائه‌دهنده فعال است', ok: s.enabled === true },
    { key: 'commercial_active', label: 'وضعیت تجاری «فعال» است', ok: s.commercialStatus === 'active' },
    { key: 'customer_visible', label: 'نمایش در تسویه مشتری روشن است', ok: s.customerVisible === true },
  ]
}
