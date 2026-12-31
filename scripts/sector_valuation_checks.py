#!/usr/bin/env python3
"""The §16 sector ↔ valuation-method consistency gate (check W) — CLAUDE.md §16, SECTOR_OVERLAYS.md.

Side-effect-free, importable, doctrine logic — extracted verbatim from `scripts/eval.py`
(check W) so the SAME detection function can run in TWO places instead of one:

1. **Retrospective** — `scripts/eval.py` imports this to grade already-committed runs
   (check W), as it always has.
2. **Live, pre-publish** — `/research:full` Step 10B.1 (the deterministic finish-gate that
   also runs on every `/research:rerun`, per fix F-RRGATE) imports this to check a thesis
   BEFORE it ships, stamping `final_thesis.md` PROVISIONAL on a violation instead of letting
   it commit clean.

The gap this closes: CLAUDE.md §16 requires "method validity matched to business type
(operating vs financial vs REIT vs commodity vs holding company)". `frameworks/SECTOR_OVERLAYS.md`
makes that concrete — a bank/lender/insurer is balance-sheet-funded and must be valued on an
equity-side method (DDM / residual income / P-B / embedded value), never an enterprise-value or
unlevered-cashflow method (FCFF DCF, EV/EBITDA, EV/EBIT, EV/Sales, net-debt/EBITDA); a REIT must
not be headlined on an EBITDA / FCFF DCF or an EV multiple (the valuation module's Business-Type
Method Map, the stricter rule per CLAUDE.md §23). Only the HEADLINE method is judged — a method
named solely as a cross-check or an explicit exclusion is not the one the call is priced on
(`headline_method`). The valuation module's own agents already populate
`decision_record.json.business_type` and `.primary_valuation_method` (synthesizer.md), and
`scripts/eval.py` check W has graded that pair against `SECTOR_FORBIDDEN` since SECTOR_DATE —
but, like checks AA/AB/AG/AN before this module existed for them, W was defined only inline in
`scripts/eval.py`, the one place the live finish-gate could never reach. A bank valued on FCFF
DCF, or a REIT valued on EBITDA-DCF, could still print `GATE: PASS` and commit straight to
`main` (§25/§28), undetected until someone remembered to run `/research:eval` afterward.
Importing this module into the live finish-gate closes that hole the same way it was already
closed for §24/§13 (rating_caps.py), the Headline Scorecard / red-flag / audit trail checks
(headline_checks.py), the valuation-summary sidecar (valuation_summary_checks.py), §10/HARD GATE
11/13 (scenario_integrity_checks.py), and the §18 calibration-feedback gate (calibration_gate_checks.py).

`eval_w_sector_valuation` is pure: given `business_type` and `primary_valuation_method`, it
returns:
  - `None`     — not applicable (either field blank/absent — additive/optional, same convention
                 as `scenarios[]`/`edge_score`)
  - `[]`       — applicable and clean (no forbidden method token present)
  - `[tok...]` — one or more forbidden-method tokens present (a violation)

Both callers treat a non-empty list as a violation and `None`/`[]` as no violation.

Check BJ (§16 "no double-charging a quality gap", `eval_bj_quality_double_count`) lives here too — same
§16 valuation-method doctrine, same two callers, same return convention. See its section below.

Check BX (`eval_bx_sector_method_inputs`) closes the two ways W could be passed without being answered:
leaving one of its two fields blank, and labelling the company or the method as something W does not
recognise. See its section below W.

Check BN (§9 "the base rate must match the CLAIM's unit", `eval_bn_reverse_dcf_base_rate_unit`) also lives
here. It judges the valuation module's reverse-DCF orb, with the same two callers and the same return
convention. See its section at the end of this file.
"""
import re

# Method substrings SECTOR_OVERLAYS.md forbids per sector type, matched against a SEPARATOR-STRIPPED,
# lowercased primary_valuation_method so "EBITDA-DCF" / "EBITDA DCF" / "ebitdadcf" all collapse to one
# token (a hyphen-literal list would silently miss the spaced spellings). Banks / lenders / insurers are
# balance-sheet-funded financials: SECTOR_OVERLAYS.md values them on equity-side methods (DDM / residual
# income / P-B / embedded value) and says "NOT FCFF/EV ... never net-debt/EBITDA" — so EVERY enterprise-
# value / unlevered-cashflow method is a category error, not just FCFF. REITs: SECTOR_OVERLAYS.md names only
# EBITDA-DCF, but the valuation module's Business-Type Method Map — a Hard Rule and "the single source of
# truth" for method validity (.claude/agents/valuation/MODULE_RULES.md) — says a REIT must "NOT use: EBITDA /
# FCFF DCF (depreciation is non-economic)", and 99_valuation-synthesis.md's checklist bars "an operating-FCFF
# DCF or EV multiple" as the headline for a financial or REIT. CLAUDE.md §23 takes the stricter module rule,
# so a REIT's forbidden set covers FCFF and every EV multiple as well. Tokens are separator-free — "evebit"
# matches both EV/EBIT and EV/EBITDA; bare "ev" is deliberately NOT a token (it would false-match
# "revenue"/"leverage"/"level"). "evsales" AND "evrevenue" are both listed because "EV/Revenue" is used
# interchangeably with "EV/Sales" in this repo; without the "evrevenue" spelling a bank quoted on
# "EV/Revenue" would slip the gate (an EV method is a category error regardless of which synonym is written).
SECTOR_DATE = "2026-06-18"
_FIN_INSTITUTION_FORBIDDEN = ["fcff", "evebit", "evsales", "evrevenue", "ebitdadcf", "netdebtebitda", "enterprisevalue"]
_REIT_FORBIDDEN = ["ebitdadcf", "fcff", "evebit", "evsales", "evrevenue", "enterprisevalue"]
SECTOR_FORBIDDEN = {
    # lowercase key = substring matched against business_type (case-insensitive)
    # value = forbidden tokens, matched against the separator-stripped HEADLINE of primary_valuation_method
    "bank": _FIN_INSTITUTION_FORBIDDEN, "lender": _FIN_INSTITUTION_FORBIDDEN, "insur": _FIN_INSTITUTION_FORBIDDEN,
    "reit": _REIT_FORBIDDEN, "real estate": _REIT_FORBIDDEN,
}

