# ===== v5.21-errata FIX P7-H/P9-FIX-C —  Environmental leak guard (Backup و Restore یکسان): مقدارهای YK_SCRATCH_PROVEN/PROVING/SWAP_STATE از محیط هرگز معتبر نیستند؛ پیش از هر بررسی (حتی preflight) به‌صورت اجباری پاک می‌شوند؛ فقط پس از اثبات موفق backing محلی توسط خودِ این منطقه export می‌شوند؛ هیچ مقدار محیطی اثبات را دور نمی‌زند:
unset YK_SCRATCH_PROVEN YK_SCRATCH_PROVING YK_SWAP_STATE

# ===== PASS 4 (items (1)+(10)) — anchors AND every operational tool are descriptor-pinned:
# stat/realpath (pass 3) + tail/mktemp/wc/od/tr/head/cat/cmp/truncate/readlink/grep/awk/sort/findmnt/lsblk/rm (required)
# + dmsetup/fscrypt (optional pair) are opened by the LAUNCHER (yk_gate_launcher) via a component-wise
# openat(2)+O_NOFOLLOW walk, validated by fstat(2) on the OPEN descriptor (regular + S_IXUSR + UID 0 +
# nlink 1 + no SUID/SGID + no group/other write + under /usr|/bin|/sbin), kept open across exec (no CLOEXEC)
# and injected as YK_GATE_FD_* decimals CONSTRUCTED BY THE LAUNCHER from its own descriptors — a
# caller-supplied YK_GATE_FD_* value is never accepted (the launcher allowlist drops it; this region
# unsets every key after reading it). This region executes /proc/self/fd/<n> exclusively and PROBE-EXECUTES
# each pinned tool (`--version`) before trusting it; any missing/invalid REQUIRED fd ⇒ 91; the optional
# pair absent ⇒ _YK_BIN_DMSETUP/_YK_BIN_FSCRYPT stay empty (the UNKNOWN/91 optional-tool semantics are
# unchanged). There is NO pathname execution of any operational tool anywhere in this region (R17).
_yk_fd_digits() { case "$1" in ''|*[!0-9]*) return 1 ;; *) return 0 ;; esac; }
_yk_fd_pin() { # $1 = env-key name (literal, by caller) — prints /proc/self/fd/<n>; rc≠0 on any failure
  local _n="${!1-}" _p _rc
  _yk_fd_digits "$_n" || return 1
  _p="/proc/self/fd/${_n}"
  [ -e "$_p" ] || return 1
  # probe: exec rc∉{126,127} (126=permission denied · 127=not found) proves the descriptor execs;
  # rc=0 is NOT required — stub fixtures (issue codes 0..127) fail closed at their USE site, not here.
  "$_p" --version >/dev/null 2>&1; _rc=$?
  { [ "$_rc" = 126 ] || [ "$_rc" = 127 ]; } && return 1
  printf '%s' "$_p"
}
_YK_SYS_STAT=$(_yk_fd_pin YK_GATE_FD_STAT) || { echo "FATAL: توصیفگر سنجاق‌شدهٔ stat در محیط وجود ندارد/نامعتبر/probe-ناموفق — region فقط از طریق yk_gate_launcher (یا harness تستی) اجرا می‌شود؛ fail-closed (۹۱)"; exit 91; }
_YK_SYS_REALPATH=$(_yk_fd_pin YK_GATE_FD_REALPATH) || { echo "FATAL: توصیفگر سنجاق‌شدهٔ realpath در محیط وجود ندارد/نامعتبر/probe-ناموفق — region فقط از طریق yk_gate_launcher (یا harness تستی) اجرا می‌شود؛ fail-closed (۹۱)"; exit 91; }
_YK_BIN_TAIL=$(_yk_fd_pin YK_GATE_FD_TAIL) || { echo "FATAL: ابزار «tail» توصیفگر سنجاق‌شده ندارد/probe-ناموفق — fail-closed (۹۱)"; exit 91; }
_YK_BIN_MKTEMP=$(_yk_fd_pin YK_GATE_FD_MKTEMP) || { echo "FATAL: ابزار «mktemp» توصیفگر سنجاق‌شده ندارد/probe-ناموفق — fail-closed (۹۱)"; exit 91; }
_YK_BIN_WC=$(_yk_fd_pin YK_GATE_FD_WC) || { echo "FATAL: ابزار «wc» توصیفگر سنجاق‌شده ندارد/probe-ناموفق — fail-closed (۹۱)"; exit 91; }
_YK_BIN_OD=$(_yk_fd_pin YK_GATE_FD_OD) || { echo "FATAL: ابزار «od» توصیفگر سنجاق‌شده ندارد/probe-ناموفق — fail-closed (۹۱)"; exit 91; }
_YK_BIN_TR=$(_yk_fd_pin YK_GATE_FD_TR) || { echo "FATAL: ابزار «tr» توصیفگر سنجاق‌شده ندارد/probe-ناموفق — fail-closed (۹۱)"; exit 91; }
_YK_BIN_HEAD=$(_yk_fd_pin YK_GATE_FD_HEAD) || { echo "FATAL: ابزار «head» توصیفگر سنجاق‌شده ندارد/probe-ناموفق — fail-closed (۹۱)"; exit 91; }
_YK_BIN_CAT=$(_yk_fd_pin YK_GATE_FD_CAT) || { echo "FATAL: ابزار «cat» توصیفگر سنجاق‌شده ندارد/probe-ناموفق — fail-closed (۹۱)"; exit 91; }
_YK_BIN_CMP=$(_yk_fd_pin YK_GATE_FD_CMP) || { echo "FATAL: ابزار «cmp» توصیفگر سنجاق‌شده ندارد/probe-ناموفق — fail-closed (۹۱)"; exit 91; }
_YK_BIN_TRUNCATE=$(_yk_fd_pin YK_GATE_FD_TRUNCATE) || { echo "FATAL: ابزار «truncate» توصیفگر سنجاق‌شده ندارد/probe-ناموفق — fail-closed (۹۱)"; exit 91; }
_YK_BIN_READLINK=$(_yk_fd_pin YK_GATE_FD_READLINK) || { echo "FATAL: ابزار «readlink» توصیفگر سنجاق‌شده ندارد/probe-ناموفق — fail-closed (۹۱)"; exit 91; }
_YK_BIN_GREP=$(_yk_fd_pin YK_GATE_FD_GREP) || { echo "FATAL: ابزار «grep» توصیفگر سنجاق‌شده ندارد/probe-ناموفق — fail-closed (۹۱)"; exit 91; }
_YK_BIN_AWK=$(_yk_fd_pin YK_GATE_FD_AWK) || { echo "FATAL: ابزار «awk» توصیفگر سنجاق‌شده ندارد/probe-ناموفق — fail-closed (۹۱)"; exit 91; }
_YK_BIN_SORT=$(_yk_fd_pin YK_GATE_FD_SORT) || { echo "FATAL: ابزار «sort» توصیفگر سنجاق‌شده ندارد/probe-ناموفق — fail-closed (۹۱)"; exit 91; }
_YK_BIN_FINDMNT=$(_yk_fd_pin YK_GATE_FD_FINDMNT) || { echo "FATAL: ابزار «findmnt» توصیفگر سنجاق‌شده ندارد/probe-ناموفق — fail-closed (۹۱)"; exit 91; }
_YK_BIN_LSBLK=$(_yk_fd_pin YK_GATE_FD_LSBLK) || { echo "FATAL: ابزار «lsblk» توصیفگر سنجاق‌شده ندارد/probe-ناموفق — fail-closed (۹۱)"; exit 91; }
_YK_BIN_RM=$(_yk_fd_pin YK_GATE_FD_RM) || { echo "FATAL: ابزار «rm» توصیفگر سنجاق‌شده ندارد/probe-ناموفق — fail-closed (۹۱)"; exit 91; }
_YK_BIN_DMSETUP=$(_yk_fd_pin YK_GATE_FD_DMSETUP) || _YK_BIN_DMSETUP=''   # dmsetup اختیاری: نبود/نامعتبر ⇒ شاخهٔ UNKNOWN/۹۱ در dm_crypt_coverage_proof
_YK_BIN_FSCRYPT=$(_yk_fd_pin YK_GATE_FD_FSCRYPT) || _YK_BIN_FSCRYPT=''   # fscrypt اختیاری: نبود/نامعتبر ⇒ شاخهٔ UNKNOWN/۹۱ در tmp_disk_encryption_check
unset YK_GATE_FD_STAT YK_GATE_FD_REALPATH YK_GATE_FD_TAIL YK_GATE_FD_MKTEMP YK_GATE_FD_WC YK_GATE_FD_OD YK_GATE_FD_TR YK_GATE_FD_HEAD YK_GATE_FD_CAT YK_GATE_FD_CMP YK_GATE_FD_TRUNCATE YK_GATE_FD_READLINK YK_GATE_FD_GREP YK_GATE_FD_AWK YK_GATE_FD_SORT YK_GATE_FD_FINDMNT YK_GATE_FD_LSBLK YK_GATE_FD_RM YK_GATE_FD_DMSETUP YK_GATE_FD_FSCRYPT _yk_fd_digits _yk_fd_pin
# سیل PATH لازم نیست: Gate هیچ‌گاه به PATH رجوع نمی‌کند؛ PATH نامعتبرِ محیط خنثی است:
unset PATH


# ===== Candidate (12) FIX — وابستگی‌های اجباری از پیش اعتبارسنجی شده‌اند (متغیرهای _YK_BIN_* بالا؛ هرکدام به مسیر absolute و validated اشاره می‌کند)؛ نبود هرکدام در همین لحظه رخ داده ( exit ۹۱ )؛ هیچ رجوع به PATH/ENV وجود ندارد:
#   tail mktemp wc od tr head cat cmp truncate readlink realpath grep awk sort findmnt lsblk

# ===== v5.19 FIX 01/02/03 — اثبات مشترک پوشش کامل dm-crypt (استفادهٔ مشترک در SWAP و TMP؛ متن حرف‌به‌حرف یکسان) =====
# هر Segment جدول باید target=crypt باشد؛ شروع ۰؛ length مثبت و عددی؛ پیوستگی کامل [۰..end) بدون gap/overlap/duplicate؛
# جدول خالی/ناقص/malformed یا dmsetup شکست/غایب ⇒ ۹۱ (UNKNOWN)؛ integrity هرگز مدرک رمزنگاری نیست؛
# صرف وجود crypt یا crypto_LUKS در ancestry بدون این پوشش اثبات‌شده ⇒ PASS نیست؛ خروجی قطعی است: PASS(0) | FAIL(1) | UNKNOWN(91).
_yk_exact_value_ok() {  # $1=مقدار $2=ERE — ۰ فقط وقتی مقدار دقیقاً یک‌خطی، بدون \n/\r، غیرخالی و کاملاً مطابق الگو است (هیچ خط معتبر تصادفی در خروجی چندخطی عبور نمی‌کند)
  case "$1" in
    ''|*$'\n'*|*$'\r'*) return 1 ;;
    *) (set -o pipefail; printf '%s' "$1" | LC_ALL=C "$_YK_BIN_GREP" -qE "$2") ;;
  esac
}

