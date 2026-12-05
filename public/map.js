import { airports,cities,countries,seas,regions } from './data.js';
import { pointAtDistance } from './airport-radar.js';

const plane=new Path2D('M0 -9 C1.2 -9 1.65 -7 1.65 -5 L1.65 -2.2 7.7 2.4 7.7 4 1.65 2.1 1.65 5.5 4 7.1 4 8.5 0 7.7 -4 8.5 -4 7.1 -1.65 5.5 -1.65 2.1 -7.7 4 -7.7 2.4 -1.65 -2.2 -1.65 -5 C-1.65 -7 -1.2 -9 0 -9Z');
const palettes={
  dark:{water:'#0a1427',glow:'#142846',land:'#1c2b43',landHi:'#20334c',edge:'#384c67',grid:'#577195',city:'#b9c9de',country:'#879ab5',sea:'#6883a5',ink:'#081828',air:'#52e7bb',ground:'#9cabc0',selected:'#c2adff',halo:'#a58afb33',tag:'#242047',tagText:'#f2ecff',airport:'#91b5fe'},
  light:{water:'#e4edf9',glow:'#f5f8ff',land:'#f9fafc',landHi:'#f3f5f8',edge:'#aab9cf',grid:'#9bacbf',city:'#334966',country:'#5c6e8b',sea:'#516d96',ink:'#fff',air:'#037e67',ground:'#526987',selected:'#6245df',halo:'#6245df35',tag:'#f3eeff',tagText:'#352384',airport:'#395ec7'}
};
const clamp=(v,min,max)=>Math.min(max,Math.max(min,v));

export class FlightMap{
  constructor(canvas,scale,onMove,onSelect){
    this.canvas=canvas;
    this.ctx=canvas.getContext('2d');
    this.scale=scale;
    this.onMove=onMove;
    this.onSelect=onSelect;
    this.view={lon:regions.europe[0],lat:regions.europe[1],zoom:1};
    this.layers={airports:false,labels:true,tracks:true};
    this.theme='dark';
    this.polygons=[];
    this.flights=[];
    this.points=[];
    this.history=[];
    this.setupInput();
    new ResizeObserver(()=>this.resize()).observe(canvas);
    fetch('/europe.json').then(response=>{
      if(!response.ok)throw new Error('Mapa sa nepodarila načítať.');
      return response.json();
    }).then(data=>{
      this.polygons=data.map(polygon=>{
        const path=new Path2D();
        for(const ring of polygon){
          path.moveTo(ring[0][0],ring[0][1]);
          for(const [lon,lat] of ring.slice(1))path.lineTo(lon,lat);
          path.closePath();
        }
        return path;
      });
      this.draw();
    }).catch(()=>{this.mapUnavailable=true;this.draw();});
  }

  resize(){
    const rect=this.canvas.getBoundingClientRect();
    this.width=rect.width;
    this.height=rect.height;
    this.dpr=Math.min(devicePixelRatio||1,2);
    this.canvas.width=Math.round(this.width*this.dpr);
    this.canvas.height=Math.round(this.height*this.dpr);
    this.draw();
  }

  get pixels(){return Math.min(this.width/39,this.height/23)*this.view.zoom;}
  project(lon,lat){
    return [(lon-this.view.lon)*this.pixels*.82+this.width/2,(this.view.lat-lat)*this.pixels+this.height/2];
  }
  inverse(x,y){
    return [this.view.lon+(x-this.width/2)/(this.pixels*.82),this.view.lat-(y-this.height/2)/this.pixels];
  }
  visible(lon,lat,padding=0){
    const [x,y]=this.project(lon,lat);
    return x>=-padding&&x<=this.width+padding&&y>=-padding&&y<=this.height+padding;
  }
  move(lon,lat,zoom=this.view.zoom,notify=true,cause){
    this.view={lon:clamp(lon,-31,42),lat:clamp(lat,27,72),zoom:clamp(zoom,.68,22)};
    this.draw();
    if(notify)this.onMove(cause);
  }
  setRegion(region){
    const [lon,lat,zoom]=regions[region]||regions.europe;
    this.move(lon,lat,zoom);
  }
  fitArea(center,radius){
    const degrees=radius/111.2;
    const scale=this.pixels/this.view.zoom;
    const width=degrees*.82/Math.cos(center.lat*Math.PI/180);
    const zoom=this.width&&this.height?Math.min(this.width*.36/width,this.height*.36/degrees)/scale:8;
    this.move(center.lon,center.lat,Math.max(2.4,zoom),false);
  }
  zoom(multiplier,x=this.width/2,y=this.height/2){
    const [lon,lat]=this.inverse(x,y);
    const before=this.view.zoom,next=clamp(before*multiplier,.68,22);
    const ratio=before/next;
    this.move(lon+(this.view.lon-lon)*ratio,lat+(this.view.lat-lat)*ratio,next,true,'zoom');
  }

