# Historical test of the themes system: the rules, written before any result was opened

Asked for by the owner on 2026-12-31: has the system been tested at turning points such as 2008 and 2020, and what would it have said then? "Use only information available by each stated cutoff, preserve the historical eligible universe including delistings where possible, freeze rules before looking at outcomes, and disclose missing data, look-ahead and survivorship risks, comparisons and outcomes. Do not present a hindsight reconstruction as an actual past prediction."

This file is frozen by its commit. A later change is made in `CHANGES.md` with its time, its reason and whether results had been seen. It never replaces a line here.

## 1. What this is

**A reconstruction made on 2026-12-31. The system did not exist at any of these dates and predicted nothing.** The first themes board is from 2026-12-28.

It asks: had someone run today's rules on the documents that were public at a past date, which themes, industries and companies would have come out, and how did those do in the next 6 and 12 months, compared with simple alternatives?

It cannot show that the system is right. Seven dates is a small number, they are not independent, and the reader is a language model that knows what happened next. Section 9 lists every known way this can mislead.

## 2. The dates, and why these

The board looks 6 to 12 months ahead, and most free outlooks are published in December. So the cutoff is the last day of a year, with one exception.

| Cutoff | Why | Chosen with hindsight? |
| --- | --- | --- |
| 2007-12-31 | The last year-end before the 2008 crash. Would it have warned? | Yes |
| 2008-12-31 | In the crash. Would it have been of use near the turn? | Yes |
| 2012-12-31 | Control | No: by arithmetic, below |
| 2015-12-31 | Control | No: by arithmetic, below |
| 2019-12-31 | The last year-end before the pandemic. A shock no outlook could know | Yes |
| 2020-03-31 | In the shock. The exception to the year-end rule | Yes |
| 2021-12-31 | The last year-end before the 2022 rise in inflation and interest rates | Yes |

The two controls guard against testing only famous dates. The gap between 2008-12-31 and 2019-12-31 is cut into three equal parts (August 2012, April 2016) and the nearest year-end is taken. Nobody looked at what markets did in 2013 or 2016 to pick them.

## 3. Which documents may be used

1. Published on or before the cutoff, and no more than 183 days before it. This is the board's own limit for a vote.
2. After a break that everybody could see at the time, older forecasts are out of date. For 2008-12-31 only documents from 2008-09-15 on may vote (Lehman Brothers failed that day). For 2020-03-31 only documents from 2020-03-11 on (the World Health Organization called it a pandemic that day).
3. The date must be visible on the page, in the page's address, or in the search result of the publisher. No date, no use.
4. The page itself must have been opened. A search snippet is not a source.
5. A later article about what somebody said earlier is not allowed, however well known the call. It was written by someone who knew the ending.
6. Free pages only, and none of the sites the project may not read.

## 4. How documents are found

The same searches for each cutoff, where Y is the year of the cutoff and N the next year. For 2020-03-31, "N outlook" becomes "coronavirus outlook next 12 months April 2020" and "December Y" becomes "March 2020".

1. `N outlook strategists sectors overweight underweight December Y`
2. `where to invest in N strategists favorite sectors avoid`
3. `N stock market outlook S&P 500 target strategists December Y`
4. `N economic outlook recession forecast economists December Y`
5. `fund manager survey December Y overweight underweight sectors`
6. `N outlook oil gold commodities dollar emerging markets December Y`
7. `N outlook interest rates Federal Reserve bonds credit December Y`
8. `biggest risks for investors N December Y`
9. `N investment outlook` with, in turn, Goldman Sachs, Merrill Lynch (after 2008 also Bank of America), Morgan Stanley, JPMorgan, Citigroup, UBS, Deutsche Bank, Credit Suisse, BlackRock, Fidelity, Vanguard, PIMCO, T. Rowe Price, GMO, Oaktree

Results are opened in the order they appear when their date fits. A cutoff is done at 25 opened pages that fit, or when the searches are used up. Nobody searches for a named event of the following year, and nobody searches for people known to have been right.

## 5. Who may speak

An investment house, bank, broker, research firm, official body, or a named strategist, economist or fund manager. One house is one voice, however many people or pages. A house in today's trusted list is marked. Journalists, polls of readers and anonymous forecasts are not voices. A survey of fund managers is one voice, for what the managers say they own or prefer.