# Only the method a call is PRICED on can break the sector rule — 99_valuation-synthesis.md judges "the
# headline". The free-form field routinely also names methods it merely cross-checks or rules out, and
# reading those mentions as use flags doctrine-valid calls: "Sum-of-the-parts / NAV (corroborated by
# normalized FCFF DCF)" (EMAAR_2026-07-10, a REIT priced on NAV) or "Residual income; FCFF DCF not
# applicable". Every committed record uses one of two grammatical shapes, so the cut follows the grammar:
#   - a PARTICIPLE puts the secondary method AFTER it — "corroborated by X", "cross-checked against X",
#     "cross-validated by X" — so the rest of that ;-clause is dropped;
#   - a NOUN puts it BEFORE — "with X cross-check", "X as a capped cross-check", "X not applicable",
#     "X excluded" — so that with-phrase, or that comma / "+" leg, is dropped.
# A parenthetical aside that only corroborates or excludes is dropped on its own, without taking the
# headline in front of it. Anything not marked as a cross-check or an exclusion still counts: a blend
# ("60% NAV + 40% FCFF DCF") prices the call on every leg it names, so each leg is judged.
_AFTER = re.compile(r"\b(?:corroborated|cross[\s-]?checked|cross[\s-]?validated|sanity[\s-]?checked)\b", re.I)
_XCHECK_NOUN = re.compile(r"\b(?:cross[\s-]?checks?|corroboration|sanity[\s-]?checks?)\b", re.I)
_WITH_XCHECK = re.compile(r"\bwith\b(?=[^;]*" + _XCHECK_NOUN.pattern + r")", re.I)
_EXCLUDED = re.compile(r"\bnot\s+(?:applicable|used|relied|meaningful)\b|\bn/a\b|\binapplicable\b|"
                       r"\bexclud\w*|\breject\w*|\bignored\b|\bdisregard\w*", re.I)
_ASIDE = re.compile(r"\(([^()]*)\)")


def _top_level_split(text, seps):
    """Split on any character in `seps`, but only outside parentheses — "(Multiples-First; 80% combined
    weight)" is one aside, not two clauses (ORCL_2026-08-14)."""
    parts, depth, cur = [], 0, []
    for ch in text:
        depth += (ch == "(") - (ch == ")" and depth > 0)
        if ch in seps and depth == 0:
            parts.append("".join(cur)); cur = []
        else:
            cur.append(ch)
    parts.append("".join(cur))
    return parts


def headline_method(primary_valuation_method):
    """The part of a free-form primary_valuation_method the call is priced on: cross-checks and explicit
    exclusions removed per the grammar note above. Returns "" when nothing but asides remains."""
    text = primary_valuation_method
    while True:  # innermost-first, so a nested aside cannot shield an outer one
        stripped = _ASIDE.sub(lambda m: " " if (_AFTER.search(m.group(1)) or _XCHECK_NOUN.search(m.group(1))
                                                or _EXCLUDED.search(m.group(1))) else m.group(0), text)
        if stripped == text: break
        text = stripped
    kept = []
    for clause in _top_level_split(text, ";"):
        for rx in (_AFTER, _WITH_XCHECK):
            m = rx.search(clause)
            if m: clause = clause[:m.start()]
        kept += [seg for seg in _top_level_split(clause, ",+")
                 if seg.strip() and not (_EXCLUDED.search(seg) or _XCHECK_NOUN.search(seg))]
    return " ".join(seg.strip() for seg in kept)


