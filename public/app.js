import { airports,demoFlights,icon } from './data.js';
import { FlightMap } from './map.js';
import { drawHistoryChart } from './history-chart.js';
import './schedule.js';
import { demoAirportFlights, distanceKm, nearbyFlights, radarLabels, radarRadii } from './airport-radar.js';

const $=id=>document.getElementById(id);
const by=selector=>Array.from(document.querySelectorAll(selector));
const escape=value=>String(value??'').replace(/[&<>"']/g,char=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'})[char]);
const normalize=value=>String(value??'').normalize('NFD').replace(/\p{Diacritic}/gu,'').toLowerCase();
const format=value=>new Intl.NumberFormat('sk-SK').format(Math.round(value));
const time=(value,hourOnly=false)=>new Intl.DateTimeFormat('sk-SK',{timeZone:'UTC',hour:'2-digit',minute:'2-digit',...(hourOnly?{}:{second:'2-digit'}),hourCycle:'h23'}).format(value);
function load(key,fallback){
  try{return JSON.parse(localStorage.getItem('aeroscope-'+key))??fallback;}catch{return fallback;}
}
function save(key,value){try{localStorage.setItem('aeroscope-'+key,JSON.stringify(value));}catch{}}

const NEARBY_RANGES=[25,50,120];
const storedRange=load('nearby-radius',120);
const state={
  mode:'demo',tab:'flights',region:'europe',selected:'demo:DLH418',selectedAirport:null,detail:null,query:'',status:'all',
  altitude:0,sort:'default',units:load('units','aviation'),theme:load('theme','dark'),favorites:load('favorites',{}),
  flights:[],history:new Map(),tracking:null,radar:null,pinnedAirports:load('pinned-airports',[]),
  autoLocation:load('auto-location',true),nearbyRadius:NEARBY_RANGES.includes(storedRange)?storedRange:120,
  nearby:{enabled:false,point:null,anchor:null,message:''},
  updatedAt:null,loading:false,error:'',liveKey:'',sequence:0,pending:null
};
let moveTimer,toastTimer,liveTimer,demoTimer,installPrompt;
let listMarkup='',detailMarkup='';
let geoWatch=null,geoSequence=0;
const nearbyRangeButtons=by('[data-nearby-radius]');
for(const node of by('[data-icon]'))node.innerHTML=icon(node.dataset.icon);
const map=new FlightMap($('canvas'),$('scale'),viewChanged,(id,airport)=>airport?chooseAirport(id):chooseFlight(id));
map.theme=state.theme;
$('units').value=state.units;
$('theme').value=state.theme;
$('auto-location').checked=state.autoLocation;
function updateClock(){$('clock').textContent=time(new Date(),true)+' UTC';}
updateClock();
setInterval(()=>{
  updateClock();
  if(state.tracking?.active&&state.mode==='live')render();
},10000);

const altitude=(value,ground=false)=>ground?'Na zemi':value==null?'—':state.units==='metric'?format(value*.3048)+' m':format(value)+' ft';
const speed=value=>value==null?'—':state.units==='metric'?format(value*1.852)+' km/h':format(value)+' kt';
const kind=flight=>[flight.name,flight.type||flight.register].filter(Boolean).join(' · ')||'Údaje ADS-B';
const allFlights=()=>{
  if(state.mode==='live')return state.flights;
  const demo=state.tracking?.last;
  const flights=state.radar?.demo||demoFlights;
  return demo?flights.map(f=>f.id===demo.id?demo:f):flights;
};
const filteredFlights=()=>allFlights().filter(f=>(state.status==='all'||(state.status==='ground')===f.ground)&&(!state.altitude||(!f.ground&&(f.alt??0)>=state.altitude)));
const matches=(search,values)=>normalize(values.join(' ')).includes(normalize(search).trim());
const visibleFlights=()=>filteredFlights().filter(f=>!map.width||map.visible(f.lon,f.lat));
const matchFlight=flight=>matches(state.query,[flight.callsign,flight.name,flight.type,flight.register,flight.origin,flight.destination]);

function chooseFlight(id,center=false){
  const flight=flightForDetail(id);
  if(!flight)return;
  if(state.tracking?.last.id!==id)stopTracking(true);
  state.selected=id;
  state.selectedAirport=null;
  state.detail={kind:'flight',id};
  if(state.mode==='live'&&state.flights.includes(flight))recordPoint(flight);
  if(center&&allFlights().some(f=>f.id===id)&&!map.visible(flight.lon,flight.lat,24))map.move(flight.lon,flight.lat);
  render();
  if(innerWidth<=745)$('sidebar-title').scrollIntoView({block:'nearest'});
}
function chooseAirport(id,center=false){
  const airport=airports.find(a=>a.id===id);
  if(!airport)return;
  stopTracking(true);
  stopNearby();
  state.radar=null;
  state.selectedAirport=id;
  state.selected=null;
  state.detail={kind:'airport',id};
  if(center)map.move(airport.lon,airport.lat,8);
  render();
  if(innerWidth<=745)$('sidebar-title').scrollIntoView({block:'nearest'});
}
function selectTab(tab){
  const fromRadar=!!state.radar;
  state.radar=null;
  state.tab=tab;
  state.detail=null;
  state.query='';
  $('search').value='';
  if(tab==='airports'){
    stopTracking(true);
    state.selected=null;
  }else{
    state.selectedAirport=null;
  }
  render();
  if(fromRadar)reload();
}
function render(){
  const titles={
    flights:['Lietadlá','Letová prevádzka v oblasti','Hľadať let alebo lietadlo…','plane'],
    favorites:['Obľúbené','Lety uložené v tomto prehliadači','Hľadať uložený let…','star'],
    airports:['Letiská','Vybrané európske letiská','Hľadať mesto alebo kód…','pin']
  };
  const radar=state.radar;
  const nearbyPoint=state.nearby.point;
  const [title,subtitle,placeholder,headingIcon]=radar?
    ['Letiskový radar',radar.airport.city+' · '+radar.airport.code,'Hľadať lietadlo v okolí…','radar']:
    nearbyPoint&&state.tab==='flights'?['Moje okolie','Do '+state.nearbyRadius+' km od tvojej polohy','Hľadať lietadlo v okolí…','navigate']:titles[state.tab];
  $('sidebar-title').textContent=title;
  $('sidebar-subtitle').textContent=subtitle;
  $('search').placeholder=placeholder;
  $('search').setAttribute('aria-label',placeholder.replace('…',''));
  document.querySelector('.heading-icon').innerHTML=icon(headingIcon);
  for(const button of by('[data-tab]')){
    const active=state.tab===button.dataset.tab;
    button.classList.toggle('active',active);
    if(active)button.setAttribute('aria-current','page');
    else button.removeAttribute('aria-current');
  }
  $('filter-button').hidden=state.tab==='airports';
  if(state.tab==='airports')closePopover('filter-menu','filter-button');
  $('filter-button').classList.toggle('active',!!state.altitude||state.sort!=='default');
  $('flight-tabs').hidden=state.tab!=='flights';
  $('nearby-range').hidden=!nearbyPoint||state.tab!=='flights'||!!state.detail;
  for(const button of nearbyRangeButtons){
    button.setAttribute('aria-pressed',String(Number(button.dataset.nearbyRadius)===state.nearbyRadius));
  }
  for(const button of by('[data-status]')){
    button.classList.toggle('active',state.status===button.dataset.status);
    button.setAttribute('aria-pressed',String(state.status===button.dataset.status));
  }
  $('workspace').classList.toggle('is-live',state.mode==='live');
  $('mode').classList.toggle('live',state.mode==='live');
  $('mode').lastElementChild.textContent=state.mode==='demo'?'Demo režim':'Živé dáta';
  $('live').lastElementChild.textContent=state.mode==='demo'?'Zapnúť živé dáta':'Prepnúť na demo';
  $('source').textContent=state.mode==='demo'?'Ukážkové údaje':'Živé polohy z adsb.lol';
  $('updated').textContent=state.mode==='demo'?'Simulácia':state.loading?'Načítavam…':state.updatedAt?'Údaje '+time(new Date(state.updatedAt),true)+' UTC':'';
  $('refresh').disabled=state.loading;
  $('zoom-in').disabled=map.view.zoom>=22;
  $('zoom-out').disabled=map.view.zoom<=.68;

  const localFlights=nearbyPoint?nearbyFlights(filteredFlights(),nearbyPoint,state.nearbyRadius):null;
  const regionFlights=localFlights||visibleFlights();
  $('flight-count').textContent=regionFlights.length;
  const nearby=radar?nearbyFlights(allFlights(),radar.airport,radar.radius):[];
  const queriedNearby=nearby.filter(matchFlight);
  $('radar-region-option').hidden=!radar;
  if(radar)$('radar-region-option').textContent=radar.airport.code+' · '+radar.radius+' km';
  $('nearby-region-option').hidden=!nearbyPoint;
  $('region').value=radar?'radar':nearbyPoint?'nearby':state.region;
  $('nearby').setAttribute('aria-pressed',String(state.nearby.enabled));
  $('nearby-legend').hidden=!nearbyPoint;
  $('airport-radar-controls').hidden=!radar;
  if(radar)renderRadarControls(radar,queriedNearby);
  const resetLabel=radar?'Centrovať letiskový radar':nearbyPoint?'Centrovať moju polohu':'Centrovať Európu';
  $('reset-map').title=resetLabel;
  $('reset-map').setAttribute('aria-label',resetLabel);
  let rows=[];
  if(radar){
    rows=queriedNearby.filter(f=>radar.phase==='all'||radar.phase===f.phase);
  }else if(state.tab==='airports'){
    rows=airports.filter(a=>matches(state.query,[a.name,a.city,a.code,a.icao]));
  }else if(state.tab==='favorites'){
    rows=Object.values(state.favorites).map(f=>allFlights().find(current=>current.id===f.id)||f);
  }else{
    rows=state.query.trim()&&!localFlights?filteredFlights():regionFlights;
  }
  if(state.tab!=='airports'){
    rows=rows.filter(matchFlight);
    if(state.altitude)rows=rows.filter(f=>!f.ground&&(f.alt??0)>=state.altitude);
    if(state.sort==='altitude')rows.sort((a,b)=>(b.alt??-1)-(a.alt??-1));
    if(state.sort==='speed')rows.sort((a,b)=>(b.speed??-1)-(a.speed??-1));
    if(state.sort==='name')rows.sort((a,b)=>a.callsign.localeCompare(b.callsign,'sk'));
  }
  const empty=radar?radarEmpty():state.tab==='favorites'
    ? ['Zatiaľ bez obľúbených','Otvor detail letu a klikni na hviezdičku.']
    : state.tab==='airports'||state.query.trim()
      ? ['Žiadne výsledky','Skús iný vyhľadávací výraz.']
      : state.mode==='live'&&!nearbyPoint&&map.view.zoom<2.4
        ? ['Priblíž oblasť','Živé polohy sa načítajú po priblížení mapy.']
        : state.loading
          ? ['Načítavam lietadlá','Čakám na živé údaje z adsb.lol.']
          : state.error
            ? ['Živé údaje sú nedostupné',state.error]
            : ['Žiadne lietadlá v oblasti',nearbyPoint?'Zväčši dosah alebo uprav filtre.':'Posuň mapu alebo uprav filtre.'];
  const list=$('list');
  const pins=!radar&&state.tab==='airports'&&!state.query.trim()?pinnedMarkup():'';
  const html=pins+(rows.length?rows.map(row).join(''):'<div class="empty"><strong>'+escape(empty[0])+'</strong>'+escape(empty[1])+'</div>');
  if(listMarkup!==html){
    list.innerHTML=html;
    listMarkup=html;
  }
  list.hidden=!!state.detail;
  $('detail').hidden=!state.detail;
  if(state.detail)renderDetail();

  const tracking=state.tracking;
  const active=tracking?.active;
  const stale=active&&trackingStale(tracking);
  $('tracking-map').hidden=!active;
  $('tracking-map').classList.toggle('stale',!!stale);
  if(active)$('tracking-label').textContent=(stale?'Posledná poloha · ':'Sledujem ')+tracking.last.callsign;
  map.selected=state.selected;
  map.selectedAirport=radar?.airport.id||state.selectedAirport;
  map.userLocation=nearbyPoint;
  map.area=radar?{center:radar.airport,radius:radar.radius}:nearbyPoint?{center:nearbyPoint,radius:state.nearbyRadius,nearby:true}:null;
  map.trackedFlight=active?tracking.last:null;
  map.trackingStale=stale;
  const mapFlights=localFlights||filteredFlights();
  map.flights=radar?rows:(state.query.trim()?mapFlights.filter(matchFlight):mapFlights);
  map.history=active?tracking.samples:state.history.get(state.selected)||[];
  map.layers.airports=$('show-airports').checked||(state.tab==='airports'&&!radar);
  map.draw();

  const liveNotice=state.mode==='live'?(!navigator.onLine?'Si offline. Živé polohy potrebujú internet.':!radar&&!nearbyPoint&&map.view.zoom<2.4?'Priblíž mapu pre živé údaje.':state.error||(!state.updatedAt&&state.loading?'Načítavam živé polohy…':'')):'';
  const notice=state.nearby.message||liveNotice;
  $('map-notice').textContent=notice;
  $('map-notice').hidden=!notice;
}

function row(item){
  const radar=state.radar;
  const airport=state.tab==='airports'&&!radar;
  const id=escape(item.id);
  const title=airport?item.code:item.callsign;
  const subtitle=airport?item.city+' · '+item.name:radar?(radarLabels[item.phase]||'Vo vzduchu')+' · '+kind(item):kind(item);
  const current=item.id===state.selected||item.id===state.selectedAirport;
  const distance=Number.isFinite(item.distance)?new Intl.NumberFormat('sk-SK',{maximumFractionDigits:1}).format(item.distance)+' km':null;
  const info=airport?'<b>'+escape(item.icao)+'</b>':'<b>'+escape(altitude(item.alt,item.ground))+'</b><span>'+escape(distance||speed(item.speed))+'</span>';
  return '<button class="row'+(current?' current':'')+'" data-row="'+id+'"'+(radar?' data-phase-type="'+item.phase+'"':'')+'><span class="row-icon '+(airport?'airport':item.ground?'ground':'')+'">'+icon(airport?'pin':'plane')+'</span><span class="row-main"><strong>'+escape(title)+'</strong><small>'+escape(subtitle)+'</small></span><span class="row-metric">'+info+'</span><span class="arrow">'+icon('chevronRight')+'</span></button>';
}

function pinnedMarkup(){
  const pinned=state.pinnedAirports.map(id=>airports.find(airport=>airport.id===id)).filter(Boolean);
  if(!pinned.length)return '';
  return '<div class="pinned-airports"><strong>Pripnuté letiská</strong><div>'+
    pinned.map(airport=>'<button type="button" data-pinned="'+escape(airport.id)+'" aria-label="Otvoriť radar '+escape(airport.city)+'">'+icon('star')+escape(airport.code)+'</button>').join('')+'</div></div>';
}

function pinLabel(id){
  return state.pinnedAirports.includes(id)?'Odopnúť letisko':'Pripnúť letisko';
}

function renderRadarControls(radar,flights){
  $('radar-radius').value=String(radar.radius);
  const pin=$('radar-pin');
  const label=pinLabel(radar.airport.id);
  pin.title=label;
  pin.setAttribute('aria-label',label);
  pin.setAttribute('aria-pressed',String(state.pinnedAirports.includes(radar.airport.id)));
  pin.classList.toggle('active',state.pinnedAirports.includes(radar.airport.id));
  const threshold=state.units==='metric'?'91 m/min':'300 ft/min';
  $('radar-note').textContent=(state.mode==='demo'?'Ukážkové polohy. ':'Pohyb podľa ADS-B. ')+'Stúpanie a klesanie od '+threshold+'.';
  for(const button of by('[data-phase]')){
    const phase=button.dataset.phase;
    button.setAttribute('aria-pressed',String(radar.phase===phase));
    button.lastElementChild.textContent=phase==='all'?flights.length:flights.filter(flight=>flight.phase===phase).length;
  }
}

function pauseNearbyWatch(){
  geoSequence++;
  if(geoWatch===null)return;
  navigator.geolocation.clearWatch(geoWatch);
  geoWatch=null;
}

function stopNearby(){
  pauseNearbyWatch();
  state.nearby={enabled:false,point:null,anchor:null,message:''};
}

function nearbyFailure(message){
  stopNearby();
  state.nearby.message=message;
  render();
}

function startNearby(){
  if(!navigator.geolocation){
    nearbyFailure('Poloha tu nie je dostupná. Vyber oblasť na mape.');
    return;
  }
  state.nearby.enabled=true;
  if(!state.nearby.point)state.nearby.message='Zisťujem tvoju polohu…';
  render();
  watchNearby();
}

function watchNearby(){
  if(!state.nearby.enabled||geoWatch!==null||document.hidden)return;
  const sequence=++geoSequence;
  geoWatch=navigator.geolocation.watchPosition(({coords})=>{
    if(sequence!==geoSequence)return;
    const point={lat:coords.latitude,lon:coords.longitude};
    if(!Number.isFinite(point.lat)||!Number.isFinite(point.lon)||point.lat<27||point.lat>72||point.lon< -31||point.lon>42){
      nearbyFailure('Tvoja poloha je mimo pokrytia tejto mapy. Vyber európsku oblasť ručne.');
      return;
    }
    const session=state.nearby;
    const first=!session.anchor;
    const moved=first||distanceKm(point,session.anchor)>=Math.min(10,state.nearbyRadius/5);
    session.point=point;
    session.message='';
    if(moved){
      session.anchor=point;
      if(first){
        stopTracking(true);
        state.radar=null;
        state.tab='flights';
        state.detail=null;
        state.selected=null;
        state.selectedAirport=null;
        state.query='';
        $('search').value='';
        map.fitArea(point,state.nearbyRadius);
      }else map.move(point.lon,point.lat,map.view.zoom,false);
    }
    if(state.mode==='demo')setMode('live');
    else{
      render();
      if(moved)reload();
    }
  },error=>{
    if(sequence!==geoSequence)return;
    if(error.code===1){
      nearbyFailure('Prístup k polohe je vypnutý. Povoľ ho v prehliadači alebo vyber oblasť ručne.');
    }else if(state.nearby.point){
      state.nearby.message='Poloha sa neobnovila. Zobrazuje sa posledná známa oblasť.';
      render();
    }else{
      nearbyFailure('Polohu sa nepodarilo zistiť. Skús to znova alebo vyber oblasť ručne.');
    }
  },{enableHighAccuracy:false,maximumAge:60000,timeout:12000});
}

function radarEmpty(){
  if(state.mode==='live'){
    if(!navigator.onLine)return ['Si offline','Na živé polohy potrebuješ internet.'];
    if(state.loading&&!state.updatedAt)return ['Načítavam lietadlá','Čakám na živé údaje z adsb.lol.'];
    if(state.error)return ['Živé údaje sú nedostupné',state.error];
  }
  if(state.query.trim())return ['Žiadne výsledky','Skús iný vyhľadávací výraz.'];
  return ['Žiadne lietadlá pre tento výber','Zmeň filter alebo zväčši dosah radaru.'];
}

function metric(label,value){
  return '<div class="metric"><span>'+escape(label)+'</span><b>'+escape(value)+'</b></div>';
}
function setDetailMarkup(html){
  if(detailMarkup===html)return;
  const action=document.activeElement?.closest('#detail [data-action]')?.dataset.action;
  $('detail').innerHTML=html;
  detailMarkup=html;
  if(action)$('detail').querySelector('[data-action="'+action+'"]')?.focus();
}
function renderDetail(){
  const {kind:type,id}=state.detail;
  const isAirport=type==='airport';
  const current=isAirport?airports.find(a=>a.id===id):allFlights().find(f=>f.id===id);
  const session=state.tracking?.last.id===id?state.tracking:null;
  const item=session?.active?session.last:current||session?.last||state.favorites[id];
  if(!item){
    setDetailMarkup('<div class="detail-top"><button class="back" data-action="back">'+icon('arrowLeft')+' Späť</button></div><div class="empty"><strong>Let už v oblasti nie je</strong>Vráť sa do zoznamu a vyber iný let.</div>');
    return;
  }
  const favorite=!!state.favorites[id];
  const button=(action,label,glyph,active=false)=>'<button class="icon-button'+(active?' active':'')+'" data-action="'+action+'" aria-label="'+label+'" title="'+label+'">'+icon(glyph)+'</button>';
  const star=isAirport?button('pin-airport',pinLabel(id),'star',state.pinnedAirports.includes(id)):
    button('favorite',favorite?'Odstrániť z obľúbených':'Pridať do obľúbených','star',favorite);
  const toolbar='<div class="detail-top"><button class="back" data-action="back">'+icon('arrowLeft')+' Späť</button>'+button('center','Zobraziť na mape','locate')+star+button('share','Zdieľať odkaz','share')+'</div>';
  const heading='<div class="detail-heading"><div class="row-icon '+(isAirport?'airport':item.ground?'ground':'')+'">'+icon(isAirport?'pin':'plane')+'</div><div><h3>'+escape(isAirport?item.code:item.callsign)+'</h3><p>'+escape(isAirport?item.city+' · '+item.name:kind(item))+'</p></div></div>';
  const coordinates=item.lat.toFixed(3)+'°, '+item.lon.toFixed(3)+'°';
  if(isAirport){
    setDetailMarkup(toolbar+heading+'<div class="metric-grid">'+metric('ICAO',item.icao)+metric('Súradnice',coordinates)+'</div><div class="airport-actions"><button class="primary" data-action="nearby">'+icon('activity')+' Živá prevádzka v okolí</button><button class="text-button" data-action="airport-demo">Vyskúšať ukážku radaru</button></div>');
    return;
  }
  const route=item.origin&&item.destination?'<div class="route">'+escape(item.origin)+'<span class="dash"></span>'+icon('plane')+'<span class="dash"></span>'+escape(item.destination)+'</div>':'';
  const details=[metric('Výška',altitude(item.alt,item.ground)),metric('Rýchlosť',speed(item.speed)),metric('Smer',item.heading==null?'—':format(item.heading)+'°'),metric('Stav',item.ground?'Na zemi':'Vo vzduchu'),metric('Poloha',coordinates),metric('Typ lietadla',item.type||'—')];
  const demo=id.startsWith('demo:');
  if(!demo&&!session)details.push(metric('Posledná poloha',item.positionAt==null?'Neznámy čas':time(new Date(item.positionAt))+' UTC'));
  if(item.register)details.push(metric('Registrácia',item.register));
  if(item.rate!=null)details.push(metric('Stúpanie / klesanie',state.units==='metric'?format(item.rate*.3048)+' m/min':format(item.rate)+' ft/min'));
  const note=demo?(route?'Ukážkový let a ilustračná trasa.':'Ukážkový let.'):current?'Poloha z adsb.lol. Stopa vzniká počas sledovania.':'Posledné uložené údaje. Lietadlo momentálne nie je v načítanej oblasti.';
  const active=session?.active;
  const follow=active||current?'<button type="button" class="primary follow-button'+(active?' following':'')+'" data-action="follow">'+icon(active?'x':'locate')+(active?'Zastaviť sledovanie':'Sledovať lietadlo')+'</button>':'';
  const html=toolbar+heading+follow+route+(session?historyMarkup(session,demo):'')+'<div class="metric-grid">'+details.join('')+'</div><p class="detail-note">'+note+'</p>';
  setDetailMarkup(html);
  if(session){
    drawHistoryChart($('history-altitude'),session.samples,sample=>sample.alt,'#7257e9');
    drawHistoryChart($('history-speed'),session.samples,sample=>sample.speed,'#078a73');
  }
}

function historyMarkup(session,demo){
  const {samples,active}=session;
  const stale=active&&trackingStale(session);
  const status=stale?'Posledná známa poloha':!active?'Sledovanie zastavené':demo?'Ukážkové sledovanie':'Sledovanie polohy zapnuté';
  const chart=(key,label,formatValue)=>{
    const values=samples.map(sample=>sample[key]).filter(Number.isFinite);
    const latest=values.length?formatValue(values.at(-1)):'—';
    const accessible=values.length?label+', rozsah '+formatValue(Math.min(...values))+' až '+formatValue(Math.max(...values)):label+', bez údajov';
    return '<div class="history-chart"><div><strong>'+label+'</strong><small>'+escape(latest)+'</small></div><canvas id="history-'+(key==='alt'?'altitude':key)+'" role="img" aria-label="'+escape(accessible)+'"></canvas></div>';
  };
  const sampleTime=at=>time(new Date(at),!demo)+' UTC';
  const end=samples.length>1?'<span>'+sampleTime(samples.at(-1).at)+'</span>':'';
  const last=session.last.positionAt;
  const timestamp=demo?'':'<span class="follow-time" title="Čas poslednej polohy">'+(last==null?'Neznámy čas':time(new Date(last))+' UTC')+'</span>';
  return '<p class="follow-state'+(stale?' stale':!active?' inactive':'')+'"><i></i>'+status+timestamp+'</p>'+
    '<section class="history-panel" aria-label="Priebeh sledovania"><div class="history-heading"><h4>Priebeh sledovania</h4><span>'+samples.length+' '+(samples.length===1?'bod':samples.length<5?'body':'bodov')+'</span></div>'+
    chart('alt','Výška',altitude)+chart('speed','Rýchlosť',speed)+
    '<div class="history-times"><span>'+sampleTime(samples[0].at)+'</span>'+end+'</div></section>';
}

function toast(message){
  clearTimeout(toastTimer);
  $('toast').textContent=message;
  $('toast').hidden=false;
  toastTimer=setTimeout(()=>$('toast').hidden=true,3300);
}
function liveTick(){
  clearTimeout(liveTimer);
  if(state.mode==='live'&&(state.radar||state.nearby.point||map.view.zoom>=2.4)&&!document.hidden)liveTimer=setTimeout(()=>reload(true),180000);
}

function recordPoint(flight){
  const track=state.history.get(flight.id)||[];
  const previous=track.at(-1);
  if(previous&&flight.lon===previous.lon&&flight.lat===previous.lat)return;
  if(state.history.size>=60&&!state.history.has(flight.id))state.history.delete(state.history.keys().next().value);
  state.history.set(flight.id,[...track.slice(-39),{lon:flight.lon,lat:flight.lat}]);
}

function flightForDetail(id){
  const session=state.tracking?.last.id===id?state.tracking:null;
  return session?.active?session.last:allFlights().find(f=>f.id===id)||session?.last||state.favorites[id];
}

function trackingStale(session){
  if(state.mode==='demo')return false;
  return session.missing||!!state.error||!navigator.onLine||Date.now()-session.samples.at(-1).at>300000;
}

function addTrackingSample(session,flight,observedAt){
  const at=flight.positionAt??observedAt;
  if(at<=(session.samples.at(-1)?.at??0))return false;
  session.last=flight;
  session.samples.push({at,lon:flight.lon,lat:flight.lat,alt:flight.ground?0:flight.alt,speed:flight.speed});
  if(session.samples.length>60)session.samples.shift();
  return true;
}

function centerTracking(){
  const {lon,lat}=state.tracking.last;
  map.move(lon,lat,Math.max(map.view.zoom,2.4),false);
}

function stopTracking(discard=false){
  clearInterval(demoTimer);
  if(discard)state.tracking=null;
  else if(state.tracking)state.tracking.active=false;
}

function startTracking(flight){
  stopNearby();
  stopTracking(true);
  const session={active:true,last:flight,samples:[],missing:false};
  addTrackingSample(session,flight,state.mode==='demo'?Date.now():state.updatedAt??Date.now());
  state.tracking=session;
  state.selected=flight.id;
  centerTracking();
  render();
  if(state.mode==='live'){
    reload();
    return;
  }
  let step=0;
  demoTimer=setInterval(()=>{
    if(document.hidden)return;
    step++;
    const previous=session.last;
    const heading=previous.heading*Math.PI/180;
    const distance=flight.ground?.004:.045;
    addTrackingSample(session,{
      ...previous,
      lat:previous.lat+Math.cos(heading)*distance,
      lon:previous.lon+Math.sin(heading)*distance/Math.cos(previous.lat*Math.PI/180),
      alt:flight.ground?0:flight.alt+Math.round(Math.sin(step/3)*1300),
      speed:flight.speed+Math.round(Math.sin(step/4)*Math.min(17,flight.speed))
    },Date.now());
    centerTracking();
    render();
  },2400);
}

async function reload(force=false){
  const nearby=state.nearby.point;
  if(state.mode!=='live'||(!state.radar&&!nearby&&map.view.zoom<2.4)||!navigator.onLine)return;
  const {lat,lon}=state.radar?.airport||(state.tracking?.active?state.tracking.last:nearby||map.view);
  const key=Math.round(lat)+','+Math.round(lon);
  if(!force&&state.liveKey===key&&(state.updatedAt||state.loading))return;
  if(state.loading&&state.liveKey===key)return;
  if(state.liveKey!==key){state.flights=[];state.updatedAt=null;}
  const token=++state.sequence;
  state.pending?.abort();
  const controller=new AbortController();
  state.pending=controller;
  state.liveKey=key;
  state.loading=true;
  state.error='';
  render();
  const timeout=setTimeout(()=>controller.abort(),19000);
  try{
    const area=nearby?{lat:Math.round(lat),lon:Math.round(lon)}:{lat,lon};
    const response=await fetch('/api/flights?'+new URLSearchParams(area),{signal:controller.signal});
    const result=await response.json();
    if(token!==state.sequence)return;
    if(!response.ok)throw new Error(result.error||'Údaje sa nepodarilo obnoviť.');
    state.flights=result.aircraft;
    state.updatedAt=result.updatedAt;
    const link=new URLSearchParams(location.hash.slice(1)).get('flight');
    if(link?.startsWith('live:')&&state.flights.some(f=>f.id===link)&&state.selected!==link&&state.followLink){
      state.selected=link;
      state.detail={kind:'flight',id:link};
      state.followLink=false;
    }
    const selected=state.flights.find(f=>f.id===state.selected);
    if(selected)recordPoint(selected);
    const session=state.tracking;
    if(session?.active){
      const tracked=state.flights.find(f=>f.id===session.last.id);
      session.missing=!tracked;
      if(tracked&&addTrackingSample(session,tracked,result.updatedAt))centerTracking();
    }
  }catch(error){
    if(token===state.sequence){
      if(error.name==='AbortError')state.error='Čas na načítanie vypršal.';
      else if(error instanceof TypeError)state.error='Živé polohy potrebujú internet. Skontroluj pripojenie.';
      else if(error instanceof SyntaxError)state.error='Zdroj vrátil neplatnú odpoveď.';
      else state.error=error.message;
    }
  }finally{
    clearTimeout(timeout);
    if(token===state.sequence){
      state.loading=false;
      state.pending=null;
      render();
      liveTick();
    }
  }
}

function viewChanged(cause){
  clearTimeout(moveTimer);
  if(cause==='pan')stopNearby();
  if(state.tracking?.active){
    if(cause==='pan')stopTracking();
    if(cause==='zoom')centerTracking();
  }
  if(state.mode==='live'&&!state.radar&&!state.nearby.point&&map.view.zoom<2.4){
    clearTimeout(liveTimer);
    state.sequence++;
    state.pending?.abort();
    state.pending=null;
    state.loading=false;
    state.flights=[];
    state.updatedAt=null;
    state.liveKey='';
    state.error='';
  }
  render();
  moveTimer=setTimeout(()=>reload(),450);
}
function setMode(mode){
  if(mode===state.mode)return;
  if(mode==='demo')stopNearby();
  stopTracking(true);
  state.mode=mode;
  state.sequence++;
  state.pending?.abort();
  state.pending=null;
  state.loading=false;
  state.flights=[];
  state.liveKey='';
  state.updatedAt=null;
  state.error='';
  state.selected=mode==='demo'&&!state.radar?'demo:DLH418':null;
  state.detail=null;
  if(mode==='demo')clearTimeout(liveTimer);
  render();
  reload();
}

function closePopover(id,button){
  $(id).hidden=true;
  $(button).setAttribute('aria-expanded','false');
}
function togglePopover(id,button){
  const hidden=$(id).hidden;
  closePopover('layer-menu','layers');
  closePopover('filter-menu','filter-button');
  $(id).hidden=!hidden;
  $(button).setAttribute('aria-expanded',String(hidden));
}
function toggleAirportPin(id){
  if(state.pinnedAirports.includes(id))state.pinnedAirports=state.pinnedAirports.filter(airport=>airport!==id);
  else state.pinnedAirports.push(id);
  save('pinned-airports',state.pinnedAirports);
  render();
}
function openRadar(airport,mode=state.mode,radius=50){
  stopTracking(true);
  stopNearby();
  state.radar={airport,radius:radarRadii.includes(radius)?radius:50,phase:'all',demo:demoAirportFlights(airport)};
  state.tab='airports';
  state.detail=null;
  state.selected=null;
  state.selectedAirport=airport.id;
  state.followLink=false;
  state.query='';
  $('search').value='';
  map.fitArea(airport,state.radar.radius);
  if(mode!==state.mode)setMode(mode);
  else{
    render();
    reload();
  }
}
function chooseRegion(region){
  if(region==='radar'||region==='nearby')return;
  stopTracking();
  stopNearby();
  state.region=region;
  map.setRegion(region);
  if(state.radar)selectTab('flights');
}
function sharedView(){
  if(location.hash)stopNearby();
  stopTracking(true);
  const params=new URLSearchParams(location.hash.slice(1));
  const id=params.get('flight'),airport=params.get('airport');
  const radarAirport=airports.find(a=>a.id===params.get('radar')||id?.startsWith('demo:airport:'+a.code));
  if(radarAirport){
    openRadar(radarAirport,id?.startsWith('demo:')||params.get('mode')==='demo'?'demo':'live',Number(params.get('radius')));
    if(id?.startsWith('live:')&&!state.flights.some(flight=>flight.id===id))state.followLink=true;
    else if(id)chooseFlight(id);
    return;
  }
  if(params.has('lon')&&params.has('lat')&&params.has('zoom')){
    const coords=['lon','lat','zoom'].map(k=>Number(params.get(k)));
    if(coords.every(Number.isFinite))map.move(...coords,false);
  }
  if(airport&&airports.some(a=>a.id===airport)){
    selectTab('airports');
    chooseAirport(airport);
  }else if(id?.startsWith('demo:')){
    setMode('demo');
    selectTab('flights');
    chooseFlight(id);
  }
  else if(id?.startsWith('live:')){
    state.followLink=true;
    state.selected=null;
    selectTab('flights');
    setMode('live');
    reload(true);
  }
}
async function share(item,isAirport){
  const url=new URL(location.pathname,location.origin);
  const params=new URLSearchParams({[isAirport?'airport':'flight']:item.id,lon:item.lon.toFixed(4),lat:item.lat.toFixed(4),zoom:String(Math.max(map.view.zoom,isAirport?8:3))});
  if(state.radar&&!isAirport){
    params.set('radar',state.radar.airport.id);
    params.set('radius',state.radar.radius);
    params.set('mode',state.mode);
  }
  url.hash=params.toString();
  try{
    await navigator.clipboard.writeText(url.href);
    toast('Odkaz je skopírovaný.');
  }catch{
    window.prompt('Skopíruj tento odkaz.',url.href);
  }
}

$('list').addEventListener('click',event=>{
  const pinned=event.target.closest('[data-pinned]')?.dataset.pinned;
  if(pinned){
    const airport=airports.find(a=>a.id===pinned);
    if(airport)openRadar(airport);
    return;
  }
  const id=event.target.closest('[data-row]')?.dataset.row;
  if(id)id.startsWith('airport:')?chooseAirport(id,true):chooseFlight(id,true);
});
$('tracking-open').addEventListener('click',()=>{
  if(state.tracking?.active)chooseFlight(state.tracking.last.id);
});
$('tracking-stop').addEventListener('click',()=>{
  stopTracking();
  render();
  if(state.detail)$('detail').querySelector('[data-action="follow"]')?.focus();
});
$('detail').addEventListener('click',event=>{
  const action=event.target.closest('[data-action]')?.dataset.action;
  if(!action||!state.detail)return;
  if(action==='back'){state.detail=null;render();return;}
  const {id,kind:type}=state.detail,isAirport=type==='airport';
  const item=isAirport?airports.find(a=>a.id===id):flightForDetail(id);
  if(!item)return;
  if(action==='follow'){
    if(state.tracking?.active){
      stopTracking();
      render();
    }else if(allFlights().some(f=>f.id===id)){
      startTracking(item);
    }
    return;
  }
  if(action==='center')map.move(item.lon,item.lat,Math.max(map.view.zoom,isAirport?8:3));
  if(action==='share')share(item,isAirport);
  if(action==='pin-airport')toggleAirportPin(id);
  if(action==='favorite'){
    if(state.favorites[id])delete state.favorites[id];
    else state.favorites[id]=item;
    save('favorites',state.favorites);
    render();
  }
  if(action==='nearby'||action==='airport-demo')openRadar(item,action==='nearby'?'live':'demo');
});
$('radar-back').addEventListener('click',()=>{
  selectTab('airports');
  $('search').focus();
});
$('radar-radius').addEventListener('change',event=>{
  const radius=Number(event.target.value);
  if(!state.radar||!radarRadii.includes(radius))return;
  stopTracking();
  state.detail=null;
  state.radar.radius=radius;
  map.fitArea(state.radar.airport,radius);
  render();
});
$('radar-pin').addEventListener('click',()=>{
  if(state.radar)toggleAirportPin(state.radar.airport.id);
});
for(const button of by('[data-phase]'))button.addEventListener('click',()=>{
  if(!state.radar)return;
  state.radar.phase=button.dataset.phase;
  state.detail=null;
  render();
});
$('search').addEventListener('input',event=>{
  state.query=event.target.value;
  state.detail=null;
  render();
});
$('nearby').addEventListener('click',()=>{
  if(state.nearby.enabled){
    stopNearby();
    render();
  }else startNearby();
});
for(const button of nearbyRangeButtons)button.addEventListener('click',()=>{
  const radius=Number(button.dataset.nearbyRadius);
  if(!state.nearby.point||radius===state.nearbyRadius||!NEARBY_RANGES.includes(radius))return;
  state.nearbyRadius=radius;
  state.nearby.anchor=state.nearby.point;
  save('nearby-radius',radius);
  map.fitArea(state.nearby.point,radius);
  render();
});
$('auto-location').addEventListener('change',event=>{
  state.autoLocation=event.target.checked;
  save('auto-location',state.autoLocation);
  if(state.autoLocation)startNearby();
  else{
    stopNearby();
    render();
  }
});
$('live').addEventListener('click',()=>{
  if(state.mode==='demo'&&!state.radar&&map.view.zoom<2.4)chooseRegion('central');
  setMode(state.mode==='demo'?'live':'demo');
});
$('refresh').addEventListener('click',()=>{
  if(state.mode==='demo')toast('Zobrazuješ ukážkové údaje.');
  else if(!state.radar&&!state.nearby.point&&map.view.zoom<2.4)toast('Priblíž mapu pre živé údaje.');
  else reload(true);
});
$('settings').addEventListener('click',()=>$('settings-dialog').showModal());
if(matchMedia('(display-mode: standalone)').matches||navigator.standalone) $('install-section').hidden=true;
window.addEventListener('beforeinstallprompt',event=>{
  event.preventDefault();
  installPrompt=event;
  $('install').hidden=false;
});
$('install').addEventListener('click',async()=>{
  if(!installPrompt)return;
  const prompt=installPrompt;
  installPrompt=null;
  $('install').hidden=true;
  try{await prompt.prompt();}catch{toast('Použi ponuku prehliadača na inštaláciu.');}
});
window.addEventListener('appinstalled',()=>{
  installPrompt=null;
  $('install-section').hidden=true;
  toast('AeroScope je nainštalovaný.');
});
$('units').addEventListener('change',event=>{
  state.units=event.target.value;
  save('units',state.units);
  render();
});
$('theme').addEventListener('change',event=>{
  state.theme=event.target.value;
  save('theme',state.theme);
  map.theme=state.theme;
  map.draw();
});
$('filter-button').addEventListener('click',()=>togglePopover('filter-menu','filter-button'));
$('layers').addEventListener('click',()=>togglePopover('layer-menu','layers'));
$('clear-filters').addEventListener('click',()=>{
  state.altitude=0;
  state.sort='default';
  state.status='all';
  $('altitude').value='0';
  $('sort').value='default';
  render();
});
$('altitude').addEventListener('change',event=>{state.altitude=Number(event.target.value);render();});
$('sort').addEventListener('change',event=>{state.sort=event.target.value;render();});
$('show-airports').addEventListener('change',render);
$('show-labels').addEventListener('change',event=>{map.layers.labels=event.target.checked;map.draw();});
$('show-tracks').addEventListener('change',event=>{map.layers.tracks=event.target.checked;map.draw();});
$('region').addEventListener('change',event=>chooseRegion(event.target.value));
$('zoom-in').addEventListener('click',()=>map.zoom(1.38));
$('zoom-out').addEventListener('click',()=>map.zoom(1/1.38));
$('reset-map').addEventListener('click',()=>{
  if(state.radar){
    stopTracking();
    map.fitArea(state.radar.airport,state.radar.radius);
    render();
  }else if(state.nearby.point){
    map.fitArea(state.nearby.point,state.nearbyRadius);
    render();
  }else chooseRegion('europe');
});
$('fullscreen').addEventListener('click',async()=>{
  try{
    if(document.fullscreenElement)await document.exitFullscreen();
    else await $('workspace').requestFullscreen();
  }catch{toast('Celá obrazovka tu nie je k dispozícii.');}
});
for(const button of by('[data-tab]'))button.addEventListener('click',()=>selectTab(button.dataset.tab));
for(const button of by('[data-status]'))button.addEventListener('click',()=>{state.status=button.dataset.status;state.detail=null;render();});
document.addEventListener('click',event=>{
  if(!event.target.closest('#layer-menu,#layers'))closePopover('layer-menu','layers');
  if(!event.target.closest('#filter-menu,#filter-button'))closePopover('filter-menu','filter-button');
});
document.addEventListener('keydown',event=>{
  if(event.key==='/'&&!event.target.matches('input, textarea, select')&&!document.querySelector('dialog[open]')){
    event.preventDefault();
    $('search').focus();
  }
  if(event.key==='Escape'){
    closePopover('layer-menu','layers');
    closePopover('filter-menu','filter-button');
  }
});
document.addEventListener('visibilitychange',()=>{
  if(document.hidden){
    clearTimeout(liveTimer);
    pauseNearbyWatch();
  }else{
    watchNearby();
    if(state.mode==='live'){
      if(!state.updatedAt||Date.now()-state.updatedAt>=180000)reload(true);
      else liveTick();
    }
  }
});
new ResizeObserver(render).observe($('canvas'));
document.fonts.ready.then(()=>map.draw());
window.addEventListener('hashchange',sharedView);
window.addEventListener('online',()=>{render();reload(true);});
window.addEventListener('offline',()=>{clearTimeout(liveTimer);render();});
if('serviceWorker' in navigator){
  navigator.serviceWorker.register('/sw.js').catch(error=>console.warn('Offline režim sa nepodarilo zapnúť.',error));
}
sharedView();
render();
if(!location.hash&&state.autoLocation)startNearby();
