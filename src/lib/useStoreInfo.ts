// قلاب React برای store_info — همان کش ماژولِ storeInfo.ts را مصرف می‌کند.
// جدا از storeInfo.ts نگه داشته شده تا ماژول خالص در تست‌های Deno بدون React وارد شود.
import { useEffect, useState } from 'react'
import { ADMIN_API_URL } from './env'
import { getStoreInfo, type StoreInfo } from './storeInfo'

export type StoreInfoState =
  | { status: 'loading' }
  | { status: 'ready'; info: StoreInfo }
  | { status: 'error'; error: string }

export function useStoreInfo(): StoreInfoState & { retry: () => void } {
  const [state, setState] = useState<StoreInfoState>({ status: 'loading' })
  const [retryNonce, setRetryNonce] = useState(0)

  useEffect(() => {
    let alive = true
    setState({ status: 'loading' })
    getStoreInfo(ADMIN_API_URL, { forceRefresh: retryNonce > 0 }).then(
      (info) => { if (alive) setState({ status: 'ready', info }) },
      (err: unknown) => {
        if (!alive) return
        const message = err instanceof Error && err.message ? err.message : String(err)
        setState({ status: 'error', error: message || 'بارگذاری اطلاعات فروشگاه ممکن نشد.' })
      },
    )
    return () => { alive = false }
  }, [retryNonce])

  return { ...state, retry: () => setRetryNonce((n) => n + 1) }
}