  draw(){
    if(!this.width||!this.height)return;
    const {ctx,width,height,dpr,view,pixels}=this;
    const p=palettes[this.theme]||palettes.dark;
    ctx.setTransform(dpr,0,0,dpr,0,0);
    const water=ctx.createRadialGradient(width*.54,height*.43,0,width*.54,height*.43,Math.max(width,height)*.72);
    water.addColorStop(0,p.glow);
    water.addColorStop(1,p.water);
    ctx.fillStyle=water;
    ctx.fillRect(0,0,width,height);

    const land=ctx.createLinearGradient(0,0,width,height);
    land.addColorStop(0,p.landHi);
    land.addColorStop(1,p.land);
    ctx.fillStyle=land;
    ctx.strokeStyle=p.edge;
    for(const shape of this.polygons){
      ctx.save();
      ctx.translate(width/2-view.lon*pixels*.82,height/2+view.lat*pixels);
      ctx.scale(pixels*.82,-pixels);
      ctx.lineWidth=.85/pixels;
      ctx.fill(shape,'evenodd');
      ctx.stroke(shape);
      ctx.restore();
    }

    if(this.area)this.drawArea(p);
    const gridStep=view.zoom>9?1:view.zoom>4?2:5;
    const [xmin,ymax]=this.inverse(0,0),[xmax,ymin]=this.inverse(width,height);
    ctx.beginPath();
    for(let lon=Math.ceil(xmin/gridStep)*gridStep;lon<xmax;lon+=gridStep){
      const [x]=this.project(lon,0);
      ctx.moveTo(x,0);
      ctx.lineTo(x,height);
    }
    for(let lat=Math.ceil(ymin/gridStep)*gridStep;lat<ymax;lat+=gridStep){
      const [,y]=this.project(0,lat);
      ctx.moveTo(0,y);
      ctx.lineTo(width,y);
    }
    ctx.strokeStyle=p.grid;
    ctx.globalAlpha=.22;
    ctx.lineWidth=.6;
    ctx.setLineDash([2,4]);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.globalAlpha=1;
    this.drawLabels(p);
    if(this.mapUnavailable){
      ctx.fillStyle=p.city;
      ctx.font='600 13px Jakarta, sans-serif';
      ctx.fillText('Podklad mapy sa nepodarilo načítať.',width/2,height/2);
    }

    this.points=[];
    this.drawUserLocation();
    const selected=this.trackedFlight||this.flights.find(flight=>flight.id===this.selected);
    if(selected&&this.layers.tracks)this.drawTrack(selected,p);
    if(this.layers.airports||this.selectedAirport){
      for(const airport of airports){
        if(!this.layers.airports&&airport.id!==this.selectedAirport)continue;
        if(!this.visible(airport.lon,airport.lat,8))continue;
        const [x,y]=this.project(airport.lon,airport.lat);
        const isSelected=airport.id===this.selectedAirport;
        ctx.fillStyle=p.ink;
        ctx.strokeStyle=isSelected?p.selected:p.airport;
        ctx.lineWidth=1.5;
        ctx.beginPath();
        ctx.roundRect(x-4,y-4,8,8,2);
        ctx.fill();
        ctx.stroke();
        if(view.zoom>2||isSelected){
          ctx.font='700 9px Jakarta, sans-serif';
          ctx.textAlign='left';
          ctx.fillStyle=p.airport;
          ctx.fillText(airport.code,x+7,y+3);
        }
        this.points.push({x,y,id:airport.id,airport:true});
      }
    }
    const cells=new Set();
    for(const flight of this.flights){
      if(flight.id===selected?.id||!this.visible(flight.lon,flight.lat,12))continue;
      const [x,y]=this.project(flight.lon,flight.lat);
      const cell=Math.floor(x/11)+','+Math.floor(y/11);
      if(cells.has(cell))continue;
      cells.add(cell);
      this.drawPlane(flight,x,y,p,false);
    }
    if(selected&&this.visible(selected.lon,selected.lat,12)){
      const [x,y]=this.project(selected.lon,selected.lat);
      this.drawPlane(selected,x,y,p,true);
    }
    this.updateScale();
  }

