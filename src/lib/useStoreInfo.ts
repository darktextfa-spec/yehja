import { useEffect, useState } from 'react'
import { storeInfoApi, type PublicStoreInfo } from './adminApi'

// کش مشترک: همهٔ اجزاء یک درخواست را می‌خوانند
let cache: PublicStoreInfo | null = null
let inflight: Promise<PublicStoreInfo | null> | null = null

export function loadStoreInfo(): Promise<PublicStoreInfo | null> {
  if (cache) return Promise.resolve(cache)
  if (!inflight) {
    inflight = storeInfoApi
      .get()
      .then((r) => { cache = r.store; return cache })
      .catch(() => null)
  }
  return inflight
}

export function useStoreInfo(): PublicStoreInfo | null {
  const [info, setInfo] = useState<PublicStoreInfo | null>(cache)
  useEffect(() => {
    let alive = true
    loadStoreInfo().then((s) => { if (alive) setInfo(s) })
    return () => { alive = false }
  }, [])
  return info
}
