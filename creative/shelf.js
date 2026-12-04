'use strict';
const $ = id => document.getElementById(id);
const KEY = 'creative-taste-shelf-v1';
const REASONS = ['仕組みが面白い','人物に惹かれる','感情が動く','暮らし・世界が見える','言葉・演出が好き','意外な発見'];
const RULES = [/仕組|原理|ルール|技術|制度|物理|科学|医学/, /人物|キャラ|仲間|師|弟子|敵|関係|主人公/, /感情|悲|喜|痛|失|守|恋|家族|幸福/, /暮らし|生活|世界|街|文化|歴史|仕事|国|食|教養/, /言葉|口上|表現|演出|視点|歌詞|比喩|語|絵/, /意外|発見|転換|逆|例外|見立|変化|雑学/];
let entries = [], selected, seen = new Set(), recommendations = [];
let reactions = {};
try { const saved = JSON.parse(localStorage.getItem(KEY) || '{}'); if (saved && typeof saved === 'object' && !Array.isArray(saved)) reactions = saved; } catch {}
function el(tag, text) { const n = document.createElement(tag); if (text !== undefined) n.textContent = text; return n; }
function reaction(id) { const r = reactions[id]; return r && typeof r === 'object' ? r : {}; }
function tagsFor(item) { const text = [item.field,item.title,...item.parts.map(p=>p[1])].join(' '); return REASONS.filter((_,i)=>RULES[i].test(text)); }
function profile() {
  const fields = {}, tags = {}; let count = 0;
  for (const e of entries) {
    const r = reaction(e.id), chosen = Array.isArray(r.reasons) ? r.reasons.filter(t=>REASONS.includes(t)) : [];
    if (r.less || (!r.saved && !chosen.length)) continue;
    count++; fields[e.field] = (fields[e.field] || 0) + 1;
    for (const t of chosen) tags[t] = (tags[t] || 0) + 2;
    if (r.saved) for (const t of e.tags) tags[t] = (tags[t] || 0) + .4;
  }
  return {fields,tags,count};
}
function score(e,p) { const r = reaction(e.id); return (p.fields[e.field] || 0) * 2 + e.tags.reduce((n,t)=>n+(p.tags[t]||0),0) - (r.less ? 100 : 0); }
function choose(items) { return items[Math.floor(Math.random()*items.length)]; }
function makeRecommendations() {
  const p = profile();
  let pool = entries.filter(e=>!reaction(e.id).less && !seen.has(e.id));
  if (pool.length < 3) { seen = new Set(); pool = entries.filter(e=>!reaction(e.id).less); }
  if (!pool.length) { recommendations=[]; return; }
  const picks = [];
  if (p.count) {
    for (let i=0;i<2 && pool.length;i++) {
      const ranked = pool.slice().sort((a,b)=>score(b,p)-score(a,p));
      const e = choose(ranked.slice(0,Math.min(5,ranked.length)));
      const t = e.tags.filter(t=>p.tags[t]).sort((a,b)=>p.tags[b]-p.tags[a])[0];
      picks.push({entry:e,why:p.fields[e.field] ? '反応した分野「'+e.field+'」から' : t ? '「'+t+'」の反応と、本文から推定した特徴が近い' : '別の切り口を試す候補'});
      pool = pool.filter(x=>x.id!==e.id);
    }
    if(pool.length) {
      const unseen = pool.filter(e=>!p.fields[e.field]);
      const e = choose(unseen.length?unseen:pool);
      picks.push({entry:e,why:unseen.length?'まだ反応していない分野への寄り道':'好きな分野を、別の題材から眺める'});
    }
  } else {
    while(picks.length<3 && pool.length) {
      const fresh = pool.filter(e=>!picks.some(x=>x.entry.field===e.field));
      const e=choose(fresh.length?fresh:pool); picks.push({entry:e,why:'まずは幅広い分野との出会いから'});pool=pool.filter(x=>x.id!==e.id);
    }
  }
  recommendations=picks;for(const x of picks)seen.add(x.entry.id);
}
function card(e, why) {
  const a=el('article');a.className='shelf-card';
  a.append(el('p',e.kind+' ／ '+e.field),el('h3',e.title),el('p',e.parts[0]?.[1]||''));
  a.firstChild.className='shelf-meta';
  if(why){const p=el('p',why);p.className='why';a.append(p);}
  const b=el('button','開いて発想する');b.onclick=()=>openEntry(e);a.append(b);return a;
}
function renderRecommendations() {
  const p=profile();const top=Object.entries(p.tags).sort((a,b)=>b[1]-a[1]).slice(0,3).map(x=>x[0]);
  $('taste-summary').textContent=p.count ? p.count+'件の反応から選んでいます。'+(top.length?'惹かれる傾向：'+top.join(' ／ '):'棚に残した分野を参考にしています。') : 'まだ好みの記録はありません。開いた題材で、惹かれた理由を選んでください。';
  $('recommendations').replaceChildren(...recommendations.map(x=>card(x.entry,x.why)));
  if(!recommendations.length)$('recommendations').append(el('p','今はおすすめ候補がありません。棚から開き「今は控えめに」を取り消すと再び並びます。'));
}
function filterEntries() {
  const q=$('search').value.trim().toLocaleLowerCase();
  const result=entries.filter(e=>(!$('kind').value||e.kind===$('kind').value)&&(!$('field').value||e.field===$('field').value)&&(!q||[e.title,e.field,...e.parts.map(x=>x[1])].join(' ').toLocaleLowerCase().includes(q))&&($('mode').value==='all'||($('mode').value==='saved'?reaction(e.id).saved:reaction(e.id).reasons?.length)));
  $('shelf-count').textContent=result.length+' / '+entries.length+'件';
  $('items').replaceChildren(...result.map(e=>card(e)));
  if(!result.length)$('items').append(el('p','条件に合うものがありません。表示条件を変えてみてください。'));
}
function renderReaction() {
  const r=reaction(selected.id), reasons=Array.isArray(r.reasons)?r.reasons:[];
  $('reasons').replaceChildren(...REASONS.map(t=>{const b=el('button',t);b.setAttribute('aria-pressed',String(reasons.includes(t)));b.onclick=()=>changeReaction('reason',t);return b;}));
  $('favorite').setAttribute('aria-pressed',String(!!r.saved));$('favorite').textContent=r.saved?'気になるに保存済み':'気になる';
  $('less').setAttribute('aria-pressed',String(!!r.less));$('less').textContent=r.less?'控えめを取り消す':'今は控えめに';
}
function changeReaction(key,value) {
  const old=reaction(selected.id);const r={...old};
  if(key==='reason'){const a=Array.isArray(r.reasons)?r.reasons:[];r.reasons=a.includes(value)?a.filter(t=>t!==value):[...a,value];}else r[key]=!r[key];
  reactions[selected.id]=r;
  try { localStorage.setItem(KEY,JSON.stringify(reactions));$('reaction-status').textContent='反応を保存しました。「別の出会いを並べる」で選び直せます。'; }
  catch { $('reaction-status').textContent='この端末に保存できませんでした。今開いている間だけ反映します。'; }
  renderReaction();renderRecommendations();filterEntries();
}
function openEntry(e) {
  selected=e;
  $('quest-feedback').textContent='';
  const mix=$('mix-card');
  mix.hidden=!e.id.startsWith('idea:');
  if(!mix.hidden) mix.href='./lab.html?card='+encodeURIComponent(e.id.slice(5))+'#cross';
  $('reading').hidden=false;$('reading-kind').textContent=e.kind;$('reading-title').textContent=e.title;$('reading-field').textContent=e.field;
  $('reading-body').replaceChildren(...e.parts.flatMap(([h,t])=>[el('h3',h),el('p',t)]));
  $('reading-sources').replaceChildren(el('h3','出典・関連資料'));
  for(const s of e.sources){if(!s || !/^https:\/\//i.test(s.url))continue;const a=el('a',s.title);a.href=s.url;a.target='_blank';a.rel='noopener noreferrer';$('reading-sources').append(a);}
  const a=el('a','元の部屋で続きを見る');a.href=e.href;$('origin').replaceChildren(...(e.id.startsWith('idea:')?[]:[a]));$('reaction-status').textContent='';renderReaction();$('reading').scrollIntoView({behavior:'smooth',block:'start'});
}
function normalize(feed,study) {
  const sources=ids=>(ids||[]).map(id=>study.sources[id]).filter(Boolean);
  const work=id=>study.works.find(w=>w.id===id);
  const ideas=(feed?.ideas||[]).map(i=>({id:'idea:'+i.id,title:i.title,kind:'発想カード',field:i.field,href:'./lab.html',sources:i.sources?.length?i.sources:[{title:i.source,url:i.url}],parts:[['題材の事実・読み',i.observation],['借りる仕組み',i.principle],['キャラ案',i.character],['ストーリー案',i.plot],['世界観案',i.world],...(i.timeline?.length?[['実例の歩み',i.timeline.join('\n')]]:[]),['掘り下げる問い',i.question]]}));
  if(!study)return ideas;
  const works=study.works.map(w=>({id:'work:'+w.id,title:w.title,kind:'作品比較',field:w.genre||'作品分析',href:'./study.html#works-room',sources:sources(w.sources),parts:[['対象と発行部数',w.scope+'\n'+w.circulation],['暮らしと世界',w.world],['物語への入口',w.entry],['この部屋の分析',w.engine],['自作で試す',w.borrow],['問い',w.question]]}));
  const patterns=study.patterns.map(p=>({id:'pattern:'+p.id,title:p.title,kind:'共通点',field:'創作の教養・比較',href:'./study.html#works-room',sources:sources([...new Set(p.works.flatMap(id=>work(id)?.sources||[]))]),parts:[['比較した作品',p.works.map(id=>work(id)?.title||id).join(' ／ ')],['分析仮説',p.observation],['自作で確かめる',p.exercise]]}));
  const criticism=study.criticism.map(c=>({id:'criticism:'+c.id,title:c.work+' ／ '+c.title,kind:'批評教材（ネタバレあり）',field:work(c.workId)?.genre||'作品分析',href:'./study.html#criticism-room',sources:sources([...new Set([...c.sources,...(work(c.workId)?.sources||[])])]),parts:[['対象・批評の出どころ',c.scope+'\n'+c.voice],['原作の発行部数確認',work(c.workId)?.circulation||'元の部屋で確認'],['資料で論じられたこと',c.claim],['この部屋の検討',c.other],['自作への応用',c.application],['短い練習',c.exercise]]}));
  const lessons=study.lessons.map(l=>({id:'lesson:'+l.id,title:l.title,kind:'創作教材',field:l.category,href:'./study.html#lesson-room',sources:sources(l.sources),parts:[['要点',l.summary],['試す観点',l.points.join('\n')],['元の書き方',l.before],['変えて試す',l.after],['短い練習',l.exercise]]}));
  return [...ideas,...works,...patterns,...criticism,...lessons];
}
async function load() {
  $('reload').hidden=true;
  const paths=['./lab-feed.json','./study-data.json'];
  const result=await Promise.allSettled(paths.map(async p=>{const r=await fetch(p,{cache:'no-cache'});if(!r.ok)throw Error('load');return r.json();}));
  const feed=result[0].status==='fulfilled'?result[0].value:null, study=result[1].status==='fulfilled'?result[1].value:null;
  try {
    entries=normalize(feed,study).map(e=>({...e,tags:tagsFor(e)}));if(!entries.length)throw Error('empty');
    for(const [id,values] of [['kind',entries.map(e=>e.kind)],['field',entries.map(e=>e.field)]])$(id).replaceChildren(new Option('すべて',''),...[...new Set(values)].map(v=>new Option(v,v)));
    $('load-status').textContent=entries.length+'件の発想素材 ／ カード '+(feed?.updated||'未読込')+'・勉強部屋 '+(study?.updated||'未読込')+' 更新';
    if(!feed||!study){$('load-status').textContent+='（一部を読み込めませんでした。再読み込みできます）';$('reload').hidden=false;}
    $('reshuffle').disabled=false;makeRecommendations();renderRecommendations();filterEntries();
    const params=new URLSearchParams(location.search);
    if(params.get('view')==='saved') {
      $('mode').value='saved';filterEntries();$('library').scrollIntoView();
    }
    const requested=entries.find(e=>e.id===params.get('card'));
    if(requested) openEntry(requested);
  } catch { $('load-status').textContent='発想素材を読み込めませんでした。接続を確認して読み込み直せます。';$('reload').hidden=false; }
}
$('reshuffle').onclick=()=>{makeRecommendations();renderRecommendations();};
for(const id of ['kind','field','mode'])$(id).onchange=filterEntries;$('search').oninput=filterEntries;$('reload').onclick=load;
$('start-quest').onclick=()=>{
  if(!selected)return;
  const source={title:selected.title, detail:selected.parts.map(([heading,text])=>heading+'\n'+text).join('\n\n')};
  try {
    sessionStorage.setItem('creative-quest-card-draft',JSON.stringify(source));
    location.href='./quest.html?from=shelf';
  } catch {
    $('quest-feedback').textContent='題材を渡せませんでした。ブラウザの保存設定を確認してください。';
  }
};
$('favorite').onclick=()=>changeReaction('saved');$('less').onclick=()=>changeReaction('less');
$('copy').onclick=async()=>{let direction='';try{direction=JSON.parse(localStorage.getItem('creative-world-direction-v1')||'{}').text||'';}catch{}
  const text=['『カイの彷徨／カイの咆哮』の創作で、次の題材を使って仮案を考えてください。','作品方針：'+direction,selected.title,...selected.parts.map(p=>p.join('\n')),'惹かれた理由：'+(reaction(selected.id).reasons||[]).join(' ／ '),'事実・作品分析・新しい仮案を区別し、既存設定との矛盾を確認してください。①評価・修正・補正 ②追加アイデア ③想定質問と返答。身近な暮らしに結びついた短い場面例を添えてください。',...selected.sources.map(s=>s.title+' '+s.url)].join('\n\n');
  try{await navigator.clipboard.writeText(text);$('reaction-status').textContent='相談文をコピーしました。';}catch{$('reaction-status').textContent='コピーできませんでした。本文を選択してコピーしてください。';}};
window.addEventListener('storage',e=>{if(e.key===KEY||e.key===null){try{const s=JSON.parse(localStorage.getItem(KEY)||'{}');reactions=s&&typeof s==='object'&&!Array.isArray(s)?s:{};}catch{reactions={};}if(entries.length){renderRecommendations();filterEntries();if(selected)renderReaction();}}});
load();
