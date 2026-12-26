// Supabase Send-SMS Hook for Yehja — Iran KaveNegar (Verify Lookup, template) sender.
// Values are read from public.yehja_secrets first (owner-editable), then Edge Function env secrets.
// All responses are application/json (GoTrue forwards/parses them).
const KAV_URL = (key, path) => `https://api.kavenegar.com/v1/${key}/verify/${path}.json`

function b64decode(s) {
  const bin = atob(s.replace(/-/g, '+').replace(/_/g, '/'))
  const bytes = new Uint8Array(bin.length)
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i)
  return bytes
}
function b64encodeBytes(buf) {
  let s = ''
  const bytes = new Uint8Array(buf)
  for (let i = 0; i < bytes.length; i++) s += String.fromCharCode(bytes[i])
  return btoa(s)
}
function timingSafeEqual(a, b) {
  if (a.length !== b.length) return false
  let r = 0
  for (let i = 0; i < a.length; i++) r |= a.charCodeAt(i) ^ b.charCodeAt(i)
  return r === 0
}
function jsonRes(obj, status) {
  return new Response(JSON.stringify(obj), { status, headers: { 'Content-Type': 'application/json' } })
}
async function getSecret(key) {
  try {
    const url = Deno.env.get('SUPABASE_URL')
    const service = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')
    if (url && service) {
      const r = await fetch(`${url}/rest/v1/yehja_secrets?select=value&key=eq.${encodeURIComponent(key)}&limit=1`, {
        headers: { apikey: service, Authorization: `Bearer ${service}` },
      })
      const rows = r.ok ? await r.json() : []
      if (rows?.[0]?.value) return rows[0].value
    }
  } catch (_) { /* fall back to env */ }
  return Deno.env.get(key) || ''
}
async function verifySignature(rawBody, headers) {
  const secretRaw = await getSecret('SEND_SMS_HOOK_SECRET') || ''
  const whId = headers.get('webhook-id') || ''
  const whTs = headers.get('webhook-timestamp') || ''
  const whSig = headers.get('webhook-signature') || ''
  if (!secretRaw || !whId || !whTs || !whSig) return false
  const ts = parseInt(whTs, 10)
  if (!Number.isFinite(ts) || Math.abs(Date.now() / 1000 - ts) > 300) return false
  const secretB64 = secretRaw.startsWith('v1,') ? secretRaw.slice(3).replace(/^whsec_/, '') : secretRaw.replace(/^whsec_/, '')
  let key
  try {
    key = await crypto.subtle.importKey('raw', b64decode(secretB64), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign'])
  } catch (_) {
    return false
  }
  const signed = new TextEncoder().encode(`${whId}.${whTs}.${rawBody}`)
  const expected = b64encodeBytes(await crypto.subtle.sign('HMAC', key, signed))
  for (const part of whSig.split(' ')) {
    const [ver, sig] = part.split(',', 2)
    if (ver === 'v1' && sig && timingSafeEqual(expected, sig)) return true
  }
  return false
}
function normalizePhone(p) {
  let s = String(p || '').replace(/[^\d+]/g, '')
  if (s.startsWith('+98')) s = '0' + s.slice(3)
  else if (s.startsWith('98')) s = '0' + s.slice(2)
  return /^09\d{9}$/.test(s) ? s : null
}
async function logSms(entry) {
  try {
    const url = Deno.env.get('SUPABASE_URL')
    const key = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')
    if (!url || !key) return
    await fetch(`${url}/rest/v1/yehja_sms_logs`, {
      method: 'POST',
      headers: { apikey: key, Authorization: `Bearer ${key}`, 'Content-Type': 'application/json', Prefer: 'return=minimal' },
      body: JSON.stringify({ event: 'otp', ...entry }),
    })
  } catch (_) { /* logging must not break auth */ }
}
Deno.serve(async (req) => {
  if (req.method !== 'POST') return jsonRes({ error: 'method not allowed' }, 405)
  const rawBody = await req.text()
  if (!(await verifySignature(rawBody, req.headers))) {
    return jsonRes({ error: 'invalid signature' }, 401)
  }
  let payload
  try { payload = JSON.parse(rawBody) } catch { return jsonRes({ error: 'bad json' }, 400) }
  const to = normalizePhone(payload?.user?.phone)
  const otp = String(payload?.sms?.otp || '').replace(/\D/g, '')
  if (!to || !/^\d{4,8}$/.test(otp)) return jsonRes({ error: 'bad payload' }, 400)
  const apiKey = await getSecret('KAVENEGAR_API_KEY') || ''
  const template = await getSecret('KAVENEGAR_TEMPLATE') || 'yehja-otp'
  if (!apiKey) {
    await logSms({ id: crypto.randomUUID(), recipient: to, recipient_role: 'customer', status: 'error', message: 'KAVENEGAR_API_KEY missing', data: {} })
    return jsonRes({ error: 'sms provider not configured' }, 500)
  }
  const base = KAV_URL(apiKey, 'lookup')
  const qs = new URLSearchParams({ receptor: to, token: otp, template })
  const resp = await fetch(`${base}?${qs.toString()}`, { method: 'GET' })
  let result = {}
  try { result = await resp.json() } catch (_) { result = { raw: await resp.text() } }
  const ok = resp.ok && result?.return?.status === 200
  await logSms({
    id: crypto.randomUUID(), recipient: to, recipient_role: 'customer',
    status: ok ? 'sent' : 'error', message: `otp lookup template=${template} status=${result?.return?.status ?? resp.status}`,
    data: { kavenegar: { message: result?.return?.message, code: result?.return?.status } },
  })
  if (!ok) return jsonRes({ error: 'sms send failed' }, 502)
  return jsonRes({ ok: true }, 200)
})
