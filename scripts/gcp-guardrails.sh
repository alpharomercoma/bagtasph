#!/usr/bin/env bash
#
# Google Cloud spend guardrails for the Maps Platform key this app proxies.
#
# WHY THIS EXISTS
# ---------------
# The app already keeps the key server-side, pins field masks, validates input
# and rate-limits per IP. None of that is a spend ceiling:
#
#   * The per-IP limiter is in-memory (src/lib/server/rate-limit.ts). On Vercel
#     every concurrent lambda gets its own Map and every cold start wipes it, so
#     "30 requests/min" is really "30 per instance per lifetime". Rotating IPs
#     defeat it outright.
#   * Nothing in the app can stop spend once a request is upstream. Only Google
#     can, and only via quota.
#
# So the enforcement lives here, in Google Cloud, and this script sets it.
#
#   quota caps      the ONLY hard stop. Past the cap Google returns 429 and
#                   stops billing. This is the load-bearing mitigation.
#   key restriction blast radius. The key is authorised for 2 services, not 34.
#   budget alerts   DETECTION ONLY. A budget alert emails you; it never caps
#                   anything. Treat it as a smoke alarm, not a sprinkler.
#
# THE TRADE-OFF, STATED PLAINLY
# -----------------------------
# A daily cap converts an unbounded *cost* attack into a bounded *availability*
# one: whoever burns the cap takes the feature down for the rest of the day.
# That is the intended bargain. Per-minute caps exist to slow that burn down so
# a runaway loop cannot drain a whole day in four seconds.
#
# HOW THE "strict" NUMBERS WERE DERIVED
# -------------------------------------
# Each cap is (monthly free tier of the most expensive SKU reachable through
# that quota) / 31 days, rounded down. At those caps a full month of maxed-out
# traffic still lands inside the free tier, so the worst case is $0.
#
#   nearby-search    Nearby Search Pro, 5,000/mo   -> 5000/31 = 161 -> 160
#   text-search      Text Search Pro,   5,000/mo   -> 5000/31 = 161 -> 160
#   place-details    reachable via /api/places/insights, which bills the
#                    Details Enterprise + Atmosphere SKU at 1,000/mo
#                                                 -> 1000/31 =  32 ->  32
#   place-photos     Details Photos,    1,000/mo   -> 1000/31 =  32 ->  32
#   compute-routes   /api/routes/travel-times always fires DRIVE + WALK +
#                    TWO_WHEELER together, so exactly 1/3 of calls hit the
#                    Enterprise two-wheeler SKU (1,000/mo). The binding limit
#                    is therefore 3x that: 3000/31 = 96 -> 96, which keeps
#                    two-wheeler at 992/mo and Essentials at ~1,984 of 10,000.
#
# Free-tier sizes and SKU mapping come from README.md -> "Quota & cost notes".
# If Google restates its pricing, update the table there and the caps here
# together.
#
# USAGE
#   ./scripts/gcp-guardrails.sh status
#   ./scripts/gcp-guardrails.sh apply [--profile strict|balanced|headroom]
#   ./scripts/gcp-guardrails.sh restore
#
# Add --dry-run to any of them to see (and server-side validate) every change
# without applying it. Run `--help` for the full flag list.

set -euo pipefail

# ---------------------------------------------------------------- configuration

DEFAULT_PROFILE="strict"
DEFAULT_BUDGET_USD="10"
BUDGET_NAME="bagtas-maps-guardrail"

# Services the app actually calls. Verified against 60 days of Cloud Monitoring
# data before narrowing the key: the key touched these two and nothing else.
ALLOWED_SERVICES="places.googleapis.com routes.googleapis.com"

# label|service|day-quota-id|minute-quota-id|default-day|default-min|strict-day|strict-min|balanced-day|balanced-min|headroom-day|headroom-min
#
# Defaults are Google's out-of-the-box values, captured from this project and
# used by `restore`. -1 means "unlimited", which is genuinely what Google ships
# for Routes per-day: an unmetered path straight to your credit card.
QUOTA_TABLE='
nearby-search|places.googleapis.com|SearchNearbyRequestPerDayPerProject|SearchNearbyRequestPerMinutePerProject|75000|600|160|80|160|80|700|150
text-search|places.googleapis.com|SearchTextRequestPerDayPerProject|SearchTextRequestPerMinutePerProject|75000|600|160|80|160|80|400|100
place-details|places.googleapis.com|GetPlaceRequestPerDayPerProject|GetPlaceRequestPerMinutePerProject|125000|600|32|16|60|20|250|60
place-photos|places.googleapis.com|GetPhotoMediaRequestPerDayPerProject|GetPhotoMediaRequestPerMinutePerProject|175000|600|32|16|60|20|500|120
compute-routes|routes.googleapis.com|ComputeRoutesRequestsPerDay|ComputeRoutesRequestsPerMinutePerProject|-1|3000|96|48|150|50|700|150
'

