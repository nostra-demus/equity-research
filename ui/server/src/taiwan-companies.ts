// The larger companies of the Taiwan Stock Exchange in English, each with its industry in Finviz's words, so that they
// sit in the same industries as the US-listed ones. Our own filing: the exchange gives a rough category and often only
// an abbreviation. One per line: code, the exchange's own short name, English name, industry, and the US ticker where
// the same company also trades there. A line counts only while the exchange still has that name under that code
// (taiwan-facts.ts), so a code that passes to another company is never given the old one's name.
export const TAIWAN_COMPANIES = `
2330 台積電|TSMC|Semiconductors|TSM
2303 聯電|UMC|Semiconductors|UMC
3711 日月光投控|ASE Technology|Semiconductors|ASX
8150 南茂|ChipMOS|Semiconductors|IMOS
2454 聯發科|MediaTek|Semiconductors
2379 瑞昱|Realtek|Semiconductors
3034 聯詠|Novatek|Semiconductors
2408 南亞科|Nanya Technology|Semiconductors
2344 華邦電|Winbond|Semiconductors
2337 旺宏|Macronix|Semiconductors
3443 創意|Global Unichip|Semiconductors
3661 世芯-KY|Alchip|Semiconductors
5269 祥碩|ASMedia|Semiconductors
2449 京元電子|King Yuan Electronics|Semiconductors
6239 力成|Powertech|Semiconductors
6770 力積電|Powerchip|Semiconductors
6415 矽力*-KY|Silergy|Semiconductors
6531 愛普*|AP Memory|Semiconductors
6526 達發|Airoha|Semiconductors
6789 采鈺|VisEra|Semiconductors
6257 矽格|Sigurd|Semiconductors
4961 天鈺|Fitipower|Semiconductors
8016 矽創|Sitronix|Semiconductors
3014 聯陽|ITE Tech|Semiconductors
2481 強茂|Panjit|Semiconductors
3006 晶豪科|Elite Semiconductor|Semiconductors
3035 智原|Faraday|Semiconductors
4919 新唐|Nuvoton|Semiconductors
6451 訊芯-KY|ShunSin|Semiconductors
2455 全新|Visual Photonics|Semiconductors
3532 台勝科|Formosa Sumco|Semiconductor Equipment & Materials
3413 京鼎|Foxsemicon|Semiconductor Equipment & Materials
3583 辛耘|Scientech|Semiconductor Equipment & Materials
8028 昇陽半導體|Phoenix Silicon|Semiconductor Equipment & Materials
7769 鴻勁|Hon Precision|Semiconductor Equipment & Materials
1560 中砂|Kinik|Semiconductor Equipment & Materials
2360 致茂|Chroma ATE|Scientific & Technical Instruments
2382 廣達|Quanta|Computer Hardware
3231 緯創|Wistron|Computer Hardware
6669 緯穎|Wiwynn|Computer Hardware
2357 華碩|Asus|Computer Hardware
2376 技嘉|Gigabyte|Computer Hardware
2377 微星|MSI|Computer Hardware
2353 宏碁|Acer|Computer Hardware
2356 英業達|Inventec|Computer Hardware
4938 和碩|Pegatron|Computer Hardware
2324 仁寶|Compal|Computer Hardware
2395 研華|Advantech|Computer Hardware
3017 奇鋐|Asia Vital Components|Computer Hardware
3005 神基|Getac|Computer Hardware
2301 光寶科|Lite-On|Computer Hardware
8210 勤誠|Chenbro|Computer Hardware
3706 神達|MiTAC|Computer Hardware
6414 樺漢|Ennoconn|Computer Hardware
2385 群光|Chicony|Computer Hardware
3515 華擎|ASRock|Computer Hardware
2317 鴻海|Hon Hai (Foxconn)|Electronic Components
2308 台達電|Delta Electronics|Electronic Components
3037 欣興|Unimicron|Electronic Components
2327 國巨*|Yageo|Electronic Components
2383 台光電|Elite Material|Electronic Components
2368 金像電|Gold Circuit|Electronic Components
3044 健鼎|Tripod|Electronic Components
8046 南電|Nan Ya PCB|Electronic Components
3189 景碩|Kinsus|Electronic Components
4958 臻鼎-KY|Zhen Ding|Electronic Components
2313 華通|Compeq|Electronic Components
3533 嘉澤|Lotes|Electronic Components
3653 健策|Jentech|Electronic Components
2059 川湖|King Slide|Electronic Components
6213 聯茂|ITEQ|Electronic Components
3023 信邦|Sinbon|Electronic Components
3008 大立光|Largan|Electronic Components
2409 友達|AUO|Electronic Components
3481 群創|Innolux|Electronic Components
3406 玉晶光|Genius Electronic Optical|Electronic Components
2354 鴻準|Foxconn Technology|Electronic Components
2474 可成|Catcher|Electronic Components
3665 貿聯-KY|BizLink|Electrical Equipment & Parts
1519 華城|Fortune Electric|Electrical Equipment & Parts
1503 士電|Shihlin Electric|Electrical Equipment & Parts
1513 中興電|Chung-Hsin Electric|Electrical Equipment & Parts
1514 亞力|Allis Electric|Electrical Equipment & Parts
1504 東元|TECO|Electrical Equipment & Parts
2371 大同|Tatung|Electrical Equipment & Parts
6409 旭隼|Voltronic Power|Electrical Equipment & Parts
2345 智邦|Accton|Communication Equipment
6285 啟碁|Wistron NeWeb|Communication Equipment
5388 中磊|Sercomm|Communication Equipment
3596 智易|Arcadyan|Communication Equipment
6442 光聖|Ezconn|Communication Equipment
2412 中華電|Chunghwa Telecom|Telecom Services|CHT
3045 台灣大|Taiwan Mobile|Telecom Services
4904 遠傳|Far EasTone|Telecom Services
2049 上銀|Hiwin|Specialty Industrial Machinery
1590 亞德客-KY|AirTAC|Specialty Industrial Machinery
2634 漢翔|AIDC|Aerospace & Defense
8033 雷虎|Thunder Tiger|Aerospace & Defense
2404 漢唐|United Integrated Services|Engineering & Construction
6139 亞翔|L&K Engineering|Engineering & Construction
6196 帆宣|Marketech|Engineering & Construction
9933 中鼎|CTCI|Engineering & Construction
2597 潤弘|Ruentex Engineering|Engineering & Construction
1301 台塑|Formosa Plastics|Chemicals
1303 南亞|Nan Ya Plastics|Chemicals
1326 台化|Formosa Chemicals & Fibre|Chemicals
1717 長興|Eternal Materials|Specialty Chemicals
6505 台塑化|Formosa Petrochemical|Oil & Gas Refining & Marketing
1802 台玻|Taiwan Glass|Building Materials
1101 台泥|TCC Group|Building Materials
1102 亞泥|Asia Cement|Building Materials
2002 中鋼|China Steel|Steel
2027 大成鋼|Ta Chen|Steel
1216 統一|Uni-President|Packaged Foods
2912 統一超|President Chain Store|Grocery Stores
8454 富邦媒|momo|Internet Retail
9904 寶成|Pou Chen|Footwear & Accessories
9910 豐泰|Feng Tay|Footwear & Accessories
9921 巨大|Giant|Leisure
1476 儒鴻|Eclat Textile|Apparel Manufacturing
1477 聚陽|Makalot|Apparel Manufacturing
1402 遠東新|Far Eastern New Century|Conglomerates
2207 和泰車|Hotai Motor|Auto & Truck Dealerships
2201 裕隆|Yulon Motor|Auto Manufacturers
2105 正新|Cheng Shin Rubber|Auto Parts
2603 長榮|Evergreen Marine|Marine Shipping
2609 陽明|Yang Ming|Marine Shipping
2615 萬海|Wan Hai|Marine Shipping
2610 華航|China Airlines|Airlines
2618 長榮航|EVA Air|Airlines
2646 星宇航空|Starlux Airlines|Airlines
2633 台灣高鐵|Taiwan High Speed Rail|Railroads
2881 富邦金|Fubon Financial|Insurance - Life
2882 國泰金|Cathay Financial|Insurance - Life
2851 中再保|Central Reinsurance|Insurance - Reinsurance
2850 新產|Shinkong Insurance|Insurance - Property & Casualty
2852 第一保|First Insurance|Insurance - Property & Casualty
2832 台產|Taiwan Fire & Marine|Insurance - Property & Casualty
2885 元大金|Yuanta Financial|Capital Markets
6005 群益證|Capital Securities|Capital Markets
2855 統一證|President Securities|Capital Markets
2891 中信金|CTBC Financial|Banks - Regional
2886 兆豐金|Mega Financial|Banks - Regional
2884 玉山金|E.SUN Financial|Banks - Regional
2892 第一金|First Financial|Banks - Regional
2880 華南金|Hua Nan Financial|Banks - Regional
2887 台新新光金|TS Financial|Banks - Regional
2883 凱基金|KGI Financial|Insurance - Life
2890 永豐金|SinoPac Financial|Banks - Regional
5880 合庫金|Taiwan Cooperative Financial|Banks - Regional
5876 上海商銀|Shanghai Commercial & Savings Bank|Banks - Regional
2801 彰銀|Chang Hwa Bank|Banks - Regional
2834 臺企銀|Taiwan Business Bank|Banks - Regional
5871 中租-KY|Chailease|Credit Services
9941 裕融|Yulon Finance|Credit Services
6592 和潤企業|Hotai Finance|Credit Services
3702 大聯大|WPG|Electronics & Computer Distribution
3036 文曄|WT Microelectronics|Electronics & Computer Distribution
2347 聯強|Synnex Technology|Electronics & Computer Distribution
2542 興富發|Highwealth|Real Estate - Development
9945 潤泰新|Ruentex Development|Real Estate - Development
6446 藥華藥|PharmaEssentia|Biotechnology
6919 康霈*|Caliway|Biotechnology
1795 美時|Lotus Pharmaceutical|Drug Manufacturers - Specialty & Generic
6472 保瑞|Bora Pharmaceuticals|Drug Manufacturers - Specialty & Generic
8464 億豐|Nien Made|Furnishings, Fixtures & Appliances
8926 台汽電|Taiwan Cogeneration|Utilities - Independent Power Producers
`
