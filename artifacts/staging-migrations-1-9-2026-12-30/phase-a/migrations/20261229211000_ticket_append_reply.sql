-- 20261229211000_ticket_append_reply.sql
-- AUDIT-03: افزودن پاسخ به تیکت پشتیبانی به‌صورت کاملاً اتمیک (جایگزین الگوی SELECT→push→PATCH کلِ data).
-- آمادهٔ بازبینی مالک؛ روی هیچ محیط واقعی اجرا نشده است.
--
-- هدف:
--   ۱) حذف lost update روی data.replies: خواندن، اعتبارسنجی، append و نوشتن در ONE تراکنش با قفل ردیف (FOR UPDATE).
--   ۲) ترتیب پاسخ‌ها و timestampها حفظ شود (هر append سریال‌شده روی قفل ردیف انجام می‌شود).
--   ۳) idempotency برای retry: اگر p_client_ref داده شود و پاسخی با همان clientRef در replies موجود باشد،
--      هیچ پاسخی اضافه نمی‌شود و پاسخ dedup برگردانده می‌شود. (clientRef باید از سمت کلاینت/Edge پایدار باشد.)
--
-- پیش‌نیاز: 20261227093000_support_tickets.sql (جدول public.yehja_tickets، ستون‌های status/data/updated_at).
-- اثر: یک تابع جدید public.yehja_ticket_append_reply — بدون تغییر ساختار جدول (صرفاً تابع می‌شود).
-- امضا: yehja_ticket_append_reply(p_ticket_id text, p_body text, p_actor_user_id text, p_is_admin boolean, p_client_ref text DEFAULT NULL)
-- قرارداد و امنیت:
--   - p_is_admin=false ⇒ تیکت باید متعلق به p_actor_user_id باشد (ticket.user_id = actor)؛ در غیر این صورت P0021.
--     (پاسخ ادمین برای نقش‌های مدیر/مالک است — admin-api قبل از فراخوانی، isAdmin را تعیین می‌کند.)
--   - تیکت closed ⇒ P0022 (هیچ پاسخی اضافه/بازنویسی نمی‌شود).
--   - body: trim؛ خالی یا طولانی‌تر از ۵۰۰۰ ⇒ 22023. data->'replies' در صورت حضور باید آرایه باشد، وگرنه P0023 (fail-closed؛ هرگز بازنویسی نمی‌شود).
--   - هر عنصر replies باید object باشد؛ clientRef تکراری ⇒ deduplicated=true بدون اثر.
--   - پاسخ جدید {from, body, at} (و در صورت وجود clientRef) append می‌شود؛ status: پاسخ کاربر ⇒ 'open'، پاسخ ادمین ⇒ 'answered'.
--   - p_client_ref: حداکثر ۶۴ نویسهٔ [A-Za-z0-9_-].
-- errcodeها: P0020 تیکت پیدا نشد · P0021 بدون مجوز روی این تیکت · P0022 تیکت بسته است · P0023 دادهٔ replies خراب است · 22023 ورودی نامعتبر.
-- مجوزها: SECURITY INVOKER، search_path خالی، EXECUTE فقط service_role.
-- rollback: DROP FUNCTION public.yehja_ticket_append_reply(text, text, text, boolean, text); — هیچ داده‌ای تغییر نمی‌کند و جدول دست‌نخورده می‌ماند.
--   (توجه: پس از rollback، admin-api باید به نسخهٔ قبلی برگردد؛ وگرنه پاسخ تیکت با ۵۰۳ شکست می‌خورد — نه خطای امنیتی.)
CREATE OR REPLACE FUNCTION public.yehja_ticket_append_reply(
  p_ticket_id text,
  p_body text,
  p_actor_user_id text,
  p_is_admin boolean,
  p_client_ref text DEFAULT NULL
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = ''
AS $func$
DECLARE
  v_id text := btrim(coalesce(p_ticket_id, ''));
  v_body text := btrim(coalesce(p_body, ''));
  v_actor text := btrim(coalesce(p_actor_user_id, ''));
  v_ref text := nullif(btrim(coalesce(p_client_ref, '')), '');
  v_ticket public.yehja_tickets%ROWTYPE;
  v_data jsonb;
  v_replies jsonb;
  v_reply jsonb;
  v_now_ms bigint := (extract(epoch from now()) * 1000)::bigint;
  v_from text;
  v_status text;
BEGIN
  IF length(v_id) = 0 OR length(v_id) > 120 OR length(v_actor) = 0 OR length(v_actor) > 120 THEN
    RAISE EXCEPTION 'invalid ticket id or actor' USING errcode = '22023';
  END IF;
  IF length(v_body) = 0 OR length(v_body) > 5000 THEN
    RAISE EXCEPTION 'reply body must be 1..5000 chars' USING errcode = '22023';
  END IF;
  IF v_ref IS NOT NULL AND (length(v_ref) > 64 OR v_ref !~ '^[A-Za-z0-9_-]{1,64}$') THEN
    RAISE EXCEPTION 'invalid client reference' USING errcode = '22023';
  END IF;

  -- قفل ردیف تیکت؛ همهٔ پاسخ‌های هم‌زمان روی همین ردیف سریال می‌شوند
  SELECT * INTO v_ticket
  FROM public.yehja_tickets
  WHERE id = v_id
  FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'ticket not found' USING errcode = 'P0020';
  END IF;

  -- مالکیت: غیر-ادمین فقط روی تیکت خودش؛ ادمین/مالک روی هر تیکتی (مجوز در admin-api تعیین می‌شود)
  IF NOT coalesce(p_is_admin, false) AND coalesce(v_ticket.user_id, '') <> v_actor THEN
    RAISE EXCEPTION 'forbidden for this ticket' USING errcode = 'P0021';
  END IF;
  IF v_ticket.status = 'closed' THEN
    RAISE EXCEPTION 'ticket is closed' USING errcode = 'P0022';
  END IF;

  v_data := coalesce(v_ticket.data, '{}'::jsonb);
  IF jsonb_typeof(v_data) IS DISTINCT FROM 'object' THEN
    RAISE EXCEPTION 'ticket data corrupt' USING errcode = 'P0023';
  END IF;
  v_replies := coalesce(v_data->'replies', '[]'::jsonb);
  IF jsonb_typeof(v_replies) IS DISTINCT FROM 'array' THEN
    RAISE EXCEPTION 'ticket replies corrupt' USING errcode = 'P0023';
  END IF;
  FOR v_reply IN SELECT value FROM jsonb_array_elements(v_replies) AS t(value) LOOP
    IF jsonb_typeof(v_reply) IS DISTINCT FROM 'object' THEN
      RAISE EXCEPTION 'ticket replies corrupt' USING errcode = 'P0023';
    END IF;
  END LOOP;

  -- idempotency: همان clientRef قبلاً ثبت شده ⇒ بدون افزودن، dedup برگردان
  IF v_ref IS NOT NULL AND EXISTS (
    SELECT 1 FROM jsonb_array_elements(v_replies) AS t(value) WHERE t.value->>'clientRef' = v_ref
  ) THEN
    RETURN jsonb_build_object('ok', true, 'deduplicated', true, 'ticket_id', v_ticket.id, 'status', v_ticket.status, 'reply_count', jsonb_array_length(v_replies));
  END IF;

  v_from := CASE WHEN coalesce(p_is_admin, false) THEN 'admin' ELSE 'user' END;
  v_status := CASE WHEN coalesce(p_is_admin, false) THEN 'answered' ELSE 'open' END;
  v_reply := jsonb_build_object('from', v_from, 'body', v_body, 'at', v_now_ms);
  IF v_ref IS NOT NULL THEN
    v_reply := v_reply || jsonb_build_object('clientRef', v_ref);
  END IF;
  v_data := jsonb_set(v_data, '{replies}', v_replies || jsonb_build_array(v_reply), true);

  UPDATE public.yehja_tickets
  SET status = v_status, data = v_data, updated_at = now()
  WHERE id = v_id;

  RETURN jsonb_build_object('ok', true, 'deduplicated', false, 'ticket_id', v_ticket.id, 'ticket_number', v_ticket.ticket_number,
                            'status', v_status, 'reply_count', jsonb_array_length(v_replies) + 1);
END;
$func$;

REVOKE ALL ON FUNCTION public.yehja_ticket_append_reply(text, text, text, boolean, text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.yehja_ticket_append_reply(text, text, text, boolean, text) TO service_role;

COMMENT ON FUNCTION public.yehja_ticket_append_reply(text, text, text, boolean, text) IS
  'AUDIT-03 — افزودن پاسخ به تیکت به‌صورت اتمیک (قفل ردیف + append در یک تراکنش؛ replies هرگز overwrite نمی‌شود). مالکیت/مجوز داخل تابع اعمال می‌شود. clientRef برای idempotency retry. errcode: P0020 ناموجود · P0021 بدون مجوز · P0022 بسته · P0023 خراب · 22023 نامعتبر. SECURITY INVOKER؛ EXECUTE فقط service_role.';