REQUIRED_APIS="cloudquotas.googleapis.com billingbudgets.googleapis.com monitoring.googleapis.com"

# ---------------------------------------------------------------------- plumbing

PROFILE="$DEFAULT_PROFILE"
PROJECT=""
KEY_UID=""
BUDGET_USD="$DEFAULT_BUDGET_USD"
BUDGET_ACCOUNT=""
DRY_RUN=0
ASSUME_YES=0
DO_QUOTAS=1
DO_KEY=1
DO_BUDGET=1
DO_MINUTE=1
COMMAND=""

RED=""; GREEN=""; YELLOW=""; DIM=""; BOLD=""; RESET=""
if [ -t 1 ]; then
  RED=$'\033[31m'; GREEN=$'\033[32m'; YELLOW=$'\033[33m'
  DIM=$'\033[2m'; BOLD=$'\033[1m'; RESET=$'\033[0m'
fi

log()  { printf '%s\n' "$*"; }
info() { printf '%s==>%s %s\n' "$BOLD" "$RESET" "$*"; }
warn() { printf '%s warn%s %s\n' "$YELLOW" "$RESET" "$*" >&2; }
die()  { printf '%serror%s %s\n' "$RED" "$RESET" "$*" >&2; exit 1; }

# Echo a mutating command, then run it unless --dry-run.
run() {
  if [ "$DRY_RUN" -eq 1 ]; then
    printf '%s  would run:%s %s\n' "$DIM" "$RESET" "$*"
    return 0
  fi
  printf '%s  $ %s%s\n' "$DIM" "$*" "$RESET"
  "$@"
}

# Same, but for quota commands, which carry --validate-only under --dry-run.
# Those are safe to actually execute: Google checks the change and rejects it
# without applying anything. A dry run that only echoes strings would tell you
# nothing about whether the values are acceptable, which is the whole point.
run_quota() {
  if [ "$DRY_RUN" -eq 1 ]; then
    printf '%s  validating:%s %s\n' "$DIM" "$RESET" "$*"
    "$@" >/dev/null || die "server rejected this change: $*"
    return 0
  fi
  printf '%s  $ %s%s\n' "$DIM" "$*" "$RESET"
  "$@"
}

usage() {
  sed -n '2,/^set -euo/p' "$0" | sed 's/^# \{0,1\}//; $d'
  cat <<'EOF'

COMMANDS
  status      Show every guardrail's current value against the chosen profile.
  apply       Set quota caps, narrow the API key, create/update the budget.
  restore     Lift the quota caps back to Google's defaults. Does not touch the
              API key restriction (narrowing it is safe to keep; widen it by
              hand if you really need to).

FLAGS
  --profile P     strict (default) | balanced | headroom
  --project ID    Google Cloud project. Defaults to `gcloud config get project`.
  --key-uid UID   API key to restrict. Auto-detected from the project if unset.
  --budget N      Monthly budget for alerts, in USD. Default 10.
  --billing-account ID
                  Billing account for the budget. Auto-detected if unset.
  --no-quotas     Skip the quota caps.
  --no-key        Skip narrowing the API key.
  --no-budget     Skip the billing budget.
  --no-per-minute Set only the per-day caps, not the per-minute burst caps.
  --dry-run       Print and server-side validate every change; apply nothing.
  -y, --yes       Do not prompt for confirmation.
  -h, --help      This text.

PROFILES
  strict    Caps at free-tier/31. Worst case $0/month. A heavy day will 429.
  balanced  ~3-5x observed average traffic. Worst case roughly $45/month.
  headroom  Above the observed peak day, so real use never throttles.
            Worst case roughly $250/month.
EOF
}

