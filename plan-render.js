/* Shared 2D floor-plan renderer (plan.html + sketch.html). Needs plan-data.js loaded first (window.PLAN).
   Origin (0,0) = inner top-left corner of room 60-1 (living room); x → east, y → south; 1 unit = 1 m. */
const PLAN = window.PLAN;
/* ================= RENDERER ================= */
const NS="http://www.w3.org/2000/svg";
const VB={x:-1.0,y:-2.4,w:8.4,h:11.0};
let PSVG=null;                                 // the <svg> currently being drawn into
const el=(t,a,p=PSVG)=>{const e=document.createElementNS(NS,t);for(const k in a)e.setAttribute(k,a[k]);p.appendChild(e);return e;};

// Draws the floor plan into target (an <svg> or <g>). opt: {grid, bath (layout name), overlay (0..1), marks, onMarks}
function drawPlan(target, opt={}){
  PSVG=target; PSVG.innerHTML="";
  const showGrid=!!opt.grid, bathName=opt.bath||"", layout=PLAN.layouts.bathroom[bathName]||[];
  if(showGrid){const g=el("g",{stroke:"var(--grid)","stroke-width":0.01});
    for(let x=-1;x<=7.5;x+=0.5)el("line",{x1:x,y1:VB.y,x2:x,y2:VB.y+VB.h},g);
    for(let y=-2.5;y<=8.6;y+=0.5)el("line",{x1:VB.x,y1:y,x2:VB.x+VB.w,y2:y},g);}
  const b=PLAN.balcony;
  el("rect",{x:b.x,y:b.y,width:b.w,height:b.h,fill:"var(--balc)",stroke:"var(--ink)","stroke-width":0.02});
  // floor of the flat
  el("rect",{x:0,y:0,width:6.49,height:7.88,fill:"var(--room)"});
  PLAN.shafts.forEach(s=>el("polygon",{points:s.map(p=>p.join(",")).join(" "),fill:"var(--shaft)",stroke:"var(--wall)","stroke-width":0.02}));
  PLAN.walls.forEach(([x,y,w,h])=>el("rect",{x,y,width:w,height:h,fill:"var(--wall)"}));
  PLAN.windows.forEach(([x1,y1,x2,y2,t,label,opt])=>{
    const horiz=y1===y2, g=el("g",{stroke:"var(--glass)","stroke-width":0.02});
    [-t/2,-t/6,t/6,t/2].forEach(o=>el("line",horiz?{x1,y1:y1+o,x2,y2:y2+o}:{x1:x1+o,y1,x2:x2+o,y2},g));
    if(opt&&opt.split&&horiz) el("line",{x1:opt.split,y1:y1-t/2,x2:opt.split,y2:y1+t/2,stroke:"var(--glass)","stroke-width":0.04}); // mullion fixed|door
  });
  PLAN.openings.forEach(([x1,y1,x2,y2])=>el("line",{x1,y1,x2,y2,stroke:"var(--door)","stroke-width":0.05,"stroke-dasharray":"0.08 0.05"}));
  const rad=d=>d*Math.PI/180;
  PLAN.doorLeaves.forEach(d=>{
    const [hx,hy]=d.hinge, c=[hx+d.len*Math.cos(rad(d.closed)),hy+d.len*Math.sin(rad(d.closed))],
          o=[hx+d.len*Math.cos(rad(d.open)),hy+d.len*Math.sin(rad(d.open))];
    // sweep flag: direction from closed to open
    const sweep=((d.open-d.closed+360)%360)<180?1:0;
    el("line",{x1:hx,y1:hy,x2:o[0],y2:o[1],stroke:"var(--door)","stroke-width":0.04});
    el("path",{d:`M${c[0]} ${c[1]} A${d.len} ${d.len} 0 0 ${sweep} ${o[0]} ${o[1]}`,fill:"none",stroke:"var(--door)","stroke-width":0.015,"stroke-dasharray":"0.05 0.04"});
  });
  // electrical points (estimates from site photos): purple dot + id; ceiling points as ring
  const seenE={};
  (PLAN.electrical||[]).forEach(e=>{
    const key=e.x+","+e.y, dup=(seenE[key]=(seenE[key]||0)+1)-1;
    const dx = e.wall==="W"?0.07 : e.wall==="E"?-0.07 : e.wall==="P"?-0.07 : 0;
    const cx=e.x+dx, cy=e.y, ceil=e.wall==="C";
    el("circle",{cx,cy,r:0.055,fill:ceil?"#fff":"#7a3fb0",stroke:"#7a3fb0","stroke-width":0.02});
    const tx = e.wall==="E"||e.wall==="P" ? cx-0.09 : cx+0.09;
    el("text",{x:tx,y:cy+0.04+dup*0.14,"text-anchor":e.wall==="E"||e.wall==="P"?"end":"start",style:"font-size:0.11px;font-weight:600;fill:#7a3fb0"})
      .textContent=`${e.id}${ceil?"":" @"+Math.round(e.z*100)}`;
  });
  (PLAN.pipes||[]).forEach(p=>{   // overhead pipe: dashed (it's at ceiling level)
    el("line",{x1:p.x1,y1:p.y1,x2:p.x2,y2:p.y2,stroke:"#8f8b82","stroke-width":p.d,"stroke-dasharray":"0.12 0.06",opacity:0.8});
    el("text",{x:p.x1-0.12,y:(p.y1+p.y2)/2-0.6,"text-anchor":"middle",transform:`rotate(-90 ${p.x1-0.12} ${(p.y1+p.y2)/2-0.6})`,
      style:"font-size:0.11px;fill:#8f8b82"}).textContent=p.label;
  });
  PLAN.services.forEach(s=>{
    el("rect",{x:s.x-0.08,y:s.y-0.08,width:0.16,height:0.16,fill:"#1f6fd1",stroke:"#fff","stroke-width":0.02});
    if(s.x>3.86 && layout.length) return; // bathroom fixtures already show it
    const left=s.x>4.5; // keep bathroom labels inside the room
    el("text",{x:s.x+(left?-0.13:0.13),y:s.y+0.06,"text-anchor":left?"end":"start",style:"font-size:0.17px;font-weight:600;fill:#1f6fd1"}).textContent=s.label;
  });
  (opt.marks||[]).forEach((m,i)=>{
    el("circle",{cx:m.x,cy:m.y,r:0.09,fill:"#e0218a",stroke:"#fff","stroke-width":0.02});
    el("text",{x:m.x+0.13,y:m.y+0.06,style:"font-size:0.18px;font-weight:600;fill:#e0218a"}).textContent=`${i+1} ${m.label}`;
  });
  drawLayout(layout);
  if(opt.furniture) drawFurniture(PLAN.furniture||[]);
  // Shaft walls are fixed structure: draw them last, thick, so no design item can hide them
  PLAN.shafts.forEach(s=>el("polygon",{points:s.map(p=>p.join(",")).join(" "),fill:"none",stroke:"var(--wall)","stroke-width":0.07,"stroke-linejoin":"miter"}));
  if(opt.onMarks) opt.onMarks();
  PLAN.rooms.forEach(r=>{
    const sm=r.small?"font-size:0.18px":"", sa=r.small?"font-size:0.11px":"";
    const at=(opt.furniture&&r.atFurn)||r.at;
    el("text",{x:at[0],y:at[1],class:"rname","text-anchor":"middle",style:sm}).textContent=r.id;
    el("text",{x:at[0],y:at[1]+(r.small?0.17:0.3),class:"rarea","text-anchor":"middle",style:sa}).textContent=`${r.name} · ${r.area} m²`;});
  const bathBusy=layout.length>0;
  PLAN.dims.filter(d=>!(d[4]==="bath"&&bathBusy)&&!(d[4]==="furn"&&opt.furniture)).forEach(([x,y,t,rot])=>el("text",{x,y,class:"dim","text-anchor":"middle",transform:rot?`rotate(${rot} ${x} ${y})`:""}).textContent=t);
  const o=PLAN.overlay, op=opt.overlay||0;
  if(op>0) el("image",{href:o.href,x:o.x,y:o.y,width:o.w,height:o.h,opacity:op,preserveAspectRatio:"none"});
}
/* ===== Furniture / fixture renderer ===== */
function drawLayout(items){
  const F={fill:"#fff",stroke:"#5b5b55","stroke-width":0.02};
  const lbl=(x,y,t,size=0.12)=>el("text",{x,y,"text-anchor":"middle",style:`font-size:${size}px;fill:#5b5b55`}).textContent=t;
  items.forEach(it=>{
    const {k,x,y,w,h}=it, cx=x+(w||0)/2, cy=y+(h||0)/2;
    if(k==="glass"){el("line",{x1:x,y1:y,x2:it.x2,y2:it.y2,stroke:"var(--glass)","stroke-width":0.04});return;}
    if(k==="slider"){
      el("rect",{x,y,width:w,height:h,fill:"var(--door)"});
      el("path",{d:`M${x-0.06} ${y+h} l0 ${0.89} `,stroke:"var(--door)","stroke-width":0.015,"stroke-dasharray":"0.05 0.04",fill:"none"});
      el("text",{x:x-0.08,y:y+h/2,"text-anchor":"middle",transform:`rotate(-90 ${x-0.08} ${y+h/2})`,style:"font-size:0.11px;fill:var(--door)"}).textContent=it.label;
      return;}
    if(k==="box"){el("rect",{x,y,width:w,height:h,fill:"#e9e6dc",stroke:"#5b5b55","stroke-width":0.015});if(it.label)lbl(cx,cy+0.04,it.label,0.1);return;}
    if(k==="note"){lbl(x,y,it.label,0.09);return;}
    if(k==="mirror") return; // wall-mounted above the vanity: shown in 3D only
    if(k==="trim"){el("rect",{x,y,width:w,height:h,fill:"#5a3a24"});return;}
    if(k==="upper"){el("rect",{x,y,width:w,height:h,fill:"none",stroke:"#5b5b55","stroke-width":0.012,"stroke-dasharray":"0.04 0.03"});return;}
    if(k==="towel"){el("rect",{x,y,width:w,height:h,fill:"#f6d7c9",stroke:"var(--door)","stroke-width":0.015});
      for(let i=1;i<5;i++)el("line",{x1:x+w*i/5,y1:y,x2:x+w*i/5,y2:y+h,stroke:"var(--door)","stroke-width":0.01});
      lbl(cx,y+h+0.13,it.label,0.1);return;}
    el("rect",{x,y,width:w,height:h,...F});
    if(k==="wc"){ // tank side at the bottom (against shaft), bowl pointing north
      el("ellipse",{cx,cy:y+h*0.42,rx:w*0.42,ry:h*0.40,...F});
      lbl(cx,y-0.05,it.label,0.1);}
    else if(k==="basin"){el("ellipse",{cx,cy:cy+0.02,rx:w*0.28,ry:h*0.30,...F});lbl(cx,y+h+0.13,it.label);}
    else if(k==="shower"){
      el("line",{x1:x,y1:y,x2:x+w,y2:y+h,stroke:"#c8c6be","stroke-width":0.01});
      el("line",{x1:x+w,y1:y,x2:x,y2:y+h,stroke:"#c8c6be","stroke-width":0.01});
      el("rect",{x:cx-0.3,y:y+h-0.12,width:0.6,height:0.04,fill:"#5b5b55"}); // linear drain
      lbl(cx,y+0.3,it.label,0.11);}
    else if(k==="bath"){el("rect",{x:x+0.07,y:y+0.07,width:w-0.14,height:h-0.14,rx:0.25,...F});lbl(cx,cy+0.04,it.label);}
    else if(k==="washer"){el("circle",{cx,cy,r:Math.min(w,h)*0.33,...F});lbl(cx,cy+0.04,it.label,0.09);}
  });
}
/* ===== Furniture + kitchen (PLAN.furniture) ===== */
function drawFurniture(items){
  const ST={stroke:"#5b5b55","stroke-width":0.015};
  const lbl=(x,y,t,size=0.10)=>el("text",{x,y,"text-anchor":"middle",style:`font-size:${size}px;fill:#5b5b55`}).textContent=t;
  // smooth closed curve through points (Catmull-Rom → cubic Bézier)
  const smooth=p=>{const n=p.length;let d=`M${p[0][0]} ${p[0][1]}`;
    for(let i=0;i<n;i++){const a=p[(i-1+n)%n],b=p[i],c=p[(i+1)%n],e=p[(i+2)%n];
      d+=` C${b[0]+(c[0]-a[0])/6} ${b[1]+(c[1]-a[1])/6} ${c[0]-(e[0]-b[0])/6} ${c[1]-(e[1]-b[1])/6} ${c[0]} ${c[1]}`;}
    return d+"Z";};
  items.forEach(it=>{
    const {k,x,y,w,h}=it, cx=x+(w||0)/2, cy=y+(h||0)/2;
    if(k==="unit"){el("rect",{x,y,width:w,height:h,fill:it.fill||"#f3f1ec",...ST});if(it.label)lbl(cx,cy+0.035,it.label,it.small?0.085:0.10);return;}
    if(k==="upper"){el("rect",{x,y,width:w,height:h,fill:"none",stroke:"#5b5b55","stroke-width":0.012,"stroke-dasharray":"0.04 0.03"});return;}
    if(k==="poly"){el("polygon",{points:it.pts.map(p=>p.join(",")).join(" "),fill:"#f3f1ec",...ST});if(it.label)lbl(it.at[0],it.at[1],it.label);return;}
    if(k==="note"){lbl(x,y,it.label,0.085);return;}
    if(k==="sink"){el("rect",{x,y,width:w,height:h,rx:0.03,fill:"#e4e6e8",...ST});
      el("rect",{x:x+0.04,y:y+0.04,width:w-0.08,height:h-0.08,rx:0.04,fill:"#fff",...ST});lbl(cx,cy+0.035,it.label,0.09);return;}
    if(k==="hob"){el("rect",{x,y,width:w,height:h,rx:0.02,fill:"#2a2b2e",stroke:"#2a2b2e","stroke-width":0.01});
      [[-1,-1,0.09],[1,-1,0.07],[-1,1,0.07],[1,1,0.09]].forEach(([i,j,r])=>el("circle",{cx:cx+i*w/4.4,cy:cy+j*h/4.4,r,fill:"none",stroke:"#8a8a84","stroke-width":0.01}));
      el("text",{x:cx+0.36,y:cy,"text-anchor":"middle",transform:`rotate(-90 ${cx+0.36} ${cy})`,style:"font-size:0.085px;fill:#5b5b55"}).textContent=it.label;return;}
    if(k==="stool"){el("circle",{cx:it.cx,cy:it.cy,r:0.19,fill:"#fff",...ST});return;}
    if(k==="sofa"){const g="#dbe8df";
      el("rect",{x,y,width:w,height:h,rx:0.04,fill:g,...ST});
      el("rect",{x,y,width:0.22,height:h,fill:"#c6dccd",...ST});                         // back (against the west wall)
      el("rect",{x,y,width:w,height:0.17,fill:"#c6dccd",...ST}); el("rect",{x,y:y+h-0.17,width:w,height:0.17,fill:"#c6dccd",...ST});
      el("line",{x1:x+0.22,y1:cy,x2:x+w,y2:cy,...ST});
      el("text",{x:cx+0.12,y:cy+0.45,"text-anchor":"middle",transform:`rotate(-90 ${cx+0.12} ${cy+0.45})`,style:"font-size:0.11px;fill:#5b5b55"}).textContent=it.label;return;}
    if(k==="ctable"){const T=[[-0.40,-0.62],[-0.44,-0.10],[-0.30,0.42],[0.05,0.63],[0.38,0.40],[0.30,-0.05],[0.10,-0.45],[-0.15,-0.64]];
      el("path",{d:smooth(T.map(([a,b])=>[it.cx+a,it.cy-b])),fill:"#e6f2ef",stroke:"#3f8a7f","stroke-width":0.015});
      lbl(it.cx-0.03,it.cy+0.03,it.label,0.09);return;}
    if(k==="bed"){el("rect",{x,y,width:w,height:h,fill:"#f3f1ec",...ST});
      el("rect",{x,y,width:0.07,height:h,fill:"#c9bdac",...ST});                          // headboard
      [0,1].forEach(i=>el("rect",{x:x+0.13,y:y+0.10+i*(h-0.2)/2+0.02,width:0.34,height:(h-0.2)/2-0.04,rx:0.05,fill:"#fff",...ST}));
      el("line",{x1:x+0.62,y1:y,x2:x+0.62,y2:y+h,...ST});                                 // duvet edge
      lbl(x+1.35,cy+0.04,it.label,0.12);return;}
  });
}