Because most houses on today's list have nothing free from those years, a press report of what a named house said is allowed, as on today's board (`access: secondary`).

## 6. From documents to industries: the votes

Each voice is recorded with what it favours, avoids or is in two minds about for the coming 6 to 12 months, in the page's own words (30 at most).

The words are put onto the 49 industries of the Ken French data library (made from CRSP, which holds every US-listed company, also those later delisted), by this table and nothing else:

| The page says | Industries |
| --- | --- |
| Energy, oil and gas, oil services | Oil |
| Coal | Coal |
| Materials, commodities producers | Chems, Steel, Mines, Paper |
| Chemicals, fertiliser / steel / mining, copper / paper | Chems / Steel / Mines / Paper |
| Gold miners, gold shares | Gold |
| Industrials | Mach, ElcEq, Aero, Trans |
| Machinery, capital goods / electrical equipment / aerospace / defence | Mach / ElcEq / Aero / Aero, Guns, Ships |
| Transport, airlines, railways, shipping | Trans |
| Engineering, construction, infrastructure, homebuilders, housing | Cnstr |
| Building materials | BldMt |
| Consumer discretionary, cyclicals | Autos, Rtail, Meals, Clths, Fun |
| Retailers / carmakers / restaurants, hotels, travel / clothing, luxury / leisure, entertainment, media | Rtail / Autos / Meals / Clths / Fun, and Books for publishers |
| Consumer staples | Food, Soda, Beer, Smoke, Hshld |
| Food / soft drinks / alcohol / tobacco / household goods | Food / Soda / Beer / Smoke / Hshld |
| Farming, agriculture | Agric, and Chems when fertiliser is named |
| Health care | Drugs, MedEq, Hlth |
| Drug makers, biotech / medical devices / hospitals, insurers of health | Drugs / MedEq / Hlth |
| Financials | Banks, Insur, Fin |
| Banks / insurers / brokers, asset managers, exchanges, private equity | Banks / Insur / Fin |
| Property, REITs | Fin holds REITs in this data and is mostly other companies, so property is recorded and not scored |
| Technology | Hardw, Softw, Chips |
| Hardware / software, internet / semiconductors, communications equipment | Hardw / Softw / Chips |
| Telecoms, communication services | Telcm (from 2018-09 "communication services" also Softw and Fun) |
| Utilities | Util |
| Defensive shares | the industries of consumer staples, health care and utilities |
| Cyclical shares | the industries of consumer discretionary, industrials, materials |
| Growth, value, large, small, foreign, emerging markets, bonds, cash, commodities themselves | recorded, not put onto an industry |

A narrower word wins over a wider one from the same voice. A voice that favours and avoids the same industry is in two minds.

**The label is the board's own rule** (`THEME_BOARD.md` section 3). An industry is

- **a likely winner** when at least 3 voices favour it, they are at least 3 in 5 of all voices on it, and fewer than 1 in 4 avoid it;
- **a likely loser** when the same holds for avoiding it;
- **divided** when at least 3 voices favour or avoid it and neither holds;
- **too few** otherwise.

## 7. Themes

A theme is a claim about the coming 6 to 12 months that at least three voices make. It gets one sentence (the proposition) that can later be found true or false, the period, the voices for and against, and the board's label. A claim with one or two voices is listed under "too few". Themes are written from the recorded votes and views alone, by the same gatherer, before any result is opened.

Separately, each voice's direction for the US stock market over the next 12 months is recorded: up, down, or not said.

After the freeze, each proposition is marked true, partly true, false or cannot be told, against official figures or dated reports, with a link.

## 8. What is measured, and against what

**Industries.** Total returns, value-weighted, with dividends, for the 12 months after the cutoff (main) and the first 6 (second). From the file `49_Industry_Portfolios_CSV.zip`, last changed 2026-12-08, SHA-256 `13935b0f6e099f8c37561e111a9c4c4e8658b9be53e52db540f96ff3c8c1522e`. A group's return is that of holding its industries, weighted by their market value at the cutoff (number of firms times average size, same file), without trading. An equal-weighted version is shown beside it.

- Main number: likely winners minus likely losers.
- Second: likely winners minus the whole market; likely losers minus the whole market.
- Share of winners above the middle industry, and of losers below it.
- If a date has no likely winner or no likely loser, the side that is there is set against the whole market, and the random groups too. A date with neither has no number and counts as not passed.

