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
