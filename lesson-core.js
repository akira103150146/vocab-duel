/* 課程檔共用：讀取、固定順序的打散、朗讀。teach.html／guide.html／sheet.html 都用這份 */
const $=id=>document.getElementById(id);
const el=(t,c,x)=>{const e=document.createElement(t);if(c)e.className=c;if(x!==undefined)e.textContent=x;return e};
const esc=s=>String(s).replace(/[&<>"]/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c]));
const param=k=>new URLSearchParams(location.search).get(k);
const getJSON=async f=>{const r=await fetch(f+"?v="+Date.now());if(!r.ok)throw Error(f+" "+r.status);return r.json()};
const STEP_KEYS=["warm","words","say","exam","duel"];
function hash(s){let h=2166136261;for(const c of String(s)){h^=c.charCodeAt(0);h=Math.imul(h,16777619)}return h>>>0}
function rng(seed){let a=hash(seed);return()=>{a=a+0x6D2B79F5|0;let t=Math.imul(a^a>>>15,1|a);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296}}
function mix(a,seed){const r=seed===undefined?Math.random:rng(seed);a=a.slice();for(let i=a.length-1;i>0;i--){const j=r()*(i+1)|0;[a[i],a[j]]=[a[j],a[i]]}return a}
/* 講義與帶法頁用同一組選項順序：同一字母不連三題 */
function letterOrders(items,seed){
  for(let t=0;t<500;t++){
    const o=items.map((q,i)=>mix([q.ans,...q.wrong],seed+"|"+t+"|"+i)),k=o.map((x,i)=>x.indexOf(items[i].ans));
    if(!k.some((x,i)=>i>1&&x===k[i-1]&&x===k[i-2])&&(items.length<4||new Set(k).size>2))return o.map((opts,i)=>({opts,key:"ABCD"[k[i]]}));
  }
  return items.map(q=>({opts:[q.ans,...q.wrong],key:"A"}));
}
/* 瀏覽器朗讀：發音不準，先關掉（🔊 按鈕也藏起來）。要恢復改成 true */
const SPEECH=false;
if(!SPEECH)document.documentElement.classList.add("nospeech");
function say(text){if(!SPEECH)return;try{speechSynthesis.cancel();const u=new SpeechSynthesisUtterance(text.replace(/___/g,"blank"));u.lang="en-US";u.rate=.85;speechSynthesis.speak(u)}catch(e){}}
const store={get(k,d){try{const v=JSON.parse(localStorage.getItem(k));return v===null?d:v}catch(e){return d}},set(k,v){try{localStorage.setItem(k,JSON.stringify(v))}catch(e){}},del(k){try{localStorage.removeItem(k)}catch(e){}}};
const niceDate=d=>new Date(d+"T12:00").toLocaleDateString("en-US",{weekday:"short",month:"short",day:"numeric"});
const today=()=>{const d=new Date();return d.getFullYear()+"-"+String(d.getMonth()+1).padStart(2,"0")+"-"+String(d.getDate()).padStart(2,"0")};
