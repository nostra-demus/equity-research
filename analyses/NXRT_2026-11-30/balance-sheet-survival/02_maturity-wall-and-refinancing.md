# Maturity Wall & Refinancing — NXRT

## 1. Maturity Schedule

NXRT is a US GAAP, USD-reporting multifamily REIT. Amounts are USD millions of **contractual principal** at 30 September 2026; they therefore differ from the $1,591.153m carrying-debt balance used for strict net debt in `01`. The filing's maturity schedule includes scheduled amortization as well as maturity payments. [Q3 2026 Form 10-Q, Note 4—Debt, pp. 8–10]

| Period | Amount Due | % of Total Debt | Instrument(s) | Source |
|---|---:|---:|---|---|
| Within 12 months (to 30 Sep 2027) | $0.000 | 0.00% | None scheduled | [Q3 2026 Form 10-Q, Note 4—Schedule of Debt Maturities, p. 10]
| Year 2 (1 Oct 2027–30 Sep 2028) | $79.145 | 4.88% | Secured OP credit facility due 30 Jun 2028; a one-year extension is conditional, not assumed | [Q3 2026 Form 10-Q, Note 4—Credit Facility and Schedule of Debt Maturities, pp. 10–11]
| Year 3 (1 Oct 2028–30 Sep 2029) | $33.817 | 2.08% | Residences at West Place fixed-rate mortgage due 1 Oct 2028 | [Q3 2026 Form 10-Q, Note 4—Mortgage Debt and Schedule of Debt Maturities, pp. 8–10]
| Year 4 (1 Oct 2029–30 Sep 2030) | $0.000 | 0.00% | None scheduled | [Q3 2026 Form 10-Q, Note 4—Schedule of Debt Maturities, p. 10]
| Year 5 (1 Oct 2030–30 Sep 2031) | $0.000 | 0.00% | None scheduled | [Q3 2026 Form 10-Q, Note 4—Schedule of Debt Maturities, p. 10]
| Thereafter | $1,509.712 | 93.04% | $813.545 due 1 Oct 2031 + $655.880 due 1 Dec 2031 + $40.287 Sedona mortgage due 1 Feb 2033 | [Q3 2026 Form 10-Q, Note 4—Mortgage Debt and Schedule of Debt Maturities, pp. 8–10]
| **Total** | **$1,622.674** | **100.00%** | **$1,543.529 mortgages + $79.145 credit facility** | [Q3 2026 Form 10-Q, Note 4—Debt, pp. 8–10]

The source-bound CIQ sidecar reports its `debt_maturity_wall` fact as `present`: “dated debt 1,591 of 1,591 total principal by maturity — 2028 122; 2031 1,469; nearest 2028-06-30, WAM ~5.6y from 2025-12-31; 1,557 floating / 34 fixed,” sourced to `CIQ Financials→Capital Structure Details (latest as-reported block: Principal Due × Maturity × Floating Rate; leases carry no maturity)`. That workbook block is FY2025, whereas the Q3 2026 filing is later and primary. Its $1,591m total and $122m 2028 bucket materially differ from the current filing's $1,622.674m contractual total and $112.962m 2028 bucket; the $31.5m total gap is similar in size to the filing's financing-cost/fair-value carrying adjustment, but the $9.0m maturity-bucket gap is not reconciled from available data. The current filing is used for this schedule; the two bases are not blended. [Frozen `ciq_facts.json`, `debt_maturity_wall`, status `present`, source_ref as quoted; Capital IQ Financials workbook, Capital Structure Details, FY2025; Q3 2026 Form 10-Q, Note 4—Debt, pp. 8–10]

The frozen-generation Q3 2026 Form 10-Q source and the Capital IQ Capital Structure Details sheet each carry the literal `numeric_reading_check` token `warnings: []`; its scope is `repeated monetary separator patterns only; not semantic verification`. The corpus has no labelled extractor annotation for either source, so there is no warning token, extract reference, or LF-line/Unicode-column span to carry forward. This limited empty check is not proof that every amount is correct. [Frozen generation `manifest.json`, Q3 2026 Form 10-Q and Capital Structure Details `numeric_reading_check`; frozen generation `corpus.txt`]

## 2. Maturity Profile Metrics

