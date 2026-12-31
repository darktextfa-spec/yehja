// Owner refund recovery: pure client-side derivations + single-flight runner.
//
// The server (admin-api `payment_refund_recover`) remains authoritative:
// recovery is owner-only server-side, age-gated (≥15 min), and allowed only
// when a read-only provider inquiry returns REFUND_NOT_FOUND. Nothing here
// calls a provider, moves money, or invents a status — these helpers only
// classify rows for display, build the exact request payload, map server
// error codes to honest owner-facing text, and prevent duplicate in-flight
// recovery requests from the panel.

export const REFUND_RECOVERABLE_STATUSES = ['pending', 'reconciliation_required'] as const
export const REFUND_TERMINAL_STATUSES = ['succeeded', 'failed'] as const

export function isRecoverableRefundStatus(status: string): boolean {
  return (REFUND_RECOVERABLE_STATUSES as readonly string[]).includes(status)
}

export function isTerminalRefundStatus(status: string): boolean {
  return (REFUND_TERMINAL_STATUSES as readonly string[]).includes(status)
}

/** The recovery tab exists only in the owner portal; admin/seller never see it. */
export function canViewRefundRecovery(portalKind: string): boolean {
  return portalKind === 'owner'
}

const REFUND_STATUS_FA: Record<string, string> = {
  pending: 'در انتظار (رزرو شده؛ هنوز نزد ارائه‌دهنده قطعی نیست)',
  reconciliation_required: 'نیازمند تطبیق',
  processing: 'در حال پردازش نزد ارائه‌دهنده',
  succeeded: 'عودت موفق',
  failed: 'عودت ناموفق',
}

export function refundStatusLabelFa(status: string): string {
  return REFUND_STATUS_FA[status] ?? status
}

/**
 * Scope honesty note for the refund lists: the backing endpoint returns only
 * the most recent records, so the panel must never imply it shows every
 * historical refund.
 */
export function refundListScopeNoteFa(): string {
  return 'این نما فقط جدیدترین ردیف‌های اخیرِ برگشتی از سرور را نشان می‌دهد و لزوماً همهٔ ردیف‌های تاریخی عودت را شامل نمی‌شود.'
}

/** Exact POST body for the existing `payment_refund_recover` action. */
export function buildRefundRecoverPayload(refundId: string): { refundId: string } {
  const id = String(refundId ?? '').trim()
  if (!id) throw new Error('شناسهٔ عودت برای بازیابی معتبر نیست.')
  return { refundId: id }
}

const RECOVERY_ERROR_FA: Record<string, string> = {
  REFUND_EXISTS_AT_PROVIDER:
    'عودت نزد ارائه‌دهنده وجود دارد؛ بازیابی دستی مجاز نیست. از «استعلام وضعیت» استفاده کنید تا نتیجهٔ واقعی عودت مشخص شود.',
  RECOVERY_TOO_EARLY:
    'این درخواست عودت هنوز ممکن است در جریان باشد (کمتر از ۱۵ دقیقه از ساخت آن گذشته است)؛ بازیابی زودهنگام مجاز نیست. کمی بعد دوباره تلاش کنید.',
  RECOVERY_CONFLICT:
    'وضعیت این عودت هم‌زمان تغییر کرده است؛ بازیابی انجام نشد. داده‌ها تازه‌سازی شد و می‌توانید وضعیت فعلی را ببینید.',
  REFUND_PERSIST_FAILED:
    'ذخیرهٔ نتیجهٔ بازیابی روی سرور ناموفق بود؛ هیچ وضعیت قطعی‌ای جعل نشد. می‌توانید تلاش مجدد کنید.',
  REFUND_RECOVERY_NOT_APPLICABLE:
    'این عودت در وضعیت «در حال پردازش نزد ارائه‌دهنده» است و قابل بازیابی نیست؛ از «استعلام وضعیت» استفاده کنید.',
  REFUND_NOT_FOUND:
    'ردیف عودت یافت نشد؛ ممکن است حذف شده یا شناسه نادرست باشد.',
}

/** Owner-facing explanation for a server error `code`; falls back to the exact server message. */
export function refundRecoveryErrorFa(code: string | undefined, fallbackMessage: string): string {
  if (code && RECOVERY_ERROR_FA[code]) return RECOVERY_ERROR_FA[code]
  return fallbackMessage
}

export function extractErrorCode(e: unknown): string | undefined {
  const code = (e as { code?: unknown } | null)?.code
  return typeof code === 'string' && code ? code : undefined
}

export function extractErrorMessage(e: unknown): string {
  if (e instanceof Error && e.message) return e.message
  return 'خطای نامشخص رخ داد؛ دوباره تلاش کنید.'
}

export interface RefundRecoverResultLike {
  ok: boolean
  refundId: string
  status: string
  recovered?: boolean
  deduplicated?: boolean
}

export interface RefundRecoverApiLike {
  refundRecover: (refundId: string) => Promise<RefundRecoverResultLike>
}

/**
 * Single-flight recovery runner used by the owner panel.
 *
 * - Duplicate clicks for the same refund while a request is in flight return
 *   the SAME promise instead of issuing a second request (the button is also
 *   disabled, this is the belt-and-braces guarantee).
 * - Different refunds run independently.
 * - `refresh` runs after the recovery attempt settles (success or failure) so
 *   the panel always re-reads server truth; a refresh failure never masks the
 *   recovery result/error.
 * - Server errors propagate unchanged (including any `.code` attached by the
 *   API layer) so the panel can show the exact server error.
 */
export class RefundRecoveryRunner {
  private inFlight = new Map<string, Promise<RefundRecoverResultLike>>()

  isRunning(refundId: string): boolean {
    return this.inFlight.has(String(refundId ?? '').trim())
  }

  recover(
    api: RefundRecoverApiLike,
    refundId: string,
    refresh: () => Promise<void> | void,
  ): Promise<RefundRecoverResultLike> {
    const payload = buildRefundRecoverPayload(refundId)
    const existing = this.inFlight.get(payload.refundId)
    if (existing) return existing
    const promise = (async (): Promise<RefundRecoverResultLike> => {
      try {
        return await api.refundRecover(payload.refundId)
      } finally {
        try { await refresh() } catch { /* refresh errors never mask the recovery outcome */ }
      }
    })()
    this.inFlight.set(payload.refundId, promise)
    const clear = () => {
      if (this.inFlight.get(payload.refundId) === promise) this.inFlight.delete(payload.refundId)
    }
    void promise.then(clear, clear)
    return promise
  }
}
