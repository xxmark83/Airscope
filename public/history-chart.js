export function drawHistoryChart(canvas,samples,value,color){
  const {width,height}=canvas.getBoundingClientRect();
  if(!width||!height)return;
  const ratio=Math.min(devicePixelRatio||1,2);
  canvas.width=Math.round(width*ratio);
  canvas.height=Math.round(height*ratio);
  const ctx=canvas.getContext('2d');
  ctx.scale(ratio,ratio);

  const left=8,right=width-8,top=6,bottom=height-6;
  ctx.strokeStyle='#e3e8f4';
  ctx.lineWidth=1;
  for(const fraction of [0,.5,1]){
    const y=top+(bottom-top)*fraction;
    ctx.beginPath();
    ctx.moveTo(left,y);
    ctx.lineTo(right,y);
    ctx.stroke();
  }
  const values=samples.map(value).filter(Number.isFinite);
  if(!values.length)return;

  const low=Math.min(...values),high=Math.max(...values);
  const margin=Math.max(1,(high-low)*.13);
  const start=samples[0].at,duration=samples.at(-1).at-start;
  const points=samples.map(sample=>{
    const amount=value(sample);
    if(!Number.isFinite(amount))return null;
    return [
      duration?left+(right-left)*(sample.at-start)/duration:(left+right)/2,
      bottom-(bottom-top)*(amount-low+margin)/(high-low+2*margin)
    ];
  });
  ctx.strokeStyle=ctx.fillStyle=color;
  ctx.lineWidth=2;
  ctx.lineCap=ctx.lineJoin='round';
  ctx.beginPath();
  points.forEach((point,index)=>{
    if(!point)return;
    if(index&&points[index-1])ctx.lineTo(...point);
    else ctx.moveTo(...point);
  });
  ctx.stroke();
  for(const point of points){
    if(!point)continue;
    ctx.beginPath();
    ctx.arc(...point,2,0,Math.PI*2);
    ctx.fill();
  }
}