while [ $# -gt 0 ]; do
  case "$1" in
    status|apply|restore) COMMAND="$1" ;;
    --profile)          PROFILE="${2:-}"; shift ;;
    --profile=*)        PROFILE="${1#*=}" ;;
    --project)          PROJECT="${2:-}"; shift ;;
    --project=*)        PROJECT="${1#*=}" ;;
    --key-uid)          KEY_UID="${2:-}"; shift ;;
    --key-uid=*)        KEY_UID="${1#*=}" ;;
    --budget)           BUDGET_USD="${2:-}"; shift ;;
    --budget=*)         BUDGET_USD="${1#*=}" ;;
    --billing-account)  BUDGET_ACCOUNT="${2:-}"; shift ;;
    --billing-account=*) BUDGET_ACCOUNT="${1#*=}" ;;
    --no-quotas)        DO_QUOTAS=0 ;;
    --no-key)           DO_KEY=0 ;;
    --no-budget)        DO_BUDGET=0 ;;
    --no-per-minute)    DO_MINUTE=0 ;;
    --dry-run)          DRY_RUN=1 ;;
    -y|--yes)           ASSUME_YES=1 ;;
    -h|--help)          usage; exit 0 ;;
    *)                  die "unknown argument: $1 (try --help)" ;;
  esac
  shift
done

[ -n "$COMMAND" ] || { usage; exit 1; }

case "$PROFILE" in
  strict|balanced|headroom) ;;
  *) die "unknown profile: $PROFILE (strict, balanced or headroom)" ;;
esac

command -v gcloud >/dev/null 2>&1 || die "gcloud not on PATH. Install the Google Cloud CLI, or add its bin/ to PATH."

if [ -z "$PROJECT" ]; then
  PROJECT="$(gcloud config get-value project 2>/dev/null || true)"
  [ -n "$PROJECT" ] && [ "$PROJECT" != "(unset)" ] || die "no project set. Pass --project or run: gcloud config set project PROJECT_ID"
fi

ACCOUNT="$(gcloud config get-value account 2>/dev/null || true)"
[ -n "$ACCOUNT" ] && [ "$ACCOUNT" != "(unset)" ] || die "not signed in. Run: gcloud auth login"

# Column offsets into QUOTA_TABLE for the day/minute value of each profile.
case "$PROFILE" in
  strict)   DAY_COL=7;  MIN_COL=8  ;;
  balanced) DAY_COL=9;  MIN_COL=10 ;;
  headroom) DAY_COL=11; MIN_COL=12 ;;
esac

quota_rows() { printf '%s\n' "$QUOTA_TABLE" | grep -v '^[[:space:]]*$'; }

field() { printf '%s' "$1" | cut -d'|' -f"$2"; }

# The effective limit Google is enforcing right now, or "?" if it cannot be read.
effective_limit() {
  gcloud quotas info describe "$2" --service="$1" --project="$PROJECT" \
    --format='value(dimensionsInfos[0].details.value)' 2>/dev/null || true
}

# Quota preference IDs must be unique per parent and lowercase-ish; derive one
# deterministically so re-runs update in place instead of piling up.
pref_id() { printf 'guardrail-%s' "$(printf '%s' "$1" | tr '[:upper:]' '[:lower:]')"; }

human() {
  case "$1" in
    -1|9223372036854775807) printf 'unlimited' ;;
    *) printf '%s' "$1" ;;
  esac
}

detect_key_uid() {
  [ -n "$KEY_UID" ] && { printf '%s' "$KEY_UID"; return; }
  # Prefer a key already scoped to a Maps service; fall back to name match.
  gcloud services api-keys list --project="$PROJECT" \
    --format='value(uid)' \
    --filter='restrictions.apiTargets.service:places.googleapis.com OR displayName~Maps' \
    2>/dev/null | head -1
}

# Budget filters address projects by number, not by ID.
project_number() {
  gcloud projects describe "$PROJECT" --format='value(projectNumber)' 2>/dev/null
}

detect_billing_account() {
  [ -n "$BUDGET_ACCOUNT" ] && { printf '%s' "$BUDGET_ACCOUNT"; return; }
  gcloud billing projects describe "$PROJECT" \
    --format='value(billingAccountName)' 2>/dev/null | sed 's|billingAccounts/||'
}

