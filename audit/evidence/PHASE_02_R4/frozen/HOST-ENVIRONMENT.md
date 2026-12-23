# HOST-ENVIRONMENT.md — گزارش سازگاری میزبان (Host-Environment Compatibility Report) — Pass 2/3 (۲۰۲۶-۱۲-۲۲)

این گزارش، صرفاً وضعیت میزبانی که این بسته در آن ساخته و راستی‌آزمایی شده را ثبت می‌کند؛ **هیچ ادعای سازگاری روی میزبان‌های دیگر ندارد** و هیچ ادعای مجوز/تأیید برای H1 یا T نیست. مقادیر زیر از ابزارهای واقعی همین میزبان برداشته شده‌اند.

## ۱) میزبان ساخت/اجرا

| مورد | مقدار (واقعی) |
|---|---|
| kernel / arch | `Linux 6.1.190+ x86_64` |
| user namespace | موجود و کاربردی (`unshare -Urm true` ⇒ OK) — پیش‌نیاز همهٔ Suiteهای ns-ایزوله |
| کامپایلر | `cc (Debian 14.2.0-19) 14.2.0` · `-dumpmachine=x86_64-linux-gnu` · `-dumpversion=14` |
| لینکر | `GNU ld (GNU Binutils for Debian) 2.44` |
| ابزارهای کمکی | `file-5.46` · `GNU readelf (Binutils 2.44)` · `python3 3.13.18` · `GNU bash 5.2.37` |
| هسته/معماری پشتیبانی‌شده | **فقط Linux x86_64 با user namespace** (تست‌شده)؛ macOS/BSD/Windows پشتیبانی **نمی‌شوند** |

## ۲) محیط فایل‌سیستم (مشاهده‌شده، واقعی)

| مسیر | mode | مالک | ارزیابی |
|---|---|---|---|
| `/home/user` | `0777` (non-sticky) | uid 1000 | **تصمیم deployment مالک لازم است** — سیاست ancestor بومی euid-owned 0777 را مدارا می‌کند (L08؛ §۳۹-۱۱ R6 سند)؛ تشدید به root-owned 0755 توصیه می‌شود اما خارج از این بسته است |
| `/tmp` | `1777` (sticky) | root | مجاز (sticky)؛ جریان‌های descriptor-pinned به آن متکی نیستند |
| `/var/tmp` | `1777` (sticky) | root | مجاز (sticky) |
| بسته (`PHASE_01_PLAN_v5.21-errata/`) | `0755` | uid 1000 | سالم |
| فایل‌های snapshot در staging | `0444` (بدون +x) | euid | طراحی‌شده (re-scan بدون نیاز به exec bit) |

## ۳) استاتیک‌لینکینگ و provenance (این میزبان)

- هر ۱۰ artifact با `cc -O2 -static -std=c11 -Wall -Wextra -Werror` ساخته و ** per-artifact** سخت‌گیری شد: `file ⇒ statically linked`؛ `readelf -l` بدون `INTERP`؛ `readelf -d` بدون `DT_NEEDED`. شکست هر چک ⇒ `build-manifest.txt` promote نمی‌شود و build.sh با rc≠۰ می‌ایستد.
- provenance کامل per-artifact (source/flags/file-line/INTERP/DT_NEEDED/BuildID/size/sha256) + مشخصات میزبان (uname/cc/ld/dumpmachine/dumpversion) در `build-manifest.txt` همین بسته ثبت است؛ `summary: artifacts-failed=0`. **(pass 3)** `build.sh` با `YK_BUILD_PREFIX` صریح اجرا می‌شود (silent prefix drift ممکن نیست)؛ دو artifact prefix-وابسته (`yk_gate_launcher`, `test_yk_launcher`) فقط با همان prefix اعلام‌شده byte-identical بازتولید می‌شوند و reproduce.sh آن‌ها را با باینری‌های بسته byte-compare می‌کند (هر mismatch ⇒ FAIL).
- `build-manifest.txt` عمداً **byte-stable** است (هیچ timestamp ندارد)؛ بازتولید روی همین میزبان با همین toolchain، بایت‌به‌بایت یکسان است (دو بار اجرا تأیید شد: sha256 `4f20c33c…3d4`).
- **تأیید byte-identity بین نسخه‌های مختلف کامپایلر/binutils ادعا نمی‌شود** (§۳۹-۱۱ R5). احراز صحت مبنا: `sha256sum -c SHA256SUMS` و بازساخت از `./build.sh`.

## ۴) محدودیت‌های این میزبان / رفتار fail-closed (طراحی‌شده)

- `findmnt` واقعی روی این میزبان برای bindingهای تستی عمداً fail-closed است؛ همهٔ Suiteها از fixtureها داخل namespace ایزوله استفاده می‌کنند (هیچ mount واقعی روی سیستم اعمال نمی‌شود).
- `dmsetup`/`fscrypt` واقعی لازم نیستند؛ غیبتشان ⇒ UNKNOWN/۹۱ در مسیر عملیاتی؛ تست‌ها با stubهای UID-۰ داخل ns کار می‌کنند.
- هیچ تغییری روی سیستم (package، mount، سرویس، قاعدة داده) انجام نشده؛ همه‌چیز در tmpfs/ns موقت ساخته و پاک شد.
- `/home/user` با mode 0777 غیراستیکی: اگر مالک سیاست host را تشدید نکند، قانون ancestor برای نصب‌های euid-owned مدارا باقی می‌ماند (مستند؛ L08).

## ۵) نحوهٔ راستی‌آزمایی روی میزبان دیگر

```bash
tar -xzf PHASE_01_PLAN_v5.21-errata.tar.gz
cd PHASE_01_PLAN_v5.21-errata
sha256sum -c SHA256SUMS      # همگی OK
./reproduce.sh               # OVERALL: PASS مورد انتظار (پیش‌نیاز: Linux + user namespace)
```

- اگر `unshare -Urm` کار نکند ⇒ Suiteهای ns شکست می‌خورند (fail-closed)؛ این گزارش آن میزبان را تأیید نمی‌کند.
- اگر toolchain متفاوت باشد ⇒ `./build.sh` همچنان verify می‌کند (static/INTERP/NEEDED)؛ sha256 artifactها ممکن است فرق کنند؛ در آن صورت `build-manifest.txt` را از همان میزبان خودتان ثبت کنید و `SHA256SUMS` را برای آن بازتولید کنید (`build.sh` این کار را مکانیکی انجام نمی‌دهد؛ با احتیاط و توسط مالک انجام شود).

**هیچ‌یک از این‌ها مجوز H1/T نیست.** پذیرش/رد این بسته منحصراً با مالک است.
