// Seven independently drawn settings. A compact crop repositions each subject
// without stretching the architecture. Both canvases leave space for the text.
const repeat = (count, draw) => Array.from({ length: count }, (_, i) => draw(i)).join('');
const group = (x,y,scale,shapes) => `<g transform="translate(${x} ${y}) scale(${scale})">${shapes}</g>`;
const area = (color, path) => `<path fill="${color}" d="${path}"/>`;
const line = (color, path, width=1) => `<path fill="none" stroke="${color}" stroke-width="${width}" d="${path}"/>`;
const dot = (x,y,r,color) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${color}"/>`;
const grad = (name,from,to) => `<linearGradient id="${name}" x2="0" y2="1"><stop stop-color="${from}"/><stop offset="1" stop-color="${to}"/></linearGradient>`;
const tree = area('currentColor','M-3 0V-18Q-23-25-12-74Q-7-103 0-117Q10-89 16-50Q23-25 4-18V0Z');
const grove = (color,locations) => `<g color="${color}">${locations.map(l=>group(...l,tree)).join('')}</g>`;
const palm = `<g fill="currentColor">
  <path d="M-7 0Q5-53-11-124Q8-82 6 0Z"/>
  <path d="M-11-122Q10-168 62-132Q21-142-11-122Q24-141 53-94Q18-122-11-122Q33-112 14-66Q10-107-11-122Q-10-81-46-78Q-23-93-11-122Q-63-121-74-86Q-68-139-11-122Q-41-158-70-144Q-39-177-11-122Q-23-161-4-181Q-12-143-11-122Z"/>
</g>`;
const palms = (color,locations)=>`<g color="${color}">${locations.map(l=>group(...l,palm)).join('')}</g>`;
const birds = (x,y,color) => `<g fill="${color}">${[[0,0,1],[28,-14,.72],[-36,-12,.6],[51,1,.47]].map(([a,b,s])=>group(x+a,y+b,s,'<path d="M-13-5Q-5-6 0-1Q4-7 14-9Q5-5 0 4Q-3-2-13-5Z"/>')).join('')}</g>`;
const stars = (count,color) => `<path fill="${color}" d="${repeat(count,i=>`M${695+(i*313)%714} ${(i*i*59+i*23+25)%166}l${i%3+1}-2l2 2l-2 1Z`)}"/>`;
const arc = 'M0 0V-63Q0-94 37-115Q74-94 74-63V0Z';
const arcade = (count,x,y,scale,color) => group(x,y,scale,`<g fill="${color}">${repeat(count,i=>group(i*97,0,1,`<path d="${arc}"/>`))}</g>`);
const star = 'M0-13L4-9H9V-4L13 0L9 4V9H4L0 13L-4 9H-9V4L-13 0L-9-4V-9H-4Z';
const motif = (x,y,n,scale,color)=>group(x,y,scale,`<g fill="${color}">${repeat(n,i=>group(30*i,0,1,`<path d="${star}"/>`))}</g>`);
const ripple = (x,y,count,color) => line(color,repeat(count,i=>`M${x+Math.round(Math.cos(i*11.2)*28)-21} ${y+i*6}h${13+(i*13)%35}`),2.5);
const village = (x,y,count,ink,light) => group(x,y,1,`<g fill="${ink}">${repeat(count,i=>{
 const h = 19+(i*47)%31;
 return `<path d="M${i*32} 0v-${h}h33v${h}Z"/><path fill="${light}" d="M${i*32+6} ${3-h}h4v8h-4Zm10 0h4v8h-4Z"/>`;
})}</g>`);

