(function(root){
const NUM={zero:'0',oh:'0',o:'0',one:'1',won:'1',two:'2',to:'2',too:'2',three:'3',four:'4',for:'4',five:'5',six:'6',seven:'7',eight:'8',ate:'8',nine:'9',ten:'10',x:'x',eleven:'11',twelve:'12',fourteen:'14',fifteen:'15',nineteen:'19',twenty:'20',thirty:'30',forty:'40',fourty:'40',fifty:'50',sixty:'60',seventy:'70',ninety:'90',hundred:'00'};
const LET={ex:'x',eks:'x',el:'l',ell:'l',are:'r',ar:'r',kay:'k',bee:'b',be:'b',gee:'g',jee:'g',dee:'d',em:'m',en:'n',pee:'p',tee:'t',vee:'v',why:'y',see:'c',sea:'c',eye:'i',aitch:'h',double:'',dash:'',hyphen:'',millimeter:'mm',millimeters:'mm',millimetre:'mm',mm:'mm',
  excel:'xl',ounce:'oz',ounces:'oz',peep:'peep',blk:'black',orng:'orange'};
const STOP=new Set(['the','a','an','of','for','part','number','find','where','is','and','with','in']);
function words(s){return String(s).toLowerCase().replace(/(\d)\s*mm\b/g,'$1 mm').replace(/[^a-z0-9.]+/g,' ').trim().split(/\s+/).filter(Boolean);}
// "thirty five" -> 35
function spoken(ws){const o=[];for(let i=0;i<ws.length;i++){let w=ws[i];
  if(NUM[w]!==undefined){let v=NUM[w];const t=+v;if(t>=20&&t%10==0&&ws[i+1]&&NUM[ws[i+1]]&&+NUM[ws[i+1]]<10&&ws[i+1]!=='o'){v=String(t+ +NUM[ws[i+1]]);i++;}o.push(v);}
  else if(LET[w]!==undefined)o.push(LET[w]);else o.push(w);}const r=[];for(const x of o.filter(x=>x!=='')){if(/^[a-z]$/.test(x)&&r.length&&/^[a-z]+$/.test(r[r.length-1])&&r._l){r[r.length-1]+=x;}else r.push(x);r._l=/^[a-z]$/.test(x)||(r._l&&/^[a-z]+$/.test(r[r.length-1])&&/^[a-z]$/.test(x));}return r;}
function key(s){return String(s).toUpperCase().replace(/[^A-Z0-9]/g,'');}
const COLORS={BLACK:['BLK','BLACK'],ORANGE:['ORNG','ORANGE','ORG'],PINK:['PINK','PNK'],GREEN:['GREEN','GRN'],WHITE:['WHITE','WHT'],YELLOW:['YELLOW','YEL'],PURPLE:['PURPLE','PUR'],RED:['RED'],BLUE:['BLUE','BLU'],SILVER:['SILVER','SLV'],OLIVE:['OLIVE'],KHAKI:['KHAKI']};
function prepPart(p){p.key=key(p.part);p.text=(p.part+' '+p.desc).toLowerCase();p.toks=new Set(spoken(words(p.part+' '+p.desc+' '+p.desc.replace(/(\d+)mm/g,'$1 mm'))));
  // alt keys: color abbreviations, without LEVEL
  p.alts=new Set([p.key]);for(const [c,ab] of Object.entries(COLORS))if(p.key.endsWith(c))ab.forEach(a=>p.alts.add(p.key.slice(0,-c.length)+a));
  if(p.key.endsWith('LEVEL'))p.alts.add(p.key.slice(0,-5));}
function build(parts){parts.forEach(prepPart);
  const idx=new Map();parts.forEach(p=>p.alts.forEach(a=>idx.set(a,p)));return idx;}
// 365-series lenses all live on the Shipping bench: unknown 365xxx parts are added on the fly
const BENCH='Shipping bench';function isBench(p){return p&&String(p.bay).toLowerCase()==BENCH.toLowerCase()}
function ensure(parts,idx,part,desc){const k=key(part);if(idx&&idx.has(k))return idx.get(k);let p=parts.find(x=>x.key===k||key(x.part)===k);if(p)return p;
  p={part:String(part).toUpperCase(),desc:desc||'365-series lens',bay:BENCH,unit:'',shelf:'',spot:'',upc:'',auto:true};prepPart(p);parts.push(p);if(idx)p.alts.forEach(a=>idx.set(a,p));return p}
function benchDesc(after){let d=after.replace(/\b(BAY|UNIT|SHELF)\s*\d+\b/gi,' ').replace(/\s+\d{1,4}\s+\$?\d[\d,]*\.\d\d.*$/,'').replace(/\s*\$?\d[\d,]*\.\d\d.*$/,'').replace(/\s+/g,' ').trim();return d||'365-series lens'}
function o0(s){return s.replace(/O/g,'0');}
function search(parts,q){const ws=spoken(words(q).filter(w=>!STOP.has(w)));if(!ws.length)return[];
  const joined=key(ws.join(''));const res=[];
  for(const p of parts){let sc=0;
    for(const a of p.alts){if(a===joined||o0(a)===o0(joined)){sc=Math.max(sc,100);}else if(joined.length>=2&&(a.startsWith(joined)))sc=Math.max(sc,70);else if(joined.length>=3&&a.includes(joined))sc=Math.max(sc,50);}
    // word match on description
    let hit=0;for(const w of ws){const W=key(w);if(!W)continue;if(p.toks.has(w)||p.alts.has(W)||[...p.alts].some(a=>a.startsWith(W)&&W.length>=2&&/\d/.test(W)))hit++;else if(w.length>=4&&p.text.includes(w.replace(/s$/,'')))hit+=0.8;}
    // digits glued with mm: "30" matches "30mm"
    const ws2=ws.filter(w=>w!=='mm');let h2=0;for(const w of ws2){if(p.toks.has(w)||p.text.includes(w.length>=3?w.replace(/s$/,''):'\u0000')||p.text.includes(w+'mm')||p.key.startsWith(key(w))&&/\d/.test(w))h2++;}
    const r1=hit/ws.length,r2=ws2.length?h2/ws2.length:0,r=Math.max(r1,r2);
    if(r>0)sc=Math.max(sc,40*r+(r>=1?20:0));
    if(sc>=30)res.push({p,sc});}
  res.sort((a,b)=>b.sc-a.sc||a.p.part.localeCompare(b.p.part));return res.map(r=>r.p);}
// ---- invoice extraction ----
function extract(parts,idx,text){const found=new Map(),unmatched=[];
  const lines=text.split(/\n/).map(l=>l.trim()).filter(Boolean);
  const LOCRE=/\b(?:TOP\s*)?CAB\.?\s*\d+\s*\/?\s*(?:DR\.?\s*\d+)?|\bDR\.?\s*\d+|\b\d{1,2}\s*\.\s*\d{1,2}\s*\.\s*\d{1,2}\b|\bTOP\b/gi;
  const money=t=>parseFloat(String(t).replace(/[$,\s]/g,''));
  function qtyOf(rest){// rest = text after part number, location column removed
    const T=rest.replace(/\$\s+/g,'$').split(/\s+/).filter(Boolean);
    const isP=t=>/^\$?\d[\d,]*\.\d{1,2}$/.test(t)||/^\$\d[\d,]*$/.test(t);
    const pi=[];T.forEach((t,i)=>{if(isP(t))pi.push(i)});
    if(pi.length){const ri=pi.length>=2?pi[pi.length-2]:pi[0],rate=money(T[ri]),amt=pi.length>=2?money(T[pi[pi.length-1]]):NaN;
      const q=/^\d{1,4}$/.test(T[ri-1]||'')?+T[ri-1]:NaN;
      if(q&&rate&&amt&&Math.abs(q*rate-amt)<0.06)return{qty:q,ok:true};
      if(rate&&amt){const g=amt/rate;if(Math.abs(g-Math.round(g))<0.01&&Math.round(g)>0)return{qty:Math.round(g),ok:true};}
      if(q)return{qty:q,ok:false};}
    const m=rest.match(/\b(?:QTY|QUANTITY)\D{0,3}(\d{1,4})/i);if(m)return{qty:+m[1],ok:false};
    return{qty:1,ok:false};}
  for(const line of lines){if(/@|\+\s?\d|\(\d{3}\)|\b\d{3}[-. ]\d{3}[-. ]\d{4}\b|PHONE|\b(?:TEL|FAX)\b\s*[:.#]|EMAIL/i.test(line))continue;const U=line.toUpperCase().replace(/[|]/g,' ').replace(LOCRE,' ');
    const toks=U.split(/[^A-Z0-9.-]+/).filter(Boolean);let hit=null,hitEnd=-1,fzHit=false;
    for(let i=0;i<toks.length&&!hit;i++){for(let n=Math.min(3,toks.length-i);n>=1;n--){if(n>1&&toks.slice(i+1,i+n).some(t=>!/[A-Z]/.test(t)))continue;const raw=key(toks.slice(i,i+n).join(''));
      const cands=[raw,o0(raw),raw.replace(/0(?=[A-Z]*$)/,'O'),raw.replace(/(\d)O/g,'$10'),raw.replace(/^S(?=\d)/,'5').replace(/^(\d+)0(?=[A-Z])/,'$1O'),raw.replace(/^S(?=\d)/,'5')];
      let m=null;for(const c of cands){if(idx.has(c)){m=idx.get(c);break;}}
      if(!m){for(const p of parts){if([...p.alts].some(a=>o0(a)===o0(raw))){m=p;break;}}}
      if(!m&&raw.length>=4){const CF={G:'9',9:'G',Y:'V',V:'Y',S:'5',5:'S',O:'0',0:'O',I:'1',L:'1',1:'I',B:'8',8:'B',Z:'2',Q:'0',D:'0'};const hits=new Set();
        for(let k=0;k<raw.length;k++){const r2=CF[raw[k]];if(r2!==undefined){const c2=raw.slice(0,k)+r2+raw.slice(k+1);if(idx.has(c2))hits.add(idx.get(c2))}}
        if(hits.size==1){m=[...hits][0];fzHit=true}}
      if(m&&raw.length>=3){hit=m;hitEnd=i+n;break;}}}
    if(!hit){const i365=toks.findIndex(t=>/^365[A-Z0-9-]{2,}$/.test(t));if(i365>=0){const t=toks[i365],k0=line.toUpperCase().indexOf(t);
      hit=ensure(parts,idx,t.replace(/-/g,''),k0>=0?benchDesc(line.slice(k0+t.length)):'');hitEnd=i365+1;}}
    if(hit){// text after the part number
      let rest=U;const lastTok=toks[hitEnd-1];const k=U.indexOf(lastTok);rest=k>=0?U.slice(k+lastTok.length):U;
      const q=qtyOf(rest.replace(/[^A-Z0-9.$,\s]/g,' '));let qty=q.qty;if(!(qty>0&&qty<10000)){qty=1;q.ok=false;}
      const f=found.get(hit.part);if(f){f.qty+=qty;f.ok=f.ok&&q.ok;}else found.set(hit.part,{p:hit,qty,ok:q.ok&&!fzHit,src:line});}
    else if(/\d+\.\d\d/.test(U)&&/\d{2,}/.test(U)&&/[A-Z0-9]{3,}/.test(U)&&!/(TOTAL|TAX|PHONE|DATE|INVOICE|ZIP|SUBTOTAL|QTY|PAGE)/.test(U))unmatched.push(line);}
  return{items:[...found.values()],unmatched};}
function num(s){const m=String(s).match(/\d+/);return m?+m[0]:0;}
function unitRank(u){return /wall/i.test(u)?2000:/cabinet/i.test(u)?1000+num(u):num(u);}
function shelfRank(s){return (/top/i.test(s)?500:/drawer/i.test(s)?100:0)+num(s);}
function spotRank(s){return s==='far right'?999:(num(s)||0);}
function bayRank(p){return isBench(p)?9999:(String(p.bay||'').trim()?num(p.bay):8999)}
function sortWalk(items){return items.sort((a,b)=>bayRank(a.p)-bayRank(b.p)||unitRank(a.p.unit)-unitRank(b.p.unit)||shelfRank(a.p.shelf)-shelfRank(b.p.shelf)||spotRank(a.p.spot)-spotRank(b.p.spot)||a.p.part.localeCompare(b.p.part));}
// pdf.js text items -> lines (group by y, sort by x)
function pdfLines(items){const its=items.filter(i=>i.str&&i.str.trim()).map(i=>({s:i.str,x:i.transform[4],y:i.transform[5],h:Math.abs(i.transform[3])||10}));
  its.sort((a,b)=>b.y-a.y||a.x-b.x);const rows=[];for(const it of its){const r=rows.find(r=>Math.abs(r.y-it.y)<=Math.max(2,it.h*0.4));if(r)r.it.push(it);else rows.push({y:it.y,it:[it]});}
  rows.sort((a,b)=>b.y-a.y);return rows.map(r=>r.it.sort((a,b)=>a.x-b.x).map(i=>i.s.trim()).join('  ')).join('\n');}
// UPC/EAN normalisation: returns 12-digit UPC-A when possible (EAN-13/GTIN-14 with leading 0s, UPC-E expanded)
function upcE2A(e){if(!/^[01]\d{7}$/.test(e))return null;const n=e[0],d=e.slice(1,7),c=e[7];let m;
  if('012'.includes(d[5]))m=d[0]+d[1]+d[5]+'0000'+d[2]+d[3]+d[4];else if(d[5]=='3')m=d[0]+d[1]+d[2]+'00000'+d[3]+d[4];
  else if(d[5]=='4')m=d[0]+d[1]+d[2]+d[3]+'00000'+d[4];else m=d.slice(0,5)+'0000'+d[5];return n+m+c}
function upcKey(code){let d=String(code).replace(/\D/g,'');if(d.length==8){const a=upcE2A(d);if(a)d=a}while(d.length>12&&d[0]=='0')d=d.slice(1);return d}
function byUpc(parts,code){const k=upcKey(code);if(k.length<8)return null;return parts.find(p=>p.upc&&upcKey(p.upc)===k)||null}
root.Picker={ensure,isBench,BENCH,upcKey,byUpc,pdfLines,build,search,extract,sortWalk,key};
})(typeof window!=='undefined'?window:globalThis);