| Metric | Value |
|---|---:|
| Weighted-average maturity (years) | 4.88 years |
| % due within 12 months | 0.00% = $0.000 / $1,622.674 |
| % due within 24 months | 4.88% = $79.145 / $1,622.674 |
| % due within 36 months | 6.96% = $112.962 / $1,622.674 |
| Largest single maturity year (and amount) | 2031: $1,469.425 (90.56% of total) |

Weighted-average maturity (WAM) is the debt-weighted time until principal falls due: `[(79.145 × 1.75) + (33.817 × 2.00) + (813.545 × 5.00) + (655.880 × 5.17) + (40.287 × 6.34)] / 1,622.674 = 4.88 years`, measured from 30 September 2026 to the filed contractual dates. A 4.88-year average therefore hides a highly concentrated 2031 wall rather than a smooth annual ladder. [Q3 2026 Form 10-Q, Note 4—Mortgage Debt and Schedule of Debt Maturities, pp. 8–10]

## 3. Rate Exposure

| Metric | Value | Source |
|---|---:|---|
| Fixed-rate share | 2.08% = $33.817 / $1,622.674 contractual principal | [Q3 2026 Form 10-Q, Note 4—Mortgage Debt, pp. 8–9] |
| Floating-rate share | 97.92% = $1,588.857 / $1,622.674 contractual principal | [Q3 2026 Form 10-Q, Note 4—Debt; Item 3—Market Risk, pp. 8–10, 42] |
| Weighted-average coupon | 4.89% reported weighted-average rate on total indebtedness; this is a current all-in rate, not a fixed contractual coupon | [Q3 2026 Form 10-Q, Item 3—Market Risk, p. 42] |
| Current market refi rate (matching tenor) | 5.89%–6.29% indicative Freddie Mac Optigo conventional multifamily rate for 5–10-year fixed debt; 10-year UST 4.94% as of 27 Nov 2026 | [Web: Commercial.Mortgage, “Commercial mortgage rates today,” 2026-11-30, indicative/unverified; underlying public spread indication dated 2026-10-22] |
| Estimated refi cost step-up (bps) | +100 to +140bp; midpoint +120bp = 6.09% midpoint market proxy − 4.89% current rate | [Q3 2026 Form 10-Q, Item 3—Market Risk, p. 42; Web: Commercial.Mortgage, 2026-11-30, indicative/unverified] |

The legal fixed/floating split understates the protection only if derivatives are ignored: $192.5m of swaps effectively fixed part of the floating mortgage balance at a 2.68% weighted-average rate, while $1.5bn of mortgage debt has SOFR caps at an 8.01% weighted-average strike. Swaps do not reduce debt, and caps limit a severe rise rather than fix current cost. The filing says a 25bp SOFR increase before caps would add about $3.490m to annual interest expense after the then-existing swaps; the Q3 call says $717.5m of older swaps near 1.14% reset or rolled off in September, leaving the $192.5m balance. [Q3 2026 Form 10-Q, Note 5—Derivative Financial Instruments, pp. 10–12; Item 3—Market Risk, p. 42; Q3 2026 earnings-call transcript, prepared remarks, p. 4]

The 5.89%–6.29% range is a market proxy, not an NXRT term sheet. It assumes refinancing into agency-like, fixed-rate multifamily debt; actual proceeds, collateral requirements, rate and availability will depend on property values, NOI, leverage and lender appetite in 2028–31. The call's 4.75% adjusted rate at quarter-end uses a different derivative treatment from the filing's 4.89% total-debt rate, so the two are not averaged. [Q3 2026 Form 10-Q, Item 3—Market Risk, p. 42; Q3 2026 earnings-call transcript, prepared remarks, p. 4]

## 4. Refinancing Exposure

**Cash-finance-cost bridge.** Latest TTM reported FCF is **$(37.997)m = CFO $74.386m − total real-estate additions $112.383m**. This is a backward-looking cash measure, not a forecast, and its capex line does not separate maintenance, value-add spending and acquisitions. The deterministic CIQ sidecar's `ltm_ocf_m` fact is `present` at $74.4m, sourced to `CIQ Financials→Cash Flow 'Cash from Ops.' [LTM 12 months Sep-30-2026]`, which reconciles to the $74.386m calculation after rounding; its $72.7m levered-FCF fact is a different, after-interest vendor measure and is not substituted. The filing reports $59.258m of cash interest paid in 9M 2026, but does not separately identify that payment's cash-flow classification; with no cash-interest payment shown in investing or financing cash flows, reported FCF is left unadjusted rather than charging cash interest a second time. Cash finance costs absent from the selected FCF are therefore **not assessable**, and FCF is not used as proof of self-funding. [Q3 2026 Form 10-Q, Consolidated Statements of Cash Flows, p. 5; Capital IQ Financials workbook, Cash Flow sheet, LTM Sep-2026; Frozen `ciq_facts.json`, `ltm_ocf_m` and `levered_fcf_m`, status `present`; Earnings Quality, Section 1]