Compared with:

1. **Chance.** 10,000 random pairs of groups of the same sizes (seed 20261231). The number given is the share of random pairs that did worse. 50% is a coin toss.
2. **Following the last 12 months.** The same number of industries that rose most, minus those that rose least, up to the cutoff.
3. **The opposite of 2.**
4. **The whole market.**

**Companies.** The Screening funnel needs accounts as they were first filed, in a form a program can read. The SEC has those from mid-2009, and for nearly every company from mid-2011. So the funnel is run at 2012-12-31, 2015-12-31, 2019-12-31, 2020-03-31 and 2021-12-31. At 2007-12-31 and 2008-12-31 it cannot be run. Later filings that repeat old years are not used, because only survivors made them. There, only companies a voice named in a document are followed, with the reason given.

- Accounts: the SEC's Financial Statement Data Sets of the four quarters up to the cutoff, only reports filed on or before it. Every filer is in them, also those gone since.
- Price: the SEC's fails-to-deliver lists, which print a close for most US shares, also those later delisted. Last price in the 30 days before the cutoff.
- Companies: those that file 10-K or 10-Q, with a market value of $2bn or more at the cutoff (diluted shares of the newest report times the price). Shells and funds (SIC 6770, 6726, 6799) are left out.
- Industry: the SEC's code in the filing, put into the 49 industries by the library's own definition. The app's own list of companies is from 2026 and is not used: it would only hold survivors.
- The three number filters that are on by default, at their default levels: net income of 12 months ÷ (equity + long-term debt) at least 15% (banks and insurers: ÷ equity); price to earnings at most 30, loss makers out; sales of the latest quarter up at least 10% on a year before. A company with an unknown number stays in, as in the app. The news filter cannot be run.
- **Names** are the companies in a likely-winner industry that pass. They are listed in full.
- Result: price change over 12 and 6 months, without dividends. A share that stops trading is held at its last price, and the names are told. Splits are found from jumps in the price and corrected; a jump that cannot be explained takes the company out, and is counted.
- Compared with: every company in that list of $2bn and more, equally weighted; those that pass the funnel in any industry; those in likely-winner industries without the funnel; those in likely-loser industries.

**What would count as good, decided now.** The themes add something if winners beat losers at 5 or more of the 7 dates and the average share of random pairs beaten is 75% or more. The funnel adds something if its names beat the whole list at 4 or more of the 5 dates. Anything less is reported as "no evidence that it adds anything". Even a pass is weak evidence, for the reasons in section 9.

**Warning before a crash.** For 2007-12-31, 2019-12-31 and 2021-12-31: did a theme with at least three voices name what then hurt markets most, as a base case and not only as a risk? Answered from the frozen themes.

## 9. Known ways this can mislead

1. **The reader knows the ending.** Every agent here is a language model trained on texts about these years. It cannot forget them. Fixed searches, exact words from dated pages, a table for the industries, counting instead of judging, and a second reader limit this. They do not remove it.
2. **The rules were written in 2026**, after all of these events, by people and models who had lived through them.
3. **What is still online is not what was published.** Pages that survive, and pages that search engines show first, lean towards large outlets and perhaps towards calls that turned out well.
4. **The trusted list is of today's houses.** Firms that failed since (Lehman Brothers, Bear Stearns) are allowed as voices for that reason.
5. **Five of seven dates were picked because something happened after them.** That tells how the system does around breaks, not on an ordinary day.
6. **Seven dates, some overlapping.** 2019-12-31 and 2020-03-31 share nine months. No claim of statistical proof can be made.
7. **49 industries are coarser than the board's rows**, property and foreign shares are not scored, and US shares only are measured.
8. **Prices from the fails lists leave out dividends** and miss a company on days nobody failed to deliver. Before 2008-09-16 only fails of 10,000 shares or more are listed.
9. **No trading costs, taxes or fees.**
10. The filers' industry codes and the library's returns can be revised by their makers after the fact. The library is made from the October 2026 CRSP database.

## 10. Order of work, kept by commits

1. This file and the scoring program, committed and pushed.
2. Documents, votes and themes for each cutoff, checked by a second reader who gathered nothing, committed and pushed.
3. Only then are results opened. Until then nobody reads a return.
4. The report, with every number, also the bad ones.