confirm() {
  [ "$ASSUME_YES" -eq 1 ] && return 0
  [ "$DRY_RUN" -eq 1 ] && return 0
  printf '%s' "$1 [y/N] "
  read -r reply </dev/tty || reply=""
  case "$reply" in y|Y|yes|YES) return 0 ;; *) die "aborted" ;; esac
}

# ---------------------------------------------------------------------- commands

cmd_status() {
  info "project $PROJECT  ·  account $ACCOUNT  ·  profile $PROFILE"
  log ""
  printf '%-20s %-13s %-13s %s\n' "QUOTA" "EFFECTIVE" "$(printf '%s' "$PROFILE" | tr '[:lower:]' '[:upper:]')" "STATE"
  quota_rows | while IFS= read -r row; do
    label="$(field "$row" 1)"; svc="$(field "$row" 2)"
    day_id="$(field "$row" 3)"; min_id="$(field "$row" 4)"
    want_day="$(field "$row" "$DAY_COL")"; want_min="$(field "$row" "$MIN_COL")"

    cur_day="$(effective_limit "$svc" "$day_id")"; cur_day="${cur_day:-?}"
    if [ "$cur_day" = "$want_day" ]; then state="${GREEN}capped${RESET}"
    elif [ "$cur_day" = "?" ];        then state="${YELLOW}unreadable${RESET}"
    else                                   state="${RED}NOT capped${RESET}"
    fi
    printf '%-20s %-13s %-13s %b\n' "$label/day" "$(human "$cur_day")" "$want_day" "$state"

    if [ "$DO_MINUTE" -eq 1 ]; then
      cur_min="$(effective_limit "$svc" "$min_id")"; cur_min="${cur_min:-?}"
      if [ "$cur_min" = "$want_min" ]; then state="${GREEN}capped${RESET}"
      elif [ "$cur_min" = "?" ];        then state="${YELLOW}unreadable${RESET}"
      else                                   state="${RED}NOT capped${RESET}"
      fi
      printf '%-20s %-13s %-13s %b\n' "$label/min" "$(human "$cur_min")" "$want_min" "$state"
    fi
  done

  log ""
  key_uid="$(detect_key_uid)"
  if [ -n "$key_uid" ]; then
    targets="$(gcloud services api-keys describe "$key_uid" --project="$PROJECT" \
      --format='value(restrictions.apiTargets[].service)' 2>/dev/null || true)"
    count="$(printf '%s' "$targets" | tr ';,' '\n\n' | grep -c '[^[:space:]]' || true)"
    if [ "${count:-0}" -le 2 ] && [ "${count:-0}" -gt 0 ]; then
      printf '%-20s %bnarrowed%b to %s service(s)  %s\n' "api key" "$GREEN" "$RESET" "$count" "$key_uid"
    else
      printf '%-20s %bauthorised for %s service(s)%b — wider than needed  %s\n' \
        "api key" "$RED" "${count:-?}" "$RESET" "$key_uid"
    fi
  else
    warn "no API key found in $PROJECT"
  fi

  acct="$(detect_billing_account)"
  if [ -n "$acct" ]; then
    found="$(gcloud billing budgets list --billing-account="$acct" \
      --filter="displayName=$BUDGET_NAME" --format='value(amount.specifiedAmount.units)' 2>/dev/null || true)"
    if [ -n "$found" ]; then
      printf '%-20s %bpresent%b at %s USD/month (alerts only, never caps)\n' "budget" "$GREEN" "$RESET" "$found"
    else
      printf '%-20s %bmissing%b\n' "budget" "$YELLOW" "$RESET"
    fi
  fi
}

enable_apis() {
  info "enabling prerequisite APIs"
  # shellcheck disable=SC2086
  run gcloud services enable $REQUIRED_APIS --project="$PROJECT"
}

