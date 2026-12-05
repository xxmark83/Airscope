const paths = {
  radar:'<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><path d="m12 12 7-7"/><circle cx="12" cy="12" r="1" fill="currentColor"/>',
  map:'<path d="m3 6 6-3 6 3 6-3v15l-6 3-6-3-6 3zM9 3v15M15 6v15"/>',
  star:'<path d="m12 3 2.8 5.7 6.2.9-4.5 4.4 1.1 6.2-5.6-2.9-5.6 2.9 1.1-6.2L3 9.6l6.2-.9z"/>',
  pin:'<path d="M20 10c0 5-8 11-8 11S4 15 4 10a8 8 0 1 1 16 0Z"/><circle cx="12" cy="10" r="2.5"/>',
  clock:'<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
  calendar:'<rect x="3" y="5" width="18" height="16" rx="3"/><path d="M8 3v4m8-4v4M3 10h18m-13 4h3m2 0h3m-8 3h3"/>',
  settings:'<circle cx="12" cy="12" r="3"/><path d="m9 3-1 3-3 .5L3 10l2 2-1 3 2.5 2.5 3-.5 2 3h3l1-3 3-.5L21 13l-2-2 1-3-2.5-2.5-3 .5-2-3z"/>',
  globe:'<circle cx="12" cy="12" r="9"/><ellipse cx="12" cy="12" rx="4" ry="9"/><path d="M3 12h18"/>',
  activity:'<path d="M2 12h5l3-7 4 14 3-7h5"/>',
  chevronDown:'<path d="m6 9 6 6 6-6"/>',
  chevronRight:'<path d="m9 6 6 6-6 6"/>',
  layers:'<path d="m12 3 9 5-9 5-9-5zM3 12l9 5 9-5M3 16l9 5 9-5"/>',
  maximize:'<path d="M8 3H3v5m13-5h5v5M3 16v5h5m8 0h5v-5"/>',
  plus:'<path d="M12 5v14M5 12h14"/>',
  minus:'<path d="M5 12h14"/>',
  locate:'<circle cx="12" cy="12" r="7"/><circle cx="12" cy="12" r="2"/><path d="M12 2v3m0 14v3M2 12h3m14 0h3"/>',
  navigate:'<path d="M20 4 4 10l7 3 3 7 6-16z"/>',
  plane:'<path d="M12 3c1 0 1.5 1 1.5 2.5L14 10l6 4v2l-6-2v4l2 2v1l-4-1-4 1v-1l2-2v-4l-6 2v-2l6-4 .5-4.5C10.5 4 11 3 12 3Z"/>',
  refresh:'<path d="M20 11a8 8 0 1 0-2 6m2-11v5h-5"/>',
  search:'<circle cx="10.5" cy="10.5" r="6"/><path d="m15 15 5 5"/>',
  filter:'<path d="M4 7h3m4 0h9M4 17h9m4 0h3"/><circle cx="9" cy="7" r="2"/><circle cx="15" cy="17" r="2"/>',
  database:'<ellipse cx="12" cy="6" rx="7" ry="3"/><path d="M5 6v12c0 1.7 3.1 3 7 3s7-1.3 7-3V6M5 12c0 1.7 3.1 3 7 3s7-1.3 7-3"/>',
  x:'<path d="m6 6 12 12M6 18 18 6"/>',
  arrowLeft:'<path d="M20 12H4m7-7-7 7 7 7"/>',
  share:'<path d="M12 15V3m-4 4 4-4 4 4M5 12v8h14v-8"/>',
  info:'<circle cx="12" cy="12" r="9"/><path d="M12 11v5m0-8v.1"/>'
}
export function icon(name){
  return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+paths[name]+'</svg>';
}
export const regions={
  europe:[8.8,49.5,1],central:[15.1,49.2,3],slovakia:[19.3,48.75,8],
  west:[1,47.5,2.7],north:[13.6,58.8,2.4],south:[14.2,42.4,2.5]
};
export const cities=[
  ['Dublin',-6.26,53.35],['Londýn',-.13,51.51],['Paríž',2.35,48.86],['Amsterdam',4.90,52.37],
  ['Brusel',4.35,50.85],['Berlín',13.4,52.52],['Praha',14.42,50.09],['Varšava',21.01,52.23],
  ['Bratislava',17.11,48.15],['Viedeň',16.37,48.21],['Budapešť',19.04,47.50],['Bukurešť',26.10,44.43],
  ['Madrid',-3.70,40.42],['Lisabon',-9.14,38.72],['Barcelona',2.17,41.39],['Rím',12.50,41.90],
  ['Miláno',9.19,45.46],['Mníchov',11.58,48.14],['Zürich',8.54,47.38],['Atény',23.73,37.98],
  ['Kodaň',12.57,55.68],['Oslo',10.75,59.91],['Štokholm',18.07,59.33],['Helsinki',24.94,60.17],
  ['Riga',24.11,56.95],['Tallinn',24.75,59.44],['Vilnius',25.28,54.69],['Záhreb',15.98,45.81],
  ['Sofia',23.32,42.70],['Istanbul',28.98,41.01],['Kyjev',30.52,50.45],['Frankfurt',8.68,50.11],
  ['Hamburg',10.00,53.55],['Košice',21.26,48.72],['Banská Bystrica',19.15,48.74],['Krakov',19.94,50.06],
  ['Nice',7.26,43.70],['Marseille',5.37,43.29],['Palermo',13.36,38.12],['Reykjavík',-21.94,64.15],
  ['Belehrad',20.46,44.82],['Ľubľana',14.51,46.06],['Luxemburg',6.13,49.61],['Lyon',4.84,45.76]
];
export const countries=[
  ['ÍRSKO',-8,53.75],['SPOJENÉ KRÁĽOVSTVO',-3.3,55],['FRANCÚZSKO',2.1,46.5],
  ['ŠPANIELSKO',-3.9,39.2],['PORTUGALSKO',-8.5,40.2],['NEMECKO',10.15,51.4],['POĽSKO',19.3,52.4],
  ['ČESKO',15.7,49.55],['SLOVENSKO',19.5,48.55],['RAKÚSKO',13.8,47.3],['MAĎARSKO',19.6,46.8],
  ['TALIANSKO',12.6,42.9],['RUMUNSKO',25.0,45.55],['UKRAJINA',29.5,48.4],
  ['NÓRSKO',8.4,61.25],['ŠVÉDSKO',15.2,62.2],['FÍNSKO',26,63.4],['TURECKO',31.1,39.95],
  ['GRÉCKO',22,39.7],['BULHARSKO',25.1,42.55],['MAROKO',-5.9,32.5],['ALŽÍRSKO',3.3,33.2]
];
export const seas=[['Atlantický oceán',-16,46.7],['Severné more',3.5,56.7],['Baltské more',19.2,57.8],['Stredozemné more',7.9,37.5],['Čierne more',32.3,43.5]];
export const airports=[
  ['BTS','LZIB','Bratislava','Letisko M. R. Štefánika',17.2127,48.1702],
  ['VIE','LOWW','Viedeň','Vienna International',16.5697,48.1103],
  ['PRG','LKPR','Praha','Letisko Václava Havla',14.2600,50.1008],
  ['KSC','LZKZ','Košice','Košice International',21.2411,48.6631],
  ['BUD','LHBP','Budapešť','Ferenc Liszt International',19.261,47.4369],
  ['FRA','EDDF','Frankfurt','Frankfurt Airport',8.5706,50.0333],
  ['MUC','EDDM','Mníchov','Munich Airport',11.7861,48.3538],
  ['LHR','EGLL','Londýn','Heathrow',-.4543,51.47],
  ['CDG','LFPG','Paríž','Charles de Gaulle',2.55,49.0097],
  ['AMS','EHAM','Amsterdam','Schiphol',4.7683,52.3086],
  ['MAD','LEMD','Madrid','Adolfo Suárez Madrid–Barajas',-3.5676,40.4983],
  ['BCN','LEBL','Barcelona','Josep Tarradellas Barcelona–El Prat',2.0785,41.2974],
  ['FCO','LIRF','Rím','Leonardo da Vinci–Fiumicino',12.2389,41.8003],
  ['BER','EDDB','Berlín','Berlin Brandenburg',13.5033,52.3667],
  ['WAW','EPWA','Varšava','Chopin Airport',20.967,52.1657],
  ['ZRH','LSZH','Zürich','Zurich Airport',8.549,47.4647],
  ['LIS','LPPT','Lisabon','Humberto Delgado',-9.1359,38.7742],
  ['ATH','LGAV','Atény','Athens International',23.9445,37.9364],
  ['CPH','EKCH','Kodaň','Copenhagen Airport',12.6508,55.618],
  ['ARN','ESSA','Štokholm','Stockholm Arlanda',17.9186,59.6519],
  ['HEL','EFHK','Helsinki','Helsinki–Vantaa',24.9633,60.3172],
  ['OTP','LROP','Bukurešť','Henri Coandă',26.085,44.5722],
  ['DUB','EIDW','Dublin','Dublin Airport',-6.2701,53.4213],
  ['BRU','EBBR','Brusel','Brussels Airport',4.4844,50.9014]
].map(([code,icao,city,name,lon,lat])=>({id:'airport:'+code,code,icao,city,name,lon,lat}));
const examples=[
  ['DLH418','Lufthansa','A321',8.9,50.18,62,34000,455,'FRA','BER'],
  ['RYR2874','Ryanair','B738',-1.55,47.8,190,36000,442,'DUB','MAD'],
  ['AFR1735','Air France','A320',4.9,48.85,246,32000,435,'BER','CDG'],
  ['KLM1612','KLM','B738',7.5,47.0,324,38000,461,'FCO','AMS'],
  ['WZZ431','Wizz Air','A21N',16.4,49.6,145,35000,448,'PRG','BUD'],
  ['BAW932','British Airways','A320',.75,51.2,106,29000,412,'LHR','FRA'],
  ['AUA712','Austrian Airlines','E195',18.7,48.45,262,24000,391,'BUD','VIE'],
  ['EZY3421','easyJet','A319',3.4,44.0,214,33000,425,'CDG','BCN'],
  ['SWR1842','Swiss','A223',8.549,47.4647,160,0,13,'ZRH','ATH'],
  ['IBE3186','Iberia','A320',-3.5676,40.4983,90,0,10,'MAD','LHR'],
  ['LOT281','LOT','B38M',19.8,51.6,285,34000,439,'WAW','LHR'],
  ['SAS644','SAS','A20N',12.7,55.0,20,27000,412,'FRA','CPH']
];
const carriers=[
  ['DLH','Lufthansa','A320'],['RYR','Ryanair','B738'],['AFR','Air France','A321'],['KLM','KLM','B737'],
  ['WZZ','Wizz Air','A21N'],['BAW','British Airways','A320'],['EZY','easyJet','A319'],['SAS','SAS','A20N'],
  ['IBE','Iberia','A320'],['TAP','TAP Air Portugal','A21N'],['LOT','LOT','B738'],['VLG','Vueling','A320']
];
let seed=58207;
function random(){seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296}
const extra=Array.from({length:72},(_,idx)=>{
  const origin=airports[Math.floor(random()*airports.length)];
  let destination=airports[Math.floor(random()*airports.length)];
  if(origin===destination)destination=airports[(airports.indexOf(origin)+1)%airports.length];
  const [prefix,name,type]=carriers[idx%carriers.length],ratio=.13+random()*.74;
  const onGround=idx%16===0;
  const lon=onGround?origin.lon:origin.lon+(destination.lon-origin.lon)*ratio+(random()-.5)*2.8;
  const lat=onGround?origin.lat:origin.lat+(destination.lat-origin.lat)*ratio+(random()-.5)*2.1;
  const heading=(Math.atan2((destination.lon-origin.lon)*Math.cos(lat*Math.PI/180),destination.lat-origin.lat)*180/Math.PI+360)%360;
  return [prefix+(1200+idx*31),name,type,lon,lat,heading,onGround?0:Math.round((24500+random()*15100)/100)*100,onGround?11:Math.round(370+random()*115),origin.code,destination.code];
});
export const demoFlights=[...examples,...extra].map(([callsign,name,type,lon,lat,heading,alt,speed,origin,destination])=>({
  id:'demo:'+callsign,callsign,name,type,lon,lat,heading,alt,speed,origin,destination,ground:alt===0
}));
