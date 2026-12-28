-- 20261227091500_cancel_order_transactional.sql
-- لغو سفارش به‌صورت اتمیک و تراکنشی — آمادهٔ بازبینی مالک؛ روی دیتابیس production اجرا نشده است.
--
-- مشکل امروز: مسیر لغو ابتدا status را تغییر می‌داد و سپس با RPC جداگانه‌ای موجودی برمی‌گرداند —
-- دو مرحله و قابل‌تفکیک؛ دو لغو هم‌زمان یا شکست یک مرحله = موجودی/وضعیت ناسازگار.
--
-- این Migration «yehja_cancel_order» را می‌سازد: قفل ردیف سفارش + بازبینی وضعیت +
-- قفل محصولات به ترتیب id + برگشت موجودی + سپس cancelled — همه در یک تراکنش؛ شکست هر مرحله ⇒ Rollback کامل.
--
-- نکات:
--  - لغو تکراری (cancelled/refunded) بدون هیچ اثری روی موجودی برمی‌گردد (idempotent).
--  - سفارش‌های shipped/delivered از لغو رد می‌شوند (P0007).
--  - سفارش‌های پرداخت‌شده (payment_status = 'paid') با لغو مستقیم رد می‌شوند (P0009)؛
--    لغو آن‌ها نیازمند استرداد واقعی وجه است و باید از مسیر استرداد انجام شود، نه با برگرداندن خاموش موجودی.
--  - SECURITY INVOKER، search_path خالی، EXECUTE فقط service_role.
--  - errcodeها: P0006 سفارش یافت نشد · P0007 وضعیت غیرقابل لغو · P0004 محصول برای برگشت یافت نشد · P0008 تضاد هم‌زمانی (به‌طور معمول رخ نمی‌دهد — قفل ردیف حاکم است) · P0009 سفارش پرداخت‌شده (مسیر استرداد لازم است) · 22023 ورودی نامعتبر.

-- ---------- مرحلهٔ ۱: لغو تراکنشی ----------
CREATE OR REPLACE FUNCTION public.yehja_cancel_order(p_order_id text)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = ''
AS $func$
DECLARE
  v_id text := trim(coalesce(p_order_id, ''));
  v_order public.yehja_orders%ROWTYPE;
  v_item jsonb;
  v_pid text;
  v_qty integer;
  v_prod record;
  v_restocked integer := 0;
  v_nrows integer;
BEGIN
  IF length(v_id) = 0 OR length(v_id) > 120 THEN
    RAISE EXCEPTION 'invalid order id' USING errcode = '22023';
  END IF;

  -- (۱) قفل ردیف سفارش؛ همهٔ لغوهای هم‌زمان روی همین ردیف سریال می‌شوند
  SELECT * INTO v_order
  FROM public.yehja_orders
  WHERE id = v_id
  FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'order not found: %', v_id USING errcode = 'P0006';
  END IF;

  -- (۲) لغو تکراری = no-op بدون برگشت موجودی (سیاست idempotency لغو)
  IF v_order.status IN ('cancelled', 'refunded') THEN
    RETURN jsonb_build_object('deduplicated', true, 'restocked', 0, 'order', to_jsonb(v_order));
  END IF;

  -- (۳) سفارش ارسال‌شده/تحویل‌شده از لغو رد می‌شود
  IF v_order.status IN ('shipped', 'delivered') THEN
    RAISE EXCEPTION 'order not cancellable in status %', v_order.status USING errcode = 'P0007';
  END IF;

  -- (۳-ب) سفارشِ پرداخت‌شده با لغو مستقیم رد می‌شود: برگرداندن موجودی بدون استرداد وجه ناسازگاری مالی می‌سازد؛
  -- مسیر درست، استرداد واقعی (refund) است و سپس لغو/بازپرداخت انجام می‌شود (تصمیم مالک برای درگاه/استرداد ثبت شود).
  IF coalesce(v_order.payment_status, '') = 'paid' THEN
    RAISE EXCEPTION 'order is paid; refund path required: %', v_id USING errcode = 'P0009';
  END IF;

  -- (۴) اقلام: قفل محصولات به ترتیب id (جلوگیری از deadlock) و برگشت موجودی
  FOR v_item IN
    SELECT value FROM jsonb_array_elements(coalesce(v_order.data->'items', '[]'::jsonb)) AS t(value)
    ORDER BY t.value->>'id'
  LOOP
    v_pid := nullif(trim(coalesce(v_item->>'id', '')), '');
    BEGIN
      v_qty := (v_item->>'qty')::integer;
    EXCEPTION WHEN others THEN
      v_qty := 0;
    END;
    IF v_pid IS NULL OR v_qty IS NULL OR v_qty <= 0 THEN
      RAISE EXCEPTION 'invalid order items payload' USING errcode = '22023';
    END IF;

    SELECT id, stock INTO v_prod
    FROM public.yehja_products
    WHERE id = v_pid
    FOR UPDATE;
    IF NOT FOUND THEN
      -- حتی یک محصولِ گم‌شده ⇒ کل لغو rollback می‌شود؛ وضعیت و موجودی دست نمی‌خورند
      RAISE EXCEPTION 'product not found for restock: %', v_pid USING errcode = 'P0004';
    END IF;

    UPDATE public.yehja_products
    SET stock = stock + v_qty
    WHERE id = v_pid;
    GET DIAGNOSTICS v_nrows = ROW_COUNT;
    IF v_nrows <> 1 THEN
      RAISE EXCEPTION 'restock failed for %', v_pid USING errcode = 'P0004';
    END IF;
    v_restocked := v_restocked + 1;
  END LOOP;

  -- (۵) سپس وضعیت را cancelled کن (مقایسه-و-تنظیم؛ تحت همان قفل ردیف)
  UPDATE public.yehja_orders
  SET status = 'cancelled', updated_at = now()
  WHERE id = v_id
    AND status NOT IN ('cancelled', 'refunded');
  GET DIAGNOSTICS v_nrows = ROW_COUNT;
  IF v_nrows <> 1 THEN
    RAISE EXCEPTION 'order state changed concurrently' USING errcode = 'P0008';
  END IF;

  SELECT * INTO v_order FROM public.yehja_orders WHERE id = v_id;
  RETURN jsonb_build_object('deduplicated', false, 'restocked', v_restocked, 'order', to_jsonb(v_order));
END;
$func$;

-- ---------- مرحلهٔ ۲: فقط نقش سروری ----------
REVOKE ALL ON FUNCTION public.yehja_cancel_order(text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.yehja_cancel_order(text) TO service_role;

COMMENT ON FUNCTION public.yehja_cancel_order IS
  'لغو تراکنشی سفارش پرداخت‌نشده (COD): قفل ردیف سفارش + بازبینی وضعیت (cancelled/refunded نهایی؛ shipped/delivered مردود) + سفارش پرداخت‌شده با P0009 رد می‌شود (مسیر استرداد لازم است) + برگشت موجودی با قفل محصولات (ترتیب id) + سپس cancelled؛ همه اتمیک.';
