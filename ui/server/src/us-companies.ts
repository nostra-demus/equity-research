// The industry of a US-listed company, in the words the themes and the other markets' lists use.
//
// Our own list comes first: the larger companies, put into an industry by what they mostly sell. No free official source
// says it that finely. The SEC gives every company one code of its 1987 list (SIC), which knows no internet company, no
// online shop and no kind of property trust. For a company that is not named here the code decides, and only where it
// means one industry (`CODE`). Where it can mean several there is no industry, and the company says so.
//
// A share that is gone or has another ticker is simply never found. A company in the wrong line is a mistake to correct
// here; `industryOf` says when the SEC's code points elsewhere, so that the reader can count those.
const NAMED = `
Advertising Agencies: APP OMC TTD WPP MGNI CCO STGW LFTO
Aerospace & Defense: GE RTX BA LMT NOC GD LHX TDG HWM HEI HEI-A AXON TXT CW HII BWXT WWD CAE ESLT KTOS AVAV RKLB DRS LOAR MOG-A MOG-B KRMN HXL MRCY AIR ERJ VVX RDW LUNR VOYG DCO SARO FLY PL FTAI TGI JOBY ACHR SPCX
Agricultural Inputs: CTVA NTR CF MOS ICL SMG FMC IPI VYLR
Airlines: DAL UAL LUV AAL ALK RYAAY CPA SKYW JBLU LTM ULCC ALGT VLRS
Airports & Air Services: ASR PAC OMAB CAAP
Aluminum: AA CENX KALU CSTM
Apparel Manufacturing: RL LEVI GIL VFC PVH COLM KTB UA UAA FIGS ZGN
Apparel Retail: TJX ROST LULU BURL GAP BOOT URBN ANF AEO BKE VSCO
Asset Management: BLK BX KKR APO ARES BN BAM AMP TROW STT NTRS OWL CG TPG BEN IVZ PFG SEIC STEP HLNE AMG VCTR JHG CNS FHI APAM ARCC OBDC BXSL MAIN GBDC FSK HTGC TSLX AB PAX GCMG PSEC OTF
Auto & Truck Dealerships: CVNA PAG KMX LAD AN GPI ABG RUSHA RUSHB SAH CWH
Auto Manufacturers: TSLA TM GM F RACE HMC STLA RIVN LCID LI NIO XPEV ZK PSNY VFS
Auto Parts: ORLY AZO GPC MGA BWA ALV APTV LEA GNTX MOD DORM VC AAP LKQ DAN QS MBLY PHIN GTX ADNT SMP GT HSAI
Banks - Diversified: JPM BAC WFC C HSBC RY TD BMO BNS CM UBS SAN BBVA MUFG SMFG MFG BCS LYG NWG ING DB BK NU
Banks - Regional: USB PNC TFC FITB HBAN MTB RF CFG KEY FCNCA EWBC FHN WBS SSB CFR PNFP WTFC UMBF ZION WAL ONB BOKF CBSH PB BPOP FNB HWC TCBI UBSI ASB GBCI AX BKU ABCB OZK VLY COLB FLG FBP HOMB TFSL IBOC AUB FULT CATY UCB FFIN BANF INDB WSFS BOH CBU EBC CVBF SFNC FIBK PRK TOWN NBTB WAFD BANC SFBS PFS CUBI TBBK SBCF OFG BANR NWBI HTH TRMK FHB WSBC RNST NBHC HDB IBN ITUB BBD BBDO SHG KB WF IFS BAP BCH BSAC CIB GGAL BMA BSBR NIC CCB STEL FRME CHCO SYBT LKFN BUSE TCBK NTB HFWA FCF FFBC BY FBK CTBI DCOM
Beverages - Brewers: BUD STZ ABEV TAP FMX SAM CCU
Beverages - Non-Alcoholic: KO PEP KDP MNST CCEP COKE CELH KOF PRMB FIZZ
Beverages - Wineries & Distilleries: DEO BF-A BF-B MGPI
Biotechnology: VRTX REGN ALNY ARGX BNTX INSM ONC RPRX INCY SMMT ROIV RVMD ASND EXEL BMRN MDGL IONS GMAB MRNA BBIO CRSP HALO PCVX APLS KRYS PTCT ARWR CYTK NUVL LEGN TGTX KYMR ACAD IMVT XENE PRAX COGT CELC PTGX CRNX MIRM DNLI RARE TVTX VKTX BEAM AGIO NAMS SRRK APGE VERA ADMA ACLX ZLAB CNTA IDYA SYRE JANX NTLA RYTM RCUS TARS SLNO ABVX DYN CGON IBRX ERAS ARQT CLDX WVE NRIX CORT KNSA
Building Materials: CRH VMC MLM JHX EXP CX KNF USLM TTAM AMRZ LOMA
Building Products & Equipment: JCI TT CARR LII MAS BLDR OC WMS CSL FBIN AAON TREX AWI SPXC CSW SSD ROCK TGLS GFF NX
Capital Markets: GS MS SCHW IBKR RJF HOOD LPLA XP FUTU EVR HLI JEF SF PJT MRX TW MC LAZ PIPR SNEX VIRT FRHC MKTX MARA RIOT CLSK HUT CIFR IREN WULF BTDR GLXY PWP BGC NMR TIGR BMNR
Chemicals: DOW CE HUN MEOH
Coking Coal: HCC AMR METC
Communication Equipment: CSCO MSI HPE ERIC NOK ZBRA UI CIEN LITE VIAV COMM EXTR ASTS VSAT CALX AAOI DGII ONDS
Computer Hardware: ANET DELL WDC STX SNDK NTAP PSTG HPQ SMCI LOGI QBTS IONQ RGTI QUBT
Confectioners: MDLZ HSY TR
Conglomerates: HON MMM IEP SEB VMI
Consulting Services: EFX VRSK TRU BAH EXPO FCN HURN CRAI ICFI
Consumer Electronics: AAPL SONY LPL SONO
Copper: FCX SCCO ERO HBM TGB
Credit Services: V MA AXP PYPL COF SYF ALLY SOFI AFRM FCFS OMF CACC NNI SLM WU ENVA UPST LC QFIN EZPW DAVE LU FINV SEZL BFH KLAR WRLD PRAA ECPG
Department Stores: M KSS DDS
Diagnostics & Research: TMO DHR IDXX IQV LH DGX MTD NTRA ICLR EXAS ILMN CRL MEDP GH RVTY QGEN A WAT TWST CDNA GRAL VCYT SHC RDNT CAI WGS BIO BRKR TECH AVTR RGEN
Discount Stores: WMT COST TGT DG DLTR BJ PSMT OLLI
Drug Manufacturers - General: LLY JNJ ABBV MRK NVS AZN NVO PFE AMGN SNY GSK BMY GILD BIIB
Drug Manufacturers - Specialty & Generic: ZTS TAK HLN TEVA UTHR VTRS RDY ELAN NBIX JAZZ LNTH BHC PRGO ALKS AXSM SUPN PBH INDV COLL AMRX AMPH PCRX HROW PAHC ANIP HRMY OGN LQDA
Education & Training Services: EDU TAL LRN LOPE ATGE GHC STRA LAUR PRDO COUR UTI AFYA
Electrical Equipment & Parts: VRT HUBB AYI NVT BE ENS PLUG ATKR POWL AEIS ENR FLNC EOSE
Electronic Components: APH TEL GLW JBL FLEX CLS LFUS FN SANM TTMI PLXS ROG BELFA BELFB KN BHE CTS BDC
Electronic Gaming & Multimedia: NTES EA TTWO RBLX PLTK BILI
Engineering & Construction: PWR ACM J FIX EME KBR FLR MTZ STN APG TTEK DY STRL PRIM ROAD GVA TPC IESC MYRG AGX LMB BLD ACA LGN
Entertainment: DIS NFLX WBD PSKY LYV TKO FOXA FOX NWSA NWS SIRI ROKU WMG LLYVA LLYVK FWONA FWONK MSGS MSGE IMAX CNK IQ NXST LION SPHR MANU BATRA BATRK FUBO SKYD MSGK MSGR
Farm & Heavy Construction Machinery: CAT DE PCAR CNH AGCO OSK TEX ALSN LNN ASTE HY MTW BLBD REVG
Farm Products: ADM BG TSN CALM DOLE FDP VITL AGRO ANDE
Financial Data & Stock Exchanges: SPGI MCO ICE CME NDAQ COIN MSCI CBOE FDS MORN MIAX
Food Distribution: SYY USFD PFGC UNFI CHEF
Footwear & Accessories: NKE DECK ONON BIRK CROX SHOO WWW
Furnishings, Fixtures & Appliances: SN MHK WHR SGI LEG LZB PATK HNI MLKN
Gambling: DKNG FLUT SRAD LNW CHDN RSI BRSL SGHC
Gold: NEM AEM B FNV WPM AU KGC GFI AGI RGLD HMY EQX IAG NGD OR BTG EGO SSRM CDE DRD SA TFPM CGAU SKE PPTA NG ORLA
Grocery Stores: KR ACI SFM WMK IMKTA GO
Health Information Services: VEEV DOCS TEM WAY HQY BTSG PRVA TDOC GDRX HTFL HNGE
Healthcare Plans: UNH ELV CI CVS HUM CNC MOH OSCR ALHC
Home Improvement Retail: HD LOW FND ARHS
Household & Personal Products: PG UL CL EL KMB KVUE CLX CHD COTY ELF IPAR NWL SPB ODD EPC NUS
Industrial Distribution: FAST GWW FERG WCC POOL CNM WSO AIT MSM DNOW GIC DXPE SITE QXO
Information Technology Services: ACN IBM FI FISV INFY FIS IT CTSH WIT LDOS CDW BR CACI EPAM SAIC GLOB KD DXC ASGN EXLS G JKHY GDS CNXC PSN APLD VNET EFOR BBAI
Insurance - Diversified: BRK-A BRK-B AIG HIG ACGL EQH ORI SLF AEG
Insurance - Life: MET PRU AFL MFC PUK GL PRI UNM LNC JXN CNO BHF GNW FG
Insurance - Property & Casualty: PGR CB TRV ALL MKL CINF WRB AFG L KNSL AXS THG SIGI PLMR MCY HCI RLI LMND ROOT SKWD KMPR BOW WTM HGTY
Insurance - Reinsurance: EG RNR RGA SPNT HG
Insurance - Specialty: FNF FAF AIZ RYAN RDN MTG ESNT NMIH TRUP STC ACT AGO
Insurance Brokers: MMC MRSH AON AJG WTW BRO ERIE GSHD CRVL BWIN
Integrated Freight & Logistics: UPS FDX EXPD CHRW ZTO JBHT GXO HUBG LSTR
Internet Content & Information: GOOGL GOOG META BIDU SPOT PINS SNAP RDDT MTCH TME ZG Z DASH YELP IAC WB NBIS DJT RUM JOYY ZD CARG PPLI
Internet Retail: AMZN BABA PDD MELI JD SE CPNG EBAY VIPS CHWY W ETSY GLBE CART RVLV
Leisure: AS HAS MAT PTON YETI PLNT LTH FUN PRKS GOLF
Lodging: MAR HLT H IHG WH CHH HTHT ATAT
Lumber & Wood Production: UFPI BCC WFG
Luxury Goods: TPR SIG CPRI
Marine Shipping: MATX KEX FRO ZIM SBLK CMRE STNG DAC INSW TRMD HAFN DHT TNK ECO SFL
Medical Care Facilities: HCA THC UHS EHC DVA FMS ENSG CHE OPCH SEM ACHC SGRY NHC PACS ADUS BKD CON AVAH LFST
Medical Devices: ABT MDT SYK BSX EW ZBH STE PODD DXCM GMED PEN SNN PHG TMDX INSP GKOS IRTC LIVN TNDM ITGR NVCR PRCT ENOV MASI GEHC
Medical Distribution: MCK COR CAH HSIC
Medical Instruments & Supplies: ISRG BDX RMD BAX HOLX COO ALC WST ALGN TFX STVN XRAY NVST MMSI HAE ICUI LMAT ATRC UFPT BLCO
Metal Fabrication: CRS ATI MLI ESAB AZZ
Mortgage Finance: RKT UWMC PFSI WD
Oil & Gas Drilling: NE VAL RIG HP PTEN NBR SDRL
Oil & Gas E&P: COP EOG OXY FANG DVN CTRA CNQ WDS EQT EXE TPL APA AR OVV RRC PR CHRD MTDR SM CNX MGY NOG CRGY CRC GPOR BSM VNOM MUR CRK KOS TALO VET BTE VIST BKV
Oil & Gas Equipment & Services: SLB BKR HAL FTI TS NOV WHD LBRT OII WFRD AROC KGS TDW XPRO HLX SEI WTTR PUMP
Oil & Gas Integrated: XOM CVX SHEL TTE BP EQNR PBR PBR-A E IMO SU CVE EC YPF NFG
Oil & Gas Midstream: ENB EPD ET WMB KMI MPLX OKE TRP LNG TRGP CQP WES PAA PAGP AM DTM VG PBA HESM SOBO KNTK GLNG TGS FLNG USAC GEL NEXT
Oil & Gas Refining & Marketing: PSX VLO MPC DINO PBF SUN UGP CVI DK PARR CLMT
Other Industrial Metals & Mining: BHP RIO VALE MP TECK USAR TMC IE NEXA MTRN CMP UAMY ALM LAC
Packaged Foods: GIS KHC HRL MKC SJM CAG CPB INGR POST LW DAR BRBR FRPT PPC SFD SMPL FLO MZTI JJSF CENT CENTA JBS NOMD UTZ
Packaging & Containers: BALL AMCR PKG IP SW AVY CCK AMBP SEE GPK ATR SON SLGN REYN OI GEF
Personal Services: ROL HRB SCI BFAM FTDR MCW VVV
Pollution & Treatment Controls: VLTO ZWS FSS CECO ATMU
Publishing: NYT PSO WLY
Railroads: UNP CNI CP CSX NSC
Real Estate - Diversified: HHH JOE
Real Estate Services: CBRE BEKE JLL CSGP FSV CIGI COMP NMRK CWK OPEN KW
Recreational Vehicles: BC HOG PII THO WGO LCII DOOO
REIT - Diversified: WPC VICI BNL EPRT AAT ALEX
REIT - Healthcare Facilities: WELL VTR DOC OHI HR AHR CTRE SBRA NHI LTC MPW MPT SILA
REIT - Hotel & Motel: HST RHP APLE PK SHO XHR DRH PEB RLJ
REIT - Industrial: PLD EXR CUBE PSA REXR STAG EGP FR TRNO LINE LXP NSA IIPR
REIT - Mortgage: NLY AGNC STWD RITM BXMT DX ARR ABR ARI LADR CIM MFA PMT EFC TWO ORC KREF RC
REIT - Office: BXP ARE VNO KRC CUZ SLG HIW DEI CDP ESRT JBGS
REIT - Residential: AVB EQR ESS MAA INVH UDR SUI CPT ELS AMH IRT VRE
REIT - Retail: O SPG KIM REG FRT BRX ADC NNN MAC KRG PECO SKT CURB AKR UE IVT GTY FCPT NTST
REIT - Specialty: AMT EQIX CCI DLR IRM SBAC WY LAMR GLPI RYN EPR OUT MRP
Rental & Leasing Services: URI AER HRI R UHAL UHAL-B WSC GATX AL CAR MGRC
Residential Construction: DHI LEN LEN-B NVR PHM TOL TMHC MTH IBP CVCO SKY KBH MHO GRBK CCS DFH TPH
Resorts & Casinos: LVS WYNN MGM MTN BYD CZR HGV VAC TNL RRR PENN MLCO MCRI
Restaurants: MCD SBUX CMG YUM QSR DRI YUMC DPZ TXRH CAVA BROS SG WING EAT SHAK CAKE WEN CBRL PZZA ARCO
Scientific & Technical Instruments: KEYS GRMN FTV TDY TRMB COHR MKSI NOVT BMI ITRI ESE CGNX VNT MIR OUST ST OSIS
Security & Protection Services: ALLE ADT MSA BRC GEO CXW BCO REZI
Semiconductor Equipment & Materials: ASML AMAT LRCX KLAC TER ENTG ONTO NVMI CAMT AMKR ACMR FORM KLIC UCTT ICHR AEHR COHU VECO AXTI ACLS PLAB Q
Semiconductors: NVDA TSM AVGO AMD QCOM TXN ARM MU ADI INTC MRVL NXPI MCHP MPWR ON STM GFS SWKS QRVO MTSI LSCC CRDO RMBS TSEM ALAB UMC ASX CRUS SLAB SITM SMTC SYNA ALGM DIOD POWI NVTS WOLF HIMX SIMO AMBA VSH MXL SKHY LAES
Silver: PAAS AG HL EXK
Software - Application: CRM SAP INTU ADBE SHOP UBER NOW WDAY ADSK CDNS DDOG TEAM PTC TYL HUBS ROP MSTR SSNC GRAB BSY MANH ZM DSGX DUOL GWRE DOCU ADP PAYX PAYC PCTY NICE DAY PCOR DT CCCS DOX U SOUN BRZE APPF PEGA GTLB FRSH INTA AI NCNO SPSC ASAN BILL BOX BL ALKT AVPT VERX CLBT OTEX QTWO LIF AGYS WK FIG RNG FIVN AUR SNOW TTAN OS MNDY LYFT KVYO DV FICO ZETA PONY WRD
Software - Infrastructure: MSFT ORCL PLTR PANW CRWD SNPS FTNT NET XYZ CRWV MDB CPAY GDDY VRSN ZS FFIV AKAM CHKP OKTA GEN NTNX IOT TWLO TOST GPN WEX PATH RBRK CORZ DBX DOCN QLYS VRNS TENB SAIL S RPD CVLT ACIW PAYO FOUR EEFT STNE PAGS DLO FLYW MQ CRCL WIX ESTC FROG BB NTSK KSPI KC
Solar: FSLR NXT ENPH SEDG RUN ARRY CSIQ SHLS JKS DQ
Specialty Business Services: CTAS CPRT TRI RELX ARMK MMS UNF ABM RBA CBZ RTO ACVA LZ
Specialty Chemicals: LIN ECL SHW APD PPG IFF DD ALB SQM RPM LYB EMN WLK NEU AVNT BCPC AXTA ESI CBT SXT HWKN ASH FUL OLN MTX NGVT PRM WDFC SOLS CC
Specialty Industrial Machinery: GEV ETN PH ITW EMR CMI ROK AME OTIS IR XYL DOV IEX PNR NDSN GNRC RRX GGG CR CXT FLS ITT DCI MIDD AOS ATS WTS GTES KAI FELE JBTM MWA AIN SYM NPO HLIO SMR WAB TRN GBX
Specialty Retail: CASY ULTA TSCO BBY WSM DKS GME FIVE BBWI MUSA RH ASO SBH EYE MNSO WRBY
Staffing & Employment Services: RHI TNET NSP MAN KFY UPWK BZ
Steel: NUE STLD RS MT TX PKX GGB SIM CLF CMC WS SID
Telecom Services: TMUS VZ T CMCSA CHTR AMX BCE TU VOD TEF SKM CHT TLK KT VIV RCI TIMB LBRDA LBRDK LUMN IRDM TIGO GSAT LBTYA LBTYB LBTYK TDS SATS
Thermal Coal: CNR BTU ARLP
Tobacco: PM BTI MO UVV TPB
Tools & Accessories: SNA SWK LECO TTC RBC TKR KMT HLMN
Travel Services: BKNG ABNB RCL CCL CUK EXPE VIK TCOM NCLH TRIP MMYT GBTG
Trucking: ODFL TFII SAIA KNX WERN RXO XPO SNDR ARCB
Uranium: CCJ UEC NXE DNN UUUU LEU
Utilities - Diversified: SRE AES BIP ALE AVA OTTR
Utilities - Independent Power Producers: VST CEG TLN NRG PAM KEN CEPU
Utilities - Regulated Electric: NEE SO DUK AEP D EXC XEL PEG ETR ED WEC PCG DTE AEE PPL FE ES EIX CMS LNT EVRG PNW OGE IDA POR TXNM MGEE HE NWE KEP FTS EMA NGG CNP OKLO
Utilities - Regulated Gas: ATO NI SWX UGI NJR OGS SR CPK BKH NWN BIPC
Utilities - Regulated Water: AWK WTRG CWT AWR SBS HTO
Utilities - Renewable: BEP BEPC CWEN CWEN-A ORA ENLT XIFR RNW
Waste Management: WM RSG WCN CLH GFL CWST
`
/** The SEC's codes that mean one industry. `REIT` alone: a property trust whose kind the code does not say. */
const CODE = `
Advertising Agencies: 7310 7311
Aerospace & Defense: 3720 3721 3724 3728 3760 3812
Agricultural Inputs: 2870
Airlines: 4512
Airports & Air Services: 4581
Aluminum: 3334
Apparel Manufacturing: 2300 2320 2330 2340
Apparel Retail: 5600 5621 5651
Asset Management: 6282
Auto & Truck Dealerships: 5500 5510
Auto Manufacturers: 3711
Auto Parts: 3714 5531
Banks - Regional: 6021 6022 6035 6036
Beverages - Brewers: 2082
Beverages - Non-Alcoholic: 2086
Biotechnology: 2836 8731
Building Materials: 3241 3270 3281
Building Products & Equipment: 3430 3440 3442 3585
Capital Markets: 6211
Communication Equipment: 3661 3663 3669
Computer Hardware: 3571 3572 3577
Consulting Services: 8742
Consumer Electronics: 3651
Credit Services: 6141 6153 6159
Department Stores: 5311
Diagnostics & Research: 2835 8071
Discount Stores: 5331
Education & Training Services: 8200
Electrical Equipment & Parts: 3612 3613 3620 3621 3640 3690
Electronic Components: 3670 3672 3677 3678 3679
Engineering & Construction: 1600 1623 1700 1731 8711
Entertainment: 7812 7822 7830
Farm & Heavy Construction Machinery: 3523 3531 3537 3713 3715
Food Distribution: 5140 5141
Footwear & Accessories: 3021 3140
Furnishings, Fixtures & Appliances: 2510 2511 2520 2522 3630 3634
Gold: 1040
Grocery Stores: 5411
Healthcare Plans: 6324
Home Improvement Retail: 5211
Household & Personal Products: 2840 2844
Industrial Distribution: 5063 5070 5072 5080 5084 5085
Information Technology Services: 7373
Insurance - Life: 6311
Insurance - Property & Casualty: 6331
Insurance Brokers: 6411
Integrated Freight & Logistics: 4731
Internet Retail: 5961
Leisure: 3944 3949 7997
Lumber & Wood Production: 2400 2421
Marine Shipping: 4400 4412
Medical Care Facilities: 8011 8050 8051 8060 8062 8082 8090 8093
Medical Devices: 3842 3845
Medical Distribution: 5047 5122
Medical Instruments & Supplies: 3841 3843 3851
Mortgage Finance: 6162 6163
Oil & Gas Drilling: 1381
Oil & Gas E&P: 1311 6792
Oil & Gas Equipment & Services: 1389 3533
Oil & Gas Midstream: 4922
Oil & Gas Refining & Marketing: 2911 5172
Packaged Foods: 2000 2011 2013 2015 2020 2030 2033 2040 2050 2090
Packaging & Containers: 2650 3221 3411
Publishing: 2711 2721 2731 2741
Railroads: 3743 4011 4013
Real Estate - Development: 6552
Real Estate Services: 6531
Recreational Vehicles: 3716 3751
REIT: 6798
Rental & Leasing Services: 7350 7359 7510
Residential Construction: 1531 2451
Restaurants: 5810 5812
Scientific & Technical Instruments: 3823 3824 3825 3827 3829
Semiconductors: 3674
Specialty Chemicals: 2851 2860 2890 2891
Specialty Industrial Machinery: 3510 3560 3561 3562 3564 3569
Staffing & Employment Services: 7361 7363
Steel: 3310 3312 3317
Telecom Services: 4812 4813
Tobacco: 2100 2111
Tools & Accessories: 3420
Trucking: 4210 4213
Utilities - Regulated Electric: 4911 4931
Utilities - Regulated Gas: 4923 4924
Utilities - Regulated Water: 4941
Waste Management: 4953
`
const table = (text: string) => text.trim().split('\n').flatMap((line) => { const at = line.lastIndexOf(': '); return line.slice(at + 2).split(' ').map((key) => [key, line.slice(0, at)] as const) })
export const US_NAMED = table(NAMED)
export const US_CODES = table(CODE)
const NAMED_AS = new Map(US_NAMED); const CODE_AS = new Map(US_CODES)

/** Businesses that turn on money they hold for others, so debt, margins and return on capital mean little for them. The
 *  code is enough to tell one whose industry is not clear. */
export const isFinancial = (industry: string | null, sic: string | null) => (industry ? /^(Banks|Insurance|Capital Markets|Credit Services|Asset Management|Financial|Mortgage Finance)/.test(industry) : /^6[0-4]/.test(sic ?? ''))

/** All the code says of a property trust. No theme asks for that alone. */
export const ANY_TRUST = 'REIT'

/** Our own answer, then the code's, then `last`, what Finviz's last list said. `unlike`: the SEC's code means another industry than our list says. */
export function industryOf(ticker: string, sic: string | null, last: string | null = null): { industry: string | null; unlike?: true } {
  const ours = NAMED_AS.get(ticker); const code = (sic && CODE_AS.get(sic)) || null
  return { industry: ours ?? (code === ANY_TRUST ? last ?? code : code ?? last), ...(ours && code && ours.split(' - ')[0] !== code.split(' - ')[0] ? { unlike: true as const } : {}) }
}