def eval_w_sector_valuation(business_type, primary_valuation_method):
    """Core of check W. Returns None when N/A (either field blank), else the list of forbidden-method
    tokens present (empty list = clean). Separator-stripped substring match so hyphen/space spellings
    collapse. Side-effect-free + module-level so `eval.py selftest` can exercise it without a run fixture."""
    # Type-safe: a non-string field (a list/number from a malformed decision_record.json) degrades to
    # N/A instead of raising AttributeError on .strip() — both callers (eval.py grader and the live
    # Step 10B.1 finish-gate) pass raw JSON values straight in, and a crash there would kill the whole
    # gate before it emits a GATE:/PROVISIONAL result. Presence + type of these additive fields is
    # separately enforced by eval.py's B_schema check; W only judges validity when both are usable strings.
    bt = business_type.strip() if isinstance(business_type, str) else ""
    pvm = primary_valuation_method.strip() if isinstance(primary_valuation_method, str) else ""
    if not bt or not pvm: return None
    # Match the sector against the CANONICAL classification only — the text before any parenthetical
    # qualifier — so a free-form aside ("SaaS / subscription software (insurance vertical)", "Generic
    # operating company (banking software vendor)") is not mis-read as a financial/REIT and made to wrongly
    # forbid an otherwise-valid method. business_type routinely carries such parentheticals (synthesizer.md).
    # Judge only the HEADLINE method (see headline_method): a method named solely as a cross-check or an
    # explicit exclusion is not the method the call is priced on.
    bt_l = bt.lower().split("(", 1)[0]; pvm_norm = re.sub(r'[^a-z0-9]+', '', headline_method(pvm).lower())
    hits = []
    for sec, fmethods in SECTOR_FORBIDDEN.items():
        if sec in bt_l:
            for fm in fmethods:
                if fm in pvm_norm and fm not in hits: hits.append(fm)
    return hits


# ── Check BX — the sector-method rule cannot be passed by a blank or a relabel ────────────────────
# W reads two free-text fields the master writes, and nothing else. So W is silent when either is blank
# (DECISION_LEDGER.md §5 requires both on runs ≥ 2026-06-18; nothing enforced it — issue #751), and it is
# silent when the label avoids its keywords: a lender filed as "Digital financial-services platform" may
# be priced on EV/EBITDA with W reporting clean. The finish-gate's repair pass could also clear a W hit by
# rewriting the label alone (issue #750). The label does move: EMAAR_2026-07-03 is "Generic operating
# company" and EMAAR_2026-07-10, the same company a week later, is "REIT / real estate".
#
# BX therefore judges the call against facts the master does not write. The valuation module classifies the
# company itself, in a closed five-word vocabulary, before any value exists: the "Business type track" row of
# 00_valuation-data-triage.md, and `business_type` in valuation_summary.json. Where either says Financial or
# REIT, the Method Map (valuation/MODULE_RULES.md) binds whatever the record's label says, and two facts in
# the sidecar show what the value was really built on: a weighted case multiplied on EBITDA / EBIT / sales at
# enterprise level, and (Financial only) a weighted DCF discounted at a WACC instead of a cost of equity.
#
# Deliberately NOT judged: whether the classification is right, a label that merely differs from the track,
# and FCFF used on a REIT but described as something else (a REIT sidecar can carry a WACC as context).
BX_DATE = "2027-01-02"
_BX_TRACK_FORBIDDEN = {"financial": _FIN_INSTITUTION_FORBIDDEN, "reit": _REIT_FORBIDDEN}
_BX_TRACKS = ("operating", "financial", "reit", "commodity", "holding")
_BX_TRACK_ROW = re.compile(r"^\s*\|[\s*]*business type track\b[^|]*\|([^|]*)\|", re.I | re.M)
_BX_TRACK_CELL = re.compile(r"^y(?:es)?\s*[—–:-]\s*(" + "|".join(_BX_TRACKS) + r")\b", re.I)
_BX_PLACEHOLDER = re.compile(r"^(?:(?:n\s*/?\s*a|tbd|unknown|null|none|not)\b|[\W_]+$)", re.I)
# SECTOR_OVERLAYS.md gives its "Asset manager / exchange" row EV/EBITDA; the Method Map's "Financial" row is
# "bank / insurer". The exemption is read from business-model/02's own overlay choice, never from the record's
# label: a lender labelled "Digital foreign exchange platform" would otherwise exempt itself. The row's full
# name is required, in a sentence that does not deny it ("no row matches: ... asset manager and pharma").
_BX_FEE_ROW = re.compile(r"\basset manager\s*/\s*exchange\b", re.I)
_BX_DENIAL = re.compile(r"\b(?:no|not|nor|neither|none|never|unlike|rather than|instead of)\b", re.I)
_BX_EV_METRIC = re.compile(r"ebit|\bsales\b|\brevenues?\b", re.I)


def valuation_track(triage_md, sidecar):
    """{source: track} for each valuation-module artifact that names one of the five Method Map types. The
    triage cell must LEAD with the word ("Y — Financial"): older rows hold a bare "Y" and put the answer in
    prose ("Operating ... not a financial or REIT"), where a keyword search would read the denial as the answer."""
    out = {}
    row = _BX_TRACK_ROW.search(triage_md) if isinstance(triage_md, str) else None
    cell = _BX_TRACK_CELL.match(row.group(1).replace("*", "").strip()) if row else None
    if cell:
        out["00_valuation-data-triage.md"] = cell.group(1).lower()
    bt = sidecar.get("business_type") if isinstance(sidecar, dict) else None
    if isinstance(bt, str) and bt.strip().lower() in _BX_TRACKS:
        out["valuation_summary.json"] = bt.strip().lower()
    return out