apply_quotas() {
  local mode="$1"   # "apply" or "restore"
  local validate=""
  [ "$DRY_RUN" -eq 1 ] && validate="--validate-only"

  if [ "$mode" = "apply" ]; then
    info "capping quotas (profile: $PROFILE)"
  else
    info "restoring quotas to Google defaults"
  fi

  quota_rows | while IFS= read -r row; do
    svc="$(field "$row" 2)"
    day_id="$(field "$row" 3)"; min_id="$(field "$row" 4)"
    if [ "$mode" = "apply" ]; then
      day_val="$(field "$row" "$DAY_COL")"; min_val="$(field "$row" "$MIN_COL")"
    else
      day_val="$(field "$row" 5)"; min_val="$(field "$row" 6)"
    fi

    set -- "$day_id" "$day_val"
    [ "$DO_MINUTE" -eq 1 ] && set -- "$@" "$min_id" "$min_val"

    while [ $# -gt 0 ]; do
      qid="$1"; val="$2"; shift 2
      # --allow-missing turns update into an upsert, so this is idempotent.
      # The two --allow-*-decrease flags are required because dropping e.g.
      # 75,000 to 160 is both >10% and (on a busy day) below current usage.
      # shellcheck disable=SC2086
      run_quota gcloud quotas preferences update "$(pref_id "$qid")" \
        --project="$PROJECT" --service="$svc" --quota-id="$qid" \
        --preferred-value="$val" --allow-missing \
        --allow-high-percentage-quota-decrease --allow-quota-decrease-below-usage \
        $validate
    done
  done
}

apply_key_restriction() {
  local key_uid targets
  key_uid="$(detect_key_uid)"
  [ -n "$key_uid" ] || { warn "no API key found in $PROJECT; skipping key restriction"; return 0; }

  info "restricting API key $key_uid to: $ALLOWED_SERVICES"
  targets=""
  for svc in $ALLOWED_SERVICES; do
    targets="$targets --api-target=service=$svc"
  done
  # shellcheck disable=SC2086
  run gcloud services api-keys update "$key_uid" --project="$PROJECT" $targets
}

apply_budget() {
  local acct existing pnum
  acct="$(detect_billing_account)"
  [ -n "$acct" ] || { warn "no billing account for $PROJECT; skipping budget"; return 0; }
  pnum="$(project_number)"
  [ -n "$pnum" ] || { warn "could not resolve project number; skipping budget"; return 0; }

  existing="$(gcloud billing budgets list --billing-account="$acct" \
    --filter="displayName=$BUDGET_NAME" --format='value(name)' 2>/dev/null | head -1 || true)"

  # A budget notifies; it does not cap. The quota preferences above are the
  # enforcement. Thresholds fire at half, near-miss, and over.
  if [ -n "$existing" ]; then
    info "updating budget $BUDGET_NAME to ${BUDGET_USD} USD/month"
    run gcloud billing budgets update "$existing" --billing-account="$acct" \
      --budget-amount="${BUDGET_USD}USD" \
      --threshold-rule=percent=0.5 \
      --threshold-rule=percent=0.9 \
      --threshold-rule=percent=1.0
  else
    info "creating budget $BUDGET_NAME at ${BUDGET_USD} USD/month"
    run gcloud billing budgets create --billing-account="$acct" \
      --display-name="$BUDGET_NAME" \
      --budget-amount="${BUDGET_USD}USD" \
      --filter-projects="projects/$pnum" \
      --threshold-rule=percent=0.5 \
      --threshold-rule=percent=0.9 \
      --threshold-rule=percent=1.0
  fi
}

cmd_apply() {
  info "project $PROJECT  ·  account $ACCOUNT  ·  profile $PROFILE"
  [ "$DRY_RUN" -eq 1 ] && warn "dry run: nothing will be changed"
  confirm "Apply the '$PROFILE' guardrails to $PROJECT?"

  enable_apis
  [ "$DO_QUOTAS" -eq 1 ] && apply_quotas apply
  [ "$DO_KEY"    -eq 1 ] && apply_key_restriction
  [ "$DO_BUDGET" -eq 1 ] && apply_budget

  log ""
  info "done. Verify with: $0 status --profile $PROFILE"
  log "${DIM}Quota changes can take a few minutes to become effective.${RESET}"
}

cmd_restore() {
  info "project $PROJECT  ·  account $ACCOUNT"
  warn "this lifts every cap back to Google's default, including unlimited Routes"
  confirm "Really remove the spend ceiling on $PROJECT?"
  apply_quotas restore
  log ""
  info "quotas restored. The API key restriction was left in place on purpose."
}

case "$COMMAND" in
  status)  cmd_status ;;
  apply)   cmd_apply ;;
  restore) cmd_restore ;;
esac