// The eastern horizon is only a narrow bright band before sunrise.
const fajr = [
  stars(22,'#E6D5BD'),
  dot(1136,94,3,'#FFFAEC'),
  line('#FFFBD8','M1136 82v24M1130 94h12'),
  area('#DB9D9D','M792 201Q893 164 993 186Q875 180 792 201ZM1191 150Q1332 121 1440 141Z'),
  area('#A87988','M0 225L730 186L832 209L917 196L1040 237L1274 222L1440 191V340H0Z'),
  area('#795A75','M0 277L701 258L764 213L846 236L911 227L970 251L1137 246L1258 229L1389 246L1440 218V420H0Z'),
  area('#CE9083','M0 261H1440V420H0Z'),
  area('#886579','M0 265H1194L1010 281H1302L1244 356H0Z'),
  area('#4C495F','M0 235H1440V327H0Z'),
  arcade(10,657,330,.82,'#A5757C'),
  line('#DAA88F','M674 235H1440',5),
  line('#39374A','M674 243H1440',8),
  village(1224,234,8,'#58506A','#E8C196'),
  area('#34394F','M0 314L1137 327L1243 307L1440 317V420H0Z'),
  grove('#30384F',[[1225,324,1.83],[1270,325,1.3],[1339,326,2.14],[928,350,.99]]),
  area('#222A42','M0 316L785 330L999 364H1191L1276 339L1440 320V420H0Z'),
  area('#724E59','M969 415H1310V407H995ZM1004 403H1328V395H1034ZM1041 391H1346V383H1071ZM1080 379H1364V371H1108Z'),
  grove('#202941',[[820,365,1.88],[865,367,1.38],[1384,380,2.72],[1427,370,2.21]])
].join('');

// At sunrise the disk touches the sea. A lateen sail and a stepped quay
// give the horizon scale without using the mosque silhouette.
const sunrise = [
  dot(1070,242,69,'#FFFFE9'),
  area('#FAD5A2','M653 168Q785 127 969 150L808 149ZM1149 104Q1276 59 1440 73V97L1310 82Z'),
  birds(1224,135,'#8F624D'),
  area('#B07E63','M605 185L768 201Q873 224 986 240H605ZM1197 242Q1273 237 1307 220L1440 192V245Z'),
  area('#F9B172','M0 241H1440V420H0Z'),
  area('#BE7560','M0 248H884L971 256L843 262L974 270H1015L894 288L1063 314H1298L1440 239V420H0Z'),
  ripple(1070,249,16,'#FFE3AB'),
  area('#994C38','M1137 292L1254 286L1234 304H1160Z'),
  line('#5B4141','M1203 289V158L1154 289',3),
  area('#FFF6D9','M1197 170L1196 282L1138 275Q1175 240 1197 170Z'),
  area('#E78952','M1207 191L1248 281L1207 282Z'),
  area('#623C3E','M0 272L788 297L977 333L1088 388L1352 346L1440 304V420H0Z'),
  area('#342D37','M0 299L854 352H939V380H970V420H0ZM1250 420V390H1290V360H1330V330H1370V301H1440V420Z'),
  line('#D99D77','M851 352H939M1250 390H1290M1290 360H1330M1330 330H1370M1370 302H1440',3),
  palms('#352F3A',[[868,357,1.51],[809,350,1.9],[1391,344,1.57]]),
].join('');

// Sun overhead, strong edges and short eave shadows around a tiled tower.
const dhuhr = [
  dot(984,73,42,'#FFFBDD'),
  birds(1276,117,'#3A7479'),
  area('#D7ECE3','M713 108Q823 73 923 104ZM1228 73L1320 53L1440 54V75L1350 66Z'),
  area('#9BB7AC','M0 299L722 185L839 233L981 227Q1080 219 1226 245L1440 172V385H0Z'),
  village(875,268,18,'#D5D7C0','#779A94'),
  area('#86A897','M681 265H1440V421H681Z'),
  area('#C28760','M1064 338V107H1156V338Z'),
  area('#F7E6BC','M1156 107H1196V337H1156Z'),
  area('#9C6547','M1064 107H1156V130H1064Z'),
  area('#DEAF83','M1071 100V80H1161V100Z'),
  area('#FFE2B6','M1161 100V80H1189V100Z'),
  area('#356761','M1049 101H1206V110H1049ZM1071 80L1122 49L1189 80Z'),
  line('#376861','M1122 33V57',3),
  dot(1122,42,5,'#376861'),
  motif(1075,146,4,.78,'#F6D09F'),
  motif(1164,139,2,.6,'#CB9F72'),
  arcade(2,1074,225,.43,'#6B5444'),
  arcade(1,1165,225,.29,'#826D50'),
  line('#DBAF78','M1064 238H1156M1064 245H1156',3),
  area('#3C796B','M848 288L930 248L1082 259L1149 288ZM1161 292L1318 248L1430 292Z'),
  area('#F8E2B6','M747 286H1149V420H747ZM1158 292H1440V420H1158Z'),

  arcade(12,818,394,.72,'#315B54'),
  area('#224D4B','M0 331L801 349L1006 377H1440V420H0Z'),
  grove('#214F48',[[913,378,1.52],[947,386,1.08],[1247,392,1.1],[1275,389,1.67],[1317,398,2.3],[1391,398,1.94]])
].join('');

