// The larger companies of fourteen European markets, each with its industry in Finviz's words, so that they sit in the
// same industries as the US-listed ones. Our own list: no free official one gives these together. One per line: the
// ticker at home (Yahoo's way of writing it, the market after the dot), the share's international number (ISIN), the
// name, the industry, and the certificate that trades in the US for it. The number decides whose price it is
// (europe-facts.ts): a share that was split or moved gets a new one, and then its line gives no price until the number
// here is the new one. Companies with a full US listing are left out, they are in the US list already. Germany and
// Switzerland are not here, because their yearly reports are not in the free index the accounts come from.
export const EUROPE_COMPANIES = `
III.L|GB00B1YW4409|3i Group|Asset Management|TGOPY
ADM.L|GB00B02J6398|Admiral|Insurance - Property & Casualty|AMIGY
AAL.L|GB00BTK05J60|Anglo American|Copper|NGLOY
ANTO.L|GB0000456144|Antofagasta|Copper|
ABF.L|GB0006731235|Associated British Foods|Packaged Foods|ASBFY
AUTO.L|GB00BVYVFW23|Auto Trader|Internet Content & Information|ATDRY
AV.L|GB00BPQY8M80|Aviva|Insurance - Diversified|AVVIY
BAB.L|GB0009697037|Babcock International|Aerospace & Defense|BCKIY
BA.L|GB0002634946|BAE Systems|Aerospace & Defense|BAESY
BBY.L|GB0000961622|Balfour Beatty|Engineering & Construction|BLFBY
BTRW.L|GB0000811801|Barratt Redrow|Residential Construction|BTDPY
BWY.L|GB0000904986|Bellway|Residential Construction|BLWYY
BKG.L|GB00BP0RGD03|Berkeley Group|Residential Construction|BKGFY
BLND.L|GB0001367019|British Land|REIT - Diversified|BTLCY
BT-A.L|GB0030913577|BT Group|Telecom Services|BTGOF
BNZL.L|GB00B0744B38|Bunzl|Industrial Distribution|BZLFY
BRBY.L|GB0031743007|Burberry|Luxury Goods|BURBY
CNA.L|GB00B033F229|Centrica|Utilities - Regulated Gas|CPYYY
CCH.L|CH0198251305|Coca-Cola HBC|Beverages - Non-Alcoholic|CCHGY
CPG.L|GB00BD6K4575|Compass Group|Specialty Business Services|CMPGY
CTEC.L|GB00BD3VFW73|ConvaTec|Medical Instruments & Supplies|CNVVY
CRDA.L|GB00BJFFLV09|Croda International|Specialty Chemicals|COIHY
CCC.L|GB00BV9FP302|Computacenter|Information Technology Services|CTRCY
DCC.L|IE0002424939|DCC|Oil & Gas Refining & Marketing|DCCPY
DPLM.L|GB0001826634|Diploma|Industrial Distribution|DPMAY
DRX.L|GB00B1VNSX38|Drax|Utilities - Independent Power Producers|DRXGY
EZJ.L|GB00B7KR2P84|easyJet|Airlines|ESYJY
EDV.L|GB00BL6K5J42|Endeavour Mining|Gold|ENVMY
ENT.L|IM00B5VQMV65|Entain|Gambling|GMVHY
EXPN.L|GB00B19NLV48|Experian|Consulting Services|EXPGY
FRES.L|GB00B2QPKJ12|Fresnillo|Silver|FNLPF
GAW.L|GB0003718474|Games Workshop|Leisure|GWKSY
GLEN.L|JE00B4T3BW64|Glencore|Other Industrial Metals & Mining|GLNCY
HLMA.L|GB0004052071|Halma|Scientific & Technical Instruments|HALMY
HBR.L|GB00BMBVGQ36|Harbour Energy|Oil & Gas E&P|HBRIY
HIK.L|GB00B0LCW083|Hikma Pharmaceuticals|Drug Manufacturers - Specialty & Generic|HKMPY
HSX.L|BMG4593F1389|Hiscox|Insurance - Property & Casualty|HCXLY
HWDN.L|GB0005576813|Howden Joinery|Furnishings, Fixtures & Appliances|HWDJY
ICG.L|GB00BYT1DJ19|ICG|Asset Management|ICGPY
IMI.L|GB00BGLP8L22|IMI|Specialty Industrial Machinery|IMIUY
INF.L|GB00BMJ6DW54|Informa|Specialty Business Services|IFJPY
IAG.L|ES0177542018|International Airlines Group|Airlines|ICAGY
ITRK.L|GB0031638363|Intertek|Consulting Services|IKTSY
INVP.L|GB00B17BBQ50|Investec|Banks - Diversified|ITCFY
JD.L|GB00BM8Q5M07|JD Sports|Apparel Retail|JDSPY
JMAT.L|GB00BZ4BQC70|Johnson Matthey|Specialty Chemicals|JMPLY
KGF.L|GB0033195214|Kingfisher|Home Improvement Retail|KGFHY
LAND.L|GB00BYW0PQ60|Land Securities|REIT - Diversified|LDSCY
LGEN.L|GB0005603997|Legal & General|Insurance - Diversified|LGGNY
LSEG.L|GB00B0SWJX34|London Stock Exchange Group|Financial Data & Stock Exchanges|LSEGY
LMP.L|GB00B4WFW713|LondonMetric Property|REIT - Industrial|
MNG.L|GB00BKFB1C65|M&G|Asset Management|MGPFY
MKS.L|GB0031274896|Marks & Spencer|Grocery Stores|MAKSY
MRO.L|GB00BNGDN821|Melrose Industries|Aerospace & Defense|MROSY
MNDI.L|GB00BMWC6P49|Mondi|Packaging & Containers|MONDY
NXT.L|GB0032089863|Next|Apparel Retail|NXGPY
OCDO.L|GB00B3MBS747|Ocado|Internet Retail|OCDDY
PSN.L|GB0006825383|Persimmon|Residential Construction|PSMMY
PHNX.L|GB00BGXQNP29|Phoenix Group|Insurance - Life|PNXGF
QQ.L|GB00B0WMWD03|QinetiQ|Aerospace & Defense|QNTQY
RKT.L|GB00B24CGK77|Reckitt|Household & Personal Products|RBGLY
RSW.L|GB0007323586|Renishaw|Scientific & Technical Instruments|RNSHY
RMV.L|GB00BGDT3G23|Rightmove|Internet Content & Information|RTMVY
RR.L|GB00B63H8491|Rolls-Royce|Aerospace & Defense|RYCEY
ROR.L|GB00BVFNZH21|Rotork|Specialty Industrial Machinery|RTOXF
SGE.L|GB00B8C3BL03|Sage Group|Software - Application|SGPYY
SBRY.L|GB00B019KW72|Sainsbury's|Grocery Stores|JSAIY
SGRO.L|GB00B5ZN1N88|SEGRO|REIT - Industrial|SEGXF
SRP.L|GB0007973794|Serco|Specialty Business Services|SCGPY
SVT.L|GB00B1FH8J72|Severn Trent|Utilities - Regulated Water|STRNY
SMIN.L|GB00B1WY2338|Smiths Group|Specialty Industrial Machinery|SMGZY
SCT.L|GB00BYZDVK82|Softcat|Information Technology Services|SFTCY
SPX.L|GB00BWFGQN14|Spirax Group|Specialty Industrial Machinery|SPXSY
SSE.L|GB0007908733|SSE|Utilities - Regulated Electric|SSEZY
STJ.L|GB0007669376|St. James's Place|Asset Management|STJMY
STAN.L|GB0004082847|Standard Chartered|Banks - Diversified|SCBFY
TW.L|GB0008782301|Taylor Wimpey|Residential Construction|TWODY
TSCO.L|GB00BLGZ9862|Tesco|Grocery Stores|TSCDY
UTG.L|GB0006928617|Unite Group|REIT - Residential|
UU.L|GB00B39J2M42|United Utilities|Utilities - Regulated Water|UUGRY
WEIR.L|GB0009465807|Weir Group|Farm & Heavy Construction Machinery|WEGRY
WTB.L|GB00B1KJJ408|Whitbread|Lodging|WTBDY
AI.PA|FR0000120073|Air Liquide|Specialty Chemicals|AIQUY
AIR.PA|NL0000235190|Airbus|Aerospace & Defense|EADSY
ALO.PA|FR0010220475|Alstom|Specialty Industrial Machinery|ALSMY
AKE.PA|FR0010313833|Arkema|Specialty Chemicals|ARKAY
CS.PA|FR0000120628|AXA|Insurance - Diversified|AXAHY
BNP.PA|FR0000131104|BNP Paribas|Banks - Diversified|BNPQY
BIM.PA|FR0013280286|bioMerieux|Diagnostics & Research|BMXXY
BOL.PA|FR0000039299|Bollore|Conglomerates|BOIVF
EN.PA|FR0000120503|Bouygues|Engineering & Construction|BOUYY
BVI.PA|FR0006174348|Bureau Veritas|Consulting Services|BVVBY
CAP.PA|FR0000125338|Capgemini|Information Technology Services|CGEMY
CA.PA|FR0000120172|Carrefour|Grocery Stores|CRRFY
AC.PA|FR0000120404|Accor|Lodging|ACCYY
ACA.PA|FR0000045072|Credit Agricole|Banks - Diversified|CRARY
BN.PA|FR0000120644|Danone|Packaged Foods|DANOY
AM.PA|FR0014004L86|Dassault Aviation|Aerospace & Defense|
DSY.PA|FR0014003TT8|Dassault Systemes|Software - Application|DASTY
EDEN.PA|FR0010908533|Edenred|Specialty Business Services|EDNMY
FGR.PA|FR0000130452|Eiffage|Engineering & Construction|EFGSY
ENGI.PA|FR0010208488|Engie|Utilities - Diversified|ENGIY
EL.PA|FR0000121667|EssilorLuxottica|Medical Instruments & Supplies|ESLOY
ERF.PA|FR0014000MR3|Eurofins Scientific|Diagnostics & Research|ERRFY
EXENS.PA|FR001400Q9V2|Exosens|Aerospace & Defense|EXSNY
FDJU.PA|FR0013451333|FDJ United|Gambling|LFDJF
GET.PA|FR0010533075|Getlink|Railroads|GRPTY
GTT.PA|FR0011726835|GTT|Oil & Gas Equipment & Services|GZPZY
RMS.PA|FR0000052292|Hermes|Luxury Goods|HESAY
IPN.PA|FR0010259150|Ipsen|Drug Manufacturers - Specialty & Generic|IPSEY
KER.PA|FR0000121485|Kering|Luxury Goods|PPRUY
LI.PA|FR0000121964|Klepierre|REIT - Retail|KLPPY
OR.PA|FR0000120321|L'Oreal|Household & Personal Products|LRLCY
LR.PA|FR0010307819|Legrand|Electrical Equipment & Parts|LGRDY
MC.PA|FR0000121014|LVMH|Luxury Goods|LVMUY
ML.PA|FR001400AJ45|Michelin|Auto Parts|MGDDY
NEX.PA|FR0000044448|Nexans|Electrical Equipment & Parts|NEXNY
ORA.PA|FR0000133308|Orange|Telecom Services|ORANY
RI.PA|FR0000120693|Pernod Ricard|Beverages - Wineries & Distilleries|PRNDY
PUB.PA|FR0000130577|Publicis|Advertising Agencies|PUBGY
RNO.PA|FR0000131906|Renault|Auto Manufacturers|RNLSY
RXL.PA|FR0010451203|Rexel|Industrial Distribution|RXEEY
SAF.PA|FR0000073272|Safran|Aerospace & Defense|SAFRY
SGO.PA|FR0000125007|Saint-Gobain|Building Products & Equipment|CODYY
DIM.PA|FR0013154002|Sartorius Stedim|Diagnostics & Research|SRTOY
SU.PA|FR0000121972|Schneider Electric|Electrical Equipment & Parts|SBGSY
SCR.PA|FR0010411983|SCOR|Insurance - Reinsurance|SCRYY
GLE.PA|FR0000130809|Societe Generale|Banks - Diversified|SCGLY
SW.PA|FR0000121220|Sodexo|Specialty Business Services|SDXAY
SOI.PA|FR0013227113|Soitec|Semiconductor Equipment & Materials|SLOIY
SPIE.PA|FR0012757854|SPIE|Engineering & Construction|SPIIY
TE.PA|NL0014559478|Technip Energies|Oil & Gas Equipment & Services|THNPY
HO.PA|FR0000121329|Thales|Aerospace & Defense|THLLY
URW.PA|FR0013326246|Unibail-Rodamco-Westfield|REIT - Retail|URMCY
FR.PA|FR0013176526|Valeo|Auto Parts|VLEEY
VK.PA|FR0013506730|Vallourec|Oil & Gas Equipment & Services|VLOWY
VIE.PA|FR0000124141|Veolia|Utilities - Diversified|VEOEY
DG.PA|FR0000125486|Vinci|Engineering & Construction|VCISY
VU.PA|FR0010282822|VusionGroup|Electronic Components|VSGRY
ADP.PA|FR0010340141|Aeroports de Paris|Airports & Air Services|ARRPY
ELIS.PA|FR0012435121|Elis|Specialty Business Services|ELSSF
GFC.PA|FR0010040865|Gecina|REIT - Office|GECFF
A2A.MI|IT0001233417|A2A|Utilities - Diversified|AEMMY
AMP.MI|IT0004056880|Amplifon|Medical Distribution|AMFPY
G.MI|IT0000062072|Generali|Insurance - Diversified|ARZGY
BMED.MI|IT0004776628|Banca Mediolanum|Asset Management|BNCDY
BAMI.MI|IT0005218380|Banco BPM|Banks - Regional|BNCZF
BMPS.MI|IT0005508921|Monte dei Paschi|Banks - Regional|BMPSY
BPE.MI|IT0000066123|BPER Banca|Banks - Regional|BPXXY
BC.MI|IT0004764699|Brunello Cucinelli|Luxury Goods|BCUCY
BZU.MI|IT0001347308|Buzzi|Building Materials|BZZUY
CPR.MI|NL0015435975|Campari|Beverages - Wineries & Distilleries|DVCMY
ENEL.MI|IT0003128367|Enel|Utilities - Diversified|ENLAY
FBK.MI|IT0000072170|FinecoBank|Banks - Regional|FNBKY
FCT.MI|IT0005599938|Fincantieri|Aerospace & Defense|FNCNF
HER.MI|IT0001250932|Hera|Utilities - Diversified|HRSPY
INW.MI|IT0005090300|Inwit|Telecom Services|IFSUF
ISP.MI|IT0000072618|Intesa Sanpaolo|Banks - Regional|ISNPY
IG.MI|IT0005211237|Italgas|Utilities - Regulated Gas|ITGGF
LDO.MI|IT0003856405|Leonardo|Aerospace & Defense|FINMY
LTMC.MI|IT0005541336|Lottomatica|Gambling|LOTMY
MONC.MI|IT0004965148|Moncler|Luxury Goods|MONRY
NEXI.MI|IT0005366767|Nexi|Credit Services|NEXXY
PIRC.MI|IT0005278236|Pirelli|Auto Parts|PRLLY
PST.MI|IT0003796171|Poste Italiane|Insurance - Diversified|PITAF
PRY.MI|IT0004176001|Prysmian|Electrical Equipment & Parts|PRYMY
REC.MI|IT0003828271|Recordati|Drug Manufacturers - Specialty & Generic|RICFY
REY.MI|IT0005282865|Reply|Information Technology Services|RPYTF
SPM.MI|IT0005495657|Saipem|Oil & Gas Equipment & Services|SAPMY
SRG.MI|IT0003153415|Snam|Utilities - Regulated Gas|SNMRY
TPRO.MI|IT0005482333|Technoprobe|Semiconductor Equipment & Materials|THNBY
TIT.MI|IT0003497168|Telecom Italia|Telecom Services|TIIAY
TRN.MI|IT0003242622|Terna|Utilities - Regulated Electric|TEZNY
UCG.MI|IT0005239360|UniCredit|Banks - Regional|UCRY
UNI.MI|IT0004810054|Unipol|Insurance - Diversified|UFGSY
WBD.MI|IT0003865570|Webuild|Engineering & Construction|IMPJY
ACS.MC|ES0167050915|ACS|Engineering & Construction|ACSAY
AENA.MC|ES0105046017|Aena|Airports & Air Services|ANYYY
AMS.MC|ES0109067019|Amadeus IT|Software - Infrastructure|AMADY
ANA.MC|ES0125220311|Acciona|Engineering & Construction|ACXIF
ANE.MC|ES0105563003|Acciona Energia|Utilities - Renewable|CRPAY
SAB.MC|ES0113860A34|Banco Sabadell|Banks - Regional|BNDSY
BKT.MC|ES0113679I37|Bankinter|Banks - Regional|BKNIY
CABK.MC|ES0140609019|CaixaBank|Banks - Regional|CAIXY
CLNX.MC|ES0105066007|Cellnex|Telecom Services|CLLNY
COL.MC|ES0139140174|Colonial|REIT - Office|
ELE.MC|ES0130670112|Endesa|Utilities - Regulated Electric|ELEZY
ENG.MC|ES0130960018|Enagas|Oil & Gas Midstream|ENGGY
EDPR.LS|ES0127797019|EDP Renovaveis|Utilities - Renewable|EDRVY
FDR.MC|ES0137650018|Fluidra|Specialty Industrial Machinery|FLDAY
IBE.MC|ES0144580Y14|Iberdrola|Utilities - Diversified|IBDRY
ITX.MC|ES0148396007|Inditex|Apparel Retail|IDEXY
IDR.MC|ES0118594417|Indra|Information Technology Services|ISMAY
MAP.MC|ES0124244E34|Mapfre|Insurance - Diversified|MPFRY
MRL.MC|ES0105025003|Merlin Properties|REIT - Diversified|MPTYY
NTGY.MC|ES0116870314|Naturgy|Utilities - Regulated Gas|GASNY
PUIG.MC|ES0105777017|Puig|Household & Personal Products|PUGBY
RED.MC|ES0173093024|Redeia|Utilities - Regulated Electric|RDEIY
REP.MC|ES0173516115|Repsol|Oil & Gas Integrated|REPYY
SCYR.MC|ES0182870214|Sacyr|Engineering & Construction|SYRVY
UNI.MC|ES0180907000|Unicaja|Banks - Regional|UNCJY
SLR.MC|ES0165386014|Solaria|Utilities - Renewable|SEYMF
AALB.AS|NL0000852564|Aalberts|Specialty Industrial Machinery|AAIDY
ABN.AS|NL0011540547|ABN AMRO|Banks - Diversified|AAVMY
ADYEN.AS|NL0012969182|Adyen|Software - Infrastructure|ADYEY
AD.AS|NL0011794037|Ahold Delhaize|Grocery Stores|ADRNY
AKZA.AS|NL0013267909|Akzo Nobel|Specialty Chemicals|AKZOY
ARCAD.AS|NL0006237562|Arcadis|Engineering & Construction|ARCAY
ASM.AS|NL0000334118|ASM International|Semiconductor Equipment & Materials|ASMIY
ASRNL.AS|NL0011872643|ASR Nederland|Insurance - Diversified|ARNNY
BESI.AS|NL0012866412|BE Semiconductor|Semiconductor Equipment & Materials|BESIY
CVC.AS|JE00BRX98089|CVC Capital Partners|Asset Management|
EXO.AS|NL0012059018|Exor|Asset Management|EXXRF
ENX.PA|NL0006294274|Euronext|Financial Data & Stock Exchanges|ERNXY
HEIA.AS|NL0000009165|Heineken|Beverages - Brewers|HEINY
IMCD.AS|NL0010801007|IMCD|Specialty Chemicals|IMCDY
INPST.AS|LU2290522684|InPost|Integrated Freight & Logistics|
KPN.AS|NL0000009082|KPN|Telecom Services|KKPNY
NN.AS|NL0010773842|NN Group|Insurance - Diversified|NNGRY
PRX.AS|NL0013654783|Prosus|Internet Content & Information|PROSY
RAND.AS|NL0000379121|Randstad|Staffing & Employment Services|RANJY
SBMO.AS|NL0000360618|SBM Offshore|Oil & Gas Equipment & Services|SBFFY
LIGHT.AS|NL0011821392|Signify|Electrical Equipment & Parts|PHPPY
UMG.AS|NL0015000IY2|Universal Music Group|Entertainment|UNVGY
VPK.AS|NL0009432491|Vopak|Oil & Gas Midstream|VOPKY
WKL.AS|NL0000395903|Wolters Kluwer|Specialty Business Services|WTKWY
AAK.ST|SE0011337708|AAK|Packaged Foods|AAKAY
ADDT-B.ST|SE0014781795|Addtech|Industrial Distribution|ADDHY
ALFA.ST|SE0000695876|Alfa Laval|Specialty Industrial Machinery|ALFVY
ASSA-B.ST|SE0007100581|Assa Abloy|Security & Protection Services|ASAZY
ATCO-A.ST|SE0017486889|Atlas Copco|Specialty Industrial Machinery|ATLKY
AXFO.ST|SE0006993770|Axfood|Grocery Stores|AXFOY
BEIJ-B.ST|SE0015949748|Beijer Ref|Industrial Distribution|BEJRY
BOL.ST|SE0020050417|Boliden|Other Industrial Metals & Mining|BDNNY
CAST.ST|SE0000379190|Castellum|Real Estate - Diversified|CWQXY
EPI-A.ST|SE0015658109|Epiroc|Farm & Heavy Construction Machinery|EPOKY
EQT.ST|SE0012853455|EQT|Asset Management|EQTAY
ESSITY-B.ST|SE0009922164|Essity|Household & Personal Products|ETTYY
EVO.ST|SE0012673267|Evolution|Gambling|EVVTY
BALD-B.ST|SE0017832488|Balder|Real Estate - Diversified|FSTGY
GETI-B.ST|SE0000202624|Getinge|Medical Devices|GNGBY
SHB-A.ST|SE0007100599|Handelsbanken|Banks - Regional|SVNLY
HM-B.ST|SE0000106270|H&M|Apparel Retail|HNNMY
HEXA-B.ST|SE0015961909|Hexagon|Scientific & Technical Instruments|HXGBY
HOLM-B.ST|SE0011090018|Holmen|Paper & Paper Products|HLHLY
INDU-C.ST|SE0000190126|Industrivarden|Asset Management|
INDT.ST|SE0001515552|Indutrade|Industrial Distribution|IDTRY
INVE-B.ST|SE0015811963|Investor AB|Asset Management|IVSBF
LIFCO-B.ST|SE0015949201|Lifco|Specialty Industrial Machinery|LFCBY
NIBE-B.ST|SE0015988019|Nibe|Building Products & Equipment|NIABY
SAAB-B.ST|SE0021921269|Saab|Aerospace & Defense|SAABY
SAGA-B.ST|SE0005127818|Sagax|Real Estate - Diversified|SAGXY
SAND.ST|SE0000667891|Sandvik|Farm & Heavy Construction Machinery|SDVKY
SCA-B.ST|SE0000112724|SCA|Paper & Paper Products|SCABY
SEB-A.ST|SE0000148884|SEB|Banks - Regional|SKVKY
SECU-B.ST|SE0000163594|Securitas|Security & Protection Services|SCTBY
SKA-B.ST|SE0000113250|Skanska|Engineering & Construction|SKBSY
SKF-B.ST|SE0000108227|SKF|Tools & Accessories|SKFRY
SOBI.ST|SE0000872095|Swedish Orphan Biovitrum|Biotechnology|SWOBY
SSAB-A.ST|SE0000171100|SSAB|Steel|SSAAY
SWEC-B.ST|SE0014960373|Sweco|Engineering & Construction|
SWED-A.ST|SE0000242455|Swedbank|Banks - Regional|SWDBY
TEL2-B.ST|SE0005190238|Tele2|Telecom Services|TLTZY
TELIA.ST|SE0000667925|Telia|Telecom Services|TLSNY
TREL-B.ST|SE0000114837|Trelleborg|Specialty Industrial Machinery|TBABY
VOLV-B.ST|SE0000115446|Volvo|Farm & Heavy Construction Machinery|VLVLY
VOLCAR-B.ST|SE0021628898|Volvo Cars|Auto Manufacturers|VLVCY
MAERSK-B.CO|DK0010244508|Maersk|Marine Shipping|AMKBY
CARL-B.CO|DK0010181759|Carlsberg|Beverages - Brewers|CABGY
COLO-B.CO|DK0060448595|Coloplast|Medical Instruments & Supplies|CLPBY
DANSKE.CO|DK0010274414|Danske Bank|Banks - Regional|DNKEY
DEMANT.CO|DK0060738599|Demant|Medical Devices|WILYY
DSV.CO|DK0060079531|DSV|Integrated Freight & Logistics|DSDVY
FLS.CO|DK0010234467|FLSmidth|Farm & Heavy Construction Machinery|FLIDY
GN.CO|DK0010272632|GN Store Nord|Medical Devices|GNNDY
ISS.CO|DK0060542181|ISS|Specialty Business Services|ISSDY
JYSK.CO|DK0010307958|Jyske Bank|Banks - Regional|JYSKY
NKT.CO|DK0010287663|NKT|Electrical Equipment & Parts|NRKBY
NSIS-B.CO|DK0060336014|Novonesis|Specialty Chemicals|NVZMY
ORSTED.CO|DK0060094928|Orsted|Utilities - Renewable|DNNGY
PNDORA.CO|DK0060252690|Pandora|Luxury Goods|PNDRY
TRYG.CO|DK0060636678|Tryg|Insurance - Property & Casualty|TGVSY
VWS.CO|DK0061539921|Vestas|Specialty Industrial Machinery|VWDRY
ZEAL.CO|DK0060257814|Zealand Pharma|Biotechnology|ZLDPY
ELISA.HE|FI0009007884|Elisa|Telecom Services|ELMUY
FORTUM.HE|FI0009007132|Fortum|Utilities - Independent Power Producers|FOJCY
HUH1V.HE|FI0009000459|Huhtamaki|Packaging & Containers|HMKIY
KESKOB.HE|FI0009000202|Kesko|Grocery Stores|KKOYY
KNEBV.HE|FI0009013403|Kone|Specialty Industrial Machinery|KNYJY
KCR.HE|FI0009005870|Konecranes|Farm & Heavy Construction Machinery|KNCRY
METSO.HE|FI0009014575|Metso|Farm & Heavy Construction Machinery|OUKPY
NESTE.HE|FI0009013296|Neste|Oil & Gas Refining & Marketing|NTOIY
NDA-SE.ST|FI4000297767|Nordea|Banks - Diversified|NRDBY
ORNBV.HE|FI0009014377|Orion|Drug Manufacturers - Specialty & Generic|ORINY
SAMPO.HE|FI4000552500|Sampo|Insurance - Diversified|SAXPY
STERV.HE|FI0009005961|Stora Enso|Paper & Paper Products|SEOAY
UPM.HE|FI0009005987|UPM-Kymmene|Paper & Paper Products|UPMMY
VALMT.HE|FI4000074984|Valmet|Specialty Industrial Machinery|VLMTY
WRT1V.HE|FI0009003727|Wartsila|Specialty Industrial Machinery|WRTBY
AKRBP.OL|NO0010345853|Aker BP|Oil & Gas E&P|AKRBY
DNB.OL|NO0010161896|DNB|Banks - Regional|DNBBY
GJF.OL|NO0010582521|Gjensidige|Insurance - Diversified|GJNSY
KOG.OL|NO0013536151|Kongsberg|Aerospace & Defense|KBGGY
MOWI.OL|NO0003054108|Mowi|Farm Products|MHGVY
NOD.OL|NO0003055501|Nordic Semiconductor|Semiconductors|NRSDY
NHY.OL|NO0005052605|Norsk Hydro|Aluminum|NHYDY
ORK.OL|NO0003733800|Orkla|Packaged Foods|ORKLY
SALM.OL|NO0010310956|SalMar|Farm Products|SALRY
STB.OL|NO0003053605|Storebrand|Insurance - Diversified|SREDY
SUBC.OL|LU0075646355|Subsea 7|Oil & Gas Equipment & Services|SUBCY
TEL.OL|NO0010063308|Telenor|Telecom Services|TELNY
TOM.OL|NO0012470089|Tomra|Specialty Industrial Machinery|TMRAY
VAR.OL|NO0011202772|Var Energi|Oil & Gas E&P|VARRY
YAR.OL|NO0010208051|Yara|Agricultural Inputs|YARIY
ACKB.BR|BE0003764785|Ackermans & van Haaren|Conglomerates|AVHNY
AGS.BR|BE0974264930|Ageas|Insurance - Diversified|AGESY
AZE.BR|BE0974400328|Azelis|Specialty Chemicals|AZLGY
DIE.BR|BE0974259880|D'Ieteren|Auto & Truck Dealerships|SIETY
ELI.BR|BE0003822393|Elia|Utilities - Regulated Electric|ELIAF
GBLB.BR|BE0003797140|Groupe Bruxelles Lambert|Asset Management|GBLBY
KBC.BR|BE0003565737|KBC|Banks - Regional|KBCSY
LOTB.BR|BE0003604155|Lotus Bakeries|Packaged Foods|LOTBY
SOLB.BR|BE0003470755|Solvay|Chemicals|SLVYY
SYENS.BR|BE0974464977|Syensqo|Specialty Chemicals|SYNSY
UCB.BR|BE0003739530|UCB|Drug Manufacturers - General|UCBJY
UMI.BR|BE0974320526|Umicore|Specialty Chemicals|UMICY
WDP.BR|BE0974349814|WDP|REIT - Industrial|
A5G.IR|IE00BF0L3536|AIB Group|Banks - Regional|AIBGY
BIRG.IR|IE00BD1RP616|Bank of Ireland|Banks - Regional|BKRIY
KRZ.IR|IE0004906560|Kerry Group|Packaged Foods|KRYAY
KRX.IR|IE0004927939|Kingspan|Building Products & Equipment|KGSPY
EDP.LS|PTEDP0AM0009|EDP|Utilities - Diversified|EDPFY
GALP.LS|PTGAL0AM0009|Galp|Oil & Gas Integrated|GLPEY
JMT.LS|PTJMT0AE0001|Jeronimo Martins|Grocery Stores|JRONY
BCP.LS|PTBCP0AM0015|Banco Comercial Portugues|Banks - Regional|BPCGY
EBS.VI|AT0000652011|Erste Group|Banks - Regional|EBKDY
OMV.VI|AT0000743059|OMV|Oil & Gas Integrated|OMVKY
VER.VI|AT0000746409|Verbund|Utilities - Renewable|OEZVY
VOE.VI|AT0000937503|voestalpine|Steel|VLPNY
ANDR.VI|AT0000730007|Andritz|Specialty Industrial Machinery|ADRZY
RBI.VI|AT0000606306|Raiffeisen Bank International|Banks - Regional|RAIFY
BG.VI|AT0000BAWAG2|BAWAG|Banks - Regional|BAWAY
WIE.VI|AT0000831706|Wienerberger|Building Materials|WBRBY
ETE.AT|GRS003003035|National Bank of Greece|Banks - Regional|NBGIF
PPC.AT|GRS434003000|Public Power Corporation|Utilities - Regulated Electric|PUPOF
HTO.AT|GRS260333000|Hellenic Telecom|Telecom Services|HLTOY
MTLN.L|GB00BTQGS779|Metlen Energy & Metals|Conglomerates|MTMTY
`
