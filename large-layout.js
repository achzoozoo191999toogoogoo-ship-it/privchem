import {hideCarbon} from './display-options.js';

// Iterative layout for the single-ring and chain graphs recognized by numbers.js.
// Keep the editor's 48-unit bond length regardless of the preview's dimensions.
const length=48;
const tau=2*Math.PI;
const colors={C:'#1c2e45',F:'#008a70',Cl:'#088742',Br:'#b33819',I:'#7d2eb0'};
const atomic={C:6,F:9,Cl:17,Br:35,I:53};

function bounds(atoms){
 let left=Infinity,right=-Infinity,top=Infinity,bottom=-Infinity;
 for(const {x,y} of atoms){
  left=Math.min(left,x);right=Math.max(right,x);
  top=Math.min(top,y);bottom=Math.max(bottom,y);
 }
 return {x:(left+right)/2,y:(top+bottom)/2,width:right-left,height:bottom-top};
}

export function largeSketch({branches,bonds:orders,ring}){
 const atoms=[],bonds=[],n=branches.length;
 const radius=length/(2*Math.sin(Math.PI/n));
 // Fold long chains into alternating rows. Leave room for side groups between rows.
 const row=2*Math.ceil(Math.sqrt(n*6)/2);
 let x=0,y=0,forward=true,step=0,turn=0,angle=0;
 for(let i=0;i<n;i++){
  if(ring){
   x=radius*Math.sin(tau*i/n);y=-radius*Math.cos(tau*i/n);
  }
  atoms.push({symbol:'C',x,y});
  if(i>=orders.length)continue;
  bonds.push({a:i,b:(i+1)%n,order:orders[i]});
  if(ring)continue;
  // An alkyne or adjacent double bonds continue through the middle carbon.
  if(i===0||orders[i-1]+orders[i]<4){
   if(step>=row){
    angle=Math.PI/2;
    if(++turn===3){step=turn=0;forward=!forward;}
   }else{
    const rise=(step++%2?1:-1)*Math.PI/6;
    angle=forward?rise:Math.PI+rise;
   }
  }
  x+=length*Math.cos(angle);y+=length*Math.sin(angle);
 }
 for(let i=0;i<n;i++){
  const side=branches[i];
  if(!side.length)continue;
  const a=atoms[i],prev=atoms[(i+n-1)%n],next=atoms[(i+1)%n];
  const end=!ring&&(i===0||i===n-1);
  let angle;
  if(end){
   const other=i===0?next:prev;
   angle=Math.atan2(a.y-other.y,a.x-other.x);
  }else{
   const dx=2*a.x-prev.x-next.x,dy=2*a.y-prev.y-next.y;
   angle=Math.hypot(dx,dy)>.001?Math.atan2(dy,dx):Math.atan2(next.y-a.y,next.x-a.x)+Math.PI/2;
  }
  side.forEach((symbol,j)=>{
   const dir=angle+(end?(j-(side.length-1)/2)*tau/(side.length+1):j*Math.PI);
   bonds.push({a:i,b:atoms.length,order:1});
   atoms.push({symbol,x:a.x+length*Math.cos(dir),y:a.y+length*Math.sin(dir)});
  });
 }
 const center=bounds(atoms);
 for(const a of atoms){a.x+=260-center.x;a.y+=155-center.y;}
 return {atoms,bonds};
}

export function drawLarge(canvas,info,options={}){
 const {atoms,bonds}=largeSketch(info);
 const width=Math.round(options.width||canvas.clientWidth||canvas.width||300);
 const height=Math.round(options.height||canvas.clientHeight||canvas.height||180);
 const scale=options.scale||Math.max(2,globalThis.devicePixelRatio||1);
 canvas.width=Math.ceil(width*scale);
 canvas.height=Math.ceil(height*scale);
 if(canvas.clientWidth===canvas.width&&canvas.clientWidth!==width)canvas.style.width=width+'px';
 if(canvas.clientHeight===canvas.height&&canvas.clientHeight!==height)canvas.style.height=height+'px';
 const ctx=canvas.getContext('2d');
 const box=bounds(atoms),padding=options.padding??.075;
 const zoom=Math.min((options.bondLength??58)/length,
  (1-2*padding)*width/(box.width+length),(1-2*padding)*height/(box.height+length));
 const size=length*zoom;
 const hydrogens=new Int8Array(atoms.length).fill(4);
 for(const {a,b,order} of bonds){hydrogens[a]-=order;hydrogens[b]-=order;}
 const skeletal=hideCarbon(),carbon=['','CH','CH₂','CH₃','CH₄'];
 const labels=atoms.map(({symbol},i)=>{
  if(symbol!=='C')return symbol;
  const previous=i?i-1:info.ring?info.bonds.length-1:-1;
  if(info.bonds[previous]===2&&info.bonds[i]===2)return 'C';
  return skeletal&&hydrogens[i]<4?'':carbon[hydrogens[i]];
 });
 const stroke=options.lineWidth??Math.max(1,Math.min(2.6,Math.min(width,height)*.011));
 const color=symbol=>{
  const rgb=options.palette?.[atomic[symbol]];
  return rgb?'rgb('+rgb.map(c=>Math.round(255*c)).join(',')+')':colors[symbol];
 };
 ctx.save();
 ctx.scale(scale,scale);
 ctx.translate(width/2,height/2);
 ctx.scale(zoom,zoom);ctx.translate(-box.x,-box.y);
 ctx.lineCap='round';
 ctx.strokeStyle=color('C');
 ctx.lineWidth=Math.min(stroke,Math.max(.55,size*.09))/zoom;
 ctx.beginPath();
 for(const {a,b,order} of bonds){
  const p=atoms[a],q=atoms[b],dx=(q.x-p.x)/length,dy=(q.y-p.y)/length;
  const trim=i=>labels[i]?Math.min(17,(labels[i].length*4+3)/Math.abs(dx),10/Math.abs(dy)):0;
  const start=trim(a),end=trim(b);
  for(let k=0;k<order;k++){
   const offset=(k-(order-1)/2)*8;
   ctx.moveTo(p.x-dy*offset+dx*start,p.y+dx*offset+dy*start);
   ctx.lineTo(q.x-dy*offset-dx*end,q.y+dx*offset-dy*end);
  }
 }
 ctx.stroke();
 ctx.textAlign='center';ctx.textBaseline='middle';ctx.font='600 13px Lato, sans-serif';
 for(const [i,a] of atoms.entries())if(labels[i]){
  ctx.fillStyle=color(a.symbol);
  ctx.fillText(labels[i],a.x,a.y);
 }
 ctx.restore();
 canvas.setAttribute('role','img');
 canvas.setAttribute('aria-label',options.label||'2D chemical structure of '+info.formula);
 return info;
}