// Alternating sun and shade, with a view through a terracotta arcade.
const asr = [
  dot(1057,157,46,'#FFF4C8'),
  area('#F7D79F','M748 133Q930 123 977 148ZM1191 171L1362 146L1440 157V174L1338 158Z'),
  birds(1153,157,'#5D6755'),
  area('#B8A773','M0 230Q686 217 730 219Q916 206 1080 251L1238 224L1440 242V363H0Z'),
  grove('#788561',[[904,280,1],[939,281,1.6],[972,271,.79],[1109,268,.89],[1160,267,.54],[1222,267,.97]]),
  area('#B67344','M0 255H1440V288H0Z'),
  line('#FBCE8A','M0 255H1440',7),
  area('#F3C183','M0 288H1440V421H0Z'),
  area('#BC7543','M0 332L884 288H956L808 356L824 420H0ZM1115 288H1168L1069 420H946ZM1345 288H1407L1371 420H1223Z'),
  line('#A46741','M748 314H1440M748 349H1440M748 400H1440M975 288L841 420M1074 288L1028 420M1183 288L1193 420M1298 288L1374 420'),
  area('#8F503A','M0 0H1440V288H1365V163Q1365 89 1262 33Q1159 89 1159 163V288H1118V163Q1118 89 1015 33Q912 89 912 163V288H0Z'),
  area('#D78E52','M1124 288V161Q1124 90 1027 33Q1118 85 1118 163V288ZM1371 288V161Q1371 90 1274 33Q1365 85 1365 163V288Z'),
  line('#E4AF77','M1150 163Q1150 81 1262 22Q1374 81 1374 163M903 163Q903 81 1015 22Q1127 81 1127 163',2),
  area('#6D4131','M1107 160H1170L1160 175H1117ZM1110 273H1167V290H1110ZM1355 160H1418V175H1361ZM1357 273H1412V290H1357Z'),
  motif(1137,63,1,1.38,'#DD9156'),
  palms('#374C3B',[[881,347,1.65],[1399,369,1.12]]),
  area('#623A29','M827 321H923L911 383H840ZM825 320V308H926V320ZM1360 342H1440V407H1376Z'),
].join('');

// Just after sunset. The light belongs to the sky below the distant ridge.
const maghrib = [
  area('#F79D6E','M707 107Q920 125 1004 152Q893 134 707 107ZM1083 137Q1260 93 1440 127L1320 121Z'),
  area('#FFE09A','M895 217Q1086 187 1254 215L1061 218Z'),
  birds(1035,158,'#995049'),
  area('#D57854','M0 249Q760 156 995 246Q1154 229 1254 220L1440 192V420H0Z'),
  area('#BD5747','M0 256Q706 213 994 264Q1175 312 1440 217V420H0Z'),
  area('#A34641','M0 294Q771 269 1021 291Q1193 317 1440 258V420H0Z'),
  area('#F3A467','M1247 249H1146L1004 266L1176 286L884 371L1042 389L1212 284L1064 267Z'),
  area('#733842','M0 201Q745 199 989 296L1062 321L1224 289L1440 250V420H0Z'),
  area('#482B3A','M0 275Q735 199 1044 366L1440 285V420H0Z'),
  area('#813D3C','M1161 285L1167 169H1174V179H1194V169H1204V179H1224V169H1234L1242 293Z'),
  area('#DA7145','M1161 285L1167 169L1155 174L1141 285Z'),
  arcade(3,1176,218,.2,'#462638'),
  line('#4D2E37','M1165 191H1235M1165 229H1236',3),
  palms('#4E2E39',[[900,330,1.16],[957,351,.74],[1282,309,.69],[1301,307,1.10],[1355,319,1.44]]),
  area('#302639','M0 323Q880 295 1135 399L1440 309V420H0Z'),
].join('');