def _bx_fee_business(identity_md):
    return isinstance(identity_md, str) and any(
        _BX_FEE_ROW.search(sentence) and not _BX_DENIAL.search(sentence)
        for sentence in re.split(r"\n|(?<=[.;])\s", identity_md))


def _bx_num(x):
    return isinstance(x, (int, float)) and not isinstance(x, bool) and x == x


def eval_bx_sector_method_inputs(judged_date, record, identity_md, triage_md, sidecar):
    """Core of check BX. None = N/A (pre-gate, not a record, a refusal to rate, or neither module ran);
    [] = clean; [...] = violations. `identity_md` / `triage_md` are the texts of business-model/02 and
    valuation/00 (None when that module did not run, which DECISION_LEDGER.md §5 allows to leave its field "").

    Message prefixes are the finish-gate's routing keys (`/research:full` 10B.1a): "valuation_summary.json:"
    goes to the file's only writer, "§16 valuation method:" may not be cleared by relabelling."""
    if not (isinstance(judged_date, str) and re.fullmatch(r"\d{4}-\d{2}-\d{2}", judged_date)
            and judged_date >= BX_DATE and isinstance(record, dict)):
        return None
    decision = record.get("decision")
    if isinstance(decision, str) and decision.strip().lower().startswith("insufficient data"):
        return None
    if not isinstance(identity_md, str) and not isinstance(triage_md, str):
        return None

    def text(key):
        v = record.get(key)
        v = v.strip() if isinstance(v, str) else ""
        return "" if _BX_PLACEHOLDER.search(v) else v

    out = []
    label, method = text("business_type"), text("primary_valuation_method")
    if isinstance(identity_md, str) and not label:
        out.append(f"decision_record.json business_type={record.get('business_type')!r} names no business type, so the "
                   f"sector ↔ method rule cannot be applied — copy the classification from "
                   f"business-model/02_business-identity.md (\"Generic operating company\" when no overlay matches)")
    if isinstance(triage_md, str) and not method:
        out.append(f"decision_record.json primary_valuation_method={record.get('primary_valuation_method')!r} names no "
                   f"method, so nothing can check that it is valid for this kind of business — copy the \"Dominant "
                   f"valuation method\" from valuation/99_valuation-synthesis.md")
    elif method and not headline_method(method).strip():
        out.append(f"decision_record.json primary_valuation_method={method!r} names only cross-checks or exclusions — "
                   f"state the method the call is priced on")
    if not isinstance(triage_md, str):
        return out

    tracks = valuation_track(triage_md, sidecar)
    if not tracks and isinstance(sidecar, dict):
        out.append(f"valuation_summary.json: business_type={sidecar.get('business_type')!r} is not one of Operating / "
                   f"Financial / REIT / Commodity / Holding, and 00_valuation-data-triage.md does not name one either")
    bound = {t: [src for src, tt in tracks.items() if tt == t] for t in _BX_TRACK_FORBIDDEN if t in tracks.values()}
    if "financial" in bound and _bx_fee_business(identity_md):
        del bound["financial"]
    already = set(eval_w_sector_valuation(label, method) or [])  # W reports these itself
    norm = re.sub(r"[^a-z0-9]+", "", headline_method(method).lower())
    for track, sources in bound.items():
        who = f"{' and '.join(sources)} classif{'y' if len(sources) > 1 else 'ies'} the company as {track.upper() if track == 'reit' else 'Financial'}"
        hits = [fm for fm in _BX_TRACK_FORBIDDEN[track] if fm in norm and fm not in already]
        if hits:
            out.append(f"§16 valuation method: {who}, but primary_valuation_method={method!r} uses {hits!r}, which the "
                       f"Business-Type Method Map bars (record label: {label or 'blank'!r})")
        if not isinstance(sidecar, dict):
            continue
        cases = sidecar.get("scenarios")
        for s in cases if isinstance(cases, list) else []:
            # An `implied` multiple only describes a level derived another way (schema `multiple_kind`), so a
            # REIT's NAV case may quote its EV/EBITDA; only a multiple that built the level is judged.
            if (not isinstance(s, dict) or s.get("set_membership") == "sensitivity"
                    or s.get("multiple_kind") == "implied" or not _bx_num(s.get("multiple"))):
                continue
            basis = " / ".join(s[k] for k in ("metric_basis", "multiple_basis") if isinstance(s.get(k), str))
            if (s.get("basis") or sidecar.get("basis")) == "ev" and _BX_EV_METRIC.search(basis):
                out.append(f"§16 valuation method: {who}, but the {s.get('label')!r} case in valuation_summary.json is "
                           f"priced on an enterprise-value multiple ({basis})")
        rates, weights = sidecar.get("discount_rate"), sidecar.get("method_weights")
        if track == "financial" and isinstance(rates, dict) and isinstance(weights, dict):
            wacc, w = rates.get("wacc"), weights.get("dcf")
            if _bx_num(wacc) and _bx_num(w) and w > 0 and wacc != rates.get("cost_of_equity"):
                out.append(f"§16 valuation method: {who}, but the weighted DCF in valuation_summary.json is discounted "
                           f"at a WACC ({wacc}) — a lender's or insurer's equity is valued directly at its cost of equity")
    return out


