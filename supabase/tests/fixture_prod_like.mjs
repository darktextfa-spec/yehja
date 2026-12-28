// کوپن EVICT: ۱۰۰۰ ورود تاریخی در usedByPhones (شمارهٔ سرشناس در ابتدا) + usedCount=1000 + سقف ۲ per phone + بدون شمارنده (وضعیت legacy)
const evictPhones = ['09120001111', ...Array.from({ length: 999 }, (_, i) => '0912' + String(i + 1).padStart(7, '0'))]
const EVICT_DATA = JSON.stringify({ type: 'percent', value: 10, usedCount: 1000, minOrderAmount: 0, maxUsesPerPhone: 2, usedByPhones: evictPhones })

// Fixture منطبق با تولید برای تست‌های واقعی PostgreSQL ( Race / Cancel ) — بدون اتصال به production.
// شامل: ساختار واقعی جداول + ایندکس یکتای سراسری legacy (در تنظیم هر سناریو ساخته می‌شود) +
// تریگر SECURITY DEFINER legacy + RPCهای legacy + نقش‌های anon/authenticated/service_role + RLS + policyهای عمومی.
export const SCHEMA = `
CREATE ROLE anon NOLOGIN;
CREATE ROLE authenticated NOLOGIN;
CREATE ROLE service_role NOLOGIN BYPASSRLS;
CREATE TABLE public.yehja_products (
  id text PRIMARY KEY, title text, price numeric, stock bigint, is_active boolean DEFAULT true,
  category_id text, data jsonb DEFAULT '{}'::jsonb, updated_at timestamptz DEFAULT now()
);
CREATE TABLE public.yehja_categories (
  id text PRIMARY KEY, name text, slug text UNIQUE, is_active boolean DEFAULT true,
  sort_order integer DEFAULT 0, data jsonb DEFAULT '{}'::jsonb, created_at timestamptz DEFAULT now()
);
CREATE TABLE public.yehja_orders (
  id text PRIMARY KEY, order_number text UNIQUE, user_id text, customer_name text,
  customer_phone text, total_amount numeric, payment_provider text, payment_status text,
  status text, data jsonb DEFAULT '{}'::jsonb,
  created_at timestamptz DEFAULT now(), updated_at timestamptz DEFAULT now()
);
CREATE TABLE public.yehja_coupons (
  id text PRIMARY KEY, code text UNIQUE, is_active boolean DEFAULT true, data jsonb DEFAULT '{}'::jsonb
);
CREATE TABLE public.yehja_settings (id text PRIMARY KEY, data jsonb DEFAULT '{}'::jsonb);
CREATE TABLE public.yehja_misc (key text PRIMARY KEY, data jsonb DEFAULT '{}'::jsonb);
CREATE TABLE public.yehja_reviews (
  id text PRIMARY KEY, product_id text, status text DEFAULT 'pending', rating integer DEFAULT 0,
  data jsonb DEFAULT '{}'::jsonb, created_at timestamptz DEFAULT now()
);
CREATE TABLE public.yehja_tickets (
  id text PRIMARY KEY, ticket_number text UNIQUE, user_id text, subject text NOT NULL DEFAULT '',
  body text NOT NULL DEFAULT '', status text NOT NULL DEFAULT 'open',
  data jsonb NOT NULL DEFAULT '{}'::jsonb, created_at timestamptz DEFAULT now(), updated_at timestamptz DEFAULT now()
);
-- نکته: ایندکس سراسری legacy دقیقاً قبل از اعمال migration ساخته می‌شود (پایین‌تر؛ در «تنظیم وضعیت تولید») تا سناریوی abort روی دادهٔ تکراری قابل‌انجام باشد.
-- تریگر legacy دقیقاً مطابق production (راستی‌آزمایی‌شده): Trigger «yehja_orders_decrement_stock»
-- AFTER INSERT روی yehja_orders به public.yehja_decrement_stock() بدون آرگومان (RETURNS trigger) وصل است؛
-- SECURITY DEFINER با search_path=public. به دنبال item->>'productId' می‌گردد (اقلام جدید کلیدِ id دارند ⇒ no-op).
CREATE FUNCTION public.yehja_decrement_stock() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $t$
DECLARE v_item jsonb;
BEGIN
  FOR v_item IN SELECT value FROM jsonb_array_elements(coalesce(NEW.data->'items', '[]'::jsonb)) AS t(value) LOOP
    IF (v_item->>'productId') IS NOT NULL THEN
      UPDATE public.yehja_products SET stock = stock - coalesce((v_item->>'qty')::integer, 0) WHERE id = v_item->>'productId';
    END IF;
  END LOOP;
  RETURN NEW;
END;
$t$;
CREATE TRIGGER yehja_orders_decrement_stock AFTER INSERT ON public.yehja_orders
FOR EACH ROW EXECUTE FUNCTION public.yehja_decrement_stock();
-- RPCهای legacy با امضا و return type واقعی Production:
--   yehja_decrement_stock(p_id text, p_qty integer) RETURNS boolean — SECURITY DEFINER, search_path=public, ACL postgres+service_role
--   yehja_increment_stock(p_id text, p_qty integer) RETURNS boolean — جبران
--   yehja_bump_coupon(p_code text) RETURNS void
CREATE FUNCTION public.yehja_decrement_stock(p_id text, p_qty integer) RETURNS boolean
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $d$
DECLARE v_rows integer;
BEGIN
  UPDATE public.yehja_products SET stock = stock - p_qty WHERE id = p_id AND stock >= p_qty;
  GET DIAGNOSTICS v_rows = ROW_COUNT;
  RETURN v_rows = 1;
END;
$d$;
CREATE FUNCTION public.yehja_increment_stock(p_id text, p_qty integer) RETURNS boolean
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $d$
DECLARE v_rows integer;
BEGIN
  UPDATE public.yehja_products SET stock = stock + p_qty WHERE id = p_id;
  GET DIAGNOSTICS v_rows = ROW_COUNT;
  RETURN v_rows = 1;
END;
$d$;
CREATE FUNCTION public.yehja_bump_coupon(p_code text) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $b$
BEGIN UPDATE public.yehja_coupons SET data = jsonb_set(coalesce(data, '{}'::jsonb), '{usedCount}', to_jsonb(coalesce(nullif(data->>'usedCount','')::integer, 0) + 1), true) WHERE code = upper(p_code); END;
$b$;
-- ACL مطابق تولید: RPCهای legacy فقط برای postgres (مالک) و service_role قابل اجرا؛ PUBLIC هیچ دسترسی ندارد
REVOKE ALL ON FUNCTION public.yehja_decrement_stock(text, integer) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.yehja_increment_stock(text, integer) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.yehja_bump_coupon(text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.yehja_decrement_stock(text, integer) TO service_role;
GRANT EXECUTE ON FUNCTION public.yehja_increment_stock(text, integer) TO service_role;
GRANT EXECUTE ON FUNCTION public.yehja_bump_coupon(text) TO service_role;
-- RLS روشن + policyهای عمومی مثل تولید
ALTER TABLE public.yehja_products ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.yehja_categories ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.yehja_coupons ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.yehja_misc ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.yehja_orders ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.yehja_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.yehja_tickets ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.yehja_reviews ENABLE ROW LEVEL SECURITY;
CREATE POLICY public_read_products ON public.yehja_products FOR SELECT USING (is_active = true);
CREATE POLICY public_read_categories ON public.yehja_categories FOR SELECT USING (is_active = true);
CREATE POLICY public_read_coupons ON public.yehja_coupons FOR SELECT USING (is_active = true);
CREATE POLICY public_read_misc ON public.yehja_misc FOR SELECT USING (key IN ('faqs', 'shippingMethods', 'banners', 'pages'));
CREATE POLICY tickets_insert_public ON public.yehja_tickets FOR INSERT WITH CHECK (true);
CREATE POLICY public_read_reviews ON public.yehja_reviews FOR SELECT USING (status = 'approved');
CREATE POLICY reviews_insert_public ON public.yehja_reviews FOR INSERT WITH CHECK (true);
-- مجوزهای واقعی نقش‌ها
GRANT USAGE ON SCHEMA public TO anon, authenticated, service_role;
GRANT SELECT ON public.yehja_products, public.yehja_categories, public.yehja_coupons, public.yehja_misc TO anon, authenticated;
GRANT ALL ON ALL TABLES IN SCHEMA public TO service_role;
INSERT INTO public.yehja_products (id, title, price, stock, is_active, data) VALUES
  ('prod-race', 'محصول رقابت هم‌زمان', 100000, 10, true, '{}'::jsonb),
  ('prod-low', 'محصول کم‌موجودی', 50000, 1, true, '{"salePrice": 40000}'::jsonb),
  ('prod-big', 'محصول پرموجودی', 100000, 100, true, '{}'::jsonb);
INSERT INTO public.yehja_categories (id, name, slug) VALUES ('cat-1', 'لوازم', 'lavazem');
INSERT INTO public.yehja_settings (id, data) VALUES ('main', '{"defaultShippingCost": 30000, "freeShippingThreshold": 250000}'::jsonb);
INSERT INTO public.yehja_misc (key, data) VALUES ('shippingMethods', '[{"id":"express","title":"ارسال اکسپرس","cost":60000,"isActive":true}]'::jsonb);
INSERT INTO public.yehja_coupons (id, code, is_active, data) VALUES
  ('cpn-1', 'RACE10', true, '{"type":"percent","value":10,"usedCount":0,"usageLimit":100,"minOrderAmount":0,"usedByPhones":[]}'::jsonb),
  ('cpn-2', 'TOOHIGH', true, '{"type":"percent","value":10,"usedCount":0,"usageLimit":100,"minOrderAmount":999999999}'::jsonb),
  ('cpn-limit', 'LIMIT1', true, '{"type":"percent","value":10,"usedCount":0,"usageLimit":1,"minOrderAmount":0,"usedByPhones":[]}'::jsonb),
  ('cpn-phone', 'PHONE1', true, '{"type":"percent","value":10,"usedCount":0,"minOrderAmount":0,"maxUsesPerPhone":1,"usedByPhones":[]}'::jsonb),
  ('cpn-max2', 'MAX2', true, '{"type":"percent","value":10,"usedCount":0,"minOrderAmount":0,"maxUsesPerPhone":2,"usedByPhones":[]}'::jsonb),
  ('cpn-max3', 'MAX3', true, '{"type":"percent","value":10,"usedCount":0,"minOrderAmount":0,"maxUsesPerPhone":3,"usedByPhones":[]}'::jsonb),
  ('cpn-evict', 'EVICT', true, '${EVICT_DATA}'::jsonb),
  ('cpn-upg2', 'UPGD2', true, '{"type":"percent","value":10,"usedCount":2,"minOrderAmount":0,"maxUsesPerPhone":2,"usedByPhones":["09121234567","09121234567"]}'::jsonb),
  ('cpn-upg3', 'UPGD3', true, '{"type":"percent","value":10,"usedCount":2,"minOrderAmount":0,"maxUsesPerPhone":3,"usedByPhones":["09121234567","09121234567"]}'::jsonb),
  -- کوپن‌های خراب برای سخت‌گیری fail-closed (هیچ‌کس نباید مصرف کند)
  ('cpn-negcnt', 'NEGCNT', true, '{"type":"percent","value":10,"usedCount":0,"minOrderAmount":0,"maxUsesPerPhone":3,"usedByPhones":["09121234567"],"usedByPhoneCounts":{"09121234567":-1}}'::jsonb),
  ('cpn-floatcnt', 'FLOATCNT', true, '{"type":"percent","value":10,"usedCount":0,"minOrderAmount":0,"maxUsesPerPhone":3,"usedByPhones":["09121234567"],"usedByPhoneCounts":{"09121234567":2.5}}'::jsonb),
  ('cpn-strcnt', 'STRCNT', true, '{"type":"percent","value":10,"usedCount":0,"minOrderAmount":0,"maxUsesPerPhone":3,"usedByPhones":["09121234567"],"usedByPhoneCounts":{"09121234567":"abc"}}'::jsonb),
  ('cpn-ovrcnt', 'OVRCNT', true, '{"type":"percent","value":10,"usedCount":0,"minOrderAmount":0,"maxUsesPerPhone":3,"usedByPhones":["09121234567"],"usedByPhoneCounts":{"09121234567":1000001}}'::jsonb),
  ('cpn-otherbad', 'OTHERBAD', true, '{"type":"percent","value":10,"usedCount":0,"minOrderAmount":0,"maxUsesPerPhone":3,"usedByPhones":["09120000001","09121234567"],"usedByPhoneCounts":{"09120000001":1,"09121234567":1.5}}'::jsonb),
  ('cpn-mapbad', 'MAPBAD', true, '{"type":"percent","value":10,"usedCount":0,"minOrderAmount":0,"maxUsesPerPhone":3,"usedByPhones":["09121234567"],"usedByPhoneCounts":["09121234567"]}'::jsonb),
  ('cpn-usedneg', 'USEDNEG', true, '{"type":"percent","value":10,"usedCount":-1,"minOrderAmount":0,"maxUsesPerPhone":3,"usedByPhones":[]}'::jsonb),
  ('cpn-usedfloat', 'USEDFLOAT', true, '{"type":"percent","value":10,"usedCount":1.5,"minOrderAmount":0,"maxUsesPerPhone":3,"usedByPhones":[]}'::jsonb),
  ('cpn-usedstr', 'USEDSTR', true, '{"type":"percent","value":10,"usedCount":"abc","minOrderAmount":0,"maxUsesPerPhone":3,"usedByPhones":[]}'::jsonb),
  ('cpn-usedover', 'USEDOVER', true, '{"type":"percent","value":10,"usedCount":2147483649,"minOrderAmount":0,"maxUsesPerPhone":3,"usedByPhones":[]}'::jsonb),
  ('cpn-goodc', 'GOODC', true, '{"type":"percent","value":10,"usedCount":1,"minOrderAmount":0,"maxUsesPerPhone":3,"usedByPhones":["09121234567"],"usedByPhoneCounts":{"09121234567":1}}'::jsonb),
  -- کوپن هم‌زمانی: شمارندهٔ صفر با maxUsesPerPhone بالا؛ برای اثبات عدم lost update بین سفارش و به‌روزرسانی مدیریت
  ('cpn-conc', 'CONCC', true, '{"type":"percent","value":10,"usedCount":0,"minOrderAmount":0,"maxUsesPerPhone":50,"usedByPhones":[],"usedByPhoneCounts":{}}'::jsonb),
  -- usedByPhones موجود ولی خراب (آرایه نیست / عضو غیررشته‌ای) — باید در همهٔ لایه‌ها fail-closed رد شود
  ('cpn-phnull', 'PHNULL', true, '{"type":"percent","value":10,"usedCount":2,"minOrderAmount":0,"maxUsesPerPhone":2,"usedByPhones":null}'::jsonb),
  ('cpn-phstr', 'PHSTR', true, '{"type":"percent","value":10,"usedCount":2,"minOrderAmount":0,"maxUsesPerPhone":2,"usedByPhones":"corrupted-history"}'::jsonb),
  ('cpn-phobj', 'PHOBJ', true, '{"type":"percent","value":10,"usedCount":2,"minOrderAmount":0,"maxUsesPerPhone":2,"usedByPhones":{"09121234567":1}}'::jsonb),
  ('cpn-phnonstr', 'PHNSTR', true, '{"type":"percent","value":10,"usedCount":2,"minOrderAmount":0,"maxUsesPerPhone":2,"usedByPhones":[123,"09121234567"]}'::jsonb),
  -- شمارندهٔ خراب ولی بدون سقف مصرف هر شماره (maxUsesPerPhone=0) — استعلام نیز مستقل از سقف رد می‌کند
  ('cpn-zerobad', 'ZEROBAD', true, '{"type":"percent","value":10,"usedCount":0,"minOrderAmount":0,"maxUsesPerPhone":0,"usedByPhones":[],"usedByPhoneCounts":{"09121234567":-1}}'::jsonb),
  ('cpn-zerobad2', 'ZEROBAD2', true, '{"type":"percent","value":10,"usedCount":0,"minOrderAmount":0,"usedByPhoneCounts":{"09121234567":2.5}}'::jsonb),
  ('cpn-zerobad3', 'ZEROBAD3', true, '{"type":"percent","value":10,"usedCount":0,"minOrderAmount":0,"maxUsesPerPhone":0,"usedByPhones":"not-an-array","usedByPhoneCounts":{"09121234567":1}}'::jsonb),
  -- مرزی: شمارندهٔ هر شماره دقیقاً روی سقف کران (۱٬۰۰۰٬۰۰۰) با maxUsesPerPhone=۰ — مصرف باید قبل از عبور رد شود
  ('cpn-bndcnt', 'BNDCNT', true, '{"type":"percent","value":10,"usedCount":999999,"minOrderAmount":0,"maxUsesPerPhone":0,"usedByPhones":[],"usedByPhoneCounts":{"09121234567":1000000}}'::jsonb),
  -- مرزی: usedCount دقیقاً روی int4 max بدون سقف کلی (usageLimit=۰) — مصرف باید قبل از overflow رد شود
  ('cpn-bndfull', 'BNDFULL', true, '{"type":"percent","value":10,"usedCount":2147483647,"minOrderAmount":0,"maxUsesPerPhone":0,"usedByPhones":[],"usedByPhoneCounts":{}}'::jsonb);
`