// Moonlit tide. A small portico overlooks its reflection on a tranquil bay.
const isha = [
  stars(47,'#D4E9ED'),
  area('#FFEFC9','M1025 76A41 41 0 1 0 1074 131A35 35 0 0 1 1025 76Z'),
  area('#4B7383','M0 228Q856 189 938 218T1196 209L1440 202V280H0Z'),
  village(755,246,8,'#2E4E63','#F2CC83'),
  area('#305E72','M0 246H1440V420H0Z'),
  area('#214456','M0 284L1075 247L1330 276L1084 282L1284 308L1162 316L1440 342V420H0Z'),
  ripple(1016,251,22,'#F9D197'),
  area('#142F49','M1114 290V224H1127V187H1152C1152 151 1180 150 1210 127C1240 150 1268 151 1268 187H1293V224H1305V290Z'),
  area('#9DBBB9','M1153 184Q1157 153 1210 127Q1167 153 1160 184Z'),
  line('#142F49','M1210 113V131',3),
  dot(1210,119,4,'#142F49'),
  arcade(5,1135,277,.32,'#E6B876'),
  motif(1148,205,8,.58,'#638587'),
  line('#48627A','M1121 187H1299M1114 221H1305',6),
  area('#112741','M1124 311L1102 285H1250L1310 262H1440V420H1047L1129 401H1220L1267 368H1317L1365 310ZM0 257L849 268L973 363L874 416H0Z'),
  grove('#112741',[[1331,310,1.54],[1360,304,1.92],[1406,300,.96],[935,351,.87],[897,334,1.45]]),
  ripple(1203,321,7,'#CDA26D'),
].join('');

// A Friday entrance with paired walnut doors and a cut-tile frieze.
const friday = [
  area('#EAD8BF','M660 99H1440V420H660Z'),
  area('#C49B78','M660 105H1440V121H660Z'),
  line('#205751','M640 96H1440',13),
  area('#F3DEAB','M973 363V47H1280V363Z'),
  area('#46796A','M980 358V64H1273V358Z'),
  motif(1003,85,13,.68,'#C6DBC0'),
  area('#EED6AF','M1001 365V260Q1001 183 1126 104Q1251 183 1251 260V365Z'),
  area('#916442','M1025 365V262Q1025 187 1126 148Q1227 187 1227 262V365Z'),
  area('#663D2E','M1041 365V266Q1041 205 1126 161Q1211 205 1211 266V365Z'),
  line('#B07D55','M1126 163V364M1042 278H1210M1042 336H1210',5),
  motif(1085,247,1,1.45,'#AA7F4E'),
  motif(1166,247,1,1.45,'#AA7F4E'),
  dot(1106,300,6,'#CAA35B')+dot(1146,300,6,'#CAA35B'),
  line('#205747','M954 46H1299M660 349H978M1277 349H1440',16),
  arcade(2,835,338,.76,'#9A7A68'),
  arcade(2,1296,338,.77,'#9A7A68'),
  area('#B08D6F','M660 361H1440V420H660Z'),
  line('#E8C398','M765 375H1440M765 392H1440M765 411H1440',6),
  grove('#204C41',[[923,365,2.56],[878,389,1.78],[1368,374,2.42],[1408,387,1.42]])
].join('');