# ── Check BJ — §16 "no double-charging a quality gap" ─────────────────────────────────────────────
# CLAUDE.md §16: on an EARNINGS-based multiple (EV/EBITDA, EV/EBIT, P/E, P/FCF) the profitability gap is
# already in the denominator — the peer multiple applied to the company's own weaker earnings has priced
# it once — so a further haircut "derived mechanically as own margin ÷ peer margin" charges the same
# weakness twice. `03_relative-valuation-peers.md` carries a DOUBLE-COUNT TEST and a quality-adjustment
# ledger for exactly this, but nothing checked either. The defect it closes is the doctrine's own
# example, shipped: HAIER_2026-08-13 03 §5 sized its BASE case as `9.71x × (8.7% / 11.5%) = 7.35x` on
# LTM EV/EBITDA (claiming EV/EBITDA "does not already normalize for margin differences") — a ~24%
# value cut the denominator had already taken. Three rules, each narrow enough to measure clean on the
# committed corpus (only HAIER's formula, and the pre-ledger runs' unledgered haircuts, fire):
#   F  a line that multiplies a multiple by a ratio of two percentages, names an earnings multiple and
#      "margin", and is not a book/return-based (P/B, P/TBV, ROE) scaling — §16 allows those;
#   L  a ledger row marked "Yes — gap already in the denominator" that ADJUSTS the multiple and is
#      sized by a percentage-over-percentage ratio;
#   P  the valuation sidecar records a haircut (applied < median) on an earnings multiple while 03
#      carries no quality-adjustment ledger — the haircut's reason is then unauditable.
# A line that is itself discussing the double count ("double-count", "twice") is exempt from F, so an
# orb quoting the bad formula in order to reject it is not flagged.
BJ_DATE = "2026-11-15"  # forward-looking; committed runs predate it → N/A (retrospective advisory in eval.py)
_BJ_MULT = r"\d+(?:\.\d+)?\s*[x×]"
_BJ_PCT = r"\d+(?:\.\d+)?\s*%"
_BJ_FORMULA = re.compile(_BJ_MULT + r"\s*[×*x·]\s*\(?\s*" + _BJ_PCT + r"\s*(?:[/÷]|divided by)\s*" + _BJ_PCT, re.I)
_BJ_RATIO = re.compile(_BJ_PCT + r"\s*(?:[/÷]|divided by)\s*" + _BJ_PCT, re.I)
_BJ_EARN = re.compile(r"\bEBITDA\b|\bEBIT\b|\bP\s*/\s*E\b|\bPE\b|\bEPS\b|\bearnings\b|\bP\s*/\s*FCF\b|\bFCF\b", re.I)
_BJ_BOOK = re.compile(r"\bP\s*/\s*(?:T(?:ang)?)?B(?:V|ook)?\b|\btangible book\b|\bbook value\b|\bROE\b|\bROTE\b|"
                      r"\bEV\s*/\s*(?:Sales|Revenue)\b", re.I)
_BJ_MULT_NAME = re.compile(r"\bEV\s*/\s*(?:LTM\s+|NTM\s+)?(?:EBITDA|EBIT|Sales|Revenue)\b|\bP\s*/\s*(?:E|FCF|B|BV|TBV|TangBV|"
                           r"tangible book|book)\b", re.I)
# A multiple named only to CONTRAST it against the real target ("…margin-blind unlike P/E", "…vs P/E")
# is NOT the multiple the haircut is applied to. When such a marker sits immediately before a name, that
# name is skipped in rule F's "nearest multiple before the formula" resolution — otherwise a §16-LEGITIMATE
# EV/Sales or P/B margin haircut gets mis-attributed to the earnings multiple mentioned in passing and
# wrongly flagged (the one direction this check must never fire; §16 permits margin haircuts on revenue/book).
_BJ_CONTRAST = re.compile(r"\b(?:unlike|versus|vs\.?|whereas|rather than|compared to|relative to|not)\b[\s\w]{0,10}$", re.I)
_BJ_SELF_AWARE = re.compile(r"double[\s-]?(?:count|charg)|\btwice\b", re.I)
_BJ_LEDGER_HEAD = re.compile(r"gap already in the denominator", re.I)
_BJ_NUM = re.compile(r"-?\d+(?:\.\d+)?")


def _bj_cells(line):
    return [c.strip() for c in line.strip().strip("|").split("|")]