### Refi Funding Plan (no speculation)

| Source of repayment for next-24m maturities | Amount | Evidence |
|---|---:|---|
| Cash on hand | $15.803 | Cash and equivalents at 30 Sep 2026; restricted cash is excluded. [Q3 2026 Form 10-Q, Consolidated Balance Sheets, p. 1] |
| Forecast FCF (or recent run-rate, labeled) | $(37.997) recent TTM reported FCF; **not a forecast** | CFO $74.386 − total real-estate additions $112.383; negative reported FCF cannot fund the $79.145m June 2028 maturity. [Q3 2026 Form 10-Q, Statements of Cash Flows, p. 5; Capital IQ Financials workbook, Cash Flow sheet, LTM Sep-2026] |
| Revolver availability (only if availability known) | $118.855 available | Known available borrowing under the $200m credit facility, after $79.145m drawn and $2.0m L/C. It is committed capacity as of 30 Sep 2026, but the facility itself matures 30 Jun 2028 and cannot be treated as repayment of its own maturity without an extension or replacement. [Q3 2026 Form 10-Q, Note 4—Credit Facility, p. 10] |
| Asset-sale proceeds (only if announced / authorized) | Unknown — no amount credited | Management discussed broker opinions and possible sales, but no signed sale, authorised proceeds or timing is disclosed. [Q3 2026 earnings-call transcript, Q&A, pp. 10–11] |
| New debt issuance (only if committed / announced) | Unknown — no committed issuance disclosed | The filing discloses only the existing facility and mortgages; no committed replacement financing is disclosed. [Q3 2026 Form 10-Q, Note 4—Debt, pp. 8–10] |

There is no scheduled principal due in the next 12 months, but $79.145m of the OP facility matures within 24 months on 30 June 2028. Cash plus the backward-looking TTM FCF is negative $22.194m ($15.803m − $37.997m), so the next-24-month maturity is not self-funded on this reported-FCF basis; the known $118.855m facility availability is not a solution unless the facility is extended or replaced because it matures on the same date. NXRT did open this $200m JPM facility in July 2025 and had $118.9m available at quarter-end, but a current rating-agency report or rating posture is not in the frozen pool. With 97.92% legal floating exposure, rate movements reprice nearly the entire principal base; the disclosed 25bp sensitivity is $3.490m a year before caps. **Conclusion: exposed — depends on open markets.** [Q3 2026 Form 10-Q, Note 4—Credit Facility, p. 10; Item 3—Market Risk, p. 42; Frozen generation `manifest.json`, source inventory]

## 5. Refinancing Read

The first contractual maturity is the $79.145m facility on 30 June 2028, followed by $33.817m on 1 October 2028, but the central refinancing event is the $1,469.425m, 90.56%-of-debt 2031 mortgage concentration; a present-day agency-like fixed-rate proxy is 100–140bp above NXRT's 4.89% current all-in rate. [Q3 2026 Form 10-Q, Note 4—Debt and Item 3—Market Risk, pp. 8–10, 42; Web: Commercial.Mortgage, 2026-11-30, indicative/unverified]

The biggest refinancing risk is not a 2027 principal wall but the combination of negative reported TTM FCF, $15.803m cash, high legal floating exposure and a 2031 wall that will need secured-lending access, property-sale proceeds or substantial cash retention; no committed replacement financing or asset-sale proceeds are disclosed. [Q3 2026 Form 10-Q, Consolidated Balance Sheets and Statements of Cash Flows, pp. 1, 5; Note 4—Debt, pp. 8–10]

Under the stipulated 12-month market closure with no new unsecured issuance, NXRT survives the **narrow principal-maturity test** because $0 is scheduled to mature and $134.658m of cash plus known facility availability exceeds that amount; this assumes continued covenant compliance and that the $118.855m facility availability remains drawable, and it is not evidence that the company is self-funded for all operating, capex, interest and distribution needs. [Q3 2026 Form 10-Q, Consolidated Balance Sheets, p. 1; Note 4—Credit Facility and Schedule of Debt Maturities, p. 10]