  drawArea(p){
    const {ctx,area:{center,radius,nearby}}=this;
    const color=nearby?(this.theme==='light'?'#2d6fc6':'#70b3ff'):p.selected;
    ctx.save();
    ctx.beginPath();
    for(let i=0;i<72;i++){
      const {lon,lat}=pointAtDistance(center,radius,i*Math.PI/36);
      const [x,y]=this.project(lon,lat);
      if(i)ctx.lineTo(x,y);
      else ctx.moveTo(x,y);
    }
    ctx.closePath();
    ctx.fillStyle=color;
    ctx.globalAlpha=nearby?.08:.12;
    ctx.fill();
    ctx.globalAlpha=.7;
    ctx.strokeStyle=color;
    ctx.lineWidth=1.5;
    ctx.setLineDash([6,5]);
    ctx.stroke();
    ctx.restore();
  }

  drawUserLocation(){
    const point=this.userLocation;
    if(!point||!this.visible(point.lon,point.lat))return;
    const {ctx}=this;
    const [x,y]=this.project(point.lon,point.lat);
    ctx.save();
    ctx.beginPath();
    ctx.arc(x,y,11,0,Math.PI*2);
    ctx.fillStyle='#459cff4d';
    ctx.fill();
    ctx.beginPath();
    ctx.arc(x,y,5,0,Math.PI*2);
    ctx.fillStyle='#2488f3';
    ctx.strokeStyle='#fff';
    ctx.lineWidth=1.5;
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }

  drawLabels(p){
    if(!this.layers.labels)return;
    const {ctx,view}=this,boxes=[];
    ctx.textAlign='center';
    ctx.textBaseline='middle';
    const label=(title,lon,lat,font,color,priority=false)=>{
      if(!this.visible(lon,lat,-9))return;
      const [x,y]=this.project(lon,lat);
      if(y<55||y>this.height-28)return;
      ctx.font=font;
      const half=ctx.measureText(title).width/2;
      const box=[x-half-4,y-8,x+half+4,y+8];
      if(!priority&&boxes.some(b=>box[0]<b[2]&&b[0]<box[2]&&box[1]<b[3]&&b[1]<box[3]))return;
      boxes.push(box);
      ctx.fillStyle=color;
      ctx.fillText(title,x,y);
    };
    for(const [name,lon,lat] of countries){
      if(view.zoom<1.6&&['ČESKO','SLOVENSKO','RAKÚSKO','MAĎARSKO','PORTUGALSKO','BULHARSKO'].includes(name))continue;
      label(name,lon,lat,'800 9px Jakarta, sans-serif',p.country);
    }
    for(let i=0;i<cities.length;i++){
      const [name,lon,lat]=cities[i];
      if(view.zoom<1.6&&i>32)continue;
      label(name,lon,lat,'600 10px Jakarta, sans-serif',p.city);
    }
    for(const [name,lon,lat] of seas)label(name,lon,lat,'italic 600 11px Jakarta, sans-serif',p.sea);
  }

  drawTrack(selected,p){
    const {ctx}=this;
    const demo=selected.id.startsWith('demo:')&&!this.trackedFlight;
    const origin=airports.find(a=>a.code===selected.origin);
    const destination=airports.find(a=>a.code===selected.destination);
    const path=demo&&origin&&destination?[origin,selected,destination]:this.history;
    if(path.length<2)return;
    ctx.beginPath();
    for(const [index,point] of path.entries()){
      const [x,y]=this.project(point.lon,point.lat);
      if(index===0)ctx.moveTo(x,y);
      else ctx.lineTo(x,y);
    }
    ctx.strokeStyle=p.selected;
    ctx.globalAlpha=.63;
    ctx.lineWidth=1.6;
    ctx.setLineDash(demo?[5,4]:[]);
    ctx.stroke();
    ctx.setLineDash([]);
    for(const point of demo?[origin,destination]:[path[0]]){
      const [x,y]=this.project(point.lon,point.lat);
      ctx.beginPath();
      ctx.arc(x,y,3,0,Math.PI*2);
      ctx.fillStyle=p.selected;
      ctx.fill();
    }
    ctx.globalAlpha=1;
  }