def _bj_ledger_rows(md):
    """(header cells, [row cells]) for every quality-adjustment ledger table in the orb's markdown."""
    out, lines = [], md.splitlines()
    for i, ln in enumerate(lines):
        if ln.lstrip().startswith("|") and _BJ_LEDGER_HEAD.search(ln):
            # A real header is followed by its delimiter row; a data row that merely quotes the header
            # phrase ("Yes — gap already in the denominator") is not a second ledger.
            nxt_cells = _bj_cells(lines[i + 1]) if i + 1 < len(lines) and lines[i + 1].lstrip().startswith("|") else []
            if not (nxt_cells and all(re.fullmatch(r":?-+:?", c or "-") for c in nxt_cells)):
                continue
            head, rows = _bj_cells(ln), []
            for nxt in lines[i + 1:]:
                if not nxt.lstrip().startswith("|"):
                    break
                cells = _bj_cells(nxt)
                if all(re.fullmatch(r":?-+:?", c or "-") for c in cells):
                    continue
                rows.append(cells)
            out.append((head, rows))
    return out


def _bj_first_num(cell):
    m = _BJ_NUM.search((cell or "").replace(",", ""))
    return float(m.group()) if m else None


def eval_bj_quality_double_count(decision_date, peers_md, peers_internals=None):
    """Core of check BJ. `peers_md` = text of valuation/03_relative-valuation-peers.md (or None);
    `peers_internals` = valuation_summary.json's `peers_internals` object (or None). Returns None (N/A —
    pre-gate, or no peers orb) or a list of violations (empty = clean). Pure; no I/O."""
    if not (isinstance(decision_date, str) and decision_date >= BJ_DATE):
        return None
    if not isinstance(peers_md, str) or not peers_md.strip():
        return None
    det = []
    # F — the formula in prose (ledger rows are judged by L). The multiple the formula is APPLIED to is
    # the nearest multiple named before it on the line (else the first after): HAIER's line says "unlike
    # EV/Sales or P/E" in passing, but the formula is applied to "the peer median EV/EBITDA multiple".
    in_ledger = False
    for ln in peers_md.splitlines():
        is_row = ln.lstrip().startswith("|")
        in_ledger = is_row and (in_ledger or bool(_BJ_LEDGER_HEAD.search(ln)))
        if in_ledger:
            continue
        m = _BJ_FORMULA.search(ln)
        if not m or not re.search(r"margin", ln, re.I) or _BJ_SELF_AWARE.search(ln):
            continue
        before = [mm for mm in _BJ_MULT_NAME.finditer(ln, 0, m.start())
                  if not _BJ_CONTRAST.search(ln[:mm.start()])]
        after = _BJ_MULT_NAME.search(ln, m.start())
        target = before[-1].group(0) if before else (after.group(0) if after else "")
        if _BJ_EARN.search(target) and not _BJ_BOOK.search(target):
            det.append(f"§16 double count: an earnings-multiple haircut is sized as a margin ratio "
                       f"({m.group(0).strip()!r}) — the weaker margin is already in the denominator, so this "
                       "charges it twice; apply the peer median to the company's own metric, or size a "
                       "discount by a reason the denominator does not carry (durability, growth, incremental "
                       "returns, risk) — CLAUDE.md §16, 03 DOUBLE-COUNT TEST")
    # L — a ledger row that admits the gap is in the denominator, adjusts anyway, and sizes by a ratio.
    ledgers = _bj_ledger_rows(peers_md)
    for head, rows in ledgers:
        low = [h.lower() for h in head]
        gi = next((i for i, h in enumerate(low) if "denominator" in h), None)
        if gi is None:
            continue
        mi = next((i for i, h in enumerate(low) if "median" in h), None)
        ai = next((i for i, h in enumerate(low) if "adjusted to" in h), None)
        si = next((i for i, h in enumerate(low) if "sized" in h), None)
        for cells in rows:
            if len(cells) <= gi or not re.match(r"[*_\s]*yes\b", cells[gi], re.I):
                continue
            med = _bj_first_num(cells[mi]) if mi is not None and mi < len(cells) else None
            adj = _bj_first_num(cells[ai]) if ai is not None and ai < len(cells) else None
            if med is None or adj is None or abs(adj - med) <= 0.005 * abs(med):
                continue  # no adjustment made — nothing charged
            sizing = cells[si] if si is not None and si < len(cells) else ""
            r = _BJ_RATIO.search(sizing)
            if r and not _BJ_SELF_AWARE.search(sizing) and not _BJ_BOOK.search(sizing):
                det.append(f"§16 double count: ledger row {cells[0]!r} says the gap is already in the "
                           f"denominator, then sizes its {med:g}x → {adj:g}x adjustment by a ratio "
                           f"({r.group(0)!r}) — size it by the separate reason it pays for (CLAUDE.md §16)")
    # P — a recorded earnings-multiple haircut with no ledger to audit its reason.
    pi = peers_internals if isinstance(peers_internals, dict) else {}
    metric, med, app = pi.get("metric_name"), pi.get("median_multiple"), pi.get("applied_multiple")
    num = lambda v: isinstance(v, (int, float)) and not isinstance(v, bool)
    if (isinstance(metric, str) and _BJ_EARN.search(metric) and not _BJ_BOOK.search(metric)
            and num(med) and num(app) and med > 0 and app < med * 0.995 and not ledgers):
        det.append(f"§16 unaudited haircut: valuation_summary.json peers_internals cuts {metric!r} from the "
                   f"{med:g}x peer median to {app:g}x ({(1 - app / med) * 100:.1f}% haircut on an earnings "
                   "multiple) but 03_relative-valuation-peers.md carries no quality-adjustment ledger — the "
                   "DOUBLE-COUNT TEST cannot be checked; add the ledger naming what the haircut pays for "
                   "beyond the margin already in the denominator (CLAUDE.md §16)")
    return det