const settings = {
  fajr: ['#1A3047','#35455E','#FFC498',fajr],
  sunrise: ['#503939','#E49969','#FFE599',sunrise],
  dhuhr: ['#144946','#459EB2','#F1E6C5',dhuhr],
  asr: ['#423B2C','#5B9397','#FFDF9A',asr],
  maghrib: ['#492C41','#9B4959','#FFC06F',maghrib],
  isha: ['#0C2338','#0C223B','#2C6685',isha],
  friday: ['#153E37','#61A7AB','#D9CE98',friday],
};
function panorama([shade,sky,light,motif],compact,w=compact ? 756 : 1440) {
  // These two stops keep the left half dark enough for white copy even at noon.
  const veil = `<linearGradient id="veil"><stop stop-color="${shade}"/><stop offset=".3" stop-color="${shade}" stop-opacity=".94"/><stop offset=".51" stop-color="${shade}" stop-opacity=".82"/><stop offset="${!compact ? '.69' : w===756 ? '.76' : '.66'}" stop-color="${shade}" stop-opacity="0"/></linearGradient>`;
  return `<defs>${grad('sky',sky,light)}${veil}</defs>
<path fill="url(#sky)" d="M0 0H${w}V420H0Z"/>
${compact ? group(w===756?-550:-496,0,1,motif):motif}
<path fill="url(#veil)" d="M0 0H${w}V420H0Z"/>`;
}
const scenes = compact=>Object.fromEntries(Object.entries(settings).map(([name,scene])=>[name,panorama(scene,compact)]));
export const posterScene = (name,width) => panorama(settings[name],true,width);
export const landscapes = scenes(false);
export const compactLandscapes = scenes(true);


// Section vignettes keep transparent backgrounds so each silhouette
// stays distinct in dark, AMOLED, parchment and light themes.
const forest='#205747', brass='#8F693B', sage='#98C3B1', paper='#FFFFFF', ink='#173F36';
const illustration = motif => `<g stroke="${ink}" stroke-linecap="round" stroke-linejoin="round" stroke-width="3.2" fill="${paper}">${motif}</g>`;
const book = `<path fill="${forest}" d="M69 74Q120 72 160 98Q200 72 251 74V153Q201 151 160 171Q121 151 69 153Z"/>
<path d="M160 159Q121 140 78 143V64Q114 62 160 90Q206 62 242 64V143Q198 140 160 159ZM160 90V159"/>
<path fill="none" stroke="${brass}" stroke-width="2" d="M90 87Q118 89 145 103M90 101Q118 103 145 117M90 115Q118 117 135 125M175 103Q202 89 230 87M175 117Q202 103 230 101M175 131Q202 117 216 117"/>
<path fill="#C8884F" d="M203 71L219 67V111L211 104L203 114Z"/>`;
const clock = `<circle cx="160" cy="105" r="63" fill="${forest}"/><circle cx="160" cy="105" r="54"/>
  <path d="M160 61V67M116 105H122M160 149V143M204 105H198M160 80V105L181 122" fill="none" stroke-width="4"/>
  <circle cx="160" cy="105" r="5" fill="${brass}"/>`;
const calendar = `<rect x="86" y="57" width="148" height="110" rx="8"/>
  <path fill="${forest}" d="M86 84V65Q86 57 94 57H226Q234 57 234 65V84Z"/>
  <path stroke="${brass}" stroke-width="7" d="M111 47V66M209 47V66"/>
  ${repeat(18,i=>`<circle cx="${105+(i%6)*22}" cy="${102+Math.floor(i/6)*23}" r="${i===10 ? 8 : 4}" fill="${i===10 ? brass : sage}" stroke="none"/>`)}`;
const monitor = `<path fill="${sage}" d="M145 134H175L178 165H196V170H124V165H142Z"/>
  <rect x="64" y="47" width="192" height="99" rx="7"/>
  <path d="M65 133H255"/>`;
const landscapeMini = `<circle cx="136" cy="86" r="16" fill="#D7A15A" stroke="none"/>
  <path fill="${sage}" d="M74 103L110 90L155 108L187 89L214 97L245 76V122H74Z"/>
  <path fill="${forest}" d="M74 108L100 100L172 118L244 101V124H74Z"/>`;
const direction = `<circle cx="160" cy="105" r="63" fill="${forest}"/><circle cx="160" cy="105" r="54"/>
  <path d="${repeat(24, i=>`M${Math.round(160+49*Math.cos(i*Math.PI/12))} ${Math.round(105+49*Math.sin(i*Math.PI/12))}l${Math.round(-6*Math.cos(i*Math.PI/12))} ${Math.round(-6*Math.sin(i*Math.PI/12))}`)}"/>
  <path fill="${sage}" d="M126 140L149 94L194 70L171 117Z"/><path fill="#D7A15A" d="M149 94L194 70L171 117Z"/><circle cx="160" cy="105" r="6"/>`;
