# What was tested, in which order, and what can still mislead

Written on 2026-12-31 after all results, at the owner's request. It explains the test and changes no rule, label or verdict. Times are UTC.

## The version that was tested

The rules of the app at commit `e005a58` (2026-12-31, 13:57), the newest `main` when the test began: `THEME_BOARD.md` for the labels, `ui/web/src/lib/themeScreen.ts` (blob `82a782c6`) for the filters. The app's own code was not run on the past. Its rules were written again in `score.mjs` and `names.js`, because its data do not reach back.

The Screening panel has 25 filters. Four are on when a reader opens it. Three of the four were tested, at their starting level.

| Filter | Starting level | In the test |
| --- | --- | --- |
| Return on capital, past 12 months | at least 15% | Tested |
| Price to earnings, past 12 months (not next year's), loss makers out | at most 30 | Tested |
| Sales growth, latest quarter on a year before | at least 10% | Tested |
| Bad governance news, past 90 days | none | **Not tested.** There is no archive of news from those years. In the app it can only take companies away, so the real lists would have been shorter |
| Sales rank, P/E against industry, order book, results and outlook news, share price change, plant and equipment | off | Not tested |
| The 15 a reader can add: size, margins, free cash flow, five-year growth, forecasts, debt, dividend, insiders, funds, short interest, price targets, distance from the high, lawsuits | off | Not tested |

Other differences from the app:

- A company with a number unknown stays in, as in the app. 436 of the 545 names passed that way.
- The app picks companies through a reviewed list for each theme (`screen_map.json`), with suppliers and with how each company is tied to the theme. That list is from 2026 and holds only companies that still exist. The test took every company of a likely-winner industry by the SEC's code. So **the way the app links companies to a theme was not tested.**
- US filers of 10-K and 10-Q only. The app also reads Taiwan, Europe and South Korea, and foreign companies listed in the US.
- Where two sources disagree the app shows no number. The test had one source for each number.

## The order of the work

| Time | What was fixed or opened |
| --- | --- |
| 14:16 | Rules and the scoring program, before any page was read |
| 14:43 | First company program |
| 14:57 | Themes, votes and labels of all seven dates |
| 14:59 | **Industry returns opened** |
| 15:05 | Company program corrected; company lists fixed by SHA-256. No later company price had been read |
| 15:12 | Company results |
| 15:19 | The 97 themes marked true or false |

**The company lists were fixed six minutes after the industry returns had been seen.** That is a weakness: it would have been better the other way round, and `PROTOCOL.md` section 10 did not say so. Whoever corrected the program knew by then which industries had done well.

What could not be moved by it: the likely-winner industries (fixed at 14:57), the levels of the filters, and the bar. What could: how a wrong share count is put right, which companies are taken out as impossible, that split-offs are taken out, and that the names with all three numbers known are shown as well.

To see whether it mattered, the program as it stood at 14:43 was run too, after all results (`reproduction.json`). Names against the whole list, average price change over 12 months:

| Date | 14:43 program | As reported |
| --- | --- | --- |
| End of 2012 | 24.6% against 46.7% (middle ones 24.9% against 31.8%) | 23.1% against 35.9% |
| End of 2015 | 0.6% against 11.4% | 6.2% against 10.9% |
| End of 2019 | −4.8% against 14.2% | −0.3% against 16.1% |
| End of 2021 | −26.0% against −20.7% | −26.2% against −19.6% |

Both fail at every date. The corrections made the names look better at three of the four dates and worse at one, so they did not cause the bad result. The 14:43 lists are not a second test: their sizes are wrong for hundreds of companies.

## 0 of 5, and four dates with names

The company test has five dates. At the end of March 2020 no industry was a likely winner, so there were no names and nothing to compare. By the rule written beforehand a date without a number counts as not passed. So the names beat the whole list at 0 of the 4 dates that had names, which is 0 of 5 by the rule. The bar was 4 of 5.

## The reader knew the ending

Every page was read, and every vote written down, by a language model that was trained on texts from after these dates. It knows what happened in 2008 and 2020. The second reader is a model of the same family, so it is a check on carelessness and not on hindsight. Fixed searches, exact words, a table for the industries and counting instead of judging leave it less room. How much was left was not measured, and there is no way to measure it on the past. The rules themselves were also written in 2026, by people and models who had lived through all of it.

Hindsight would be expected to flatter the result (inference). A failed test is therefore hard to blame on it, but a good number in here, such as 22 of 34 on the economy, must not be taken at its face.

## Prices

- **No price at the start.** 57, 63, 100, 110 and 96 companies with equity of more than $2bn (end of 2012, 2015, 2019, March 2020, end of 2021) had no price in the 30 days before the date that could be matched to them. They are in no list. Whether they did better or worse is not known.
- **No price afterwards.** 3, 8, 5, 3 and 11 companies are taken out and named in `names-results.json`. Most were being taken over around the date (Altera, Kansas City Southern). A few changed name and number at once and are still there (Isis to Ionis, BB&T to Truist): the program did not follow them.
- **Delisted companies are in**, held at their last price: 31, 61, 46, 43 and 57 in the whole lists. A last price can be from before the final loss, so a bankruptcy can look better than it was.
- **Split-offs.** A company that gave its holders a part of itself is taken out when its price fell by more than 28% on it: 6, 6, 9, 7 and 3. Smaller ones are not corrected and look worse than they were: Danaher in 2016, Exelon and AT&T in 2022 are known. Others can be there. The jumps of March to June 2020 were not checked one by one.
- **Price only.** Company figures and the S&P 500 fund (SPY) beside them leave out dividends. The industry returns have them in. So the two parts must not be compared with each other. Names and whole list are measured alike, but at the ends of 2012, 2019 and 2021 the names hold many property and mortgage trusts, which pay out much, so price alone treats them somewhat worse. To turn a date the names would have needed 4.7 to 16.4 points more dividend in the year than the list, which is not plausible for lists of this kind (inference, dividends were not collected).
- No costs, taxes or fees.

## Companies named in pages of 2007 and 2008

`source-named-2007-2008.json` is **not a screening result** and is in no count here. The filters could not be run for those years. It follows the companies that somebody praised in a page of that time.

## What a second run showed

`names-check.js` ran the saved programs again from start to end, with the network closed, on the data the browser had kept. All 542 names that could be followed and their results came out the same. One line in the wider lists differed, and the reason is found: see `reproduction.json`. What is still not checked by a second person or program: the taking apart of the SEC's files, the hand-made list of splits, and the reading of the pages.

## What this is and is not

A reconstruction made on 2026-12-31 with today's rules. The system did not exist at these dates and predicted nothing. Seven dates cannot prove that it works, or that it never does. The first real prediction that can be scored is the board of 2026-12-28: see `prospective/`.