# ── Check BN — §9 "the base rate must match the CLAIM's unit", reverse-DCF Implied vs Achievable ──────
# CLAUDE.md §9: a base rate drawn from a different unit from the claim "is not evidence, it is a category
# error dressed as discipline" — the METRIC must match (profit growth is tested against profit growth, not
# revenue growth). Its worked miss is a reverse-DCF: AMZN's implied ~16.4% profit growth judged
# "aggressive versus the 11.1% historical revenue CAGR". `valuation/05_reverse-dcf.md` §3's table is where
# that comparison is written, yet its template said only "Historical CAGR = ..." and nothing checked the
# unit. On the committed corpus the defect shipped twice: EMAAR_2026-07-10 tested an implied FCFF CAGR of
# −13.4%/yr against "Revenue CAGR +15.4%/yr" alone, and DHER_2026-08-12 tested an implied FCF CAGR of 5.49%
# against "11.3% revenue growth alone".
#
# Rule (deliberately narrow; metric only — LEVEL and PERIOD are prompt-enforced, see 05 §3): in a table
# whose header has an "Implied Requirement" column and a "History" column, a row FAILS when the implied
# cell is a GROWTH claim naming one metric family (revenue, or profit/cash flow) and the history cell
# names ONLY the other family. A history cell naming no metric (the unit is implicit), or naming the
# matched family anywhere (including beside a revenue CAGR given as context), passes. A row whose
# "Base-rate basis" cell declares `proxy: … — <reason>` passes: a declared substitute with its reason is
# honest, a silent one is not. Citations ([...], `...`, "(….md …)"), bare repo-relative ".md" paths, and
# document/event collocations of a metric word ("earnings release/call/report/module/…") are stripped
# first, so a path such as earnings/01_historical-financials.md — bracketed, backticked, OR bare — and a
# source phrase such as "the FY24 earnings release" cannot count as the earnings METRIC. Keyword
# family-matching stays inherently leaky (an un-listed collocation can still slip), so the gate errs
# lenient — it never blocks a correct row. An implied cell that names a LEVEL metric (margin, ROE/ROIC,
# yield, ratio, …) and carries ONLY a bare time-adverb ("annually", "a year") is a level, not a growth
# claim, and is skipped: the growth test requires an explicit growth token (CAGR / growth / grew / YoY /
# %/yr / per year).
BN_DATE = "2026-11-22"  # forward-looking; committed runs predate it → N/A (retrospective advisory in eval.py)
_BN_IMPLIED_HEAD = re.compile(r"\bimplied\s+requirement\b", re.I)
_BN_HIST_HEAD = re.compile(r"\bhistory\b", re.I)
_BN_BASIS_HEAD = re.compile(r"\bbase[\s-]*rate\s+basis\b", re.I)
_BN_DELIM = re.compile(r"^\s*\|[\s:|-]+\|\s*$")
_BN_GROWTH = re.compile(r"\bCAGR\b|\bgrowth\b|\bgrow(?:s|n|ing)?\b|%\s*/\s*yr\b|\bper\s+(?:year|annum)\b|"
                        r"\bYoY\b|\bannual(?:ly)?\b|\ba\s+year\b", re.I)
# Unambiguous growth tokens. "annually" / "a year" are in _BN_GROWTH but NOT here, because they also
# modify a recurring LEVEL ("an 11.4% margin annually"); on a level row they do not make a growth claim.
_BN_STRONG_GROWTH = re.compile(r"\bCAGR\b|\bgrowth\b|\bgrow(?:s|n|ing)?\b|%\s*/\s*yr\b|"
                               r"\bper\s+(?:year|annum)\b|\bYoY\b", re.I)
# Level / ratio metrics whose base rate is a level, not a growth rate (used to keep a bare time-adverb
# from reclassifying a margin/return/yield row as growth).
_BN_LEVEL = re.compile(r"\bmargins?\b|\bROE\b|\bROCE\b|\bROIC\b|\bROA\b|\breturns?\s+on\b|\byields?\b|"
                       r"\bratios?\b|\bmultiples?\b|\bturns?\b|\bDSO\b|\bDPO\b|\bDIO\b", re.I)