const motifs = {
  quran: book,
  adhkar: `<ellipse cx="149" cy="108" rx="67" ry="49" fill="none"/>
    ${repeat(22,i=>`<circle fill="${i%11 ? forest : '#D7A15A'}" cx="${Math.round(149+67*Math.cos(i*Math.PI/11))}" cy="${Math.round(108+49*Math.sin(i*Math.PI/11))}" r="7"/>`)}
    <path d="M216 108Q252 122 229 138" fill="none"/><path fill="#D7A15A" d="M229 134Q231 153 218 171L195 152Q208 136 229 134Z"/><path d="M223 142L209 159"/>`,
  qiblah: direction,
  calendar,
  ramadan: `<path fill="${forest}" d="M115 159L128 148L118 85H202L192 148L205 159V167H115Z"/>
    <path fill="#D7A15A" d="M130 87L138 148H182L190 87Z"/><path d="M151 88V147M169 88V147"/>
    <path fill="${sage}" d="M111 91V83L148 57H172L209 83V91ZM147 58V49H173V58Z"/>
    <circle fill="none" cx="160" cy="40" r="9"/>
    <path fill="${brass}" d="M88 84V50M83 92L88 84L93 92L88 100ZM227 111V73M222 119L227 111L232 119L227 127Z"/>`,
  khatma: `${group(1,26,.84,book)}<circle cx="215" cy="122" r="36" fill="${sage}"/><path d="M199 123L212 136L234 108" stroke-width="5" fill="none"/>`,
  offline: `${monitor}${landscapeMini}<circle cx="225" cy="117" r="31" fill="${forest}"/>
    <path stroke="${paper}" stroke-width="4" d="M211 117L221 127L238 107" fill="none"/>`,
  privacy: `<path fill="${forest}" d="M91 63Q119 64 160 35Q201 64 229 63Q229 140 160 170Q91 140 91 63Z"/>
    <path stroke="${sage}" d="M141 100V85Q141 68 160 68Q179 68 179 85V100" fill="none" stroke-width="8"/>
    <rect fill="${paper}" x="130" y="93" width="60" height="42" rx="4"/>
    <circle cx="160" cy="109" r="5" fill="${brass}"/><path d="M160 113V121"/>`,
  reliability: `${clock}<path stroke="${brass}" fill="none" stroke-width="4" d="M89 65Q71 99 87 137M74 56Q51 99 72 146M231 65Q249 99 233 137M246 56Q269 99 248 146"/>`,
  downloads: `<path fill="${sage}" d="M79 142L96 92H224L241 142V166H79Z"/>
    <path fill="${forest}" d="M79 137H133V148H187V137H241V166H79Z"/>
    <path fill="#D7A15A" d="M149 40H171V90H198L160 130L122 90H149Z"/>`,
  empty: `<path fill="${sage}" d="M84 139L97 87H223L236 139Z"/><path d="M84 138H134Q160 166 186 138H236V168H84Z"/>
    <path fill="none" stroke="${brass}" d="M160 65V40M140 70L125 55M180 70L195 55"/>`,
  onboarding: `<path fill="${forest}" d="M99 168V96Q99 69 160 37Q221 69 221 96V168Z"/>
    <path fill="${paper}" d="M113 168V96Q113 76 160 52Q207 76 207 96V168Z"/>
    <circle cx="161" cy="96" r="15" fill="#D7A15A" stroke="none"/>
    <path fill="${sage}" d="M113 116Q137 105 165 126Q187 109 207 109V168H113Z"/>
    <path d="M146 168Q186 148 165 126Q207 149 181 168Z"/>`,
  widgets: `${monitor}<rect x="76" y="59" width="88" height="63" rx="4" fill="${sage}"/>${group(55,48,.4,clock)}
    <rect x="172" y="59" width="72" height="27" rx="4" fill="${forest}"/>
    <path stroke="${paper}" d="M187 72H222"/><rect x="172" y="95" width="72" height="27" rx="4"/>
    <path fill="${brass}" d="M203 102L215 108L203 115Z"/>`,
};
export const illustrations = Object.fromEntries(Object.entries(motifs).map(([name, motif]) => [name, illustration(motif)]));
