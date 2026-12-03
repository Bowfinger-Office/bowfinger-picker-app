// Column-layout invoices (SERVICE | SKU | DESCRIPTION | QTY, no rate column).
// Uses tesseract word boxes; qty is read only from the QTY column.
(function(root){
const QTYH=/^[(\[]?(QTY|QTV|OTY|ATY|ARY|ORY|QIY|QUANTITY|QUAN|QTY\.)[)\]:.]?$/i;
function lev(a,b){const d=[...Array(b.length+1).keys()];for(let i=1;i<=a.length;i++){let p=d[0];d[0]=i;for(let j=1;j<=b.length;j++){const t=d[j];d[j]=Math.min(d[j]+1,d[j-1]+1,p+(a[i-1]==b[j-1]?0:1));p=t}}return d[b.length]}
function fuzzy(parts,code,line){const k=code.toUpperCase().replace(/[^A-Z0-9]/g,'');if(k.length<5||!/[A-Z]/.test(k))return null;const c=parts.filter(p=>[...p.alts].some(a=>lev(a,k)<=1));if(c.length==1)return c[0];if(line&&c.length>1){const L=line.toLowerCase();const d=c.filter(p=>(p.desc.toLowerCase().match(/\d+mm/g)||[]).some(t=>L.includes(t)));if(d.length==1)return d[0]}return null}
function median(a){a=a.slice().sort((x,y)=>x-y);return a.length?a[a.length>>1]:20}
function analyze(lines,parts,idx){
  // lines: [{bbox:{x0,y0,x1,y1},words:[{text,bbox}]}]
  let H=-1;for(let i=0;i<lines.length;i++){const t=lines[i].words.map(w=>w.text).join(' ').toUpperCase();if(/DESCRIPTION|\bSKU\b|SERVICE|PRODUCT/.test(t)&&lines[i].words.length>=2){H=i;break}}
  if(H<0)return null;
  const hw=lines[H].words,up=hw.map(w=>w.text.toUpperCase());
  if(up.some(t=>/RATE|PRICE|AMOUNT/.test(t)))return null; // Bowfinger style: text parser handles it
  let q=hw.find(w=>QTYH.test(w.text));if(!q)q=hw.slice().sort((a,b)=>b.bbox.x1-a.bbox.x1)[0];
  const desc=hw.find(w=>/DESCRIP/i.test(w.text));const sku=hw.find(w=>/^(SKU|LOCATION|LOC)/i.test(w.text));
  if(desc&&q.bbox.x0<=desc.bbox.x0)return null;
  const th=median(lines.slice(H+1).flatMap(l=>l.words.map(w=>w.bbox.y1-w.bbox.y0)).filter(h=>h>5));
  const codeMax=(sku||desc||q).bbox.x0-th*0.5, qx0=q.bbox.x0-th*2.2, qx1=q.bbox.x1+th*2.5;
  const rows=[];
  for(const l of lines.slice(H+1)){const left=l.words.filter(w=>w.bbox.x1<=codeMax+th&&w.bbox.x0<codeMax);if(!left.length)continue;
    const txt=left.map(w=>w.text).join(' ');if(!/[0-9]/.test(txt)||/TOTAL|SUBTOTAL|TAX/i.test(txt))continue;
    const r=Picker.extract(parts,idx,txt+' ');const y0=Math.min(...left.map(w=>w.bbox.y0));
    let pt=r.items[0]?r.items[0].p:null,fz=false;if(!pt){pt=fuzzy(parts,txt.split(/\s+/)[0],l.words.map(w=>w.text).join(' '));fz=!!pt}
    rows.push({fz,part:pt,code:txt.replace(/[^A-Za-z0-9-]/g,''),y0,y1:Math.max(...left.map(w=>w.bbox.y1)),line:l});}
  const qy0=lines[H].bbox.y1+2,qy1=(rows.length?rows[rows.length-1].y1:qy0)+th*3;
  const strip={x0:Math.max(0,Math.round(qx0)),x1:Math.round(qx1),y0:Math.round(qy0),y1:Math.round(qy1)};
  rows.forEach((r,i)=>{const next=rows[i+1]?rows[i+1].y0:r.y0+th*4;r.cell={x0:Math.max(0,Math.round(qx0)),x1:Math.round(qx1),y0:Math.round(r.y0-th*0.6),y1:Math.round(Math.min(next-th*0.15,r.y0+th*3.2))};
    // digits the main pass already saw in the cell
    const seen=lines.flatMap(l=>l.words).filter(w=>{const cx=(w.bbox.x0+w.bbox.x1)/2,cy=(w.bbox.y0+w.bbox.y1)/2;return cx>=r.cell.x0&&cx<=r.cell.x1&&cy>=r.cell.y0&&cy<=r.cell.y1}).map(w=>w.text.replace(/[^0-9]/g,'')).filter(Boolean);
    r.seen=seen.join('');});
  return {rows,th,strip};}
// remove circle rings: gray -> binary, drop pixels of big connected components that lie on the outer ring
function cleanCell(g,w,h,th){const bin=new Uint8Array(w*h);let sum=0;for(let i=0;i<w*h;i++)sum+=g[i];const thr=Math.min(150,sum/(w*h)*0.72);
  for(let i=0;i<w*h;i++)bin[i]=g[i]<thr?1:0;
  const lab=new Int32Array(w*h).fill(-1),out=new Uint8Array(w*h);const st=[];
  for(let s=0;s<w*h;s++){if(!bin[s]||lab[s]>=0)continue;const px=[];st.push(s);lab[s]=s;let x0=w,y0=h,x1=0,y1=0;
    while(st.length){const p=st.pop();px.push(p);const x=p%w,y=(p/w)|0;if(x<x0)x0=x;if(x>x1)x1=x;if(y<y0)y0=y;if(y>y1)y1=y;
      for(const[dx,dy]of[[1,0],[-1,0],[0,1],[0,-1]]){const nx=x+dx,ny=y+dy;if(nx<0||ny<0||nx>=w||ny>=h)continue;const n=ny*w+nx;if(bin[n]&&lab[n]<0){lab[n]=s;st.push(n)}}}
    const bw=x1-x0+1,bh=y1-y0+1;
    if(px.length<4)continue;
    if(bh>th*1.45||bw>th*1.45){const cx=(x0+x1)/2,cy=(y0+y1)/2,rx=bw/2,ry=bh/2;for(const p of px){const x=p%w,y=(p/w)|0;const d=Math.hypot((x-cx)/rx,(y-cy)/ry);if(d<0.62)out[p]=1}}
    else out[p0(px)]=0,px.forEach(p=>out[p]=1);}
  return out;}
// connected components of a binary mask
function comps(b,w,h){const lab=new Int32Array(w*h).fill(-1),res=[],st=[];
  for(let s=0;s<w*h;s++){if(!b[s]||lab[s]>=0)continue;const px=[];st.push(s);lab[s]=s;let x0=w,y0=h,x1=0,y1=0;
    while(st.length){const p=st.pop();px.push(p);const x=p%w,y=(p/w)|0;if(x<x0)x0=x;if(x>x1)x1=x;if(y<y0)y0=y;if(y>y1)y1=y;
      for(let dy=-1;dy<=1;dy++)for(let dx=-1;dx<=1;dx++){const nx=x+dx,ny=y+dy;if(nx<0||ny<0||nx>=w||ny>=h)continue;const n=ny*w+nx;if(b[n]&&lab[n]<0){lab[n]=s;st.push(n)}}}
    res.push({px,x0,y0,x1,y1})}return res}
// number blobs in the qty strip (rings removed). returns [{x0,y0,x1,y1,mask(w*h of blob)}] in strip coords
function blobs(g,w,h,th){const m=cleanCell(g,w,h,th);const cs=comps(m,w,h).filter(c=>{const bh=c.y1-c.y0+1,bw=c.x1-c.x0+1;return bh>=th*0.5&&bh<=th*1.45&&bw<=th*1.3&&c.px.length>=th*0.8});
  cs.sort((a,b)=>a.x0-b.x0);const groups=[];
  for(const c of cs){const g2=groups.find(G=>{const ov=Math.min(G.y1,c.y1)-Math.max(G.y0,c.y0);return ov>0.5*Math.min(G.y1-G.y0,c.y1-c.y0)&&c.x0-G.x1<th*0.7});
    if(g2){g2.cs.push(c);g2.x0=Math.min(g2.x0,c.x0);g2.x1=Math.max(g2.x1,c.x1);g2.y0=Math.min(g2.y0,c.y0);g2.y1=Math.max(g2.y1,c.y1)}else groups.push({cs:[c],x0:c.x0,x1:c.x1,y0:c.y0,y1:c.y1})}
  return groups.map(G=>{const bw=G.x1-G.x0+1,bh=G.y1-G.y0+1,mask=new Uint8Array(bw*bh);for(const c of G.cs)for(const p of c.px){const x=p%w-G.x0,y=((p/w)|0)-G.y0;mask[y*bw+x]=1}
    return{x0:G.x0,y0:G.y0,x1:G.x1,y1:G.y1,w:bw,h:bh,mask,cy:(G.y0+G.y1)/2}}).sort((a,b)=>a.cy-b.cy)}
// monotonic alignment rows<->qty blobs by y (DP)
function align(rows,bl,th,yoff){const n=rows.length,m=bl.length,INF=1e9,skip=1.3;const D=[...Array(n+1)].map(()=>new Array(m+1).fill(INF)),B=[...Array(n+1)].map(()=>new Array(m+1).fill(0));D[0][0]=0;
  for(let i=0;i<=n;i++)for(let j=0;j<=m;j++){if(D[i][j]>=INF)continue;const v=D[i][j];
    if(i<n&&v+skip<D[i+1][j]){D[i+1][j]=v+skip;B[i+1][j]=1}
    if(j<m&&v+skip<D[i][j+1]){D[i][j+1]=v+skip;B[i][j+1]=2}
    if(i<n&&j<m){const dy=Math.abs((bl[j].cy+yoff)-(rows[i].y0+rows[i].y1)/2)/th;if(dy<2.6&&v+dy*0.5<D[i+1][j+1]){D[i+1][j+1]=v+dy*0.5;B[i+1][j+1]=3}}}
  let i=n,j=m;while(i||j){const b=B[i][j];if(b==3){rows[i-1].blob=bl[j-1];i--;j--}else if(b==1)i--;else j--}}
// box-blur RGBA buffer in place (2 passes) so upscaled binary digits look like print
function smooth(d,w,h){for(let pass=0;pass<2;pass++){const g=new Float32Array(w*h);for(let i=0;i<w*h;i++)g[i]=d[i*4];
  for(let y=1;y<h-1;y++)for(let x=1;x<w-1;x++){let s=0;for(let dy=-1;dy<=1;dy++)for(let dx=-1;dx<=1;dx++)s+=g[(y+dy)*w+x+dx];const v=s/9,k=(y*w+x)*4;d[k]=d[k+1]=d[k+2]=v}}}
// Full column read. gray: Uint8 luminance of the page (W wide). lines: tesseract lines with word boxes.
// ocrDigits(rgba,w,h) -> Promise<[{text,confidence,bbox}]>. Returns {items,unmatched} or null (not a column layout).
async function readColumn(gray,W,lines,parts,idx,ocrDigits){const A=analyze(lines,parts,idx);if(!A||!A.rows.length)return null;
  const c=A.strip;c.x1=Math.min(c.x1,W);const Hh=gray.length/W|0;c.y1=Math.min(c.y1,Hh);const cw=c.x1-c.x0,ch=c.y1-c.y0;if(cw<5||ch<5)return null;
  const sub=new Uint8Array(cw*ch);for(let y=0;y<ch;y++)for(let x=0;x<cw;x++)sub[y*cw+x]=gray[(c.y0+y)*W+c.x0+x];
  const bl=blobs(sub,cw,ch,A.th);
  if(bl.length){const S=2,gap=Math.round(A.th*S*1.2),pad=30,OW=Math.max(...bl.map(b=>b.w))*S+2*pad,OH=bl.reduce((a,b)=>a+b.h*S+gap,pad*2);
    const d=new Uint8ClampedArray(OW*OH*4).fill(255);let yy=pad;
    for(const b of bl){for(let y=0;y<b.h*S;y++)for(let x=0;x<b.w*S;x++)if(b.mask[((y/S)|0)*b.w+((x/S)|0)]){const k=((y+yy)*OW+x+pad)*4;d[k]=d[k+1]=d[k+2]=0}b.sy0=yy;b.sy1=yy+b.h*S;yy+=b.h*S+gap}
    smooth(d,OW,OH);const ws=await ocrDigits(d,OW,OH);
    for(const b of bl){const mine=ws.filter(x=>{const cy=(x.bbox.y0+x.bbox.y1)/2;return cy>=b.sy0-gap/2&&cy<=b.sy1+gap/2}).sort((p,q)=>p.bbox.x0-q.bbox.x0);
      b.text=mine.map(x=>x.text).join('').replace(/\D/g,'');b.conf=mine.length?Math.min(...mine.map(x=>x.confidence)):0}}
  align(A.rows,bl,A.th,c.y0);
  const found=new Map(),unmatched=[];
  for(const r of A.rows){const q=r.blob&&r.blob.text?+r.blob.text:null,ok=q>0&&r.blob.conf>=70&&!r.fz;
    if(!r.part){unmatched.push(r.code+(q?'  — qty '+q:'')+'  (not in parts list)');continue}
    const f=found.get(r.part.part);if(f){f.qty=(f.qty||0)+(q||0)||null;f.ok=f.ok&&ok}else found.set(r.part.part,{p:r.part,qty:q>0?q:null,ok,src:r.code})}
  return{items:[...found.values()],unmatched,layout:'column'}}
function p0(a){return a[0]}
root.Layout={analyze,cleanCell,blobs,align,smooth,readColumn};
})(typeof window!=='undefined'?window:globalThis);