_BN_REVENUE = re.compile(r"\b(?:revenues?|sales|top[\s-]?line|turnover)\b", re.I)
_BN_PROFIT = re.compile(r"\b(?:FCFF?|FCFE|free[\s-]?cash[\s-]?flows?|cash[\s-]?flows?|cashflows?|OCF|CFO|NOPAT|EBITDA|"
                        r"PBDIT|PBIDT|EBIT|EPS|earnings|profits?|"
                        # English/IFRS/US-GAAP profit lines that use the word "income" (§27 — the global
                        # issuer, not only the Indian PBT/PBDIT forms below); bounded so a bare "income"
                        # (e.g. "fixed income", "rental income") does NOT count and mask a real §9 mismatch.
                        r"(?:net|operating|pre[\s-]?tax|post[\s-]?tax|after[\s-]?tax|segment|divisional|core|underlying|comprehensive)[\s-]?income|"
                        r"income\s+before\s+tax|"
                        r"PBIT|PBT|EBT|PAT)\b", re.I)
_BN_CITE = re.compile(r"\[[^\]]*\]|`[^`]*`|\([^()]*\.md[^()]*\)|\b[\w/-]+\.md\b")
# A metric word used as a document/event/source reference, not as the metric itself ("the FY24 earnings
# release", "per the earnings module", "earnings call commentary"). Stripped before family detection so
# such prose cannot inject the profit/cash-flow family into a revenue-only history cell (and mask the
# §9 mismatch the check exists to catch). Deliberately narrow — unlisted collocations stay lenient.
_BN_NONMETRIC = re.compile(r"\bearnings\s+(?:release|releases|call|calls|module|modules|report|reports|"
                           r"presentations?|season|day|days|update|updates|transcripts?|commentary|"
                           r"decks?|slides?|note|notes)\b", re.I)
_BN_PROXY = re.compile(r"\bproxy\b\s*[:\-—–]?\s*(.*)", re.I)


def _bn_families(text):
    t = _BN_NONMETRIC.sub(" ", _BN_CITE.sub(" ", text or ""))
    fam = set()
    if _BN_REVENUE.search(t):
        fam.add("revenue")
    if _BN_PROFIT.search(t):
        fam.add("profit/cash-flow")
    return fam


def _bn_rows(md):
    """Yield (implied_cell, history_cell, basis_cell_or_None) for every data row of every table whose
    header carries an 'Implied Requirement' column and a separate 'History' column."""
    lines = (md or "").splitlines()
    i = 0
    while i < len(lines):
        ln = lines[i]
        if not (ln.lstrip().startswith("|") and _BN_IMPLIED_HEAD.search(ln)):
            i += 1
            continue
        head = _bj_cells(ln)
        ii = next((k for k, c in enumerate(head) if _BN_IMPLIED_HEAD.search(c)), None)
        hi = next((k for k, c in enumerate(head) if k != ii and _BN_HIST_HEAD.search(c)), None)
        bi = next((k for k, c in enumerate(head) if _BN_BASIS_HEAD.search(c)), None)
        i += 1
        if hi is None:
            continue
        if i < len(lines) and _BN_DELIM.match(lines[i]):
            i += 1
        while i < len(lines) and lines[i].lstrip().startswith("|"):
            cells = _bj_cells(lines[i])
            i += 1
            if len(cells) <= max(ii, hi):
                continue
            yield cells[ii], cells[hi], (cells[bi] if bi is not None and bi < len(cells) else None)


def eval_bn_reverse_dcf_base_rate_unit(decision_date, reverse_dcf_md):
    """Core of check BN. `reverse_dcf_md` = text of valuation/05_reverse-dcf.md (or None).
    Returns None (not applicable: predates BN_DATE, no orb, or no Implied-vs-Achievable table),
    [] (clean), or [finding, ...] (a violation)."""
    if not (isinstance(decision_date, str) and decision_date >= BN_DATE):
        return None
    if not reverse_dcf_md:
        return None
    rows = list(_bn_rows(reverse_dcf_md))
    if not rows:
        return None
    hits = []
    for implied, history, basis in rows:
        _imp = _BN_CITE.sub(" ", implied)
        _is_growth = bool(_BN_STRONG_GROWTH.search(_imp)) or (
            bool(_BN_GROWTH.search(_imp)) and not _BN_LEVEL.search(_imp))
        if not _is_growth:
            continue  # a level / margin / ROE / duration row (incl. one carrying only a bare
            # time-adverb like "annually"): its base rate is not a growth rate
        f_imp, f_hist = _bn_families(implied), _bn_families(history)
        if not f_imp or not f_hist or (f_imp & f_hist):
            continue
        m = _BN_PROXY.search(basis or "")
        if m and len(re.findall(r"[A-Za-z]{3,}", m.group(1))) >= 3:
            continue  # declared substitute, with a reason
        hits.append(
            f"§9 base-rate unit mismatch: reverse-DCF implied requirement {implied[:90]!r} is a "
            f"{'/'.join(sorted(f_imp))} growth claim but its history cell names only "
            f"{'/'.join(sorted(f_hist))} ({history[:110]!r}) — test it against the same metric, level "
            f"and period, or declare 'proxy: <metric> — <why>' in the Base-rate basis column")
    return hits
