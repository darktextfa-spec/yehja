-- 20261227093000_support_tickets.sql
-- تیکت پشتیبانی با مسیر واقعی و مجاز: ثبت/خواندن فقط از admin-api (نقش‌های احرازشده)؛ بدون policy عمومی.
-- هیچ داده‌ای حذف نمی‌شود؛ فقط ستون‌های کمکی افزوده و policyهای عمومی INSERT حذف می‌شوند.
-- نکته: روی production اجرا نشده است؛ صرفاً فایل Migration + تست محلی.

-- ---------- مرحلهٔ ۱: تضمین ساختار جدول (وجود جدول فعلی: تیکت‌های yehja فقط مسیر insert عمومی داشتند) ----------
CREATE TABLE IF NOT EXISTS public.yehja_tickets (
  id text PRIMARY KEY,
  ticket_number text UNIQUE,
  user_id text,
  subject text NOT NULL DEFAULT '',
  body text NOT NULL DEFAULT '',
  status text NOT NULL DEFAULT 'open',
  data jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.yehja_tickets ADD COLUMN IF NOT EXISTS ticket_number text;
ALTER TABLE public.yehja_tickets ADD COLUMN IF NOT EXISTS user_id text;
ALTER TABLE public.yehja_tickets ADD COLUMN IF NOT EXISTS subject text NOT NULL DEFAULT '';
ALTER TABLE public.yehja_tickets ADD COLUMN IF NOT EXISTS body text NOT NULL DEFAULT '';
ALTER TABLE public.yehja_tickets ADD COLUMN IF NOT EXISTS status text NOT NULL DEFAULT 'open';
ALTER TABLE public.yehja_tickets ADD COLUMN IF NOT EXISTS data jsonb NOT NULL DEFAULT '{}'::jsonb;
ALTER TABLE public.yehja_tickets ADD COLUMN IF NOT EXISTS created_at timestamptz NOT NULL DEFAULT now();
ALTER TABLE public.yehja_tickets ADD COLUMN IF NOT EXISTS updated_at timestamptz NOT NULL DEFAULT now();

-- ---------- مرحلهٔ ۱.۵: پیش‌بررسی مقدارهای status موجود پیش از افزودن قید — در صورت وجود مقدار نامعتبر، abort ----------
DO $$
DECLARE
  v_bad integer;
BEGIN
  SELECT count(*) INTO v_bad FROM public.yehja_tickets WHERE status IS NULL OR status NOT IN ('open', 'answered', 'closed');
  IF v_bad > 0 THEN
    RAISE EXCEPTION 'migration aborted: % ticket(s) with unexpected status; no data was changed', v_bad;
  END IF;
END $$;

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'yehja_tickets_status_check' AND conrelid = 'public.yehja_tickets'::regclass) THEN
    ALTER TABLE public.yehja_tickets ADD CONSTRAINT yehja_tickets_status_check CHECK (status IN ('open', 'answered', 'closed'));
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_indexes WHERE schemaname = 'public' AND indexname = 'yehja_tickets_ticket_number_key') AND NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'yehja_tickets_ticket_number_key' AND conrelid = 'public.yehja_tickets'::regclass) THEN
    CREATE UNIQUE INDEX yehja_tickets_ticket_number_key ON public.yehja_tickets (ticket_number);
  END IF;
END $$;

CREATE INDEX IF NOT EXISTS yehja_tickets_user_id_idx ON public.yehja_tickets (user_id);
CREATE INDEX IF NOT EXISTS yehja_tickets_created_at_idx ON public.yehja_tickets (created_at DESC);

ALTER TABLE public.yehja_tickets ENABLE ROW LEVEL SECURITY;
-- ---------- مرحلهٔ ۲: حذف همهٔ policyهای عمومی روی تیکت‌ها ----------
-- ثبت/خواندن فقط از admin-api (service_role → bypass RLS) انجام می‌شود؛ هیچ policy عمومی‌ای لازم نیست.
-- قبل از انتشار: ۰ ردیف در yehja_tickets — حذف policy هیچ داده‌ای را حذف نمی‌کند.
DO $$
DECLARE
  r record;
BEGIN
  FOR r IN
    SELECT policyname FROM pg_policies
    WHERE schemaname = 'public' AND tablename = 'yehja_tickets'
  LOOP
    EXECUTE format('DROP POLICY IF EXISTS %I ON public.yehja_tickets', r.policyname);
  END LOOP;
END $$;
COMMENT ON TABLE public.yehja_tickets IS
  'تیکت‌های پشتیبانی؛ ثبت/خواندن/پاسخ فقط از admin-api برای نقش‌های احرازشده. هیچ policy عمومی‌ای وجود ندارد (service_role-only).';
