// The larger companies of the Korea Exchange in English, each with its industry in the words the themes use, so that
// they sit in the same industries as the US-listed ones. Our own filing: the regulator's files are in Korean and their
// industry is a statistics code. One per line: the ticker (KS for the main market, KQ for Kosdaq), the name in the
// regulator's files, the English name, the industry, and the US ticker where the same company also trades there.
//
// Read against the regulator's files of 29 December 2026. A line counts only while they have that name and that market for
// the code (korea-facts.ts). Companies from abroad, whose codes start with 9, are not here: what trades is a receipt, and one
// share can stand behind several.
export const KOREA_COMPANIES = `
005930.KS 삼성전자|Samsung Electronics|Semiconductors
000660.KS SK하이닉스|SK Hynix|Semiconductors|SKHY
000990.KS DB하이텍|DB HiTek|Semiconductors
067310.KQ 하나마이크론|Hana Micron|Semiconductors
080220.KQ 제주반도체|Jeju Semiconductor|Semiconductors
440110.KQ 파두|FADU|Semiconductors
042700.KS 한미반도체|Hanmi Semiconductor|Semiconductor Equipment & Materials
058470.KQ 리노공업|LEENO Industrial|Semiconductor Equipment & Materials
240810.KQ 원익IPS|Wonik IPS|Semiconductor Equipment & Materials
036930.KQ 주성엔지니어링|Jusung Engineering|Semiconductor Equipment & Materials
039030.KQ 이오테크닉스|EO Technics|Semiconductor Equipment & Materials
403870.KQ HPSP|HPSP|Semiconductor Equipment & Materials
357780.KQ 솔브레인|Soulbrain|Semiconductor Equipment & Materials
005290.KQ 동진쎄미켐|Dongjin Semichem|Semiconductor Equipment & Materials
095340.KQ ISC|ISC|Semiconductor Equipment & Materials
084370.KQ 유진테크|Eugene Technology|Semiconductor Equipment & Materials
319660.KQ 피에스케이|PSK|Semiconductor Equipment & Materials
031980.KQ 피에스케이홀딩스|PSK Holdings|Semiconductor Equipment & Materials
089030.KQ 테크윙|Techwing|Semiconductor Equipment & Materials
064760.KQ 티씨케이|Tokai Carbon Korea|Semiconductor Equipment & Materials
166090.KQ 하나머티리얼즈|Hana Materials|Semiconductor Equipment & Materials
074600.KQ 원익QnC|Wonik QnC|Semiconductor Equipment & Materials
003160.KS 디아이|DI Corporation|Semiconductor Equipment & Materials
131290.KQ 티에스이|TSE|Semiconductor Equipment & Materials
183300.KQ 코미코|KoMiCo|Semiconductor Equipment & Materials
281820.KS 케이씨텍|KCTech|Semiconductor Equipment & Materials
195870.KS 해성디에스|Haesung DS|Semiconductor Equipment & Materials
009150.KS 삼성전기|Samsung Electro-Mechanics|Electronic Components
011070.KS LG이노텍|LG Innotek|Electronic Components
007660.KS 이수페타시스|Isu Petasys|Electronic Components
222800.KQ 심텍|Simmtech|Electronic Components
353200.KS 대덕전자|Daeduck Electronics|Electronic Components
213420.KQ 덕산네오룩스|Duksan Neolux|Electronic Components
178320.KQ 서진시스템|Seojin System|Electronic Components
020150.KS 롯데에너지머티리얼즈|Lotte Energy Materials|Electronic Components
098460.KQ 고영|Koh Young Technology|Scientific & Technical Instruments
140860.KQ 파크시스템스|Park Systems|Scientific & Technical Instruments
066570.KS LG전자|LG Electronics|Consumer Electronics
034220.KS LG디스플레이|LG Display|Consumer Electronics|LPL
032500.KQ 케이엠더블유|KMW|Communication Equipment
218410.KQ RFHIC|RFHIC|Communication Equipment
189300.KQ 인텔리안테크|Intellian Technologies|Communication Equipment
018260.KS 삼성에스디에스|Samsung SDS|Information Technology Services
307950.KS 현대오토에버|Hyundai AutoEver|Information Technology Services
064400.KS LG씨엔에스|LG CNS|Information Technology Services
022100.KS 포스코DX|POSCO DX|Information Technology Services
035420.KS NAVER|Naver|Internet Content & Information
035720.KS 카카오|Kakao|Internet Content & Information
067160.KQ SOOP|SOOP|Internet Content & Information
259960.KS 크래프톤|Krafton|Electronic Gaming & Multimedia
036570.KS NC|NC|Electronic Gaming & Multimedia
251270.KS 넷마블|Netmarble|Electronic Gaming & Multimedia
263750.KQ 펄어비스|Pearl Abyss|Electronic Gaming & Multimedia
462870.KS 시프트업|Shift Up|Electronic Gaming & Multimedia
293490.KQ 카카오게임즈|Kakao Games|Electronic Gaming & Multimedia
112040.KQ 위메이드|Wemade|Electronic Gaming & Multimedia
352820.KS 하이브|HYBE|Entertainment
041510.KQ 에스엠|SM Entertainment|Entertainment
035900.KQ JYP Ent.|JYP Entertainment|Entertainment
122870.KQ 와이지엔터테인먼트|YG Entertainment|Entertainment
035760.KQ CJ ENM|CJ ENM|Entertainment
030000.KS 제일기획|Cheil Worldwide|Advertising Agencies
017670.KS SK텔레콤|SK Telecom|Telecom Services|SKM
030200.KS 케이티|KT Corporation|Telecom Services|KT
032640.KS LG유플러스|LG Uplus|Telecom Services
373220.KS LG에너지솔루션|LG Energy Solution|Electrical Equipment & Parts
006400.KS 삼성SDI|Samsung SDI|Electrical Equipment & Parts
267260.KS HD현대일렉트릭|HD Hyundai Electric|Electrical Equipment & Parts
298040.KS 효성중공업|Hyosung Heavy Industries|Electrical Equipment & Parts
010120.KS 엘에스일렉트릭|LS Electric|Electrical Equipment & Parts
006260.KS LS|LS Corp|Electrical Equipment & Parts
001440.KS 대한전선|Taihan Cable & Solution|Electrical Equipment & Parts
062040.KS 산일전기|Sanil Electric|Electrical Equipment & Parts
103590.KS 일진전기|Iljin Electric|Electrical Equipment & Parts
033100.KQ 제룡전기|Cheryong Electric|Electrical Equipment & Parts
229640.KS LS에코에너지|LS Eco Energy|Electrical Equipment & Parts
000500.KS 가온전선|Gaon Cable|Electrical Equipment & Parts
336260.KS 두산퓨얼셀|Doosan Fuel Cell|Electrical Equipment & Parts
112610.KS 씨에스윈드|CS Wind|Electrical Equipment & Parts
034020.KS 두산에너빌리티|Doosan Enerbility|Specialty Industrial Machinery
454910.KS 두산로보틱스|Doosan Robotics|Specialty Industrial Machinery
277810.KQ 레인보우로보틱스|Rainbow Robotics|Specialty Industrial Machinery
108490.KQ 로보티즈|Robotis|Specialty Industrial Machinery
017800.KS 현대엘리베이터|Hyundai Elevator|Specialty Industrial Machinery
083650.KQ 비에이치아이|BHI|Specialty Industrial Machinery
137400.KQ 피엔티|People & Technology|Specialty Industrial Machinery
329180.KS HD현대중공업|HD Hyundai Heavy Industries|Specialty Industrial Machinery
009540.KS HD한국조선해양|HD Korea Shipbuilding & Offshore Engineering|Specialty Industrial Machinery
042660.KS 한화오션|Hanwha Ocean|Specialty Industrial Machinery
010140.KS 삼성중공업|Samsung Heavy Industries|Specialty Industrial Machinery
443060.KS HD현대마린솔루션|HD Hyundai Marine Solution|Specialty Industrial Machinery
071970.KS HD현대마린엔진|HD Hyundai Marine Engine|Specialty Industrial Machinery
082740.KS 한화엔진|Hanwha Engine|Specialty Industrial Machinery
100090.KS SK오션플랜트|SK Oceanplant|Specialty Industrial Machinery
241560.KS 두산밥캣|Doosan Bobcat|Farm & Heavy Construction Machinery
267270.KS HD건설기계|HD Construction Equipment|Farm & Heavy Construction Machinery
012450.KS 한화에어로스페이스|Hanwha Aerospace|Aerospace & Defense
064350.KS 현대로템|Hyundai Rotem|Aerospace & Defense
079550.KS LIG디펜스앤에어로스페이스|LIG Nex1|Aerospace & Defense
047810.KS 한국항공우주|Korea Aerospace Industries|Aerospace & Defense
272210.KS 한화시스템|Hanwha Systems|Aerospace & Defense
099320.KQ 쎄트렉아이|Satrec Initiative|Aerospace & Defense
003570.KS SNT다이내믹스|SNT Dynamics|Aerospace & Defense
103140.KS 풍산|Poongsan|Metal Fabrication
000720.KS 현대건설|Hyundai Engineering & Construction|Engineering & Construction
028050.KS 삼성E&A|Samsung E&A|Engineering & Construction
047040.KS 대우건설|Daewoo Engineering & Construction|Engineering & Construction
006360.KS GS건설|GS Engineering & Construction|Engineering & Construction
375500.KS DL이앤씨|DL E&C|Engineering & Construction
052690.KS 한전기술|KEPCO Engineering & Construction|Engineering & Construction
051600.KS 한전KPS|KEPCO Plant Service & Engineering|Engineering & Construction
294870.KS IPARK현대산업개발|HDC Hyundai Development|Residential Construction
005380.KS 현대자동차|Hyundai Motor|Auto Manufacturers
000270.KS 기아|Kia|Auto Manufacturers
012330.KS 현대모비스|Hyundai Mobis|Auto Parts
204320.KS HL만도|HL Mando|Auto Parts
161390.KS 한국타이어앤테크놀로지|Hankook Tire & Technology|Auto Parts
000240.KS 한국앤컴퍼니|Hankook & Company|Auto Parts
018880.KS 한온시스템|Hanon Systems|Auto Parts
011210.KS 현대위아|Hyundai Wia|Auto Parts
005850.KS 에스엘|SL Corporation|Auto Parts
073240.KS 금호타이어|Kumho Tire|Auto Parts
005490.KS POSCO홀딩스|POSCO Holdings|Steel|PKX
004020.KS 현대제철|Hyundai Steel|Steel
001430.KS 세아베스틸지주|SeAH Besteel Holdings|Steel
010130.KS 고려아연|Korea Zinc|Other Industrial Metals & Mining
000670.KS 영풍|Young Poong|Other Industrial Metals & Mining
051910.KS LG화학|LG Chem|Chemicals
011170.KS 롯데케미칼|Lotte Chemical|Chemicals
011780.KS 금호석유화학|Kumho Petrochemical|Chemicals
000210.KS DL|DL Holdings|Chemicals
003670.KS 포스코퓨처엠|POSCO Future M|Specialty Chemicals
247540.KQ 에코프로비엠|EcoPro BM|Specialty Chemicals
086520.KQ 에코프로|EcoPro|Specialty Chemicals
450080.KS 에코프로머티|EcoPro Materials|Specialty Chemicals
066970.KS 엘앤에프|L&F|Specialty Chemicals
005070.KS 코스모신소재|Cosmo AM&T|Specialty Chemicals
078600.KQ 대주전자재료|Daejoo Electronic Materials|Specialty Chemicals
361610.KS SK아이이테크놀로지|SK IE Technology|Specialty Chemicals
011790.KS SKC|SKC|Specialty Chemicals
348370.KQ 엔켐|Enchem|Specialty Chemicals
120110.KS 코오롱인더|Kolon Industries|Specialty Chemicals
298020.KS 효성티앤씨|Hyosung TNC|Specialty Chemicals
298050.KS HS효성첨단소재|HS Hyosung Advanced Materials|Specialty Chemicals
285130.KS SK케미칼|SK Chemicals|Specialty Chemicals
002380.KS 케이씨씨|KCC|Specialty Chemicals
457190.KS 이수스페셜티케미컬|Isu Specialty Chemical|Specialty Chemicals
009830.KS 한화솔루션|Hanwha Solutions|Solar
010060.KS OCI홀딩스|OCI Holdings|Solar
322000.KS HD현대에너지솔루션|HD Hyundai Energy Solutions|Solar
475150.KS SK이터닉스|SK Eternix|Utilities - Renewable
096770.KS SK이노베이션|SK Innovation|Oil & Gas Refining & Marketing
010950.KS S-Oil|S-Oil|Oil & Gas Refining & Marketing
078930.KS GS|GS Holdings|Oil & Gas Refining & Marketing
018670.KS SK가스|SK Gas|Oil & Gas Refining & Marketing
015760.KS 한국전력공사|Korea Electric Power|Utilities - Regulated Electric|KEP
036460.KS 한국가스공사|Korea Gas|Utilities - Regulated Gas
207940.KS 삼성바이오로직스|Samsung Biologics|Drug Manufacturers - Specialty & Generic
068270.KS 셀트리온|Celltrion|Drug Manufacturers - Specialty & Generic
0126Z0.KS 삼성에피스홀딩스|Samsung Epis Holdings|Drug Manufacturers - Specialty & Generic
000100.KS 유한양행|Yuhan|Drug Manufacturers - Specialty & Generic
128940.KS 한미약품|Hanmi Pharmaceutical|Drug Manufacturers - Specialty & Generic
008930.KS 한미사이언스|Hanmi Science|Drug Manufacturers - Specialty & Generic
326030.KS 에스케이바이오팜|SK Biopharmaceuticals|Drug Manufacturers - Specialty & Generic
069620.KS 대웅제약|Daewoong Pharmaceutical|Drug Manufacturers - Specialty & Generic
185750.KS 종근당|Chong Kun Dang Pharmaceutical|Drug Manufacturers - Specialty & Generic
006280.KS 녹십자|GC Biopharma|Drug Manufacturers - Specialty & Generic
237690.KQ 에스티팜|ST Pharm|Drug Manufacturers - Specialty & Generic
214450.KQ 파마리서치|PharmaResearch|Drug Manufacturers - Specialty & Generic
145020.KQ 휴젤|Hugel|Drug Manufacturers - Specialty & Generic
196170.KQ 알테오젠|Alteogen|Biotechnology
028300.KQ HLB|HLB|Biotechnology
141080.KQ 리가켐바이오|LigaChem Biosciences|Biotechnology
298380.KQ 에이비엘바이오|ABL Bio|Biotechnology
302440.KS SK바이오사이언스|SK Bioscience|Biotechnology
087010.KQ 펩트론|Peptron|Biotechnology
310210.KQ 보로노이|Voronoi|Biotechnology
347850.KQ 디앤디파마텍|D&D Pharmatech|Biotechnology
226950.KQ 올릭스|OliX Pharmaceuticals|Biotechnology
475830.KQ 오름테라퓨틱|Orum Therapeutics|Biotechnology
214150.KQ 클래시스|Classys|Medical Devices
328130.KQ 루닛|Lunit|Health Information Services
090430.KS 아모레퍼시픽|Amorepacific|Household & Personal Products
002790.KS 아모레퍼시픽홀딩스|Amorepacific Holdings|Household & Personal Products
051900.KS LG생활건강|LG H&H|Household & Personal Products
278470.KS 에이피알|APR|Household & Personal Products
192820.KS 코스맥스|Cosmax|Household & Personal Products
161890.KS 한국콜마|Kolmar Korea|Household & Personal Products
483650.KS 달바글로벌|d'Alba Global|Household & Personal Products
257720.KQ 실리콘투|Silicon2|Household & Personal Products
021240.KS 코웨이|Coway|Furnishings, Fixtures & Appliances
033780.KS 케이티앤지|KT&G|Tobacco
097950.KS CJ제일제당|CJ CheilJedang|Packaged Foods
003230.KS 삼양식품|Samyang Foods|Packaged Foods
004370.KS 농심|Nongshim|Packaged Foods
007310.KS 오뚜기|Ottogi|Packaged Foods
006040.KS 동원산업|Dongwon Industries|Packaged Foods
271560.KS 오리온|Orion|Confectioners
280360.KS 롯데웰푸드|Lotte Wellfood|Confectioners
005300.KS 롯데칠성음료|Lotte Chilsung Beverage|Beverages - Non-Alcoholic
000080.KS 하이트진로|HiteJinro|Beverages - Wineries & Distilleries
383220.KS F&F|F&F|Apparel Manufacturing
081660.KS 미스토홀딩스|Misto Holdings|Footwear & Accessories
139480.KS 이마트|Emart|Discount Stores
004170.KS 신세계|Shinsegae|Department Stores
023530.KS 롯데쇼핑|Lotte Shopping|Department Stores
069960.KS 현대백화점|Hyundai Department Store|Department Stores
282330.KS BGF리테일|BGF Retail|Grocery Stores
007070.KS GS리테일|GS Retail|Grocery Stores
008770.KS 호텔신라|Hotel Shilla|Specialty Retail
035250.KS 강원랜드|Kangwon Land|Resorts & Casinos
034230.KS 파라다이스|Paradise|Resorts & Casinos
032350.KS 롯데관광개발|Lotte Tour Development|Resorts & Casinos
012750.KS 에스원|S-1|Security & Protection Services
089860.KS 롯데렌탈|Lotte Rental|Rental & Leasing Services
011200.KS HMM|HMM|Marine Shipping
028670.KS 팬오션|Pan Ocean|Marine Shipping
003490.KS 대한항공|Korean Air|Airlines
180640.KS 한진칼|Hanjin KAL|Airlines
020560.KS 아시아나항공|Asiana Airlines|Airlines
086280.KS 현대글로비스|Hyundai Glovis|Integrated Freight & Logistics
000120.KS CJ대한통운|CJ Logistics|Integrated Freight & Logistics
105560.KS KB금융|KB Financial Group|Banks - Regional|KB
055550.KS 신한지주|Shinhan Financial Group|Banks - Regional|SHG
086790.KS 하나금융지주|Hana Financial Group|Banks - Regional
316140.KS 우리금융지주|Woori Financial Group|Banks - Regional|WF
024110.KS 기업은행|Industrial Bank of Korea|Banks - Regional
138930.KS BNK금융지주|BNK Financial Group|Banks - Regional
139130.KS iM금융지주|iM Financial Group|Banks - Regional
175330.KS JB금융지주|JB Financial Group|Banks - Regional
323410.KS 카카오뱅크|KakaoBank|Banks - Regional
279570.KS 케이뱅크|K bank|Banks - Regional
377300.KS 카카오페이|Kakao Pay|Credit Services
029780.KS 삼성카드|Samsung Card|Credit Services
032830.KS 삼성생명|Samsung Life Insurance|Insurance - Life
088350.KS 한화생명|Hanwha Life Insurance|Insurance - Life
000810.KS 삼성화재해상보험|Samsung Fire & Marine Insurance|Insurance - Property & Casualty
005830.KS DB손해보험|DB Insurance|Insurance - Property & Casualty
001450.KS 현대해상|Hyundai Marine & Fire Insurance|Insurance - Property & Casualty
138040.KS 메리츠금융지주|Meritz Financial Group|Insurance - Diversified
031210.KS 서울보증보험|Seoul Guarantee Insurance|Insurance - Specialty
003690.KS 코리안리|Korean Reinsurance|Insurance - Reinsurance
006800.KS 미래에셋증권|Mirae Asset Securities|Capital Markets
071050.KS 한국금융지주|Korea Investment Holdings|Capital Markets
005940.KS NH투자증권|NH Investment & Securities|Capital Markets
016360.KS 삼성증권|Samsung Securities|Capital Markets
039490.KS 키움증권|Kiwoom Securities|Capital Markets
003540.KS 대신증권|Daishin Securities|Capital Markets
003530.KS 한화투자증권|Hanwha Investment & Securities|Capital Markets
028260.KS 삼성물산|Samsung C&T|Conglomerates
034730.KS SK|SK Inc.|Conglomerates
402340.KS SK스퀘어|SK Square|Conglomerates
003550.KS LG|LG Corp|Conglomerates
000880.KS 한화|Hanwha Corporation|Conglomerates
000150.KS 두산|Doosan Corporation|Conglomerates
267250.KS HD현대|HD Hyundai|Conglomerates
004990.KS 롯데지주|Lotte Corporation|Conglomerates
001040.KS CJ|CJ Corporation|Conglomerates
004800.KS 효성|Hyosung Corporation|Conglomerates
047050.KS 포스코인터내셔널|POSCO International|Conglomerates
006120.KS SK디스커버리|SK Discovery|Conglomerates
023590.KS 다우기술|Daou Technology|Capital Markets
036830.KQ 솔브레인홀딩스|Soulbrain Holdings|Semiconductor Equipment & Materials
111770.KS 영원무역|Youngone|Apparel Manufacturing
009970.KS 영원무역홀딩스|Youngone Holdings|Apparel Manufacturing
005440.KS 현대지에프홀딩스|Hyundai GF Holdings|Conglomerates
071320.KS 지역난방공사|Korea District Heating|Utilities - Diversified
012630.KS HDC|HDC Holdings|Conglomerates
000370.KS 한화손해보험|Hanwha General Insurance|Insurance - Property & Casualty
007340.KS DN오토모티브|DN Automotive|Auto Parts
439260.KS 대한조선|Daehan Shipbuilding|Specialty Industrial Machinery
003090.KS 대웅|Daewoong|Drug Manufacturers - Specialty & Generic
014680.KS 한솔케미칼|Hansol Chemical|Specialty Chemicals
026960.KS 동서|Dongsuh Companies|Packaged Foods
017960.KS 한국카본|Hankuk Carbon|Specialty Chemicals
001120.KS LX인터내셔널|LX International|Conglomerates
383800.KS LX홀딩스|LX Holdings|Conglomerates
085620.KS 미래에셋생명|Mirae Asset Life Insurance|Insurance - Life
025540.KS 한국단자공업|Korea Electric Terminal|Auto Parts
004490.KS 세방전지|Sebang Global Battery|Auto Parts
171090.KQ 선익시스템|Sunic System|Semiconductor Equipment & Materials
0009K0.KQ 에임드바이오|Aimed Bio|Biotechnology
491000.KQ 리브스메드|LivsMed|Medical Devices
376900.KQ 로킷헬스케어|Rokit Healthcare|Medical Devices
032820.KQ 우리기술|Woori Technology|Specialty Industrial Machinery
010170.KQ 대한광통신|Taihan Fiberoptics|Communication Equipment
131970.KQ 두산테스나|Doosan Tesna|Semiconductors
356860.KQ 티엘비|TLB|Electronic Components
007810.KS 코리아써키트|Korea Circuit|Electronic Components
126340.KQ 비나텍|VINATech|Electronic Components
319400.KQ 현대무벡스|Hyundai Movex|Specialty Industrial Machinery
458870.KQ 씨어스테크놀로지|Seers Technology|Medical Devices
000250.KQ 삼천당제약|Sam Chun Dang Pharm|Drug Manufacturers - Specialty & Generic
214370.KQ 케어젠|Caregen|Biotechnology
140410.KQ 메지온|Mezzion Pharma|Biotechnology
397030.KQ 에이프릴바이오|AprilBio|Biotechnology
456160.KQ 지투지바이오|G2GBIO|Biotechnology
476830.KQ 알지노믹스|Rznomics|Biotechnology
058610.KQ 에스피지|SPG|Specialty Industrial Machinery
090710.KQ 휴림로봇|Hyulim Robot|Specialty Industrial Machinery
030530.KQ 원익홀딩스|Wonik Holdings|Semiconductor Equipment & Materials
232140.KQ 와이씨|YC Corporation|Semiconductor Equipment & Materials
253590.KQ 네오셈|Neosem|Semiconductor Equipment & Materials
036540.KQ SFA반도체|SFA Semicon|Semiconductors
101490.KQ 에스앤에스텍|S&S Tech|Semiconductor Equipment & Materials
036810.KQ 에프에스티|FST|Semiconductor Equipment & Materials
077360.KQ 덕산하이메탈|Duksan Hi-Metal|Semiconductor Equipment & Materials
281740.KQ 레이크머티리얼즈|Lake Materials|Semiconductor Equipment & Materials
060370.KQ LS마린솔루션|LS Marine Solution|Engineering & Construction
006340.KS 대원전선|Daewon Cable|Electrical Equipment & Parts
082920.KQ 비츠로셀|Vitzrocell|Electrical Equipment & Parts
399720.KQ 가온칩스|Gaonchips|Semiconductors
394280.KQ 오픈엣지테크놀로지|OpenEdges Technology|Semiconductors
108320.KS LX세미콘|LX Semicon|Semiconductors
358570.KQ 지아이이노베이션|GI Innovation|Biotechnology
009420.KS 한올바이오파마|HanAll Biopharma|Biotechnology
039200.KQ 오스코텍|Oscotec|Biotechnology
389470.KQ 인벤티지랩|Inventage Lab|Biotechnology
068760.KQ 셀트리온제약|Celltrion Pharm|Drug Manufacturers - Specialty & Generic
086450.KQ 동국제약|Dongkook Pharmaceutical|Drug Manufacturers - Specialty & Generic
086900.KQ 메디톡스|Medytox|Drug Manufacturers - Specialty & Generic
195940.KQ HK이노엔|HK inno.N|Drug Manufacturers - Specialty & Generic
096530.KQ 씨젠|Seegene|Diagnostics & Research
489790.KS 한화비전|Hanwha Vision|Security & Protection Services
241710.KQ 코스메카코리아|Cosmecca Korea|Household & Personal Products
018290.KQ 브이티|VT|Household & Personal Products
181710.KS NHN|NHN|Software - Infrastructure
053800.KQ 안랩|AhnLab|Software - Infrastructure
042000.KQ 카페24|Cafe24|Software - Application
100790.KQ 미래에셋벤처투자|Mirae Asset Venture Investment|Asset Management
347700.KQ 스피어|Sphere Corporation|Metal Fabrication
295310.KQ 에이치브이엠|HVM|Metal Fabrication
014620.KQ 성광벤드|Sungkwang Bend|Metal Fabrication
023160.KQ 태광|TK Corporation|Metal Fabrication
100840.KS SNT에너지|SNT Energy|Specialty Industrial Machinery
075580.KS 세진중공업|Sejin Heavy Industries|Specialty Industrial Machinery
056190.KQ SFA|SFA Engineering|Specialty Industrial Machinery
383310.KQ 에코프로에이치엔|EcoPro HN|Pollution & Treatment Controls
093370.KS 후성|Foosung|Specialty Chemicals
004000.KS 롯데정밀화학|Lotte Fine Chemical|Specialty Chemicals
001740.KS SK네트웍스|SK Networks|Conglomerates
005180.KS 빙그레|Binggrae|Packaged Foods
`

/** The last figure of a share's international number, worked out from the ones before it. */
function checked(first: string): string {
  const digits = [...first].map((c) => parseInt(c, 36)).join('')
  const sum = [...digits].reverse().reduce((s, d, i) => { const v = Number(d) * (i % 2 ? 1 : 2); return s + (v > 9 ? v - 9 : v) }, 0)
  return `${first}${(10 - sum % 10) % 10}`
}
/** `listed`: the name in the regulator's files. The number of a common share (ISIN) is made of its code. */
export interface KoreaCompany { ticker: string; code: string; listed: string; name: string; industry: string; us?: string; isin: string }
export const KOREA: KoreaCompany[] = KOREA_COMPANIES.trim().split('\n').map((line) => {
  const [listed, name, industry, us] = line.split('|'); const [, ticker, own] = /^(\S+) (.+)$/.exec(listed)!; const code = ticker.slice(0, 6)
  return { ticker, code, listed: own, name, industry, ...(us ? { us } : {}), isin: checked(`KR7${code}00`) }
})
