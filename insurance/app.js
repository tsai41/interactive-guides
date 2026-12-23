'use strict';
const $ = id => document.getElementById(id);
const M = InsuranceMath;
const fmt = n => Math.round(n).toLocaleString('zh-TW')+' 元';
const pct = n => n===null?'—':(100*n).toFixed(2)+'%';
const mul = n => n===null?'—':n.toFixed(2)+' 倍';
const table = (id,heads,rows) => {
  const el=$(id); el.replaceChildren();
  const head=el.createTHead().insertRow(); heads.forEach(h=>{const th=document.createElement('th');th.scope='col';th.textContent=h;head.append(th);});
  const body=el.createTBody(); rows.forEach(row=>{const tr=body.insertRow();row.forEach(v=>{tr.insertCell().textContent=v;});});
};
const colors=['#0b685e','#a96322','#526d9c'];
const types=['mild','severe','special'];
const names=['初期／輕度','一般重度','特定重度'];
let chartData=null;
function setup(clamp=true) {
  const p=products[$('product').value], terms=Object.keys(p.rates), old=$('term').value||'20';
  $('term').replaceChildren(...terms.map(t=>new Option(t+' 年',t)));
  $('term').value=terms.includes(old)?old:terms[0];
  limits(clamp);
}
function limits(clamp=false) {
  const p=products[$('product').value], maxAge=17+p.rates[$('term').value].length;
  $('age').max=maxAge;$('cover').max=p.maxCover;
  if(clamp){$('age').value=Math.max(18,Math.min(maxAge,Number($('age').value)||25));$('cover').value=Math.max(50,Math.min(p.maxCover,Number($('cover').value)||100));}
  $('rateSource').textContent=p.source;
  $('rateTableSource').textContent=p.name+'｜年繳每萬元保額費率（元）｜'+p.source;
  const terms=Object.keys(p.rates), n=Math.max(...terms.map(t=>p.rates[t].length));
  table('rateTable',['保險年齡',...terms.map(t=>t+' 年繳')],Array.from({length:n},(_,i)=>[i+18,...terms.map(t=>p.rates[t][i]??'—')]));
}
function args() {
  const p=products[$('product').value], age=$('age').valueAsNumber, term=Number($('term').value),cover=$('cover').valueAsNumber;
  const premium=M.annualPremium(p,age,term,cover), horizon=p.endAge-age;
  $('year').max=horizon;
  const type=$('type').value; $('year').disabled=['none','waiting'].includes(type);
  const year=type==='none'?horizon:type==='waiting'?1:Number($('year').value);
  const inflation=Number($('inflation').value)/100;
  $('yearLabel').textContent=type==='waiting'?'第60日':type==='none'?p.endAge+' 歲滿期':'第 '+year+' 年（約 '+(age+year)+' 歲前）';
  $('infLabel').textContent=(inflation*100).toFixed(1)+'%';
  $('premium').value=premium.toLocaleString('zh-TW');
  return {p,age,term,cover,premium,horizon,type,year,inflation};
}
function showInvestment(a) {
  $('comparisonBasis').textContent=a?a.p.name+'｜'+a.age+'歲、'+a.term+'年繳、保額'+a.cover+'萬元｜年繳 '+fmt(a.premium)+'；比較至 '+a.p.endAge+'歲':'請先設定有效的商品參數。';
  if(!a||$('alternative').value===''){$('investmentResult').textContent='請輸入替代保費';$('investmentReal').textContent='';return;}
  const alt=$('alternative').valueAsNumber, r=$('investment').valueAsNumber/100;
  if(!Number.isFinite(alt)||alt<0||!Number.isFinite(r)||r<0||r>.1){$('investmentResult').textContent='請輸入有效數值';$('investmentReal').textContent='';return;}
  const value=M.investDifference(a.premium-alt,a.term,a.horizon,r);
  $('investmentResult').textContent=(value<0?'額外成本：':'差額累積：')+fmt(Math.abs(value));
  const baseline=M.scenario(a.p,{...a,type:'none',year:a.horizon});
  $('investmentReal').textContent='按投保時購買力：'+fmt(M.real(value,a.horizon,a.inflation))+'；名目無理賠滿期返還 '+fmt(baseline.returnAmount)+'；名目差額累積與返還之差 '+fmt(value-baseline.returnAmount)+'。';
}
function render(){
  try{
    const a=args(),s=M.scenario(a.p,a),b=M.scenario(a.p,{...a,type:'none',year:a.horizon});
    $('error').textContent='';$('results').hidden=false;
    $('summary').textContent=a.p.name+'｜'+a.p.gender+'｜假設 '+a.age+' 歲｜至 '+a.p.endAge+' 歲';
    const eventPrefix={none:'滿期時',death:'身故時',surrender:'解約時',waiting:'第60日'}[a.type]||'事故時';
    $('metrics').replaceChildren(...[
      [eventPrefix+'已繳保費',fmt(s.first.premiums)],[eventPrefix+'領取',fmt(s.first.benefits)],
      [eventPrefix+'領取／已繳',mul(s.first.multiple)],[eventPrefix+'條件式 IRR',pct(s.first.irr)],
      ['全期實質淨現金流',fmt(s.full.realNet)],['全期實質 IRR',pct(s.full.realIRR)]
    ].map(([k,v])=>{const d=document.createElement('div');d.className='metric';const label=document.createElement('span'),val=document.createElement('strong');label.textContent=k;val.textContent=v;d.append(label,val);return d;}));
    $('deduction').textContent= a.type==='death'?'此情境僅計身故返還 '+fmt(s.returnAmount)+'，不再計滿期金。':a.type==='surrender'?'此情境不計解約金及未到期保費退還。':'無理賠滿期的預估返還為 '+fmt(b.returnAmount)+'；本情境癌症一次金 '+fmt(s.claim)+'，扣抵後預估返還 '+fmt(s.returnAmount)+'。兩者不能重複相加為原本的完整返還。';
    table('resultTable',['指標','截至事故／滿期','整份契約'],[
      ['累計保費',fmt(s.first.premiums),fmt(s.full.premiums)],['累計給付',fmt(s.first.benefits),fmt(s.full.benefits)],
      ['名目淨現金流',fmt(s.first.net),fmt(s.full.net)],['給付／保費',mul(s.first.multiple),mul(s.full.multiple)],['名目總報酬率',pct(s.first.multiple===null?null:s.first.multiple-1),pct(s.full.multiple===null?null:s.full.multiple-1)],
      ['名目 IRR',pct(s.first.irr),pct(s.full.irr)],['實質 IRR',pct(s.first.realIRR),pct(s.full.realIRR)],
      ['實質給付',fmt(s.first.realBenefits),fmt(s.full.realBenefits)],['實質保費',fmt(s.first.realPremiums),fmt(s.full.realPremiums)],['實質淨額',fmt(s.first.realNet),fmt(s.full.realNet)],['實質給付／保費',mul(s.first.realMultiple),mul(s.full.realMultiple)]
    ]);
    $('waiverNote').textContent=(s.waived?'假設符合豁免，未來少繳 '+fmt(s.waivedPremium)+'。':'此情境未計保費豁免。')+(s.refundUncertain?' 豁免後若返還基礎改按實繳，返還參考值為 '+fmt(s.lowerRefund)+'；請以正式書面確認。':'')+(a.type==='waiting'?' 等待期內無癌症給付；其後假設無其他理賠並繼續繳至滿期。':'');
    $('noClaimComparison').textContent='無理賠至 '+a.p.endAge+' 歲：累計保費 '+fmt(b.full.premiums)+'；返還 '+fmt(b.returnAmount)+'（投保日購買力 '+fmt(b.realRefund)+'）；名目 IRR '+pct(b.full.irr)+'，實質 IRR '+pct(b.full.realIRR)+'；實質淨額 '+fmt(b.full.realNet)+'。'+(['death','surrender'].includes(a.type)?' 本情境提前終止，不與存活至滿期直接作收益差比較。':'');
    table('sensitivity',['年通膨率','癌症給付購買力（減少比例）','返還購買力（減少比例）','全期實質淨額','全期實質倍數','全期實質 IRR'],[0,1,2,3,4].map(n=>{const q=M.scenario(a.p,{...a,inflation:n/100});return [n+'%',fmt(q.realClaim)+(q.claim?'（'+pct(1-q.realClaim/q.claim)+'）':''),fmt(q.realRefund)+(q.returnAmount?'（'+pct(1-q.realRefund/q.returnAmount)+'）':''),fmt(q.full.realNet),mul(q.full.realMultiple),pct(q.full.realIRR)];}));
    chartData={a,rows:Array.from({length:a.horizon},(_,i)=>types.map(type=>M.scenario(a.p,{...a,year:i+1,type})))};
    table('curveTable',['年度／約齡','已繳保費',...names.map(x=>x+' 給付'),...names.map(x=>x+' IRR'),...names.map(x=>x+' 給付實質購買力')],chartData.rows.map((row,i)=>[(i+1)+'／'+(a.age+i+1),fmt(row[0].first.premiums),...row.map(q=>fmt(q.claim)),...row.map(q=>pct(q.first.irr)),...row.map(q=>fmt(q.realClaim))]));
    draw();showInvestment(a);
  }catch(e){
    $('error').textContent=e.message;$('results').hidden=true;$('premium').value='';$('summary').textContent='';chartData=null;draw();$('curveTable').replaceChildren();showInvestment(null);
  }
}
function draw(){
  const c=$('chart'),ctx=c.getContext('2d'),w=c.clientWidth,h=c.clientHeight,dpr=devicePixelRatio||1;
  c.width=Math.round(w*dpr);c.height=Math.round(h*dpr);ctx.setTransform(dpr,0,0,dpr,0,0);
  $('legend').replaceChildren();$('chartNote').textContent='';
  if(!chartData||w<100)return;
  const {a,rows}=chartData,mode=$('chartMode').value,start=mode==='irr'?Math.min(4,rows.length-1):0;
  const sub=rows.slice(start), series=names.map((name,j)=>({name,color:colors[j],values:sub.map(row=>mode==='amount'?row[j].claim/10000:mode==='real'?row[j].realClaim/10000:mode==='multiple'?row[j].first.multiple:row[j].first.irr===null?null:row[j].first.irr*100)}));
  if(mode==='amount')series.unshift({name:'累計保費',color:'#687773',values:sub.map(row=>row[0].first.premiums/10000)});
  let vals=series.flatMap(s=>s.values).filter(Number.isFinite),lo=Math.min(0,...vals),hi=Math.max(1,...vals);
  const pad={l:58,r:18,t:16,b:36},cw=w-pad.l-pad.r,ch=h-pad.t-pad.b;
  const x=i=>pad.l+cw*i/Math.max(1,sub.length-1),y=v=>pad.t+ch*(hi-v)/(hi-lo);
  const unit=mode==='amount'||mode==='real'?'萬':mode==='irr'?'%':'倍';
  ctx.font='12px system-ui';ctx.textAlign='right';ctx.textBaseline='middle';
  for(let i=0;i<=4;i++){const v=lo+(hi-lo)*i/4;ctx.strokeStyle='#dce7e2';ctx.beginPath();ctx.moveTo(pad.l,y(v));ctx.lineTo(w-pad.r,y(v));ctx.stroke();ctx.fillStyle='#53676b';ctx.fillText(v.toFixed(Math.abs(hi-lo)<10?1:0)+unit,pad.l-6,y(v));}
  ctx.textAlign='center';for(let i=0;i<=4;i++){const n=Math.round((sub.length-1)*i/4);ctx.fillStyle='#53676b';ctx.fillText((a.age+start+n+1)+'歲',x(n),h-15);}
  series.forEach(s=>{ctx.strokeStyle=s.color;ctx.lineWidth=2.5;ctx.beginPath();let open=false;s.values.forEach((v,i)=>{if(!Number.isFinite(v)){open=false;return;}if(open)ctx.lineTo(x(i),y(v));else{ctx.moveTo(x(i),y(v));open=true;}});ctx.stroke();const label=document.createElement('span');label.style.setProperty('--color',s.color);label.textContent=s.name;$('legend').append(label);});
  $('chartNote').textContent=mode==='irr'?'為避免首年極端年化值壓縮曲線，此圖從第 '+(start+1)+' 年開始；完整年度數值見下表。':'每個年度為獨立首次確診的假設，非同一張保單逐年累積理賠。'+(mode==='multiple'?'分母為當年累計已繳保費。':mode==='real'?'金額折算至投保日的購買力。':'');
}
$('product').addEventListener('change',()=>{setup();render();});
$('term').addEventListener('change',()=>{limits(true);render();});
['age','cover','type','year','inflation','alternative','investment'].forEach(id=>$(id).addEventListener('input',render));
$('chartMode').addEventListener('change',draw);window.addEventListener('resize',draw);
document.querySelectorAll('.choose').forEach(b=>b.addEventListener('click',()=>{$('product').value=b.dataset.product;setup();render();location.hash='calculator';setView('money');$('calculator').scrollIntoView();}));
$('reset').addEventListener('click',()=>{$('product').value='CIB';$('term').value='20';$('age').value=25;$('cover').value=100;$('type').value='special';$('year').value=20;$('inflation').value=2;$('alternative').value='';$('investment').value=3;setup();render();});
document.querySelectorAll('.tablewrap table:not([id])').forEach(t=>{
  const headers=[...t.tHead.rows[0].cells].map(th=>th.textContent);
  [...t.tBodies[0].rows].forEach(row=>[...row.cells].forEach((cell,i)=>{
    if(i>0)cell.dataset.label=cell.colSpan>1?'共同適用':headers[i];
  }));
});
setup();render();
const viewForHash={start:'start',policies:'claim',conditions:'claim',orientation:'money',calculator:'money',curves:'time',market:'market',sources:'evidence',all:'all'};
function syncNavOffset(){document.documentElement.style.setProperty('--nav-offset',(document.querySelector('nav').offsetHeight+15)+'px');}
function setView(view) {
  document.body.dataset.readerView=view;
  $('calculatorTitle').textContent=view==='time'?'不同確診時間，資金差多少？':'保費、理賠與還本試算';
  syncNavOffset();
  document.querySelectorAll('main > section[data-views]').forEach(el=>{el.hidden=view!=='all'&&!el.dataset.views.split(' ').includes(view);});
  document.querySelectorAll('[data-calculator-views]').forEach(el=>{el.hidden=view!=='all'&&!el.dataset.calculatorViews.split(' ').includes(view);});
  document.querySelectorAll('nav [data-view]').forEach(el=>{if(el.dataset.view===view)el.setAttribute('aria-current','page');else el.removeAttribute('aria-current');});
  if(view==='time'||view==='all')draw();
}
function showHash(){setView(viewForHash[location.hash.slice(1)]||'start');}
document.querySelectorAll('a[data-view]').forEach(el=>el.addEventListener('click',()=>setView(el.dataset.view)));
window.addEventListener('hashchange',showHash);
window.addEventListener('resize',syncNavOffset);
document.querySelectorAll('[data-scroll-to]').forEach(b=>b.addEventListener('click',()=>$(b.dataset.scrollTo).scrollIntoView()));
showHash();
