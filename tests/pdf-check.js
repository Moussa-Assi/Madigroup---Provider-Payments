/* Regression check for the invoice PDF reader. Run before every push that touches index.html:
   npm i pdfjs-dist@3.11.174 && node tests/pdf-check.js "<folder with invoice PDFs>"
   Every PDF must give: no., date, subtotal, VAT, total, lines; lines sum = subtotal;
   subtotal + VAT = total; qty x unit price = line total. Prints OK/BAD per file, exits 1 on any BAD. */
const fs=require('fs'),path=require('path');const pdfjsLib=require('pdfjs-dist/legacy/build/pdf.js');
const html=fs.readFileSync(path.join(__dirname,'..','index.html'),'utf8');
const src=html.slice(html.indexOf('const pmoney'),html.indexOf('function companyOf'));
const {parseInvText}=new Function(src+';return{parseInvText}')();
async function lines(f){const pdf=await pdfjsLib.getDocument({data:new Uint8Array(fs.readFileSync(f)),verbosity:0}).promise;const out=[];
 for(let p=1;p<=Math.min(pdf.numPages,5);p++){const pg=await pdf.getPage(p);const tc=await pg.getTextContent();const rows=[];
  for(const it of tc.items){if(!it.str||!it.str.trim())continue;const x=it.transform[4],y=it.transform[5];let r=rows.find(r=>Math.abs(r.y-y)<3);if(!r){r={y,it:[]};rows.push(r)}r.it.push({x,w:it.width||0,s:it.str})}
  rows.sort((a,b)=>b.y-a.y);for(const r of rows){r.it.sort((a,b)=>a.x-b.x);let s='',end=null;for(const t of r.it){if(end!=null)s+=(t.x-end>8?'   ':(t.x-end>1?' ':''));s+=t.s;end=t.x+t.w}out.push(s.replace(/\s+$/,''))}}return out}
(async()=>{const dir=process.argv[2];const walk=d=>fs.readdirSync(d,{withFileTypes:true}).flatMap(e=>e.isDirectory()?walk(path.join(d,e.name)):/\.pdf$/i.test(e.name)?[path.join(d,e.name)]:[]);
 let bad=0;for(const f of walk(dir)){const R=parseInvText(await lines(f));const sl=R.lines.reduce((a,x)=>a+x.t,0),bl=R.lines.filter(x=>Math.abs(x.q*x.pu-x.t)>0.01).length;
  const ok=R.no&&R.date&&R.sub!=null&&R.ivaAmt!=null&&R.total!=null&&R.lines.length&&Math.abs(sl-R.sub)<0.01&&Math.abs(R.sub+R.ivaAmt-R.total)<0.01&&!bl;if(!ok)bad++;
  console.log(`${ok?'OK ':'BAD'} ${path.basename(f)} | no ${R.no} | ${R.date} | sub ${R.sub} | IVA ${R.ivaPct}% ${R.ivaAmt} | total ${R.total} | ${R.lines.length} lines`)}
 process.exit(bad?1:0)})();
