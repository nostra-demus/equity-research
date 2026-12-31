// The larger companies of the Korea Exchange in English, each with its industry in the words the themes use, so that
// they sit in the same industries as the US-listed ones. Our own filing: the regulator's files are in Korean and their
// industry is a statistics code. One per line: code, the name in the regulator's files, English name, industry, and the
// US ticker where the same company also trades there. A line counts only while the regulator still has that name under
// that code (korea-facts.ts), so a code that passes to another company is never given the old one's name.
export const KOREA_COMPANIES = `
005930 삼성전자|Samsung Electronics|Semiconductors
000660 SK하이닉스|SK Hynix|Semiconductors|SKHY
000990 DB하이텍|DB HiTek|Semiconductors
067310 하나마이크론|Hana Micron|Semiconductors
080220 제주반도체|Jeju Semiconductor|Semiconductors
440110 파두|FADU|Semiconductors
042700 한미반도체|Hanmi Semiconductor|Semiconductor Equipment & Materials
058470 리노공업|LEENO Industrial|Semiconductor Equipment & Materials
240810 원익IPS|Wonik IPS|Semiconductor Equipment & Materials
036930 주성엔지니어링|Jusung Engineering|Semiconductor Equipment & Materials
039030 이오테크닉스|EO Technics|Semiconductor Equipment & Materials
403870 HPSP|HPSP|Semiconductor Equipment & Materials
357780 솔브레인|Soulbrain|Semiconductor Equipment & Materials
005290 동진쎄미켐|Dongjin Semichem|Semiconductor Equipment & Materials
095340 ISC|ISC|Semiconductor Equipment & Materials
084370 유진테크|Eugene Technology|Semiconductor Equipment & Materials
319660 피에스케이|PSK|Semiconductor Equipment & Materials
031980 피에스케이홀딩스|PSK Holdings|Semiconductor Equipment & Materials
089030 테크윙|Techwing|Semiconductor Equipment & Materials
064760 티씨케이|Tokai Carbon Korea|Semiconductor Equipment & Materials
166090 하나머티리얼즈|Hana Materials|Semiconductor Equipment & Materials
074600 원익QnC|Wonik QnC|Semiconductor Equipment & Materials
003160 디아이|DI Corporation|Semiconductor Equipment & Materials
131290 티에스이|TSE|Semiconductor Equipment & Materials
183300 코미코|KoMiCo|Semiconductor Equipment & Materials
281820 케이씨텍|KCTech|Semiconductor Equipment & Materials
195870 해성디에스|Haesung DS|Semiconductor Equipment & Materials
009150 삼성전기|Samsung Electro-Mechanics|Electronic Components
011070 LG이노텍|LG Innotek|Electronic Components
007660 이수페타시스|Isu Petasys|Electronic Components
222800 심텍|Simmtech|Electronic Components
353200 대덕전자|Daeduck Electronics|Electronic Components
213420 덕산네오룩스|Duksan Neolux|Electronic Components
178320 서진시스템|Seojin System|Electronic Components
020150 롯데에너지머티리얼즈|Lotte Energy Materials|Electronic Components
098460 고영|Koh Young Technology|Scientific & Technical Instruments
140860 파크시스템스|Park Systems|Scientific & Technical Instruments
066570 LG전자|LG Electronics|Consumer Electronics
034220 LG디스플레이|LG Display|Consumer Electronics|LPL
032500 케이엠더블유|KMW|Communication Equipment
218410 RFHIC|RFHIC|Communication Equipment
189300 인텔리안테크|Intellian Technologies|Communication Equipment
018260 삼성에스디에스|Samsung SDS|Information Technology Services
307950 현대오토에버|Hyundai AutoEver|Information Technology Services
064400 LG씨엔에스|LG CNS|Information Technology Services
022100 포스코DX|POSCO DX|Information Technology Services
012510 더존비즈온|Douzone Bizon|Software - Application
035420 NAVER|Naver|Internet Content & Information
035720 카카오|Kakao|Internet Content & Information
067160 SOOP|SOOP|Internet Content & Information
259960 크래프톤|Krafton|Electronic Gaming & Multimedia
036570 NC|NC|Electronic Gaming & Multimedia
251270 넷마블|Netmarble|Electronic Gaming & Multimedia
263750 펄어비스|Pearl Abyss|Electronic Gaming & Multimedia
462870 시프트업|Shift Up|Electronic Gaming & Multimedia
293490 카카오게임즈|Kakao Games|Electronic Gaming & Multimedia
112040 위메이드|Wemade|Electronic Gaming & Multimedia
352820 하이브|HYBE|Entertainment
041510 에스엠|SM Entertainment|Entertainment
035900 JYP Ent.|JYP Entertainment|Entertainment
122870 와이지엔터테인먼트|YG Entertainment|Entertainment
035760 CJ ENM|CJ ENM|Entertainment
030000 제일기획|Cheil Worldwide|Advertising Agencies
017670 SK텔레콤|SK Telecom|Telecom Services|SKM
030200 케이티|KT Corporation|Telecom Services|KT
032640 LG유플러스|LG Uplus|Telecom Services
373220 LG에너지솔루션|LG Energy Solution|Electrical Equipment & Parts
006400 삼성SDI|Samsung SDI|Electrical Equipment & Parts
267260 HD현대일렉트릭|HD Hyundai Electric|Electrical Equipment & Parts
298040 효성중공업|Hyosung Heavy Industries|Electrical Equipment & Parts
010120 엘에스일렉트릭|LS Electric|Electrical Equipment & Parts
006260 LS|LS Corp|Electrical Equipment & Parts
001440 대한전선|Taihan Cable & Solution|Electrical Equipment & Parts
062040 산일전기|Sanil Electric|Electrical Equipment & Parts
103590 일진전기|Iljin Electric|Electrical Equipment & Parts
033100 제룡전기|Cheryong Electric|Electrical Equipment & Parts
229640 LS에코에너지|LS Eco Energy|Electrical Equipment & Parts
000500 가온전선|Gaon Cable|Electrical Equipment & Parts
336260 두산퓨얼셀|Doosan Fuel Cell|Electrical Equipment & Parts
112610 씨에스윈드|CS Wind|Electrical Equipment & Parts
034020 두산에너빌리티|Doosan Enerbility|Specialty Industrial Machinery
454910 두산로보틱스|Doosan Robotics|Specialty Industrial Machinery
277810 레인보우로보틱스|Rainbow Robotics|Specialty Industrial Machinery
108490 로보티즈|Robotis|Specialty Industrial Machinery
017800 현대엘리베이터|Hyundai Elevator|Specialty Industrial Machinery
083650 비에이치아이|BHI|Specialty Industrial Machinery
137400 피엔티|People & Technology|Specialty Industrial Machinery
329180 HD현대중공업|HD Hyundai Heavy Industries|Specialty Industrial Machinery
009540 HD한국조선해양|HD Korea Shipbuilding & Offshore Engineering|Specialty Industrial Machinery
042660 한화오션|Hanwha Ocean|Specialty Industrial Machinery
010140 삼성중공업|Samsung Heavy Industries|Specialty Industrial Machinery
443060 HD현대마린솔루션|HD Hyundai Marine Solution|Specialty Industrial Machinery
071970 HD현대마린엔진|HD Hyundai Marine Engine|Specialty Industrial Machinery
082740 한화엔진|Hanwha Engine|Specialty Industrial Machinery
100090 SK오션플랜트|SK Oceanplant|Specialty Industrial Machinery
241560 두산밥캣|Doosan Bobcat|Farm & Heavy Construction Machinery
267270 HD건설기계|HD Construction Equipment|Farm & Heavy Construction Machinery
012450 한화에어로스페이스|Hanwha Aerospace|Aerospace & Defense
064350 현대로템|Hyundai Rotem|Aerospace & Defense
079550 LIG디펜스앤에어로스페이스|LIG Nex1|Aerospace & Defense
047810 한국항공우주|Korea Aerospace Industries|Aerospace & Defense
272210 한화시스템|Hanwha Systems|Aerospace & Defense
099320 쎄트렉아이|Satrec Initiative|Aerospace & Defense
003570 SNT다이내믹스|SNT Dynamics|Aerospace & Defense
103140 풍산|Poongsan|Metal Fabrication
000720 현대건설|Hyundai Engineering & Construction|Engineering & Construction
028050 삼성E&A|Samsung E&A|Engineering & Construction
047040 대우건설|Daewoo Engineering & Construction|Engineering & Construction
006360 GS건설|GS Engineering & Construction|Engineering & Construction
375500 DL이앤씨|DL E&C|Engineering & Construction
052690 한전기술|KEPCO Engineering & Construction|Engineering & Construction
051600 한전KPS|KEPCO Plant Service & Engineering|Engineering & Construction
294870 IPARK현대산업개발|HDC Hyundai Development|Residential Construction
005380 현대자동차|Hyundai Motor|Auto Manufacturers
000270 기아|Kia|Auto Manufacturers
012330 현대모비스|Hyundai Mobis|Auto Parts
204320 HL만도|HL Mando|Auto Parts
161390 한국타이어앤테크놀로지|Hankook Tire & Technology|Auto Parts
000240 한국앤컴퍼니|Hankook & Company|Auto Parts
018880 한온시스템|Hanon Systems|Auto Parts
011210 현대위아|Hyundai Wia|Auto Parts
005850 에스엘|SL Corporation|Auto Parts
073240 금호타이어|Kumho Tire|Auto Parts
005490 POSCO홀딩스|POSCO Holdings|Steel|PKX
004020 현대제철|Hyundai Steel|Steel
001430 세아베스틸지주|SeAH Besteel Holdings|Steel
010130 고려아연|Korea Zinc|Other Industrial Metals & Mining
000670 영풍|Young Poong|Other Industrial Metals & Mining
051910 LG화학|LG Chem|Chemicals
011170 롯데케미칼|Lotte Chemical|Chemicals
011780 금호석유화학|Kumho Petrochemical|Chemicals
000210 DL|DL Holdings|Chemicals
003670 포스코퓨처엠|POSCO Future M|Specialty Chemicals
247540 에코프로비엠|EcoPro BM|Specialty Chemicals
086520 에코프로|EcoPro|Specialty Chemicals
450080 에코프로머티|EcoPro Materials|Specialty Chemicals
066970 엘앤에프|L&F|Specialty Chemicals
005070 코스모신소재|Cosmo AM&T|Specialty Chemicals
078600 대주전자재료|Daejoo Electronic Materials|Specialty Chemicals
361610 SK아이이테크놀로지|SK IE Technology|Specialty Chemicals
011790 SKC|SKC|Specialty Chemicals
348370 엔켐|Enchem|Specialty Chemicals
120110 코오롱인더|Kolon Industries|Specialty Chemicals
298020 효성티앤씨|Hyosung TNC|Specialty Chemicals
298050 HS효성첨단소재|HS Hyosung Advanced Materials|Specialty Chemicals
285130 SK케미칼|SK Chemicals|Specialty Chemicals
002380 케이씨씨|KCC|Specialty Chemicals
457190 이수스페셜티케미컬|Isu Specialty Chemical|Specialty Chemicals
009830 한화솔루션|Hanwha Solutions|Solar
010060 OCI홀딩스|OCI Holdings|Solar
322000 HD현대에너지솔루션|HD Hyundai Energy Solutions|Solar
475150 SK이터닉스|SK Eternix|Utilities - Renewable
096770 SK이노베이션|SK Innovation|Oil & Gas Refining & Marketing
010950 S-Oil|S-Oil|Oil & Gas Refining & Marketing
078930 GS|GS Holdings|Oil & Gas Refining & Marketing
018670 SK가스|SK Gas|Oil & Gas Refining & Marketing
015760 한국전력공사|Korea Electric Power|Utilities - Regulated Electric|KEP
036460 한국가스공사|Korea Gas|Utilities - Regulated Gas
207940 삼성바이오로직스|Samsung Biologics|Drug Manufacturers - Specialty & Generic
068270 셀트리온|Celltrion|Drug Manufacturers - Specialty & Generic
0126Z0 삼성에피스홀딩스|Samsung Epis Holdings|Drug Manufacturers - Specialty & Generic
000100 유한양행|Yuhan|Drug Manufacturers - Specialty & Generic
128940 한미약품|Hanmi Pharmaceutical|Drug Manufacturers - Specialty & Generic
008930 한미사이언스|Hanmi Science|Drug Manufacturers - Specialty & Generic
326030 에스케이바이오팜|SK Biopharmaceuticals|Drug Manufacturers - Specialty & Generic
069620 대웅제약|Daewoong Pharmaceutical|Drug Manufacturers - Specialty & Generic
185750 종근당|Chong Kun Dang Pharmaceutical|Drug Manufacturers - Specialty & Generic
006280 녹십자|GC Biopharma|Drug Manufacturers - Specialty & Generic
237690 에스티팜|ST Pharm|Drug Manufacturers - Specialty & Generic
214450 파마리서치|PharmaResearch|Drug Manufacturers - Specialty & Generic
145020 휴젤|Hugel|Drug Manufacturers - Specialty & Generic
196170 알테오젠|Alteogen|Biotechnology
028300 HLB|HLB|Biotechnology
141080 리가켐바이오|LigaChem Biosciences|Biotechnology
298380 에이비엘바이오|ABL Bio|Biotechnology
302440 SK바이오사이언스|SK Bioscience|Biotechnology
087010 펩트론|Peptron|Biotechnology
310210 보로노이|Voronoi|Biotechnology
347850 디앤디파마텍|D&D Pharmatech|Biotechnology
226950 올릭스|OliX Pharmaceuticals|Biotechnology
475830 오름테라퓨틱|Orum Therapeutics|Biotechnology
214150 클래시스|Classys|Medical Devices
328130 루닛|Lunit|Health Information Services
090430 아모레퍼시픽|Amorepacific|Household & Personal Products
002790 아모레퍼시픽홀딩스|Amorepacific Holdings|Household & Personal Products
051900 LG생활건강|LG H&H|Household & Personal Products
278470 에이피알|APR|Household & Personal Products
192820 코스맥스|Cosmax|Household & Personal Products
161890 한국콜마|Kolmar Korea|Household & Personal Products
483650 달바글로벌|d'Alba Global|Household & Personal Products
257720 실리콘투|Silicon2|Household & Personal Products
021240 코웨이|Coway|Furnishings, Fixtures & Appliances
033780 케이티앤지|KT&G|Tobacco
097950 CJ제일제당|CJ CheilJedang|Packaged Foods
003230 삼양식품|Samyang Foods|Packaged Foods
004370 농심|Nongshim|Packaged Foods
007310 오뚜기|Ottogi|Packaged Foods
006040 동원산업|Dongwon Industries|Packaged Foods
271560 오리온|Orion|Confectioners
280360 롯데웰푸드|Lotte Wellfood|Confectioners
005300 롯데칠성음료|Lotte Chilsung Beverage|Beverages - Non-Alcoholic
000080 하이트진로|HiteJinro|Beverages - Wineries & Distilleries
383220 F&F|F&F|Apparel Manufacturing
081660 미스토홀딩스|Misto Holdings|Footwear & Accessories
139480 이마트|Emart|Discount Stores
004170 신세계|Shinsegae|Department Stores
023530 롯데쇼핑|Lotte Shopping|Department Stores
069960 현대백화점|Hyundai Department Store|Department Stores
282330 BGF리테일|BGF Retail|Grocery Stores
007070 GS리테일|GS Retail|Grocery Stores
008770 호텔신라|Hotel Shilla|Specialty Retail
035250 강원랜드|Kangwon Land|Resorts & Casinos
034230 파라다이스|Paradise|Resorts & Casinos
032350 롯데관광개발|Lotte Tour Development|Resorts & Casinos
012750 에스원|S-1|Security & Protection Services
089860 롯데렌탈|Lotte Rental|Rental & Leasing Services
011200 HMM|HMM|Marine Shipping
028670 팬오션|Pan Ocean|Marine Shipping
003490 대한항공|Korean Air|Airlines
180640 한진칼|Hanjin KAL|Airlines
020560 아시아나항공|Asiana Airlines|Airlines
086280 현대글로비스|Hyundai Glovis|Integrated Freight & Logistics
000120 CJ대한통운|CJ Logistics|Integrated Freight & Logistics
105560 KB금융|KB Financial Group|Banks - Regional|KB
055550 신한지주|Shinhan Financial Group|Banks - Regional|SHG
086790 하나금융지주|Hana Financial Group|Banks - Regional
316140 우리금융지주|Woori Financial Group|Banks - Regional|WF
024110 기업은행|Industrial Bank of Korea|Banks - Regional
138930 BNK금융지주|BNK Financial Group|Banks - Regional
139130 iM금융지주|iM Financial Group|Banks - Regional
175330 JB금융지주|JB Financial Group|Banks - Regional
323410 카카오뱅크|KakaoBank|Banks - Regional
279570 케이뱅크|K bank|Banks - Regional
377300 카카오페이|Kakao Pay|Credit Services
029780 삼성카드|Samsung Card|Credit Services
032830 삼성생명|Samsung Life Insurance|Insurance - Life
088350 한화생명|Hanwha Life Insurance|Insurance - Life
000810 삼성화재해상보험|Samsung Fire & Marine Insurance|Insurance - Property & Casualty
005830 DB손해보험|DB Insurance|Insurance - Property & Casualty
001450 현대해상|Hyundai Marine & Fire Insurance|Insurance - Property & Casualty
138040 메리츠금융지주|Meritz Financial Group|Insurance - Diversified
031210 서울보증보험|Seoul Guarantee Insurance|Insurance - Specialty
003690 코리안리|Korean Reinsurance|Insurance - Reinsurance
006800 미래에셋증권|Mirae Asset Securities|Capital Markets
071050 한국금융지주|Korea Investment Holdings|Capital Markets
005940 NH투자증권|NH Investment & Securities|Capital Markets
016360 삼성증권|Samsung Securities|Capital Markets
039490 키움증권|Kiwoom Securities|Capital Markets
003540 대신증권|Daishin Securities|Capital Markets
003530 한화투자증권|Hanwha Investment & Securities|Capital Markets
028260 삼성물산|Samsung C&T|Conglomerates
034730 SK|SK Inc.|Conglomerates
402340 SK스퀘어|SK Square|Conglomerates
003550 LG|LG Corp|Conglomerates
000880 한화|Hanwha Corporation|Conglomerates
000150 두산|Doosan Corporation|Conglomerates
267250 HD현대|HD Hyundai|Conglomerates
004990 롯데지주|Lotte Corporation|Conglomerates
001040 CJ|CJ Corporation|Conglomerates
004800 효성|Hyosung Corporation|Conglomerates
047050 포스코인터내셔널|POSCO International|Conglomerates
006120 SK디스커버리|SK Discovery|Conglomerates
023590 다우기술|Daou Technology|Capital Markets
036830 솔브레인홀딩스|Soulbrain Holdings|Semiconductor Equipment & Materials
111770 영원무역|Youngone|Apparel Manufacturing
009970 영원무역홀딩스|Youngone Holdings|Apparel Manufacturing
005440 현대지에프홀딩스|Hyundai GF Holdings|Conglomerates
071320 지역난방공사|Korea District Heating|Utilities - Diversified
012630 HDC|HDC Holdings|Conglomerates
000370 한화손해보험|Hanwha General Insurance|Insurance - Property & Casualty
007340 DN오토모티브|DN Automotive|Auto Parts
439260 대한조선|Daehan Shipbuilding|Specialty Industrial Machinery
003090 대웅|Daewoong|Drug Manufacturers - Specialty & Generic
014680 한솔케미칼|Hansol Chemical|Specialty Chemicals
026960 동서|Dongsuh Companies|Packaged Foods
017960 한국카본|Hankuk Carbon|Specialty Chemicals
001120 LX인터내셔널|LX International|Conglomerates
383800 LX홀딩스|LX Holdings|Conglomerates
085620 미래에셋생명|Mirae Asset Life Insurance|Insurance - Life
082640 동양생명|Tongyang Life Insurance|Insurance - Life
025540 한국단자공업|Korea Electric Terminal|Auto Parts
004490 세방전지|Sebang Global Battery|Auto Parts
171090 선익시스템|Sunic System|Semiconductor Equipment & Materials
0009K0 에임드바이오|Aimed Bio|Biotechnology
491000 리브스메드|LivsMed|Medical Devices
376900 로킷헬스케어|Rokit Healthcare|Medical Devices
032820 우리기술|Woori Technology|Specialty Industrial Machinery
010170 대한광통신|Taihan Fiberoptics|Communication Equipment
131970 두산테스나|Doosan Tesna|Semiconductors
356860 티엘비|TLB|Electronic Components
007810 코리아써키트|Korea Circuit|Electronic Components
126340 비나텍|VINATech|Electronic Components
319400 현대무벡스|Hyundai Movex|Specialty Industrial Machinery
458870 씨어스테크놀로지|Seers Technology|Medical Devices
000250 삼천당제약|Sam Chun Dang Pharm|Drug Manufacturers - Specialty & Generic
214370 케어젠|Caregen|Biotechnology
140410 메지온|Mezzion Pharma|Biotechnology
397030 에이프릴바이오|AprilBio|Biotechnology
456160 지투지바이오|G2GBIO|Biotechnology
476830 알지노믹스|Rznomics|Biotechnology
058610 에스피지|SPG|Specialty Industrial Machinery
090710 휴림로봇|Hyulim Robot|Specialty Industrial Machinery
030530 원익홀딩스|Wonik Holdings|Semiconductor Equipment & Materials
232140 와이씨|YC Corporation|Semiconductor Equipment & Materials
253590 네오셈|Neosem|Semiconductor Equipment & Materials
036540 SFA반도체|SFA Semicon|Semiconductors
101490 에스앤에스텍|S&S Tech|Semiconductor Equipment & Materials
036810 에프에스티|FST|Semiconductor Equipment & Materials
077360 덕산하이메탈|Duksan Hi-Metal|Semiconductor Equipment & Materials
281740 레이크머티리얼즈|Lake Materials|Semiconductor Equipment & Materials
060370 LS마린솔루션|LS Marine Solution|Engineering & Construction
006340 대원전선|Daewon Cable|Electrical Equipment & Parts
082920 비츠로셀|Vitzrocell|Electrical Equipment & Parts
399720 가온칩스|Gaonchips|Semiconductors
394280 오픈엣지테크놀로지|OpenEdges Technology|Semiconductors
108320 LX세미콘|LX Semicon|Semiconductors
358570 지아이이노베이션|GI Innovation|Biotechnology
009420 한올바이오파마|HanAll Biopharma|Biotechnology
039200 오스코텍|Oscotec|Biotechnology
389470 인벤티지랩|Inventage Lab|Biotechnology
068760 셀트리온제약|Celltrion Pharm|Drug Manufacturers - Specialty & Generic
086450 동국제약|Dongkook Pharmaceutical|Drug Manufacturers - Specialty & Generic
086900 메디톡스|Medytox|Drug Manufacturers - Specialty & Generic
195940 HK이노엔|HK inno.N|Drug Manufacturers - Specialty & Generic
096530 씨젠|Seegene|Diagnostics & Research
489790 한화비전|Hanwha Vision|Security & Protection Services
241710 코스메카코리아|Cosmecca Korea|Household & Personal Products
018290 브이티|VT|Household & Personal Products
181710 NHN|NHN|Software - Infrastructure
053800 안랩|AhnLab|Software - Infrastructure
042000 카페24|Cafe24|Software - Application
100790 미래에셋벤처투자|Mirae Asset Venture Investment|Asset Management
347700 스피어|Sphere Corporation|Metal Fabrication
295310 에이치브이엠|HVM|Metal Fabrication
014620 성광벤드|Sungkwang Bend|Metal Fabrication
023160 태광|TK Corporation|Metal Fabrication
100840 SNT에너지|SNT Energy|Specialty Industrial Machinery
075580 세진중공업|Sejin Heavy Industries|Specialty Industrial Machinery
056190 SFA|SFA Engineering|Specialty Industrial Machinery
383310 에코프로에이치엔|EcoPro HN|Pollution & Treatment Controls
093370 후성|Foosung|Specialty Chemicals
004000 롯데정밀화학|Lotte Fine Chemical|Specialty Chemicals
001740 SK네트웍스|SK Networks|Conglomerates
005180 빙그레|Binggrae|Packaged Foods
`

/** The last figure of a share's international number, worked out from the ones before it. */
function checked(first: string): string {
  const digits = [...first].map((c) => parseInt(c, 36)).join('')
  const sum = [...digits].reverse().reduce((s, d, i) => { const v = Number(d) * (i % 2 ? 1 : 2); return s + (v > 9 ? v - 9 : v) }, 0)
  return `${first}${(10 - sum % 10) % 10}`
}
/** `listed`: the name in the regulator's files. The ISIN of a common share is made of its code. Companies from abroad, whose
 *  codes start with 9, are left out: what trades there is a receipt, and one share can stand behind several. */
export interface KoreaCompany { code: string; listed: string; name: string; industry: string; us?: string; isin: string }
export const KOREA: KoreaCompany[] = KOREA_COMPANIES.trim().split('\n').map((line) => {
  const [listed, name, industry, us] = line.split('|'); const code = listed.slice(0, 6)
  return { code, listed: listed.slice(7), name, industry, ...(us ? { us } : {}), isin: checked(`KR7${code}00`) }
})
