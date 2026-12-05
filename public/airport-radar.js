const EARTH_KM=6371;
const radians=Math.PI/180;
const PHASE_RATE=300;

export const radarLabels={all:'Všetky',ground:'Na zemi',climb:'Stúpajú',descent:'Klesajú'};
export const radarRadii=[10,25,50,100];

export function pointAtDistance(center,distance,bearing){
  const lat=center.lat*radians,lon=center.lon*radians;
  const arc=distance/EARTH_KM;
  const endLat=Math.asin(Math.sin(lat)*Math.cos(arc)+Math.cos(lat)*Math.sin(arc)*Math.cos(bearing));
  const endLon=lon+Math.atan2(Math.sin(bearing)*Math.sin(arc)*Math.cos(lat),Math.cos(arc)-Math.sin(lat)*Math.sin(endLat));
  return {lat:endLat/radians,lon:endLon/radians};
}

export function distanceKm(a,b){
  const dLat=(a.lat-b.lat)*radians,dLon=(a.lon-b.lon)*radians;
  const hav=Math.sin(dLat/2)**2+Math.cos(a.lat*radians)*Math.cos(b.lat*radians)*Math.sin(dLon/2)**2;
  return 2*EARTH_KM*Math.asin(Math.sqrt(Math.min(1,hav)));
}

function phase(flight){
  if(flight.ground)return 'ground';
  if(flight.rate>=PHASE_RATE)return 'climb';
  if(flight.rate<=-PHASE_RATE)return 'descent';
  return 'air';
}

export function nearbyFlights(flights,airport,radius){
  return flights.map(flight=>({...flight,distance:distanceKm(airport,flight),phase:phase(flight)}))
    .filter(flight=>flight.distance<=radius)
    .sort((a,b)=>a.distance-b.distance);
}

export function demoAirportFlights(airport){
  const examples=[
    [10,.6,100,0,9,0,true,'E190'],
    [11,1.8,280,0,15,0,true,'A320'],
    [21,8,90,3100,190,1200,false,'A21N'],
    [22,24,115,7400,259,1550,false,'B738'],
    [31,17,245,4200,178,-820,false,'A320'],
    [32,38,195,9600,241,-1180,false,'A223'],
    [41,61,340,17500,320,0,false,'E195']
  ];
  return examples.map(([number,distance,bearing,alt,speed,rate,ground,type])=>{
    const callsign=airport.code+number;
    const heading=rate<0?(bearing+180)%360:bearing;
    return {
      id:'demo:airport:'+callsign,callsign,name:'Ukážkový let',type,alt,speed,rate,heading,ground,
      ...pointAtDistance(airport,distance,bearing*radians)
    };
  });
}
