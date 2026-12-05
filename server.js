import http from 'node:http';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { readFile } from 'node:fs/promises';
import { extname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { lookupSchedule } from './schedule.mjs';

const run = promisify(execFile);
const root = fileURLToPath(new URL('./public/',import.meta.url));
const port = Number(process.env.PORT || 3000);
const cache = new Map();
const inFlight = new Map();
const requests = [];
const TTL = 180_000;
const budget = 500;
let blockedUntil = 0;
const mime = { '.html':'text/html; charset=utf-8','.css':'text/css; charset=utf-8','.js':'text/javascript; charset=utf-8','.json':'application/json','.webmanifest':'application/manifest+json','.png':'image/png','.woff2':'font/woff2','.txt':'text/plain; charset=utf-8','.svg':'image/svg+xml' };

function json(res,status,body){
  res.writeHead(status,{'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store'});
  res.end(JSON.stringify(body));
}
function number(value){ return typeof value==='number' && Number.isFinite(value) ? value : null; }

async function fetchArea(lat,lon){
  const endpoint = 'https://api.adsb.lol/v2/lat/'+lat+'/lon/'+lon+'/dist/250';
  // curl uses the environment's HTTPS proxy and CA configuration.
  const key = process.env.ADSB_API_KEY;
  const args = ['-sS','--max-time','14','--include', ...(key?['-H','x-api-key: '+key]:[]),endpoint];
  const { stdout } = await run('curl',args,{maxBuffer:4*1024*1024});
  // A CONNECT proxy can include its own first status line.
  const split = stdout.search(/\r?\n\r?\n(?=\s*[\[{])/);
  const headers = split<0?stdout:stdout.slice(0,split);
  const statuses = [...headers.matchAll(/(?:^|\n)HTTP\/[^\s]+\s+(\d{3})/g)];
  const status = Number(statuses.at(-1)?.[1]);
  if(status===429){
    const value = headers.match(/^retry-after:\s*([^\r\n]+)/im)?.[1]?.trim();
    const seconds = Number(value);
    const delay = value && Number.isFinite(seconds)?seconds*1000:Date.parse(value)-Date.now();
    blockedUntil=Date.now()+Math.max(Number.isFinite(delay)?delay:180_000,30_000);
    throw new Error('Dátový zdroj dočasne obmedzil aktualizácie.');
  }
  if(status!==200 || split<0) throw new Error('Dátový zdroj je momentálne nedostupný.');
  const result = JSON.parse(stdout.slice(split).trim());
  if(!Array.isArray(result.ac)) throw new Error('Dátový zdroj vrátil neplatnú odpoveď.');
  const updatedAt=Date.now();
  const sourceTime=number(result.now);
  const snapshotAt=sourceTime>0?Math.min(updatedAt,sourceTime<1e12?sourceTime*1000:sourceTime):updatedAt;
  const aircraft = result.ac.filter(a=>number(a.lat)!==null && number(a.lon)!==null && typeof a.hex==='string' && (number(a.seen_pos)??0)<=180).map(a=>({
    id:'live:'+a.hex,callsign:String(a.flight||a.r||a.hex).trim()||a.hex,register:a.r||'',type:a.t||'',
    name:a.desc||'',lat:a.lat,lon:a.lon,alt:number(a.alt_baro)??number(a.alt_geom),speed:number(a.gs),
    heading:number(a.track)??number(a.true_heading),ground:a.alt_baro==='ground',rate:number(a.baro_rate)??number(a.geom_rate),
    positionAt:number(a.seen_pos)===null?null:Math.round(snapshotAt-Math.max(0,a.seen_pos)*1000)
  }));
  return {aircraft,updatedAt,lat,lon};
}

async function live(url,res){
  if(!url.searchParams.has('lat')||!url.searchParams.has('lon')) return json(res,400,{error:'Zadaj súradnice oblasti.'});
  const lat=Number(url.searchParams.get('lat')),lon=Number(url.searchParams.get('lon'));
  if(!Number.isFinite(lat)||!Number.isFinite(lon)||lat<26||lat>73||lon< -32||lon>43) return json(res,400,{error:'Oblasť je mimo mapy Európy.'});
  const centerLat=Math.round(lat),centerLon=Math.round(lon);
  const key=centerLat+','+centerLon;
  const saved=cache.get(key),now=Date.now();
  if(saved&&now-saved.updatedAt<TTL) return json(res,200,saved);
  if(inFlight.has(key)){
    try{return json(res,200,await inFlight.get(key));}catch{return json(res,503,{error:'Živé polohy sa nepodarilo obnoviť.'});}
  }
  while(requests.length && now-requests[0]>=86_400_000) requests.shift();
  if(now<blockedUntil||requests.length>=budget){
    return json(res,429,{error:'Limit živých aktualizácií. Skús to neskôr.'});
  }
  if(inFlight.size>=6) return json(res,503,{error:'Zdroj je zaneprázdnený. Skús to o chvíľu.'});
  requests.push(now);
  const request=fetchArea(centerLat,centerLon);
  inFlight.set(key,request);
  try{
    const data=await request;
    if(cache.size>=100)cache.delete(cache.keys().next().value);
    cache.set(key,data);
    return json(res,200,data);
  }catch(error){
    const code=Date.now()<blockedUntil?429:503;
    const message=code===429?'Limit živých aktualizácií. Skús to neskôr.':'Dátový zdroj je momentálne nedostupný.';
    console.error('adsb.lol:',error.message?.split('\n')[0]?.startsWith('Command failed')?'chyba pripojenia':message);
    return json(res,code,{error:message});
  }finally{inFlight.delete(key);}
}

http.createServer(async(req,res)=>{
  const url = new URL(req.url,'http://localhost');
  if(req.method!=='GET')return json(res,405,{error:'Nepodporovaná metóda.'});
  if(url.pathname==='/api/flights')return live(url,res);
  if(url.pathname==='/api/schedule'){
    const result=await lookupSchedule(url,process.env);
    return json(res,result.status,result.data);
  }
  const path = url.pathname==='/' ? 'index.html' : url.pathname.slice(1);
  if(!/^[a-zA-Z0-9._-]+$/.test(path)||!mime[extname(path)])return json(res,404,{error:'Stránka sa nenašla.'});
  try{
    const file=await readFile(join(root,path));
    res.writeHead(200,{'Content-Type':mime[extname(path)],'X-Content-Type-Options':'nosniff','Cache-Control':'no-cache'});
    res.end(file);
  }catch{return json(res,404,{error:'Stránka sa nenašla.'});}
}).listen(port,'0.0.0.0',()=>console.log('AeroScope beží na porte '+port));
