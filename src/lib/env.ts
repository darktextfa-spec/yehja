// لایهٔ نازک روی import.meta.env — اعتبارسنجی یک‌بار در لحظهٔ بارگذاری ماژول (fail-fast).
// اگر تنظیم الزامی موجود نباشد، برنامه با پیام صریح متوقف می‌شود و هرگز بی‌صدا به هیچ پروژه‌ای وصل نمی‌شود.
import { deriveAdminApiUrl, validatePublicEnv } from './envCore'

export const PUBLIC_ENV = validatePublicEnv(import.meta.env as unknown as Record<string, string | undefined>)

export const SUPABASE_URL = PUBLIC_ENV.url
export const SUPABASE_PUBLISHABLE_KEY = PUBLIC_ENV.publishableKey
/** اشارهٔ UI برای میان‌بر مدیریت؛ فقط برای نمایش — هیچ کنترل دسترسی‌ای این‌جا انجام نمی‌شود. null یعنی ثبت‌نشده. */
export const OWNER_PHONE = PUBLIC_ENV.ownerPhone
/** آدرس Edge Function همین محیط (مشتق از VITE_SUPABASE_URL). */
export const ADMIN_API_URL = deriveAdminApiUrl(PUBLIC_ENV)