# v5.21-errata FIX E2-H/E3-H + P4-H + P6-H — capture بایت‌های خام در فایل موقت امن (mode 600)؛ فایل موقت فقط از دایرکتوری کنترل‌شدهٔ /tmpِ اعتبارسنجی‌شده مشتق می‌شود (هرگز TMPDIR/YK_TMPDIR محیطی تأییدنشده):
#   مسیر placement: mktemp + پیشوند + غیر-symlink + readlink -f برای sanity path. اثبات backing /tmp: کاملاً streaming/بایت‌محور (هیچ فایلی روی هیچ فایل‌سیستمی پیش از اثبات ساخته نمی‌شود):
#   خروجی ابزارها با od -tx1 به هگز تبدیل می‌شوند؛ بایت‌های NUL/CR/کنترلی با اسکن بایت‌محور رد می‌شوند؛ ساختار با grep/awk روی بایت‌های decode شده بررسی می‌شود.
_yk_stream_hex() {  # v5.21-errata FIX P8-A — $@ = دستور؛ چاپ هگز stdout؛ rc غیرصفرِ *ابزار* یا od یا خروجی خالی ⇒ rc≠۰؛ هیچ خروجیِ صرفاً «ظاهراً معتبری» پذیرفته نمی‌شود؛ هیچ فایلی ساخته نمی‌شود
  local _hex
  _hex=$(set -o pipefail; "$@" 2>/dev/null | LC_ALL=C "$_YK_BIN_OD" -An -tx1 -v | LC_ALL=C "$_YK_BIN_TR" -d '[:space:]') || return 1
  [ -n "$_hex" ] || return 1
  printf '%s' "$_hex"
}
_yk_hex_precheck() {  # $1 = هگز، $2 = multiline(0|1؛ پیش‌فرض 0)، $3 = allow_tab(0|1؛ پیش‌فرض ۰) — rc=0 ⇔ بدون NUL/CR/بایت کنترلی (TAB فقط با $3=1) و دقیقاً یک \n پایانی (multiline=1: newline در جداکنندهٔ خطوط آزاد است، پایان همچنان \n)
  local _h="$1" _multi="${2:-0}" _tab="${3:-0}"
  [ -n "$_h" ] || return 1
  [ $(( ${#_h} % 2 )) -eq 0 ] || return 1
  [ "${_h: -2}" = "0a" ] || return 1
  local _lim=$(( ${#_h} - 2 )) _i _b
  for (( _i=0; _i<=_lim; _i+=2 )); do
    _b="${_h:_i:2}"
    case "$_b" in
      0a) if [ "$_multi" != "1" ] && [ $_i -ne $_lim ]; then return 1; fi ;;
      00|0d) return 1 ;;
      09) if [ "$_tab" != "1" ]; then return 1; fi ;;
      0[0-9a-f]|1[0-9a-f]) return 1 ;;
      7f) return 1 ;;
    esac
  done
  return 0
}
_yk_hex_decode() {  # $1 = هگز — بایت‌های خام را روی stdout می‌ریزد (هیچ فایلی؛ هگز قبلاً بایت‌محور اعتبارسنجی شده است)
  local _h="$1" _o="" _i=0
  local -i _len=${#_h}
  while (( _i < _len )); do _o+="\x${_h:_i:2}"; (( _i += 2 )); done
  printf '%b' "$_o"
}
_yk_tmpfile_raw() {  # لایهٔ placement (پس از اثبات): mktemp از /tmpِ اعتبارسنجی‌شده + اثبات backing path (هرگز TMPDIR/YK_TMPDIR محیطی)
  local _d="/tmp" _f _fr
  if [ -L "${_d}" ] || [ ! -d "${_d}" ] || [ ! -w "${_d}" ] || [ ! -x "${_d}" ]; then return 91; fi
  _f=$("$_YK_BIN_MKTEMP" "${_d}"/.yk-raw.XXXXXXXX 2>/dev/null) || return 91
  case "${_f}" in /tmp/.yk-raw.*) : ;; *) "$_YK_BIN_RM" -f -- "${_f}"; return 91 ;; esac
  case "${_f}" in *$'\n'*|*$'\r'*) "$_YK_BIN_RM" -f -- "${_f}"; return 91 ;; esac
  if [ ! -f "${_f}" ] || [ -L "${_f}" ]; then "$_YK_BIN_RM" -f -- "${_f}"; return 91; fi
  _fr=$("$_YK_BIN_READLINK" -f -- "${_f}" 2>/dev/null) || { "$_YK_BIN_RM" -f -- "${_f}"; return 91; }
  if [ "${_fr}" != "${_f}" ]; then "$_YK_BIN_RM" -f -- "${_f}"; return 91; fi
  printf '%s' "${_f}"
}
_yk_strip_trailing_spaces() {  # $1 = مقدار؛ چاپ مقدار با حذف فاصلهٔ (0x20) پایانی — قرارداد smartcols ابزارهای util-linux 2.41+ (findmnt/lsblk) پدهای پایانی معمولاً دارد یا ندارد؛ پد، محتوا نیست؛ bash-builtin فقط؛ هیچ بایت دیگری حذف نمی‌شود (TAB/CR/NUL از پیش توسط precheck رد شده‌اند)
  local _v="$1"
  while [[ "$_v" == *' ' ]]; do _v="${_v% }"; done
  printf '%s' "$_v"
}
_yk_raw_scalar() {  # v5.21-errata FIX P9-A (streaming) + util-linux-2.41.5-pad — $1=ERE کامل‌خط؛ بقیه = دستور اجرایی — ۰ ⇔ rc ابزار=۰ + بدون NUL/CR/چندخطی/دقیقاً یک \n پایانی + تطبیق کامل ERE؛ YK_SCALAR مقدار پاک (بدون newline پایانی و بدون پد پایانی smartcols)؛ هیچ فایلی ساخته نمی‌شود
  local _ere="$1"; shift
  local _h _s _v
  YK_SCALAR=""
  _h=$(_yk_stream_hex "$@") || return 1
  _yk_hex_precheck "$_h" 0 || return 1
  _s=$(_yk_hex_decode "$_h") || return 1   # multiline=0 ⇒ حداکثر یک \n که cmdsubst آن را می‌جود؛ هیچ \r/NUL (precheck)
  _v=$(_yk_strip_trailing_spaces "$_s") || return 1
  [ -n "$_v" ] || return 1
  (set -o pipefail; printf '%s\n' "$_v" | LC_ALL=C "$_YK_BIN_GREP" -qxE "$_ere") || return 1
  if ! _yk_exact_value_ok "${_v}" "$_ere"; then YK_SCALAR=""; return 1; fi
  YK_SCALAR="$_v"
  return 0
}
_yk_ancestry_ok() {  # v5.21-errata FIX P9-A (streaming) — بقیه = دستور؛ ۰ ⇔ rc ابزار=۰ + بدون NUL/CR + ساختار سالم؛ موفقیت: YK_ANC_HEX (هگز بایت‌محور، از قبل اعتبارسنجی‌شده — بدون فرمان substitution؛ ساختار هرگز mask نمی‌شود)؛ شکست: YK_ANC_REASON∈loop|malformed؛ هیچ فایلی ساخته نمی‌شود
  local _h _sc
  YK_ANC_HEX=""; YK_ANC_REASON=""
  _h=$(_yk_stream_hex "$@") || { YK_ANC_REASON=malformed; return 1; }
  _yk_hex_precheck "$_h" 1 || { YK_ANC_REASON=malformed; return 1; }
  _sc=0
  (set -o pipefail; _yk_hex_decode "$_h" | LC_ALL=C "$_YK_BIN_AWK" '
    NF==0 { bad=1; next }
    index($0,"\r") { bad=1; next }
    NF<2 || NF>3 { bad=1; next }
    $1=="loop" { loop_hit=1; next }
    $1 !~ /^[A-Za-z0-9._-]+$/ { bad=1; next }
    NF==3 { if ($2 !~ /^([A-Za-z0-9._-]+|-)$/ || $3 !~ /^[A-Za-z0-9._\/-]+$/) bad=1; next }
    NF==2 { if ($2 !~ /^[A-Za-z0-9._\/-]+$/) bad=1; next }
    END { if (loop_hit) exit 91; if (NR==0 || bad) exit 1; exit 0 }') || _sc=$?
  if [ "${_sc}" = "0" ]; then YK_ANC_HEX="$_h"; return 0; fi
  if [ "${_sc}" = "91" ]; then YK_ANC_REASON=loop; else YK_ANC_REASON=malformed; fi
  return 1
}

# v5.21-errata FIX P9-A/B — اثبات مستقل swap پیش از هر success cache؛ تماماً streaming/بایت‌محور؛ هیچ فایل موقت/temp ساخته نمی‌شود؛
#   نتیجه (قرارداد): swap خاموش ⇒ ۰؛ swap کاملاً رمزنگاری‌شده (هر record) ⇒ ۰؛ swap روشن محلی block-backed بدون اثبات ⇒ ۹۰ (آذر با پرچم صریح ⇒ WAIVED_UNENCRYPTED_SWAP ثبت می‌شود، هرگز PASS)؛
#   loop در هر سطح ancestry / NFS / CIFS / Overlay / network / unknown / malformed / UNKNOWN / خطای ابزار / خروجی ناقص ⇒ همیشه ۹۱ — تحت هیچ پرچمی قابل‌عبور نیست.
#   YK_SWAP_STATE ∈ off|encrypted|waived فقط در مسیر rc=۰ تنظیم می‌شود و فقط_path همان شل (سند) را نشان می‌دهد: off=خاموش، encrypted=همهٔ records اثبات شدند، waived=مالک صریح waiver داد.
_yk_nl_count() {  # $1 = هگز؛ تعداد بایت‌های 0a را در مرز هم‌راستای بایت‌ها می‌شمارد (bash builtin؛ بدون هیچ ابزار خارجی؛ پایهٔ اعتبارسنجی مستقلِ parser) — چاپ عدد ده‌دهی خالص
  local _h="$1" _n=0 _i
  for (( _i = 0; _i < ${#_h}; _i += 2 )); do
    if [ "${_h:_i:2}" = '0a' ]; then _n=$(( _n + 1 )); fi
  done
  printf '%s' "$_n"
}
_yk_swap_proof() {  # $1 = مسیر swaps (اختیاری؛ پیش‌فرض /proc/swaps) — rc: 0|90|91 — هیچ فایلی ساخته نمی‌شود؛ معماری Snapshot-Based Parser (یک خواندن واحد، یک AWK واحد تولیدکنندهٔ COUNT=/SRC=، mapfile در آرایهٔ bash بدون process substitution و بدون pipe)؛ سازگاری snapshot پیش از صدور هر وضعیت باز-بررسی می‌شود
  local swaps="${1:-/proc/swaps}"
  if [ -z "${swaps}" ]; then swaps=/proc/swaps; fi
  YK_SWAP_STATE=""
  if [ ! -r "${swaps}" ]; then
    echo "temp-policy: FATAL — /proc/swaps وجود ندارد یا خواندنی نیست — Gate متوقف"; return 91
  fi
  # ۱) خواندن یک‌بارهٔ ورودی — تابع موجود؛ هیچ فایل موقتی؛ هر شکست cat/od/tr/awk ⇒ ۹۱:
  local swap_hex
  swap_hex=$(_yk_stream_hex "$_YK_BIN_CAT" -- "${swaps}") || {
    echo "temp-policy: FATAL — خواندن/decode «${swaps}» شکست (rc≠۰ یا خروجی خالی)؛ fail-closed — هیچ نتیجه‌ای صادر نمی‌شود؛ هیچ رکوردی اعتماد نمی‌شود"; return 91; }
  # ۲) اعتبارسنجی بایت‌های snapshot واحد (بدون NUL/CR/بایت کنترلی غیرپروانه؛ TAB فقط در همین مسیر چون /proc/swaps تب‌جداست؛ newline جداکنندهٔ خطوط؛ پایان حتماً newline):
  _yk_hex_precheck "${swap_hex}" 1 1 || {
    echo "temp-policy: FATAL — «${swaps}» شامل NUL/CR/بایت کنترلیِ غیرپروانه است یا newline پایانی ندارد یا خالی است؛ fail-closed"; return 91; }
  # ۳) یک اجرای AWK واحد روی همان snapshot — header دقیقاً Filename/Type/Size/Used/Priority؛ هر رکورد دقیقاً ۵ ستون؛ Type فقط partition|file|multifile؛ Size/Used فقط عددی نامنفی؛ Priority فقط عددی علامت‌دار؛ هیچ رکورد خالی/خراب نادیده گرفته نمی‌شود؛ خروجی ساختاریافته: COUNT=<n> سپس به ازای هر رکورد SRC=<path>:
  local records
  records=$(set -o pipefail; LC_ALL=C _yk_hex_decode "${swap_hex}" | LC_ALL=C "$_YK_BIN_AWK" '
    NR == 1 {
      if (NF != 5 || $1 != "Filename" || $2 != "Type" || $3 != "Size" || $4 != "Used" || $5 != "Priority") bad = 1
      header = 1
      next
    }
    NF != 5           { bad = 1; next }
    $1 == ""          { bad = 1; next }
    $2 !~ /^(partition|file|multifile)$/ { bad = 1; next }
    $3 !~ /^[0-9]+$/  { bad = 1; next }
    $4 !~ /^[0-9]+$/  { bad = 1; next }
    $5 !~ /^-?[0-9]+$/ { bad = 1; next }
    { srcs[++n] = $1 }
    END {
      if (NR < 1 || !header || bad) exit 91
      printf "COUNT=%d\n", n + 0
      for (i = 1; i <= n; i++) printf "SRC=%s\n", srcs[i]
    }') || { echo "temp-policy: FATAL — پردازش «${swaps}» شکست یا محتوای آن معتبر نبود (header اشتباه / رکورد خراب / ابزار شکست‌خورده / خروجی ناقص)؛ Gate متوقف؛ هیچ رکوردی پذیرفته نمی‌شود — even با YK_TMP_ALLOW_SWAP=1"; return 91; }
  # ۴) اعتبارسنجی صریح خروجی AWK — mapfile در آرایهٔ bash؛ بدون process substitution؛ بدون pipe؛ بدون splitting/glob روی مسیرها؛ خط اول باید COUNT معتبر باشد؛ تعداد خطوط دقیقاً COUNT+1؛ همهٔ خطوط بعدی SRC= با مقدار غیرخالی؛ هر رکورد در حلقهٔ مستقل پردازش می‌شود؛ تعداد پردازش‌شده باید برابر COUNT باشد:
  local -a _lines=() _sources=()
  local _lc _cnt _i _ln _src _processed=0
  mapfile -t _lines <<< "${records}"
  _lc=${#_lines[@]}
  if (( _lc < 1 )); then
    echo "temp-policy: FATAL — خروجی parser رکورد swaps خالی است (COUNT گم شده)؛ fail-closed — هرگز «بدون swap» یا «اثبات‌شده» تلقی نمی‌شود"; return 91
  fi
  case "${_lines[0]}" in
    COUNT=*) _cnt="${_lines[0]#COUNT=}" ;;
    *) echo "temp-policy: FATAL — خط اول خروجی parser رکورد swaps دقیقاً COUNT=<n> نیست: «${_lines[0]}»؛ fail-closed"; return 91 ;;
  esac
  if [[ ! "${_cnt}" =~ ^[0-9]+$ ]]; then
    echo "temp-policy: FATAL — COUNT نامعتبر («${_cnt}»)؛ fail-closed"; return 91
  fi
  if (( _lc != _cnt + 1 )); then
    echo "temp-policy: FATAL — تعداد خطوط parser (${_lc}) دقیقاً COUNT+1 ($((_cnt + 1))) نیست؛ parser ناقص یا snapshot ناسازگار بازگردانده؛ fail-closed"; return 91
  fi
  for (( _i = 1; _i < _lc; _i++ )); do
    _ln="${_lines[_i]}"
    case "${_ln}" in
      SRC=*) _src="${_ln#SRC=}" ;;
      *) echo "temp-policy: FATAL — خط $((_i + 1)) parser با SRC= آغاز نمی‌شود: «${_ln}»؛ fail-closed"; return 91 ;;
    esac
    if [[ -z "${_src}" || ! "${_src}" =~ ^/[A-Za-z0-9._/-]+$ ]]; then
      echo "temp-policy: FATAL — SOURCE رکورد swap نامعتبر/خالی است (باید مسیر مطلق با allowlist کاراکترها باشد): «${_src}»؛ fail-closed"; return 91
    fi
    _sources+=("${_src}")
    _processed=$(( _processed + 1 ))
  done
  if (( _processed != _cnt )); then
    echo "temp-policy: FATAL — تعداد رکوردهای پردازش‌شده (${_processed}) با COUNT اعلام‌شده (${_cnt}) برابر نیست؛ fail-closed"; return 91
  fi
  # ۴-ب) تضمین مستقلِ صحت Parser (CRITICAL-01 — v5.21-errata دور دوم): شمارش رکوردهای body مستقیماً از بایت‌های snapshot (bash builtin؛ بدون AWK/sort/grep/wc)؛ تطبیق COUNT اعلام‌شده با تعداد واقعی؛ تطبیق بایتی-به-بایتی SOURCE هر رکورد با SOURCE متناظر در خودِ snapshot (decode و نگاشت مستقل)؛ هر ناهماهنگی — COUNT=0 روی snapshot دارای SWAP روشن، حذف رکورد، جایگزینی SOURCE معتبرنما، خروجی ناقص با COUNT صحیح‌نما — ⇒ ۹۱ و هیچ وضعیتی (off/encrypted/waived) صادر نمی‌شود:
  local _body_total _body_count _snap_raw _snap_line _i_body
  local -a _snap_lines=()
  _body_total=$(_yk_nl_count "${swap_hex}") || { echo "temp-policy: FATAL — شمارش newlineهای snapshot شکست؛ fail-closed"; return 91; }
  if [[ ! "${_body_total}" =~ ^[0-9]+$ ]] || (( _body_total < 1 )); then
    echo "temp-policy: FATAL — snapshot شامل هیچ newline معتبری نیست (پس از precheck نباید رخ دهد)؛ fail-closed"; return 91
  fi
  _body_count=$(( _body_total - 1 ))
  if (( _body_count != _cnt )); then
    echo "temp-policy: FATAL — COUNT اعلام‌شده توسط parser (${_cnt}) با تعداد واقعی رکوردهای body در snapshot (${_body_count}) برابر نیست (حذف رکورد / جایگزینی SOURCE / خروجی ناقص / COUNT=0 روی ورودی دارای SWAP) — هیچ وضعیتی صادر نمی‌شود؛ fail-closed"; return 91
  fi
  _snap_raw=$(_yk_hex_decode "${swap_hex}") || { echo "temp-policy: FATAL — decode snapshot برای اعتبارسنجی مستقل شکست؛ fail-closed"; return 91; }
  while IFS= read -r _snap_line; do
    _snap_lines+=("${_snap_line}")
  done <<< "${_snap_raw}"
  if (( ${#_snap_lines[@]} != _body_total )); then
    echo "temp-policy: FATAL — شمارش خطوط decode‌شدهٔ snapshot (${#_snap_lines[@]}) با newlineهای آن (${_body_total}) برابر نیست — fail-closed"; return 91
  fi
  for (( _i_body = 1; _i_body <= _body_count; _i_body++ )); do
    local _snap_src="${_snap_lines[_i_body]%%$'\t'*}"
    local _parser_src="${_sources[_i_body - 1]}"
    if [ "${_snap_src}" != "${_parser_src}" ]; then
      echo "temp-policy: FATAL — SOURCE استخراج‌شدهٔ parser («${_parser_src}») با SOURCE بایت‌های snapshot («${_snap_src}») در رکورد ${_i_body} برابر نیست — parser نتیجهٔ نادرست/دستکاری‌شده تولید کرده؛ هیچ وضعیتی صادر نمی‌شود؛ fail-closed"; return 91
    fi
  done
  # ۵) SWAP خاموش (هیچ رکورد فعالی) — پیش از صدور «off» سازگاری snapshot دوباره بررسی می‌شود:
  if (( _cnt == 0 )); then
    local _hex0
    _hex0=$(_yk_stream_hex "$_YK_BIN_CAT" -- "${swaps}") || { echo "temp-policy: FATAL — بازخوانی «${swaps}» برای بررسی سازگاری snapshot شکست؛ fail-closed"; return 91; }
    if [ "${_hex0}" != "${swap_hex}" ]; then
      echo "temp-policy: FATAL — «${swaps}» بین اعتبارسنجی و تصمیم تغییر کرد؛ snapshot ناسازگار؛ نتیجه نامعتبر؛ fail-closed"; return 91
    fi
    YK_SWAP_STATE=off
    echo "temp-policy: swap خاموش — بهترین حالت (باز هم: SSD/journaling/CoW/snapshot هیچ absolute نمی‌دهد)"
    return 0
  fi
    # v5.21 FIX 01 — وضعیت‌ها صریح تفکیک شدند و هویت در همهٔ مسیرها اعتبارسنجی می‌شود: «WAIVED_UNENCRYPTED_SWAP» هرگز PASS_ENCRYPTED نیست؛ شبکه/overlay/ناشناخته/malformed تحت هیچ پرچمی مجاز نیست؛ waiver فقط برای swap محلی block-backed و کاملاً شناسایی‌شده (SOURCE/FSTYPE/MAJ:MIN/TYPE مستقل معتبر):
  local src enc_all="yes" waiver_detail=""
  for src in "${_sources[@]}"; do
    case "${src}" in
      /dev/*)
        local crypt_hit cname devpath prc luks_hit mm2 typ2 fst2 _anc_text _anc_stat
        # v5.21-errata FIX E1 — دستگاه loop از allowlist حذف شد: backing file آن می‌تواند روی فایل‌سیستم شبکه‌ای باشد؛ هیچ مسیر بررسی backing برای loop وجود ندارد؛ تحت هیچ پرچمی (حتی YK_TMP_ALLOW_SWAP=1/YK_TMP_ALLOW_DISK=1) معتبر/WAIVED/PASS نیست ⇒ همیشه ۹۱.
        # الزام v5.21 FIX 01 — هویت دستگاه swap partition پیش از هر نتیجه‌ای (PASS یا WAIVED) مستقلاً و اجباراً اعتبارسنجی می‌شود؛ هیچ مسیری (ancestry بدون crypt، crypt با اثبات موفق، یا اثبات ناموفق با امکان waiver) بدون آن عبور نمی‌کند؛ هیچ فیلد خالی/نامعتبر به none/unknown تبدیل و مجوز waiver نمی‌گیرد:
        if ! _yk_exact_value_ok "${src}" '^/dev/[A-Za-z0-9._/-]+$'; then
          echo "temp-policy: FATAL — SOURCE swap device ${src} با الگوی ^/dev/ معتبر نیست؛ fail-closed"; return 91
        fi
        if ! _yk_raw_scalar '^[0-9]+:[0-9]+$' "$_YK_BIN_LSBLK" -n -o MAJ:MIN -- "${src}"; then echo "temp-policy: FATAL — MAJ:MIN swap device ${src} از lsblk خام نامعتبر بازگردانده شد (rc≠۰ / NUL / چندخطی / رکورد خالی / newline اضافی / بدون \n پایانی) — fail-closed؛ هیچ PASS/WAIVED با هویت ناقص ثبت نمی‌شود"; return 91; fi
        mm2=${YK_SCALAR}
        if ! _yk_exact_value_ok "${mm2}" '^[0-9]+:[0-9]+$'; then echo "temp-policy: FATAL — MAJ:MIN استخراج‌شده «${mm2:-empty}» خالی/نامعتبر است — fail-closed"; return 91; fi
        if ! _yk_raw_scalar '^[A-Za-z0-9._-]+$' "$_YK_BIN_LSBLK" -nd -o TYPE -- "${src}"; then echo "temp-policy: FATAL — TYPE swap device ${src} از lsblk خام نامعتبر بازگردانده شد (rc≠۰ / NUL / چندخطی / رکورد خالی / newline اضافی) — fail-closed"; return 91; fi
        typ2=${YK_SCALAR}
        if ! _yk_exact_value_ok "${typ2}" '^[A-Za-z0-9._-]+$'; then echo "temp-policy: FATAL — TYPE استخراج‌شده «${typ2:-empty}» خالی/نامعتبر است — fail-closed"; return 91; fi
        case "${typ2}" in
          disk|part|crypt|lvm|md) : ;;
          *) echo "temp-policy: FATAL — TYPE دستگاه ${src} («${typ2:-empty}») خارج از allowlist (disk|part|crypt|lvm|md)؛ fail-closed — waiver ثبت‌شدنی نیست"; return 91 ;;
        esac
        if ! _yk_raw_scalar '^[A-Za-z0-9._-]+$' "$_YK_BIN_LSBLK" -n -o FSTYPE -- "${src}"; then echo "temp-policy: FATAL — FSTYPE swap device ${src} از lsblk خام نامعتبر بازگردانده شد (rc≠۰ / NUL / چندخطی / رکورد خالی / newline اضافی)؛ هیچ PASS/WAIVED با هویت ناقص پذیرفته نیست — fail-closed"; return 91; fi
        fst2=${YK_SCALAR}
        if ! _yk_exact_value_ok "${fst2}" '^[A-Za-z0-9._-]+$'; then echo "temp-policy: FATAL — FSTYPE استخراج‌شده «${fst2:-empty}» خالی/نامعتبر است — fail-closed"; return 91; fi
        if ! _yk_ancestry_ok "$_YK_BIN_LSBLK" -s -n -o TYPE,FSTYPE,NAME -- "${src}"; then   # FIX E1-H — این اسکن همیشه پیش از crypt/waiver/PASS اجرا می‌شود (streaming؛ هیچ فایلی)
          if [ "${YK_ANC_REASON:-malformed}" = "loop" ]; then
            echo "temp-policy: FATAL — دستگاه loop در زنجیرهٔ ancestry swap device ${src} شناسایی شد (در هر سطح)؛ backing فایل آن قابل‌بررسی نیست؛ fail-closed — waiver ثبت‌شدنی نیست؛ حتی با YK_TMP_ALLOW_SWAP=1"; return 91
          fi
          echo "temp-policy: FATAL — ancestry swap device ${src} malformed/خالی/دارای NUL است (خط خالی/CR/فیلد نامنظم)؛ fail-closed — waiver ثبت‌شدنی نیست"; return 91
        fi
        _anc_text=$(_yk_hex_decode "${YK_ANC_HEX}") || { echo "temp-policy: FATAL — decode ancestry swap device ${src} شکست؛ fail-closed"; return 91; }
        _anc_stat=$(set -o pipefail; printf '%s' "${_anc_text}" | LC_ALL=C "$_YK_BIN_AWK" '
          $1=="crypt" { c++; if (name == "") name = $3 }
          $2 ~ /^crypto_LUKS/ { l++ }
          END { printf "%d %d %s", c+0, l+0, (name == "" ? "-" : name) }') || { echo "temp-policy: FATAL — پردازش ancestry swap device ${src} شکست؛ fail-closed"; return 91; }
        read -r crypt_hit luks_hit cname <<< "${_anc_stat}" || { echo "temp-policy: FATAL — پردازش آمار ancestry شکست؛ fail-closed"; return 91; }
        case "${crypt_hit}" in *[!0-9]*|'') echo "temp-policy: FATAL — آمار ancestry «${_anc_stat}» نامعتبر (crypt_hit)؛ fail-closed"; return 91 ;; esac
        case "${luks_hit}" in *[!0-9]*|'') echo "temp-policy: FATAL — آمار ancestry «${_anc_stat}» نامعتبر (luks_hit)؛ fail-closed"; return 91 ;; esac
        if [ "${cname}" = "-" ]; then cname=""; fi
        if [ "${crypt_hit}" -lt 1 ]; then
          waiver_detail="${waiver_detail} kind=partition src=${src} source=${src} fstype=${fst2} devtype=${typ2} maj:min=${mm2} reason=no-crypt-in-ancestry;"
          echo "temp-policy: swap ${src}: هیچ crypt در زنجیرهٔ block خودش ("$_YK_BIN_LSBLK" -s) نیست — اثبات رمزنگاری ممکن نیست؛ فقط waiver صریح مالک ممکن است"; enc_all="no"
        else
          if [ -z "${cname}" ]; then echo "temp-policy: FATAL — crypt در ancestry swap device ${src} دیده شد ولی نام Mapper قابل‌اشتقاق نیست؛ fail-closed"; return 91; fi
          case "${cname}" in dm-*) devpath="/dev/${cname}" ;; *) devpath="/dev/mapper/${cname}" ;; esac
          prc=0; dm_crypt_coverage_proof "${devpath}" || prc=$?
          if [ "${prc}" = "0" ]; then
            echo "temp-policy: swap ${src} روی زنجیرهٔ block-layer رمزنگاری‌شده اثبات شد (source=${src}؛ fstype=${fst2}؛ devtype=${typ2}؛ maj:min=${mm2}؛ تمام Segmentهای ${devpath} crypt و پیوسته؛ ${luks_hit} لایهٔ crypto_LUKS) — ثبت در H1"
          elif [ "${prc}" = "1" ]; then
            waiver_detail="${waiver_detail} kind=partition src=${src} source=${src} fstype=${fst2} devtype=${typ2} maj:min=${mm2} mapper=${devpath} reason=crypt-proof-failed-not-all-crypt-or-not-contiguous;"
            echo "temp-policy: FATAL — swap ${src}: پوشش dm-crypt کامل نیست (Segment غیرcrypt یا gap/overlap)؛ ترکیب crypt+linear یا crypt+integrity رمزنگاری اثبات‌شده نیست — فقط waiver صریح مالک ممکن است"; enc_all="no"
          else
            echo "temp-policy: FATAL — اثبات پوشش swap device ${src} ممکن نشد (RC=${prc}) — fail-closed؛ حتی YK_TMP_ALLOW_SWAP=1 آن را مجاز نمی‌کند"; return 91
          fi
        fi ;;
      /*)
        local srcinfo ssrc sfst _anc_text2 _anc_stat2 crypt_hit2 _luks_hit2 cn2 dp2 prc2
        if ! _yk_raw_scalar '^[^[:space:]]+[[:space:]]+[^[:space:]]+$' "$_YK_BIN_FINDMNT" -n -o SOURCE,FSTYPE -T "${src}"; then echo "temp-policy: FATAL — findmnt برای swap file ${src} خروجی خام نامعتبر تولید کرد (rc≠۰ / NUL / چندخطی / رکورد خالی / newline اضافی / ستون اضافه)؛ باید دقیقاً یک رکورد دو‌فیدی (SOURCE FSTYPE) با newline پایانی باشد — fail-closed؛ حتی با YK_TMP_ALLOW_SWAP=1"; return 91; fi
        srcinfo=${YK_SCALAR}
        read -r ssrc sfst <<< "${srcinfo}" || { echo "temp-policy: FATAL — تجزیهٔ findmnt backing swap file شکست؛ fail-closed"; return 91; }
        # الزام v5.20 FIX 01: SOURCE باید محلی-block (^/dev/...) باشد؛ هر چیز دیگر (NFS/CIFS/overlay/tmpfs/none/unknown) هرگز waiver/PASS نمی‌گیرد و مستقیماً ۹۱ است:
        if [ -z "${ssrc}" ] || [ "${ssrc}" = "-" ] || ! _yk_exact_value_ok "${ssrc}" '^/dev/[A-Za-z0-9._/-]+$'; then
          echo "temp-policy: FATAL — SOURCE swap file ${src} («${ssrc:-empty}») محلی-block نیست (network/overlay/tmpfs/none/unknown/malformed) — تحت هیچ پرچمی (حتی YK_TMP_ALLOW_SWAP=1) قابل‌عبور نیست؛ fail-closed"; return 91
        fi
        if [ -z "${sfst}" ] || [ "${sfst}" = "-" ] || ! _yk_exact_value_ok "${sfst}" '^[A-Za-z0-9._-]+$'; then
          echo "temp-policy: FATAL — FSTYPE backing swap file ${src} نامعتبر/نامشخص («${sfst:-empty}») — fail-closed؛ waiver ثبت‌شدنی نیست"; return 91
        fi
        local bmm btyp
        if ! _yk_raw_scalar '^[0-9]+:[0-9]+$' "$_YK_BIN_LSBLK" -n -o MAJ:MIN -- "${ssrc}"; then echo "temp-policy: FATAL — MAJ:MIN backing ${ssrc} استخراج/اعتبارسنجی نشد (rc≠۰ / NUL / چندخطی / رکورد خالی / newline اضافی) — fail-closed"; return 91; fi
        bmm=${YK_SCALAR}
        if _yk_raw_scalar '^[A-Za-z0-9._-]+$' "$_YK_BIN_LSBLK" -nd -o TYPE -- "${ssrc}"; then btyp=${YK_SCALAR}; else btyp=""; fi
        case "${btyp}" in disk|part|crypt|lvm|md) : ;; *) echo "temp-policy: FATAL — TYPE backing ${ssrc} («${btyp:-empty}») قابل‌پذیرش نیست؛ waiver فقط برای backing محلی block-backed شناخته‌شده مجاز است — fail-closed"; return 91 ;; esac
        if ! _yk_ancestry_ok "$_YK_BIN_LSBLK" -s -n -o TYPE,FSTYPE,NAME -- "${ssrc}"; then
          if [ "${YK_ANC_REASON:-malformed}" = "loop" ]; then
            echo "temp-policy: FATAL — دستگاه loop در زنجیرهٔ ancestry backing ${ssrc} (swap file ${src}) شناسایی شد (در هر سطح)؛ backing فایل آن قابل‌بررسی نیست؛ fail-closed — waiver ثبت‌شدنی نیست؛ حتی با YK_TMP_ALLOW_SWAP=1"; return 91
          fi
          echo "temp-policy: FATAL — ancestry backing ${ssrc} (swap file ${src}) malformed/خالی/دارای NUL است (خط خالی/CR/فیلد نامنظم)؛ fail-closed — waiver ثبت‌شدنی نیست"; return 91
        fi
        _anc_text2=$(_yk_hex_decode "${YK_ANC_HEX}") || { echo "temp-policy: FATAL — decode ancestry backing ${ssrc} شکست؛ fail-closed"; return 91; }
        _anc_stat2=$(set -o pipefail; printf '%s' "${_anc_text2}" | LC_ALL=C "$_YK_BIN_AWK" '
          $1=="crypt" { c++; if (name == "") name = $3 }
          $2 ~ /^crypto_LUKS/ { l++ }
          END { printf "%d %d %s", c+0, l+0, (name == "" ? "-" : name) }') || { echo "temp-policy: FATAL — پردازش ancestry backing ${ssrc} شکست؛ fail-closed"; return 91; }
        read -r crypt_hit2 _luks_hit2 cn2 <<< "${_anc_stat2}" || { echo "temp-policy: FATAL — پردازش آمار ancestry backing شکست؛ fail-closed"; return 91; }
        case "${crypt_hit2}" in
          *[!0-9]*|'') echo "temp-policy: FATAL — آمار ancestry «${_anc_stat2}» نامعتبر؛ fail-closed"; return 91 ;;
        esac
        if [ "${cn2}" = "-" ]; then cn2=""; fi
        if [ "${crypt_hit2}" -ge 1 ]; then
          if [ -z "${cn2}" ]; then echo "temp-policy: FATAL — crypt در ancestry backing ${ssrc} دیده شد ولی نام Mapper قابل‌اشتقاق نیست؛ fail-closed"; return 91; fi
          case "${cn2}" in dm-*) dp2="/dev/${cn2}" ;; *) dp2="/dev/mapper/${cn2}" ;; esac
          prc2=0; dm_crypt_coverage_proof "${dp2}" || prc2=$?
          if [ "${prc2}" = "0" ]; then
            echo "temp-policy: swap file ${src} روی filesystem رمزنگاری‌شدهٔ block-layer (backing=${ssrc}؛ fstype=${sfst}؛ تمام Segmentهای ${dp2} crypt و پیوسته) — ثبت در H1"
          elif [ "${prc2}" = "1" ]; then
            waiver_detail="${waiver_detail} kind=file src=${src} source=${ssrc} fstype=${sfst} maj:min=${bmm} mapper=${dp2} backing_type=${btyp} reason=crypt-proof-failed-not-all-crypt-or-not-contiguous;"
            echo "temp-policy: FATAL — swap file ${src} روی backing «${ssrc}»: پوشش dm-crypt کامل نیست؛ ترکیب crypt+linear یا crypt+integrity رمزنگاری اثبات‌شده نیست — فقط waiver صریح مالک ممکن است"; enc_all="no"
          else
            echo "temp-policy: FATAL — اثبات پوشش backing ${ssrc} ممکن نشد (RC=${prc2}) — fail-closed؛ حتی YK_TMP_ALLOW_SWAP=1 آن را مجاز نمی‌کند"; return 91
          fi
        else
          waiver_detail="${waiver_detail} kind=file src=${src} source=${ssrc} fstype=${sfst} maj:min=${bmm} backing_type=${btyp} reason=no-crypt-in-backing-ancestry;"
          echo "temp-policy: FATAL — swap file ${src} روی backing «${ssrc}» (fstype=${sfst}) بدون crypt در زنجیرهٔ block — fscrypt/نام mount/substring کافی نیست؛ فقط waiver صریح مالک ممکن است"; enc_all="no"
        fi ;;
      *)
        echo "temp-policy: FATAL — منبع swap ناشناس/parse-error: ${src} — fail-closed (تحت هیچ پرچمی قابل‌عبور نیست)"; return 91 ;;
    esac

  done
  # ۵) سازگاری snapshot پس از اثبات همهٔ recordها — بازخوانی کامل؛ هر تغییر قابل‌تشخیص ⇒ ۹۱؛ هیچ ادعای atomicity در برابر تغییرات هم‌زمان kernel مطرح نمی‌شود (محدودیت مستند):
  local _hex1
  _hex1=$(_yk_stream_hex "$_YK_BIN_CAT" -- "${swaps}") || { echo "temp-policy: FATAL — بازخوانی «${swaps}» برای بررسی سازگاری snapshot شکست؛ fail-closed"; return 91; }
  if [ "${_hex1}" != "${swap_hex}" ]; then
    echo "temp-policy: FATAL — «${swaps}» بین اعتبارسنجی اولیه و پایان اثبات همهٔ رکوردها تغییر کرد؛ snapshot ناسازگار؛ نتیجه نامعتبر؛ fail-closed (حتی YK_TMP_ALLOW_SWAP=1)"; return 91
  fi
    if [ "${enc_all}" = "yes" ]; then
    YK_SWAP_STATE=encrypted
    return 0
  fi
  # الزام v5.21 FIX 01: waiver فقط وقتی به این‌جا می‌رسیم که همهٔ recordها محلی block-backed و با هویت کاملاً اعتبارسنجی‌شده بودند (هر حالت دیگر ۹۱ داده شد)؛
  # نتیجهٔ waiver «WAIVED_UNENCRYPTED_SWAP» است — هرگز PASS_ENCRYPTED نیست؛ H1 باید waiver را صریح و با SOURCE/FSTYPE/MAJ:MIN/علت ثبت کند:
  if [ "${YK_TMP_ALLOW_SWAP:-0}" = "1" ]; then
    YK_SWAP_STATE=waived
    echo "temp-policy: WAIVED_UNENCRYPTED_SWAP — swap روشن است و رمزنگاری آن اثبات نشد؛ مالک صریحاً ریسک را پذیرفت (YK_TMP_ALLOW_SWAP=1)؛ وضعیت ثبت در H1: WAIVED_UNENCRYPTED_SWAP (نه اثبات رمزنگاری)؛ گزارش H1 باید دقیقاً همین وضعیت را صریح اعلام کند؛ ثبت الزامی:${waiver_detail}"; return 0
  fi
  echo "temp-policy: FATAL — swap روشن و رمزنگاری دقیق دستگاه/فایل آن اثبات نشد؛ اگر مالک آگاهانه ریسک را می‌پذیرد YK_TMP_ALLOW_SWAP=1 را صریحاً ست کند؛ وگرنه Gate متوقف می‌ماند — v5.16 FIX 01 (ارثی)"; return 90
}
dm_crypt_coverage_proof() {  # $1 = مسیر Mapper — return 0 PASS | return 1 FAIL | return 91 UNKNOWN/malformed — v5.21-errata FIX P9-A (streaming)؛ dmsetup rc بررسی می‌شود؛ هیچ فایلی ساخته نمی‌شود
  local devpath="$1"
  if [ -z "$_YK_BIN_DMSETUP" ]; then
    echo "dm-crypt-proof: UNKNOWN — dmsetup موجود نیست؛ اثبات پوشش Segmentها ممکن نیست (صرف crypto_LUKS/crypt در ancestry کافی نیست)؛ fail-closed"; return 91
  fi
  local _h
  _h=$(_yk_stream_hex "$_YK_BIN_DMSETUP" table "${devpath}") || { echo "dm-crypt-proof: UNKNOWN — "$_YK_BIN_DMSETUP" table «${devpath}» شکست (rc≠۰) یا خروجی خالی؛ fail-closed"; return 91; }
  _yk_hex_precheck "$_h" 1 || { echo "dm-crypt-proof: UNKNOWN — جدول dmsetup «${devpath}» شامل بایت NUL/CR یا ساختارشکسته یا newline پایانی ندارد؛ fail-closed"; return 91; }
  # توجه ساختاری: decode مستقیماً به awk لوله می‌شود (بدون capture در متغیر) تا ساختار newlineها دقیقاً حفظ شود؛ capture، newline پایانی را می‌جود و خط خالی را نامرئی می‌کند
  local n_badline
  n_badline=$(set -o pipefail; _yk_hex_decode "$_h" | LC_ALL=C "$_YK_BIN_AWK" '(NF<4 || $1 !~ /^[0-9]+$/ || $2 !~ /^[0-9]+$/){c++} END{print c+0}') || { echo "dm-crypt-proof: UNKNOWN — decode/پردازش جدول «${devpath}» شکست؛ fail-closed"; return 91; }
  if [ "${n_badline}" != "0" ]; then
    echo "dm-crypt-proof: UNKNOWN — جدول dmsetup «${devpath}» شامل ${n_badline} سطر ناقص/خالی/غیرعددی (NF<4 یا start/length غیرعددی یا خط خالی)؛ fail-closed"; return 91
  fi
  local n_zero
  n_zero=$(set -o pipefail; _yk_hex_decode "$_h" | LC_ALL=C "$_YK_BIN_AWK" 'NF>=4 && ($2+0)<=0 {c++} END{print c+0}') || { echo "dm-crypt-proof: UNKNOWN — decode/پردازش جدول «${devpath}» شکست؛ fail-closed"; return 91; }
  if [ "${n_zero}" != "0" ]; then
    echo "dm-crypt-proof: FAIL — جدول «${devpath}» شامل ${n_zero} Segment با length≤۰ است؛ fail-closed"; return 1
  fi
  local n_total
  n_total=$(set -o pipefail; _yk_hex_decode "$_h" | LC_ALL=C "$_YK_BIN_AWK" 'NF>=4{c++} END{print c+0}') || { echo "dm-crypt-proof: UNKNOWN — decode/پردازش جدول «${devpath}» شکست؛ fail-closed"; return 91; }
  if [ "${n_total}" -lt 1 ]; then
    echo "dm-crypt-proof: UNKNOWN — جدول dmsetup «${devpath}» خالی یا بدون Segment قابل‌استفاده است؛ fail-closed"; return 91
  fi
  # v5.21-errata FIX B1 — سقف سخت اعداد صحیح (HIGH-01): AWK اعداد را double IEEE-754 می‌بیند؛ هر start/length باید (الف) دقیقاً ^[0-9]{1,16}$ باشد (عدد ۱۷ رقمی+ = overflow/خارج از محدوده ⇒ ۹۱)، (ب) ≤ ۲^۵۲ = 4503599627370496 باشد؛ بیش‌تر ⇒ ۹۱ (UNKNOWN)؛ با این سقف، هر مجموع s+l ≤ ۲^۵۳ و تمام مقایسه‌های sort -n/awk/bash نسبت به integer-exact هستند؛ هیچ gap یا overlap هرگز PASS نمی‌شود (گزینهٔ B صریح در دستور مالک):
  local n_bigint n_huge
  n_bigint=$(set -o pipefail; _yk_hex_decode "$_h" | LC_ALL=C "$_YK_BIN_AWK" 'NF>=4 && (($1 !~ /^[0-9]{1,16}$/) || ($2 !~ /^[0-9]{1,16}$/)) { c++ } END { print c+0 }') || { echo "dm-crypt-proof: UNKNOWN — decode/پردازش جدول «${devpath}» شکست — fail-closed"; return 91; }
  if [ "${n_bigint}" != "0" ]; then
    echo "dm-crypt-proof: UNKNOWN — جدول «${devpath}» شامل start/length با بیش از ۱۶ رقم (overflow) یا فرمت غیرعددی است — fail-closed (هیچ gap/overlap PASS نمی‌شود)"; return 91
  fi
  n_huge=$(set -o pipefail; _yk_hex_decode "$_h" | LC_ALL=C "$_YK_BIN_AWK" 'NF>=4 { if ($1 > 4503599627370496 || $2 > 4503599627370496) c++ } END { print c+0 }') || { echo "dm-crypt-proof: UNKNOWN — decode/پردازش جدول «${devpath}» شکست — fail-closed"; return 91; }
  if [ "${n_huge}" != "0" ]; then
    echo "dm-crypt-proof: UNKNOWN — جدول «${devpath}» شامل start/length بزرگ‌تر از ۲^۵۲ (4503599627370496) است؛ خارج از محدودهٔ محاسبهٔ دقیق AWK — fail-closed (هیچ gap/overlap PASS نمی‌شود)"; return 91
  fi
  local cov
  cov=$(set -o pipefail; _yk_hex_decode "$_h" | LC_ALL=C "$_YK_BIN_AWK" 'NF>=4{printf "%s %s\n", $1, $2}' | LC_ALL=C "$_YK_BIN_SORT" -n -k1,1 | LC_ALL=C "$_YK_BIN_AWK" '
    NR==1 { if ($1+0 != 0) { print "BAD"; exit } prev=$1+0+$2+0; next }
    { s=$1+0; l=$2+0
      if (s <  prev) { print "BAD"; exit }   # overlap/duplicate
      if (s >  prev) { print "BAD"; exit }   # gap — محدودهٔ منطقی غیرپوشش‌داده‌شده
      prev=s+l }
    END { print "OK" }') || cov=ERROR
  if [ "${cov}" = "ERROR" ]; then
    echo "dm-crypt-proof: UNKNOWN — اجرای awk/sort روی جدول «${devpath}» شکست (ابزار شکست‌خورده / خروجی ناقص) — هیچ نتیجهٔ پوششی صادر نمی‌شود؛ fail-closed"; return 91
  fi
  if [ "${cov}" != "OK" ]; then
    echo "dm-crypt-proof: FAIL — جدول «${devpath}» دارای gap/overlap/شروع≠۰/Segment تکراری است (پوشش [۰..end) کامل نیست)؛ fail-closed"; return 1
  fi
  local n_crypt n_integrity n_other
  n_crypt=$(set -o pipefail; _yk_hex_decode "$_h" | LC_ALL=C "$_YK_BIN_AWK" 'NF>=4 && $3=="crypt"{c++} END{print c+0}') || { echo "dm-crypt-proof: UNKNOWN — decode/پردازش جدول «${devpath}» شکست؛ fail-closed"; return 91; }
  n_integrity=$(set -o pipefail; _yk_hex_decode "$_h" | LC_ALL=C "$_YK_BIN_AWK" 'NF>=4 && $3=="integrity"{c++} END{print c+0}') || { echo "dm-crypt-proof: UNKNOWN — decode/پردازش جدول «${devpath}» شکست؛ fail-closed"; return 91; }
  n_other=$(( n_total - n_crypt - n_integrity ))
  if [ "${n_integrity}" != "0" ] || [ "${n_other}" != "0" ]; then
    echo "dm-crypt-proof: FAIL — «${devpath}»: total=${n_total} crypt=${n_crypt} integrity=${n_integrity} سایر=${n_other} — هر محدودهٔ منطقی باید مستقل crypt باشد؛ integrity در Segment جدا مجوز رمزنگاری نیست؛ fail-closed"; return 1
  fi
  # --- DM-CRYPT POLICY (b) — Candidate (12) remediation, pass 2 (مالک، بخش §6 دستور ۲۰۲۶-۱۲-۲۲): allowlist صریح cipher/mode؛ هیچ silent expansion/exception نیست؛
  #     فقط aes-xts-plain64 مجوز دارد؛ هر چیز دیگر (از جمله aes-xts-plain) ⇒ UNKNOWN (۹۱) — نه FAIL و نه PASS؛
  #     دلیل رد aes-xts-plain: IV-generator از نوع «plain» محدودیت ۳۲-بیتی روی sector-number دارد؛ بدون اثباتِ صریحِ کرانِ حجم، تکرار IV روی حجم‌های بزرگ غیرقابل‌قبول است؛ هیچ exception میراثی وجود ندارد؛
  #     claim قبلی (فقط target=crypt + continuity) دیگر برای مسائل cipher/mode چیزی نمی‌گوید؛ همین صراحت بخشی از claim است؛ طول کلید یا همهٔ پارامترهای کرنل ادعا نمی‌شود.
  local n_badcipher
  n_badcipher=$(set -o pipefail; _yk_hex_decode "$_h" | LC_ALL=C "$_YK_BIN_AWK" 'NF>=4 && $3=="crypt" && ($4 !~ /^aes-xts-plain64$/) { c++ } END { print c+0 }') || { echo "dm-crypt-proof: UNKNOWN — decode/پردازش جدول «${devpath}» شکست — fail-closed"; return 91; }
  if [ "${n_badcipher}" != "0" ]; then
    echo "dm-crypt-proof: UNKNOWN — «${devpath}» شامل ${n_badcipher} Segment با cipher/mode خارج از allowlist مصوب (aes-xts-plain64) است — policy (b) — UNKNOWN/fail-closed (هیچ ادعای رمزنگاری بدون صراحت cipher/mode صادر نمی‌شود)"; return 91
  fi
  echo "dm-crypt-proof: «${devpath}» — تمام ${n_crypt} Segment هدف crypt با cipher/mode مجاز (aes-xts-plain64) و پوشش پیوسته از صفر تا پایان دستگاه اثبات شد"; return 0
}

# اثبات backing واقعی /tmp — streaming و صفر-فایل؛ یک‌بار در هر اجرای منطقه (زمان source)؛ نتیجه با export در همهٔ زیرشل‌ها (از جمله command substitutionها) دیده می‌شود:
#   tmpfs|ramfs = قرارداد scratch تعریف‌شده (mem-backed؛ بدون ancestry) — مستقل آزمایش می‌شود؛
#   ext2|ext3|ext4|xfs|btrfs|zfs|f2fs = بلاک‌محلی شناخته‌شده؛ SOURCE باید ^/dev/ باشد؛ TYPE ∈ disk|part|crypt|lvm|md؛ MAJ:MIN سازگار؛ ancestry بدون Loop در هیچ سطح؛
#   هر چیز دیگر (شبکه/overlay/ناشناخته/غیرقابل‌اثبات/Loop/mismatch/CR/LF/NUL) ⇒ ۹۱؛ هیچ ALLOW_DISK یا waiver این کنترل را دور نمی‌زند. ZERO FILE قبل از تکمیل اثبات.
_yk_scratch_prove() {  # $1 = مسیر swaps (اختیاری؛ پیش‌فرض /proc/swaps) — v5.21-errata FIX P9-A/C — ترتیب اجباری: (۱)findmnt/tmp هویت بایت‌محور (۲)tmpfs/ramfs یا اثبات کامل disk/ancestry (۳)اثبات /proc/swaps بدون هیچ فایل (۴)فقط پس از هر دو ⇒ YK_SCRATCH_PROVEN=1؛ هر شکست ⇒ بدون هیچ success cache؛ env هرگز معتبر نیست
  [ "${YK_SCRATCH_PROVEN:-0}" = "1" ] && return 0
  local _h _src _fst _mm _btype _bmaj _btype0 _bmaj0 _s0
  # ۱) خروجی خام findmnt — هگز جریان؛ بدون نوشتن فایل
  _h=$(_yk_stream_hex "$_YK_BIN_FINDMNT" -n -o SOURCE,FSTYPE,MAJ:MIN -T /tmp) || return 91
  _yk_hex_precheck "$_h" 0 || return 91
  local _s0; _s0=$(_yk_hex_decode "$_h") || return 91
  _s0=$(_yk_strip_trailing_spaces "$_s0") || return 91   # پد پایانی smartcols (util-linux 2.41.5: findmnt -o SOURCE,FSTYPE,MAJ:MIN با یک 0x20 پایانی چاپ می‌کند) — پد محتوا نیست
  if ! (set -o pipefail; printf '%s\n' "$_s0" | LC_ALL=C "$_YK_BIN_GREP" -qxE '^[A-Za-z0-9._/:-]+[[:space:]]+[A-Za-z0-9._-]+[[:space:]]+[0-9]+:[0-9]+$'); then return 91; fi
  local _s; _s="$_s0"   # فقط پس از اثبات بایت‌محور؛ بدون NUL/CR/کنترلی و یک خط و بدون پد پایانی ⇒ command substitution ایمن
  read -r _src _fst _mm <<< "$_s" || return 91
  _yk_exact_value_ok "${_src}" '^[A-Za-z0-9._/:-]+$' || return 91
  _yk_exact_value_ok "${_fst}" '^[A-Za-z0-9._-]+$' || return 91
  _yk_exact_value_ok "${_mm}"  '^[0-9]+:[0-9]+$'  || return 91
  case "${_fst}" in
    tmpfs|ramfs)
      : ;;
    ext2|ext3|ext4|xfs|btrfs|zfs|f2fs)
      case "${_src}" in /dev/*) : ;; *) return 91 ;; esac
      # ۲) TYPE دستگاه — streaming
      _h=$(_yk_stream_hex "$_YK_BIN_LSBLK" -nd -o TYPE -- "${_src}") || return 91
      _yk_hex_precheck "$_h" 0 || return 91
      _btype0=$(_yk_hex_decode "$_h") || return 91
      _btype0=$(_yk_strip_trailing_spaces "$_btype0") || return 91
      (set -o pipefail; printf '%s\n' "$_btype0" | LC_ALL=C "$_YK_BIN_GREP" -qxE '^[A-Za-z0-9._-]+$') || return 91
      _btype="$_btype0"
      case "${_btype}" in disk|part|crypt|lvm|md) : ;; *) return 91 ;; esac
      # ۳) MAJ:MIN سازگاری — streaming
      _h=$(_yk_stream_hex "$_YK_BIN_LSBLK" -n -o MAJ:MIN -- "${_src}") || return 91
      _yk_hex_precheck "$_h" 0 || return 91
      _bmaj0=$(_yk_hex_decode "$_h") || return 91
      _bmaj0=$(_yk_strip_trailing_spaces "$_bmaj0") || return 91
      (set -o pipefail; printf '%s\n' "$_bmaj0" | LC_ALL=C "$_YK_BIN_GREP" -qxE '^[0-9]+:[0-9]+$') || return 91
      _bmaj="$_bmaj0"
      [ "${_bmaj}" = "${_mm}" ] || return 91
      # ۴) ancestry کامل — streaming (صفر فایل روی backing اثبات‌نشده)؛ Loop در هر سطح ⇒ ۹۱
      _h=$(_yk_stream_hex "$_YK_BIN_LSBLK" -s -n -o TYPE,FSTYPE,NAME -- "${_src}") || return 91
      _yk_hex_precheck "$_h" 1 || return 91
      if ! (set -o pipefail; _yk_hex_decode "$_h" | LC_ALL=C "$_YK_BIN_AWK" '
        NF==0 { bad=1; next }
        index($0,"\r") { bad=1; next }
        NF<2 || NF>3 { bad=1; next }
        $1=="loop" { loop_hit=1; next }
        $1 !~ /^[A-Za-z0-9._-]+$/ { bad=1; next }
        NF==3 { if ($2 !~ /^([A-Za-z0-9._-]+|-)$/ || $3 !~ /^[A-Za-z0-9._\/-]+$/) bad=1; next }
        NF==2 { if ($2 !~ /^[A-Za-z0-9._\/-]+$/) bad=1; next }
        END { if (loop_hit) exit 91; if (NR==0 || bad) exit 1; exit 0 }'); then
        return 91
      fi
      : ;;
    *)
      return 91 ;;
  esac
  # v5.21-errata FIX P9-A — اثبات مستقل /proc/swaps (یا $1) پس از هویت backing و پیش از هر success cache؛
  #   فایل موقت ساخته نمی‌شود؛ env معتبر نیست؛ swap روشن اثبات‌نشده (بدون waiver صریح) ⇒ ۹۰؛ هر ابهام ⇒ ۹۱؛ هر دو شکست‌خورده‌اند ⇒ هیچ success cache export نمی‌شود:
  _yk_swap_proof "${1:-}"; local _sw=$?
  if [ "${_sw}" != "0" ]; then return "${_sw}"; fi
  export YK_SWAP_STATE           # off | encrypted | waived — فقط در همین شل و پس از اثبات واقعی ثبت می‌شود
  export YK_SCRATCH_PROVEN=1     # فقط پس از اثبات هم backing scratch و هم swap
  return 0
}
_yk_tmpfile() {  # مسیر فایل موقت جدید یا rc=۹۱ — کش اثبات (export‌شده) در همهٔ زیرشل‌ها معتبر است؛ در نبود کش، اثبات فوراً در همین شل اجرا می‌شود؛ سپس placement سطح پایین
  [ "${YK_SCRATCH_PROVEN:-0}" = "1" ] || { _yk_scratch_prove || return 91; }
  _yk_tmpfile_raw
}
# v5.21-errata FIX P6-H — اثبات backing /tmp یک‌بار و زمان source در شل جاری (پیش از هر جریان اصلی و هر slice)؛ شکست ⇒ توقف کامل (۹۱) پیش از هر پردازش؛ موفقیت ⇒ export برای همهٔ command substitutionها:
_yk_scratch_prove || exit 91

_yk_raw_has_nul() {  # $1 = فایل — rc=۰ اگر شامل بایت NUL باشد (محتوا هیچ‌گاه وارد متغیر بَش نمی‌شود)
  if (set -o pipefail; LC_ALL=C "$_YK_BIN_TR" -d '\000' < "$1" | "$_YK_BIN_CMP" -s - "$1"); then return 1; else return 0; fi
}

_yk_last_byte_hex() {  # $1 = فایل — چاپ هگز ۲کاراکتری آخرین بایت؛ rc=۰ ⇔ wc/od موفق و فایل ≥۱ بایت؛ هر شکست/نبود ابزار ⇒ rc=۱ (هرگز خالی معادل بایت معتبر نیست)
  local _f="$1" _sz _h
  _sz=$("$_YK_BIN_WC" -c < "${_f}" 2>/dev/null) || return 1
  case "${_sz}" in ''|*[!0-9]*) return 1 ;; esac
  [ "${_sz}" -ge 1 ] || return 1
  _h=$(LC_ALL=C "$_YK_BIN_OD" -An -tx1 -j $((${_sz} - 1)) -- "${_f}" 2>/dev/null) || return 1
  _h=$(set -o pipefail; printf '%s' "${_h}" | LC_ALL=C "$_YK_BIN_TR" -d '[:space:]') || return 1
  [ -n "${_h}" ] || return 1
  printf '%s' "${_h}"
}
# v5.21-errata FIX P4-H — canonicalization مسیر TMP فقط با realpath -z و فایل موقت بایت‌محور (هرگز command substitution روی خروجی خام):
#   ورودی: مطلق + بدون CR/LF؛ خروجی: دقیقاً یک NUL پایانی (delimiter منعقد) و هیچ NUL دیگری؛ بدون CR/LF؛ مطلق؛
#   دقیقاً یک NUL پایانی مجاز؛ هر NUL اضافه/حذف delimiter/CR/LF/بایت اضافی ⇒ rc=۹۱ (YK_PATH_REASON).
_yk_realpath_exact() {  # $1 = ورودی مسیر (مطلق) — ۰ ⇔ YK_REALPATH بایت‌دقیق اثبات شد؛ rc=۹۱ در هر ابهام
  local _in="$1" _f _rc _sz _n _last _c1
  YK_PATH_REASON=""
  case "${_in}" in
    '') YK_PATH_REASON="input-empty"; return 91 ;;
    *$'\n'*|*$'\r'*) YK_PATH_REASON="input-cr-lf"; return 91 ;;
    /*) : ;;
    *) YK_PATH_REASON="input-relative"; return 91 ;;
  esac
  _f=$(_yk_tmpfile) || { YK_PATH_REASON="tmpfile"; return 91; }
  "$_YK_SYS_REALPATH" -z -- "${_in}" > "${_f}" 2>/dev/null; _rc=$?
  if [ "${_rc}" != "0" ]; then "$_YK_BIN_RM" -f -- "${_f}"; YK_PATH_REASON="realpath-rc"; return 91; fi
  _sz=$("$_YK_BIN_WC" -c < "${_f}" 2>/dev/null) || { "$_YK_BIN_RM" -f -- "${_f}"; YK_PATH_REASON="realpath-wc"; return 91; }
  case "${_sz}" in ''|*[!0-9]*) "$_YK_BIN_RM" -f -- "${_f}"; YK_PATH_REASON="realpath-wc"; return 91 ;; esac
  if [ "${_sz}" -lt 2 ]; then "$_YK_BIN_RM" -f -- "${_f}"; YK_PATH_REASON="realpath-short"; return 91; fi
  _n=$(set -o pipefail; LC_ALL=C "$_YK_BIN_TR" -d -c '\000' < "${_f}" 2>/dev/null | "$_YK_BIN_WC" -c) || { "$_YK_BIN_RM" -f -- "${_f}"; YK_PATH_REASON="realpath-nul-count"; return 91; }
  if [ "${_n}" != "1" ]; then "$_YK_BIN_RM" -f -- "${_f}"; YK_PATH_REASON="realpath-nul-count"; return 91; fi
  _last=$(_yk_last_byte_hex "${_f}") || { "$_YK_BIN_RM" -f -- "${_f}"; YK_PATH_REASON="realpath-byte"; return 91; }
  if [ "${_last}" != "00" ]; then "$_YK_BIN_RM" -f -- "${_f}"; YK_PATH_REASON="realpath-delim"; return 91; fi
  "$_YK_BIN_TRUNCATE" -s -1 "${_f}" || { "$_YK_BIN_RM" -f -- "${_f}"; YK_PATH_REASON="realpath-truncate"; return 91; }
  if ! (set -o pipefail; LC_ALL=C "$_YK_BIN_TR" -d '\r\n' < "${_f}" | "$_YK_BIN_CMP" -s - "${_f}"); then "$_YK_BIN_RM" -f -- "${_f}"; YK_PATH_REASON="realpath-cr-lf"; return 91; fi
  if _yk_raw_has_nul "${_f}"; then "$_YK_BIN_RM" -f -- "${_f}"; YK_PATH_REASON="realpath-nul-extra"; return 91; fi
  if [ ! -s "${_f}" ]; then "$_YK_BIN_RM" -f -- "${_f}"; YK_PATH_REASON="realpath-empty"; return 91; fi
  _c1=$("$_YK_BIN_HEAD" -c1 "${_f}") || { "$_YK_BIN_RM" -f -- "${_f}"; YK_PATH_REASON="realpath-head"; return 91; }
  if [ "${_c1}" != "/" ]; then "$_YK_BIN_RM" -f -- "${_f}"; YK_PATH_REASON="realpath-relative"; return 91; fi
  YK_REALPATH=$("$_YK_BIN_CAT" "${_f}"); _rc=$?
  "$_YK_BIN_RM" -f -- "${_f}"
  if [ "${_rc}" != "0" ]; then YK_PATH_REASON="realpath-read"; YK_REALPATH=""; return 91; fi
  case "${YK_REALPATH}" in *$'\n'*|*$'\r'*) YK_PATH_REASON="realpath-cr-lf"; YK_REALPATH=""; return 91 ;; esac
  return 0
}

swap_policy_check() {   # $1 = مسیر swaps (اختیاری؛ پیش‌فرض /proc/swaps) — v5.21-errata P9: wrapper روی موتور streaming «_yk_swap_proof»؛ قرارداد v5.21 حفظ شد: return 0 = ok ؛ return 90/91 = fail-closed (Gate متوقف)
  _yk_swap_proof "${1:-}"
}
fscrypt_proof() {  # $1 = target dir ؛ $2 = fstype — return 0 فقط با policy اثبات‌شدهٔ همان دایرکتوری؛ return 91 = UNKNOWN/ابهام خروجی؛ وگرنه 1
  case "$2" in ext4|f2fs|btrfs) ;; *) return 1 ;; esac
  [ "${YK_TMP_ALLOW_FSCRYPT:-0}" = "1" ] || return 1
  if [ -z "$_YK_BIN_FSCRYPT" ]; then echo "tmp-disk: UNKNOWN — fscrypt ابزار موجود نیست؛ fscrypt اثبات‌شدنی نیست؛ fail-closed"; return 91; fi
  local rc n_status n_yes n_no n_bad n_blank _fsc _fsc_out
  _fsc=$(_yk_tmpfile) || { echo "tmp-disk: UNKNOWN — ایجاد فایل موقت شکست؛ fail-closed"; return 91; }
  "$_YK_BIN_FSCRYPT" status -- "$1" > "$_fsc" 2>/dev/null; rc=$?   # FIX E3-H — بایت‌های خام در فایل موقت امن حفظ می‌شوند؛ هیچ normalization انجام نمی‌شود
  if [ "${rc}" != "0" ]; then "$_YK_BIN_RM" -f -- "$_fsc"; echo "tmp-disk: UNKNOWN — «fscrypt status» روی $1 ناموفق بود (rc=${rc})؛ fail-closed (نه PASS خاموش)"; return 91; fi
  if _yk_raw_has_nul "$_fsc"; then "$_YK_BIN_RM" -f -- "$_fsc"; echo "tmp-disk: UNKNOWN — خروجی «fscrypt status» شامل بایت NUL است؛ fail-closed"; return 91; fi
  # v5.21-errata FIX E3 — هیچ trim whitespace وجود ندارد: مقایسهٔ canonical با بایت خام خط ($0) است؛ تشخیص خط «شبیهِ» Encrypted: فقط با tolower بدون تغییر بایت خط؛ هر خطی که exact canonical «Encrypted: yes|no» نباشد (شامل هر whitespace ابتدا/انتها/وسط) malformed شمرده می‌شود ⇒ ۹۱
  # الزام v5.21 FIX 02 — پیشوند «Encrypted:» نسبت به تمام حالت‌های حروف بزرگ/کوچک تشخیص داده می‌شود (tolower روی هر خط)؛ هیچ شکل case-variant از قلم نمی‌افتد؛
  #   پس از شناسایی، فقط متن canonical مورد توافق پذیرفته می‌شود: «Encrypted: yes» یا «Encrypted: no» (دقیقاً کل‌خط؛ بدون هیچ suffix/prefix)؛ دقیقاً یک خط وضعیت لازم است؛ هر چیز دیگر ⇒ ۹۱:
  _fsc_out=$(set -o pipefail; LC_ALL=C "$_YK_BIN_AWK" '
    NF==0 { blank++; next }   # FIX E3-H — هر خط خالی (حتی انتهایی) malformed است؛ هیچ normalization اعمال نمی‌شود
    { s=$0
      t=tolower(s); gsub(/^[[:space:]]+|[[:space:]]+$/, "", t)
      if (t ~ /^encrypted:/) {
        tot++
        if (s=="Encrypted: yes") yes++
        else if (s=="Encrypted: no") no++
        else bad++
      }
    }
    END { printf "%d %d %d %d %d", tot+0, yes+0, no+0, bad+0, blank+0 }' "$_fsc") || { "$_YK_BIN_RM" -f -- "$_fsc"; echo "tmp-disk: UNKNOWN — پردازش خروجی «fscrypt status» شکست؛ fail-closed"; return 91; }
  read -r n_status n_yes n_no n_bad n_blank <<< "${_fsc_out}" || { "$_YK_BIN_RM" -f -- "$_fsc"; echo "tmp-disk: UNKNOWN — پردازش خروجی fscrypt شکست؛ fail-closed"; return 91; }
  "$_YK_BIN_RM" -f -- "$_fsc"
  if [ "${n_status}" != "1" ] || [ "${n_bad}" != "0" ] || [ "${n_blank}" != "0" ]; then
    echo "tmp-disk: UNKNOWN — وضعیت fscrypt مبهم/خراب است (status_lines=${n_status}؛ yes=${n_yes}؛ no=${n_no}؛ malformed=${n_bad}؛ blank_lines=${n_blank})؛ فقط دقیقاً یک خط canonical «Encrypted: yes|no» بدون هیچ خط خالی/newline اضافی پذیرفته می‌شود؛ fail-closed"; return 91
  fi
  if [ "${n_yes}" = "1" ]; then
    echo "tmp-disk: fscrypt policy فعال برای $1 (fstype=$2) با «fscrypt status» همان دایرکتوری (Encrypted: yes) اثبات شد؛ ثبت در H1"; return 0
  fi
  echo "tmp-disk: FAIL — fscrypt برای $1 فعال نیست (Encrypted: no)؛ fail-closed"; return 1
}
tmp_disk_encryption_check() {  # $1 = مسیر TMP (کانونیکال) — return 0 = اثبات‌شده؛ return 1 = اثبات‌نشده (محلی block-backed شناخته‌شده)؛ return 91 = ناخوانا/نامعتبر/ناشناخته/ابهام
  local target="$1" src="${TMP_SOURCE:-}" fstype="${TMP_FSTYPE:-}" mm="${TMP_MAJMIN:-}"
  TMP_SRC_KIND=""
  # مقادیر باید از snapshot منسجم مرحلهٔ derivation بیایند؛ هیچ مقدار env پذیرش نمی‌شود؛ هر فیلد مستقل اعتبارسنجی می‌شود:
  [ -n "${src}" ] && [ -n "${fstype}" ] && [ -n "${mm}" ] || { TMP_SRC_KIND="unknown"; echo "tmp-disk: MALFORMED — snapshot TMP ناقص است (SOURCE/FSTYPE/MAJ:MIN)؛ fail-closed"; return 91; }
  _yk_exact_value_ok "${mm}" '^[0-9]+:[0-9]+$' || { TMP_SRC_KIND="unknown"; echo "tmp-disk: UNKNOWN — MAJ:MIN نامعتبر («${mm}»)؛ fail-closed؛ هیچ ادعای اثبات صادر نمی‌شود"; return 91; }
  _yk_exact_value_ok "${fstype}" '^[A-Za-z0-9._-]+$' || { TMP_SRC_KIND="unknown"; echo "tmp-disk: MALFORMED — FSTYPE نامعتبر («${fstype}»)؛ fail-closed"; return 91; }
  # ۱) طبقه‌بندی مستقل FSTYPE (allowlist صریح؛ هیچ wildcard):
  case "${fstype}" in
    tmpfs|ramfs)
      TMP_SRC_KIND="memory"
      echo "tmp-disk: FAIL — tmpfs/ramfs باید فقط از گیت swap عبور کند؛ fail-closed"; return 1 ;;
    overlay|aufs|nfs|nfs4|cifs|smb|smb3|fuse.*|sshfs|9p|s3fs|davfs|none)
      TMP_SRC_KIND="network_or_overlay"
      echo "tmp-disk: FAIL — filesystem شبکه‌ای/overlay «${fstype}» (source=${src}) بدون اثبات رمزنگاری block-layer؛ fail-closed"; return 1 ;;
    ext2|ext3|ext4|xfs|btrfs|zfs|f2fs)
      : # allowlist دقیق محلی (FIX 02) — فقط این‌ها وارد مسیر بررسی دیسک می‌شوند؛ هر چیز دیگر UNSUPPORTED است:
      ;;
    *)
      TMP_SRC_KIND="unknown"
      echo "tmp-disk: UNKNOWN — FSTYPE «${fstype}» خارج از allowlist محلی شناخته‌شده (ext2|ext3|ext4|xfs|btrfs|zfs|f2fs)؛ fail-closed — هیچ پرچمی آن را مجاز نمی‌کند"; return 91 ;;
  esac
  # ۲) مسیر بلاک: SOURCE باید ^/dev/[A-Za-z0-9._/-]+$ و TYPE دستگاه ("$_YK_BIN_LSBLK" -nd -o TYPE) یکی از disk|part|crypt|lvm|md باشد؛ MAJ:MIN دقیقاً مطابقmount:
  case "${src}" in
    ""|none|unknown|\?)
      TMP_SRC_KIND="unknown"; echo "tmp-disk: MALFORMED — SOURCE=«${src}»؛ fail-closed"; return 91 ;;
    /dev/*)
      _yk_exact_value_ok "${src}" '^/dev/[A-Za-z0-9._/-]+$' || { TMP_SRC_KIND="unknown"; echo "tmp-disk: MALFORMED — SOURCE نامعتبر («${src}»)؛ fail-closed"; return 91; }
      TMP_SRC_KIND="block"
      local btype bmaj
      if _yk_raw_scalar '^[A-Za-z0-9._-]+$' "$_YK_BIN_LSBLK" -nd -o TYPE -- "${src}"; then btype=${YK_SCALAR}; else btype=""; fi
      case "${btype}" in
        disk|part|crypt|lvm|md) : ;;
        *) TMP_SRC_KIND="unknown"; echo "tmp-disk: UNKNOWN — TYPE دستگاه «${src}» («${btype:-empty}») قابل‌قبول نیست؛ fail-closed"; return 91 ;;
      esac
      if ! _yk_raw_scalar '^[0-9]+:[0-9]+$' "$_YK_BIN_LSBLK" -n -o MAJ:MIN -- "${src}"; then
        TMP_SRC_KIND="unknown"; echo "tmp-disk: UNKNOWN — MAJ:MIN دستگاه backing «${src}» استخراج/اعتبارسنجی نشد (rc≠۰ / NUL / چندخطی / رکورد خالی / newline اضافی)؛ fail-closed"; return 91
      fi
      bmaj=${YK_SCALAR}
      if [ "${bmaj}" != "${mm}" ]; then
        TMP_SRC_KIND="unknown"; echo "tmp-disk: MALFORMED — MAJ:MIN mount (${mm}) با MAJ:MIN دستگاه (${bmaj}) نامطابق است؛ fail-closed"; return 91
      fi
      local crypt_name luks_hit devpath prc _anc_text3 _anc_stat3 _an3_crypt _an3_luks _an3_name
      if ! _yk_ancestry_ok "$_YK_BIN_LSBLK" -s -n -o TYPE,FSTYPE,NAME -- "${src}"; then
        if [ "${YK_ANC_REASON:-malformed}" = "loop" ]; then TMP_SRC_KIND="unknown"; echo "tmp-disk: UNKNOWN — دستگاه loop در زنجیرهٔ ancestry ${src} شناسایی شد (در هر سطح)؛ backing فایل آن قابل‌بررسی نیست؛ fail-closed؛ حتی با YK_TMP_ALLOW_DISK=1"; return 91; fi
        TMP_SRC_KIND="unknown"; echo "tmp-disk: UNKNOWN — ancestry ${src} malformed/خالی/دارای NUL است (خط خالی/CR/فیلد نامنظم)؛ fail-closed"; return 91
      fi
      _anc_text3=$(_yk_hex_decode "${YK_ANC_HEX}") || { TMP_SRC_KIND="unknown"; echo "tmp-disk: FATAL — decode ancestry ${src} شکست؛ fail-closed"; return 91; }
      _anc_stat3=$(set -o pipefail; printf '%s' "${_anc_text3}" | LC_ALL=C "$_YK_BIN_AWK" '
        $1=="crypt" { c++; if (name == "") name = $3 }
        $2 ~ /^crypto_LUKS/ { l++ }
        END { printf "%d %d %s", c+0, l+0, (name == "" ? "-" : name) }') || { TMP_SRC_KIND="unknown"; echo "tmp-disk: FATAL — پردازش ancestry ${src} شکست؛ fail-closed"; return 91; }
      read -r _an3_crypt _an3_luks _an3_name <<< "${_anc_stat3}" || { TMP_SRC_KIND="unknown"; echo "tmp-disk: FATAL — پردازش آمار ancestry شکست؛ fail-closed"; return 91; }
      case "${_an3_crypt}" in *[!0-9]*|'') TMP_SRC_KIND="unknown"; echo "tmp-disk: FATAL — آمار ancestry «${_anc_stat3}» نامعتبر (crypt)؛ fail-closed"; return 91 ;; esac
      case "${_an3_luks}" in *[!0-9]*|'') TMP_SRC_KIND="unknown"; echo "tmp-disk: FATAL — آمار ancestry «${_anc_stat3}» نامعتبر (luks)؛ fail-closed"; return 91 ;; esac
      if [ "${_an3_luks}" -gt 0 ]; then luks_hit=yes; else luks_hit=no; fi
      crypt_name="${_an3_name}"
      if [ "${crypt_name}" = "-" ]; then crypt_name=""; fi
      if [ -z "${crypt_name}" ]; then
        if [ "${luks_hit}" = "yes" ]; then
          TMP_SRC_KIND="unknown"; echo "tmp-disk: UNKNOWN — crypto_LUKS در ancestry ${src} دیده شد ولی Mapper مربوطه قابل‌اشتقاق نیست؛ fail-closed"; return 91
        fi
        local f_rc
        f_rc=0; fscrypt_proof "${target}" "${fstype}" || f_rc=$?
        if [ "${f_rc}" = "0" ]; then return 0; fi
        [ "${f_rc}" = "91" ] && { TMP_SRC_KIND="unknown"; return 91; }
        echo "tmp-disk: FAIL — هیچ crypt در زنجیرهٔ block خودِ ${src} (fstype=${fstype}؛ maj:min=${mm}) نیست و fscrypt هم اثبات نشد؛ وجود LUKS نامرتبط در سیستم کافی نیست"; return 1
      fi
      # الزام v5.19 FIX 01: crypto_LUKS به‌تنهایی PASS نمی‌دهد؛ هر دو مسیر (LUKS و crypt-only) از یک اعتبارسنجی مشترک Segment می‌گذرند؛
      # جدول Mapper همین دستگاه باید بررسی شود؛ dmsetup غایب ⇒ ۹۱ (صرف crypto_LUKS هرگز PASS نیست):
      case "${crypt_name}" in dm-*) devpath="/dev/${crypt_name}" ;; *) devpath="/dev/mapper/${crypt_name}" ;; esac
      prc=0; dm_crypt_coverage_proof "${devpath}" || prc=$?
      if [ "${prc}" = "0" ]; then
        if [ "${luks_hit}" = "yes" ]; then
          echo "tmp-disk: TMP روی ${src} (fstype=${fstype}؛ maj:min=${mm}) — crypto_LUKS در ancestry همان دستگاه + تمام Segmentهای ${devpath} crypt/پیوسته اثبات شد؛ ثبت در H1"
        else
          echo "tmp-disk: TMP روی ${src} (maj:min=${mm}؛ ${devpath}) — تمام Segmentهای Mapper هدف crypt و پوشش پیوستهٔ [۰..end) اثبات شد؛ ثبت در H1"
        fi
        return 0
      fi
      if [ "${prc}" = "1" ]; then
        echo "tmp-disk: FAIL — پوشش کامل dm-crypt برای ${devpath} اثبات نشد (Segment غیرcrypt یا gap/overlap/شروع≠۰ یا length≤۰)؛ fail-closed"; return 1
      fi
      TMP_SRC_KIND="unknown"; return 91 ;;
    *)
      TMP_SRC_KIND="unknown"
      echo "tmp-disk: UNKNOWN — SOURCE=«${src}» برای اثبات رمزنگاری معتبر نیست (انتظار ^/dev/)؛ fail-closed"; return 91 ;;
  esac
}
# ===== v5.19 FIX 03 + v5.21-errata FIX P4-H — TMP_REAL/TMP_FSTYPE مستقل و امن (هیچ مقدار env به‌عنوان مدرک پذیرفته نمی‌شود؛ هر دو اسکریپت یکسان) =====
#   canonicalization فقط با realpath -z از طریق فایل موقت بایت‌محور؛ دقیقاً یک NUL پایانی (delimiter) مجاز؛ هر NUL اضافه/CR/LF ⇒ ۹۱؛
# ورودی فقط YK_TMPDIR (اولویت) یا TMPDIR؛ خالی/نسبی/symlink/غیرقابل‌canonicalization/غیرقابل‌دسترسی ⇒ FATAL (۹۱)؛
#   مقادیر آمادهٔ TMP_REAL/TMP_FSTYPE محیطی پاک/بازنویسی می‌شوند؛ realpath روی ورودی؛ Mount ID واقعی از findmnt (هرگز TARGET|MAJ:MIN)؛
#   Snapshot = دقیقاً یک رکورد شامل MountID،SOURCE،FSTYPE،TARGET،MAJ:MIN (اعتبارسنجی مستقل هر فیلد)؛
#   هر ناسازگاری/ناکام‌بودن/چند‌رکوردی ⇒ fail-closed؛ هیچ فرض shell مشترک بین Backup و Restore وجود ندارد.
unset TMP_REAL TMP_FSTYPE TMP_SOURCE TMP_MAJMIN TMP_MOUNT_ID TMP_TARGET TMP_SRC_KIND
TMP_REAL=""; TMP_FSTYPE=""; TMP_SOURCE=""; TMP_MAJMIN=""; TMP_MOUNT_ID=""; TMP_TARGET=""; TMP_SRC_KIND=""
_tmp_src="${YK_TMPDIR:-${TMPDIR:-}}"
if [ -z "${_tmp_src}" ]; then
  echo "FATAL: مسیر موقت تعریف نشده — YK_TMPDIR (توصیه) یا TMPDIR باید صریحاً ست شود؛ fail-closed (نه /tmp خاموش)"; exit 91
fi
case "${_tmp_src}" in *$'\n'*|*$'\r'*) echo "FATAL: مسیر موقت شامل بایت CR/LF است — fail-closed"; exit 91 ;; esac
case "${_tmp_src}" in /*) : ;; *) echo "FATAL: مسیر موقت نسبی است («${_tmp_src}») — fail-closed"; exit 91 ;; esac
if [ -L "${_tmp_src}" ]; then echo "FATAL: مسیر موقت symlink است («${_tmp_src}») — مسیر مبهم؛ fail-closed"; exit 91; fi
if [ ! -d "${_tmp_src}" ] || [ ! -w "${_tmp_src}" ]; then echo "FATAL: مسیر موقت دایرکتوری خواندنی/نوشتنی نیست («${_tmp_src}») — fail-closed"; exit 91; fi
if ! _yk_realpath_exact "${_tmp_src}"; then echo "FATAL: realpath روی «${_tmp_src}» شکست یا مسیر canonical مبهم/غیرقابل‌اثبات تولید کرد (${YK_PATH_REASON:-unknown}) — fail-closed"; exit 91; fi
TMP_REAL="${YK_REALPATH}"
if [ ! -d "${TMP_REAL}" ]; then echo "FATAL: TMP_REAL «${TMP_REAL}» دایرکتوری نیست — fail-closed"; exit 91; fi
if ! _yk_raw_scalar '^[0-9]+[[:space:]]+[^[:space:]].*$' "$_YK_BIN_FINDMNT" -n -o ID,SOURCE,FSTYPE,TARGET,MAJ:MIN -T "${TMP_REAL}"; then echo "FATAL: findmnt برای ${TMP_REAL} شکست یا خروجی خام نامعتبر تولید کرد (rc≠۰ / NUL / چندخطی / خط خالی / newline اضافی)؛ fail-closed"; exit 91; fi
TMP_SNAP=${YK_SCALAR}
_snap_nf=$("$_YK_BIN_AWK" '{print NF}' <<< "${TMP_SNAP}") || { echo "FATAL: awk روی snapshot TMP شکست؛ fail-closed"; exit 91; }
[ "${_snap_nf}" = "5" ] || { echo "FATAL: رکورد snapshot TMP باید دقیقاً ۵ فیلد داشته باشد (یافت شد: ${_snap_nf}) — fail-closed"; exit 91; }
_snap_n=$("$_YK_BIN_AWK" 'NF{c++} END{print c+0}' <<< "${TMP_SNAP}") || { echo "FATAL: awk شمارش snapshot TMP شکست؛ fail-closed"; exit 91; }
if [ "${_snap_n}" != "1" ]; then
  echo "FATAL: snapshot TMP دقیقاً یک رکورد باید داشته باشد (یافت شد: ${_snap_n}): «${TMP_SNAP}» — fail-closed"; exit 91
fi
TMP_MOUNT_ID=$("$_YK_BIN_AWK" '{print $1}' <<< "${TMP_SNAP}") || exit 91
TMP_SOURCE=$("$_YK_BIN_AWK" '{print $2}' <<< "${TMP_SNAP}") || exit 91
TMP_FSTYPE=$("$_YK_BIN_AWK" '{print $3}' <<< "${TMP_SNAP}") || exit 91
TMP_TARGET=$("$_YK_BIN_AWK" '{print $4}' <<< "${TMP_SNAP}") || exit 91
TMP_MAJMIN=$("$_YK_BIN_AWK" '{print $5}' <<< "${TMP_SNAP}") || exit 91
for _v in "${TMP_MOUNT_ID}" "${TMP_SOURCE}" "${TMP_FSTYPE}" "${TMP_TARGET}" "${TMP_MAJMIN}"; do
  if [ -z "${_v}" ] || [ "${_v}" = "-" ]; then echo "FATAL: snapshot TMP ناکامل است (ID/SOURCE/FSTYPE/TARGET/MAJ:MIN): «${TMP_SNAP}» — fail-closed"; exit 91; fi
done
_yk_exact_value_ok "${TMP_MOUNT_ID}" '^[0-9]+$' || { echo "FATAL: Mount ID نامعتبر («${TMP_MOUNT_ID}») — انتظار ^[0-9]+؛ fail-closed"; exit 91; }
_yk_exact_value_ok "${TMP_MAJMIN}" '^[0-9]+:[0-9]+$' || { echo "FATAL: MAJ:MIN نامعتبر («${TMP_MAJMIN}») — هیچ ادعای اثبات دستگاه صادر نمی‌شود؛ fail-closed"; exit 91; }
_yk_exact_value_ok "${TMP_FSTYPE}" '^[A-Za-z0-9._-]+$' || { echo "FATAL: FSTYPE نامعتبر («${TMP_FSTYPE}») — fail-closed"; exit 91; }
case "${TMP_TARGET}" in /*) : ;; *) echo "FATAL: TARGET نامعتبر («${TMP_TARGET}») — fail-closed"; exit 91 ;; esac
unset _tmp_src _v _snap_n TMP_SNAP
check_tmp_mount_identity() {  # $1 = برچسب نقطه — مقایسهٔ کامل Mount ID + TARGET + SOURCE + FSTYPE + MAJ:MIN؛ هر ناسازگاری ⇒ FATAL ۹۱ (TOCTOU guard)
  local label="$1" snap n id src fst tgt mm _snap_nf2
  if ! _yk_raw_scalar '^[0-9]+[[:space:]]+[^[:space:]].*$' "$_YK_BIN_FINDMNT" -n -o ID,SOURCE,FSTYPE,TARGET,MAJ:MIN -T "${TMP_REAL}"; then echo "FATAL(${label}): findmnt شکست یا خروجی خام نامعتبر تولید کرد (rc≠۰ / NUL / چندخطی / خط خالی / newline اضافی)؛ fail-closed"; exit 91; fi
  snap=${YK_SCALAR}
  _snap_nf2=$("$_YK_BIN_AWK" '{print NF}' <<< "${snap}") || { echo "FATAL(${label}): awk روی snapshot مجدد شکست؛ fail-closed"; exit 91; }
  [ "${_snap_nf2}" = "5" ] || { echo "FATAL(${label}): رکورد snapshot باید دقیقاً ۵ فیلد داشته باشد (یافت شد: ${_snap_nf2})؛ fail-closed"; exit 91; }
  n=$("$_YK_BIN_AWK" 'NF{c++} END{print c+0}' <<< "${snap}") || { echo "FATAL(${label}): awk شمارش snapshot مجدد شکست؛ fail-closed"; exit 91; }
  if [ "${n}" != "1" ]; then echo "FATAL(${label}): تعداد رکوردهای findmnt برابر ${n} است (انتظار: ۱) — snapshot مبهم؛ fail-closed"; exit 91; fi
  id=$("$_YK_BIN_AWK" '{print $1}' <<< "${snap}") || exit 91; src=$("$_YK_BIN_AWK" '{print $2}' <<< "${snap}") || exit 91; fst=$("$_YK_BIN_AWK" '{print $3}' <<< "${snap}") || exit 91; tgt=$("$_YK_BIN_AWK" '{print $4}' <<< "${snap}") || exit 91; mm=$("$_YK_BIN_AWK" '{print $5}' <<< "${snap}") || exit 91
  if [ "${id}" != "${TMP_MOUNT_ID}" ] || [ "${tgt}" != "${TMP_TARGET}" ] || [ "${src}" != "${TMP_SOURCE}" ] || [ "${fst}" != "${TMP_FSTYPE}" ] || [ "${mm}" != "${TMP_MAJMIN}" ]; then
    echo "FATAL(${label}): mount/device TMP بین بررسی و استفاده تغییر کرد (MOUNT_ID: ${id} vs ${TMP_MOUNT_ID} | TARGET: ${tgt} vs ${TMP_TARGET} | SOURCE: ${src} vs ${TMP_SOURCE} | FSTYPE: ${fst} vs ${TMP_FSTYPE} | MAJ:MIN: ${mm} vs ${TMP_MAJMIN}) — fail-closed"; exit 91
  fi
}
TMP_POLICY_RC=0
case "${TMP_FSTYPE}" in
  tmpfs|ramfs)
    # v5.16 FIX 01 (ارثی) — memory-backed مشروط به swap policy موافق Gate؛ ramfs هم استثنا نیست (swap ممکن)
    swap_policy_check || TMP_POLICY_RC=$?
    [ "${TMP_POLICY_RC}" = "0" ] || exit "${TMP_POLICY_RC}"
    ;;
  ext2|ext3|ext4|xfs|btrfs|zfs|f2fs)
    # v5.19 FIX 01/02/03/04 — فقط FSTYPE شناخته‌شدهٔ محلی بلاک‌محور (allowlist دقیق؛ بدون wildcard) وارد مسیر اثبات دیسک می‌شود:
    #   هم swap policy هم اثبات رمزنگاری واقعی همان دستگاه (tmp_disk_encryption_check) باید برقرار باشد؛
    #   RC=1 یعنی block-backed محلی شناخته‌شدهٔ بدون رمزنگاری اثبات‌شده — فقط با YK_TMP_ALLOW_DISK=1 (پذیرش صریح مالک + ثبت H1 با SOURCE/FSTYPE/MAJ:MIN/MountID) عبور می‌کند.
    swap_policy_check || TMP_POLICY_RC=$?
    [ "${TMP_POLICY_RC}" = "0" ] || exit "${TMP_POLICY_RC}"
    TMP_DISK_RC=0
    tmp_disk_encryption_check "${TMP_REAL}" || TMP_DISK_RC=$?
    case "${TMP_DISK_RC}" in
      0) : ;;  # block-layer crypt یا fscrypt اثبات‌شده (ثبت در H1)
      1)
        # v5.19 FIX 02/04 — پذیرش مالک فقط برای FSTYPE محلی شناخته‌شدهٔ allowlist + block-backed کاملاً شناسایی‌شده با رمزنگاری غایب/اثبات‌نشده:
        if [ "${YK_TMP_ALLOW_DISK:-0}" = "1" ] && [ "${TMP_SRC_KIND:-unknown}" = "block" ]; then
          echo "warn: TMP روی دیسک محلی block-backed «${TMP_SOURCE}» (fstype=${TMP_FSTYPE}؛ maj:min=${TMP_MAJMIN}؛ mount-id=${TMP_MOUNT_ID}) بدون رمزنگاری اثبات‌شده — FSTYPE شناخته‌شدهٔ محلی + پذیرش صریح مالک (YK_TMP_ALLOW_DISK=1)؛ ثبت در H1 الزامی است (دامنهٔ پذیرش: همین دستگاه مشخص؛ plaintext فقط تا پایان اسکریپت)"
        else
          echo "FATAL: TMP روی «${TMP_FSTYPE:-unknown}» و رمزنگاری همان دستگاه اثبات نشد (نوع منبع: ${TMP_SRC_KIND:-unknown}). پذیرش ریسک فقط برای FSTYPE محلی شناخته‌شدهٔ allowlist + دیسک محلی block-backed شناسایی‌شده با YK_TMP_ALLOW_DISK=1 مجاز است؛ وگرنه توقف — v5.19 FIX 02/04"; exit 1
        fi ;;
      *)
        echo "FATAL: TMP در وضعیت ناشناخته/ناخوانا/malformed/ابهام (RC=${TMP_DISK_RC}) — UNKNOWN/UNSUPPORTED/MALFORMED تحت هیچ پرچمی (حتی YK_TMP_ALLOW_DISK=1 یا YK_TMP_ALLOW_FSCRYPT=1) قابل عبور نیست؛ fail-closed — v5.19 FIX 02/04"; exit 1 ;;
    esac ;;
  *)
    # v5.19 FIX 02 — هیچ FSTYPE خارج از allowlist (شامل UNKNOWN/UNSUPPORTED/malformed) وارد مسیر اثبات یا استثنای مالک نمی‌شود:
    swap_policy_check || TMP_POLICY_RC=$?
    [ "${TMP_POLICY_RC}" = "0" ] || exit "${TMP_POLICY_RC}"
    TMP_DISK_RC=0
    tmp_disk_encryption_check "${TMP_REAL}" || TMP_DISK_RC=$?
    case "${TMP_DISK_RC}" in
      0) : ;;  # اثبات‌شده (به‌ندرت؛ مثلاً FSTYPE غیر allowlist که LUKS ancestry اثبات شد؟ — نه: allowlist بالادست فیلتر می‌کند؛ این شاخه صرفاً دفاع‌درعمق است)
      1) echo "FATAL: TMP روی FSTYPE خارج از allowlist «${TMP_FSTYPE}» — استثنای مالک برای FSTYPE ناشناخته پذیرفته نیست؛ fail-closed — v5.19 FIX 02"; exit 1 ;;
      *)
        echo "FATAL: TMP در وضعیت ناشناخته/ناخوانا/malformed/ابهام (RC=${TMP_DISK_RC}) — UNKNOWN/UNSUPPORTED/MALFORMED تحت هیچ پرچمی (حتی YK_TMP_ALLOW_DISK=1 یا YK_TMP_ALLOW_FSCRYPT=1) قابل عبور نیست؛ fail-closed — v5.19 FIX 02"; exit 1 ;;
    esac ;;
esac