  drawPlane(flight,x,y,p,selected){
    const {ctx}=this;
    const stale=selected&&this.trackedFlight&&this.trackingStale;
    const color=stale?'#dca44b':selected?p.selected:flight.ground?p.ground:p.air;
    if(selected){
      ctx.fillStyle=p.halo;
      ctx.beginPath();
      ctx.arc(x,y,20,0,Math.PI*2);
      ctx.fill();
      ctx.beginPath();
      ctx.arc(x,y,15,0,Math.PI*2);
      ctx.strokeStyle=color;
      ctx.lineWidth=1.1;
      ctx.stroke();
    }
    ctx.save();
    ctx.translate(x,y);
    ctx.rotate((flight.heading??0)*Math.PI/180);
    const size=selected?1.18:flight.ground?.82:1;
    ctx.scale(size,size);
    ctx.lineWidth=selected?1.4:1.05;
    ctx.strokeStyle=p.ink;
    ctx.fillStyle=color;
    ctx.stroke(plane);
    ctx.fill(plane);
    ctx.restore();
    this.points.push({x,y,id:flight.id});
    if(selected){
      const title=stale?flight.callsign+' · posledná poloha':flight.callsign;
      ctx.font='800 11px Jakarta, sans-serif';
      const w=ctx.measureText(title).width+18;
      const left=x+w+22<this.width?x+22:x-w-22;
      ctx.fillStyle=p.tag;
      ctx.strokeStyle=color;
      ctx.lineWidth=.9;
      ctx.beginPath();
      ctx.roundRect(left,y-12,w,24,5);
      ctx.fill();
      ctx.stroke();
      ctx.textAlign='center';
      ctx.textBaseline='middle';
      ctx.fillStyle=p.tagText;
      ctx.fillText(title,left+w/2,y+.5);
      this.points.push({x:left+w/2,y,id:flight.id,width:w/2});
    }
  }

  updateScale(){
    const perDegree=111.32*Math.cos(this.view.lat*Math.PI/180);
    const target=58/(this.pixels*.82)*perDegree;
    const distance=[5,10,20,50,100,200,300,500,700,1000,1500].find(km=>km>=target)??1500;
    this.scale.style.width=Math.max(32,distance/perDegree*this.pixels*.82)+'px';
    this.scale.textContent=distance+' km';
  }

  setupInput(){
    const canvas=this.canvas,pointers=new Map();
    let moved=false,panned=false;
    const local=event=>{
      const rect=canvas.getBoundingClientRect();
      return {x:event.clientX-rect.left,y:event.clientY-rect.top};
    };
    const position=event=>({x:event.clientX,y:event.clientY});
    const distance=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
    const hit=event=>{
      const {x,y}=local(event);
      return this.points.slice().reverse().find(p=>Math.abs(p.x-x)<(p.width??10)&&Math.abs(p.y-y)<11);
    };
    canvas.addEventListener('pointerdown',event=>{
      if(event.button!==0)return;
      if(pointers.size===0){moved=false;panned=false;}
      pointers.set(event.pointerId,position(event));
      canvas.setPointerCapture(event.pointerId);
    });
    canvas.addEventListener('pointermove',event=>{
      const before=pointers.get(event.pointerId);
      if(!before){
        canvas.style.cursor=hit(event)?'pointer':'grab';
        return;
      }
      const after=position(event),dx=after.x-before.x,dy=after.y-before.y;
      if(!moved&&Math.hypot(dx,dy)<3&&pointers.size===1)return;
      moved=true;
      pointers.set(event.pointerId,after);
      if(pointers.size===2){
        const other=[...pointers.entries()].find(([id])=>id!==event.pointerId)[1];
        const from=distance(before,other),to=distance(after,other),rect=canvas.getBoundingClientRect();
        if(from>2)this.zoom(to/from,(after.x+other.x)/2-rect.left,(after.y+other.y)/2-rect.top);
      }else if(pointers.size===1){
        panned=true;
        this.move(this.view.lon-dx/(this.pixels*.82),this.view.lat+dy/this.pixels,this.view.zoom,false);
      }
    });
    canvas.addEventListener('pointerup',event=>{
      pointers.delete(event.pointerId);
      if(moved){
        if(!pointers.size)this.onMove(panned?'pan':'zoom');
        return;
      }
      const target=hit(event);
      if(target)this.onSelect(target.id,target.airport);
    });
    canvas.addEventListener('pointercancel',event=>{
      pointers.delete(event.pointerId);
      if(!pointers.size&&moved)this.onMove(panned?'pan':'zoom');
    });
    canvas.addEventListener('wheel',event=>{
      event.preventDefault();
      const {x,y}=local(event);
      this.zoom(event.deltaY<0?1.17:1/1.17,x,y);
    },{passive:false});
    canvas.addEventListener('dblclick',event=>{
      if(hit(event))return;
      const {x,y}=local(event);
      this.zoom(1.45,x,y);
    });
    canvas.addEventListener('keydown',event=>{
      const delta=32/this.pixels,{lon,lat}=this.view;
      const pan=(x,y)=>this.move(x,y,this.view.zoom,true,'pan');
      const actions={ArrowLeft:()=>pan(lon-delta,lat),ArrowRight:()=>pan(lon+delta,lat),ArrowUp:()=>pan(lon,lat+delta),ArrowDown:()=>pan(lon,lat-delta),'+':()=>this.zoom(1.25),'=':()=>this.zoom(1.25),'-':()=>this.zoom(.8)};
      if(actions[event.key]){
        event.preventDefault();
        actions[event.key]();
      }
    });
  }
}
