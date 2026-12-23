// 도서관·사료관: 왼쪽 탐색기형 폴더와 오른쪽 자료 목록.
// 폴더는 data/sources.json, data/neighbors.json의 분야·시대·주제에서 저절로 만들어지므로 자료를 더해도 여기는 고칠 필요가 없습니다.
(function(){
var $=function(i){return document.getElementById(i)};
function el(tag,cls,text){var n=document.createElement(tag);if(cls)n.className=cls;if(text!=null)n.textContent=text;return n}
function safe(u){return /^https?:\/\//.test(u)?u:'#'}
function link(u,text){var a=el('a',null,text);a.href=safe(u);a.target='_blank';a.rel='noopener';return a}
function get(u){return fetch(u,{cache:'no-cache'}).then(function(r){if(!r.ok)throw new Error(u);return r.json()})}

var NG='이웃 나라 사료',VIEWS=['강단','재야','공통'],VNAME={'강단':'강단사학','재야':'재야사학','공통':'공통 자료'},ALL_ERA='전 시대',ERAS=['고대','고려','조선','근현대'],OPEN_KEY='khi-library-open';
var D,N={books:[],records:[],regions:[]};
var sets=[];      // 오른쪽에 카드로 보일 묶음(사이트 또는 이웃 나라 책)
var entries=[];   // 자료 한 건씩. set은 자기 묶음
var root=[],byId={},cur,focusId='all',opened=loadOpen();

function loadOpen(){try{var a=JSON.parse(localStorage.getItem(OPEN_KEY));if(Array.isArray(a))return new Set(a)}catch(e){}return new Set(['g','e'])}
function saveOpen(){try{localStorage.setItem(OPEN_KEY,JSON.stringify(Array.from(opened)))}catch(e){}}

/* 자료 정리 */
function collect(){
 D.sites.forEach(function(s){
  var set={site:s,group:s.group,hay:(s.name+s.org+s.about).toLowerCase()};sets.push(set);
  s.items.forEach(function(i){entries.push({set:set,item:i,era:i.era,topic:i.topic,view:i.view||'공통',hay:(i.title+i.summary+i.topic.join(' ')).toLowerCase()})})});
 N.books.forEach(function(b){
  var land=N.regions.filter(function(x){return x.id===b.region})[0].name;
  var set={book:b,land:land,group:NG,hay:(NG+land+b.title+b.hanja+b.author).toLowerCase()};sets.push(set);
  N.records.forEach(function(r){if(r.book===b.id)entries.push({set:set,item:r,era:r.era,topic:r.topic,view:'공통',
   hay:[r.title,r.section,r.orig,r.ko,r.desc,r.people.join(' '),r.topic.join(' ')].join(' ').toLowerCase()})})});
}
// '전 시대' 자료는 어느 시대를 골라도 함께 보입니다.
function inEra(x,e){return x.era.indexOf(e)>=0||x.era.indexOf(ALL_ERA)>=0}
function values(list,key){var c={};list.forEach(function(x){x[key].forEach(function(v){c[v]=(c[v]||0)+1})});return c}
function eraList(list){var c=values(list,'era');
 return ERAS.filter(function(x){return c[x]}).concat(Object.keys(c).filter(function(x){return ERAS.indexOf(x)<0&&x!==ALL_ERA}),c[ALL_ERA]?[ALL_ERA]:[])}
function topicList(list){var c=values(list,'topic');return Object.keys(c).sort(function(a,b){return c[b]-c[a]||a.localeCompare(b,'ko')})}
function groupList(list){return Array.from(new Set(list.map(function(x){return x.set.group})))}

/* 폴더 만들기 */
function node(parent,id,name,has){
 var n={id:id,name:name,has:has,parent:parent,kids:[]};
 n.count=has?entries.filter(has).length:0;
 (parent?parent.kids:root).push(n);byId[id]=n;return n}
function build(){
 node(null,'all','전체 자료',function(){return true});
 var g=node(null,'g','분야별'),v=node(null,'v','관점별'),e=node(null,'e','시대별'),t=node(null,'t','주제별');
 VIEWS.forEach(function(k){node(v,'v/'+k,VNAME[k],function(x){return x.view===k})});
 groupList(entries).forEach(function(k){
  var f=node(g,'g/'+k,k,function(x){return x.set.group===k});
  sets.forEach(function(s){
   if(s.group!==k)return;
   var p=f;
   if(s.book){var rid=f.id+'/'+s.book.region;p=byId[rid]||node(f,rid,s.land,function(x){return !!x.set.book&&x.set.book.region===s.book.region})}
   if(!entries.some(function(x){return x.set===s}))return;
   node(p,p.id+'/'+(s.book||s.site).id,s.book?s.book.title:s.site.name,function(x){return x.set===s})})});
 eraList(entries).forEach(function(k){node(e,'e/'+k,k,function(x){return inEra(x,k)})});
 topicList(entries).forEach(function(k){node(t,'t/'+k,k,function(x){return x.topic.indexOf(k)>=0})});
}

/* 폴더 그리기: 화면 낭독기와 화살표 키로도 쓸 수 있는 tree */
var NS='http://www.w3.org/2000/svg';
function svg(cls,d){var s=document.createElementNS(NS,'svg'),p=document.createElementNS(NS,'path');s.setAttribute('viewBox','0 0 20 20');s.setAttribute('class',cls);s.setAttribute('aria-hidden','true');p.setAttribute('d',d);s.appendChild(p);return s}
var SHUT='M2 4.5h5.6l1.8 2H18v10H2z',WIDE='M2 4.5h5.6l1.8 2H16V9H5L2.6 15.5H2zM5.8 10H19l-2.6 6.5H3.4z';
function drawTree(){
 var tree=$('tree');tree.textContent='';
 (function put(list,box,depth){
  list.forEach(function(n){
   var li=el('li'),row=el('div','row'),open=n.kids.length>0&&opened.has(n.id);
   li.setAttribute('role','treeitem');li.setAttribute('aria-level',depth+1);li.dataset.id=n.id;
   li.setAttribute('aria-label',n.name+(n.has?' '+n.count+'건':''));
   if(n.has)li.setAttribute('aria-selected',n===cur);
   if(n.kids.length)li.setAttribute('aria-expanded',open);
   li.tabIndex=n.id===focusId?0:-1;
   row.style.setProperty('--d',depth);
   var tw=el('span','tw');if(n.kids.length)tw.appendChild(svg('ar','M7 4l7 6-7 6z'));row.appendChild(tw);
   row.appendChild(svg('fo',open||n===cur?WIDE:SHUT));
   row.appendChild(el('span','nm',n.name));
   if(n.has)row.appendChild(el('span','ct',n.count));
   li.appendChild(row);
   if(open){var ul=el('ul');ul.setAttribute('role','group');put(n.kids,ul,depth+1);li.appendChild(ul)}
   box.appendChild(li)})
 })(root,tree,0);
}
function focusNode(id){focusId=id;drawTree();var li=$('tree').querySelector('[tabindex="0"]');if(li)li.focus({preventScroll:true}),li.firstChild.scrollIntoView({block:'nearest'})}
// 고른 폴더가 왼쪽 칸 밖에 있으면 그 칸만 굴려서 보이게 합니다(본문은 그대로).
function showInSide(){
 var side=$('side'),li=$('tree').querySelector('[aria-selected=true]');if(!li)return;
 var a=side.getBoundingClientRect(),r=li.firstChild.getBoundingClientRect();
 if(r.top<a.top||r.bottom>a.bottom)side.scrollTop+=r.top-a.top-a.height/3}
function toggle(n,on){if(!n.kids.length)return;if(on)opened.add(n.id);else opened.delete(n.id);saveOpen()}
function visible(){var out=[];(function go(l){l.forEach(function(n){out.push(n);if(opened.has(n.id))go(n.kids)})})(root);return out}

$('tree').addEventListener('click',function(ev){
 var li=ev.target.closest('li');if(!li)return;
 var n=byId[li.dataset.id],isOpen=opened.has(n.id);
 // 화살표를 누르거나 이미 고른 폴더를 다시 누르면 펼치고 접기만 합니다.
 if(ev.target.closest('.tw')&&n.kids.length||!n.has||n===cur){toggle(n,!isOpen);focusNode(n.id);if(n===cur&&!n.kids.length)closePanel();return}
 toggle(n,true);focusNode(n.id);choose(n);
});
$('tree').addEventListener('keydown',function(ev){
 if(ev.altKey||ev.ctrlKey||ev.metaKey)return;
 var n=byId[focusId],v=visible(),i=v.indexOf(n),to=null;
 switch(ev.key){
  case 'ArrowDown':to=v[i+1];break;
  case 'ArrowUp':to=v[i-1];break;
  case 'Home':to=v[0];break;
  case 'End':to=v[v.length-1];break;
  case 'ArrowRight':if(n.kids.length){if(opened.has(n.id))to=n.kids[0];else{toggle(n,true);to=n}}break;
  case 'ArrowLeft':if(n.kids.length&&opened.has(n.id)){toggle(n,false);to=n}else to=n.parent;break;
  case 'Enter':case ' ':if(n.has&&n!==cur){toggle(n,true);choose(n)}else toggle(n,!opened.has(n.id));to=n;break;
  default:return}
 ev.preventDefault();if(to)focusNode(to.id);
});

/* 폴더 고르기: 주소에 남겨 뒤로 가기와 링크 공유가 됩니다 */
function choose(n){location.hash=encodeURIComponent(n.id)}
function fromHash(){var id='';try{id=decodeURIComponent(location.hash.slice(1))}catch(e){}var n=byId[id];return n&&n.has?n:byId.all}
function apply(){
 var n=fromHash();if(n===cur)return;
 var first=!cur;cur=n;
 for(var p=n.parent;p;p=p.parent)opened.add(p.id);
 saveOpen();
 if($('tree').contains(document.activeElement))focusNode(n.id);else{focusId=n.id;drawTree();showInSide()}
 fillFilters();draw();
 if(!first){closePanel();var m=$('lib');if(m.getBoundingClientRect().top<0)m.scrollIntoView()}
}
function closePanel(){$('side').classList.remove('on');$('fold').setAttribute('aria-expanded','false')}
$('fold').addEventListener('click',function(){var on=$('side').classList.toggle('on');this.setAttribute('aria-expanded',on)});

/* 고른 폴더 안에서 더 좁히기 */
function fillFilters(){
 var list=entries.filter(cur.has);
 [['g',groupList(list),'모든 분야'],['e',eraList(list),'모든 시대'],['t',topicList(list),'모든 주제']].forEach(function(p){
  var s=$(p[0]);s.textContent='';
  [''].concat(p[1]).forEach(function(k){var o=el('option',null,k||p[2]);o.value=k;s.appendChild(o)});
  s.disabled=p[1].length<2});
}
function path(){
 var c=$('crumb'),chain=[];for(var p=cur;p;p=p.parent)chain.unshift(p);
 if(cur.id!=='all')chain.unshift(byId.all);
 c.textContent='';
 chain.forEach(function(n,i){
  if(i)c.appendChild(el('span','sep','›'));
  if(n===cur||!n.has){var s=el('span',n===cur?'here':null,n.name);if(n===cur)s.setAttribute('aria-current','true');c.appendChild(s)}
  else{var b=el('button',null,n.name);b.type='button';b.addEventListener('click',function(){choose(n)});c.appendChild(b)}});
 $('foldname').textContent=cur.name;
}
function chips(li,list){list.forEach(function(x){li.appendChild(el('span','chip',x))})}
function viewChip(li,v){var c=el('span','chip v v'+VIEWS.indexOf(v),VNAME[v]);c.title=(D.views_legend||{})[v]||'';li.appendChild(c)}
function siteCard(s,list){
 var c=el('section','site'),h=el('h3');h.appendChild(link(s.url,s.name));c.appendChild(h);
 var m=el('div','meta',s.group+' · '+s.org+' · '),ok=s.checked==='direct';
 var ch=el('span','chip'+(ok?'':' u'),ok?'주소 확인됨':'주소 확인 필요');ch.title=D.checked_legend[s.checked];m.appendChild(ch);c.appendChild(m);
 c.appendChild(el('p','ab',s.about));
 var ul=el('ul');list.forEach(function(x){var i=x.item,li=el('li');li.appendChild(link(i.url,i.title));li.appendChild(el('p',null,i.summary));viewChip(li,x.view);chips(li,i.era.concat(i.topic));li.appendChild(el('span','cite','출처: '+s.org+(s.org===s.name?'':' '+s.name)+(ok?'':' · 주소 확인 필요')));ul.appendChild(li)});
 c.appendChild(ul);return c}
function bookCard(b,land,list){
 var c=el('section','site'),h=el('h3'),a=el('a',null,b.title);a.href='foreign.html#'+b.region;h.appendChild(a);c.appendChild(h);
 c.appendChild(el('div','meta',NG+' · '+land+' · '+b.author+' · '+b.compiled));c.appendChild(el('p','ab',b.about));
 var ul=el('ul');list.forEach(function(x){var r=x.item,li=el('li'),a=el('a',null,r.title);a.href='foreign.html#'+r.id;li.appendChild(a);li.appendChild(el('p',null,r.desc));chips(li,[land].concat(r.era,r.people,r.topic));li.appendChild(el('span','cite','출처: '+b.title+(b.title.indexOf(r.section)<0?' '+r.section:'')+' · 위키문헌'));ul.appendChild(li)});
 c.appendChild(ul);return c}
function draw(){
 if(!cur)return;
 var q=$('q').value.trim().toLowerCase(),g=$('g').value,e=$('e').value,t=$('t').value,out=$('out'),ns=0,ni=0,nr=0;
 path();out.textContent='';
 var hit=entries.filter(function(x){
  return cur.has(x)&&(!g||x.set.group===g)&&(!e||inEra(x,e))&&(!t||x.topic.indexOf(t)>=0)&&(!q||x.set.hay.indexOf(q)>=0||x.hay.indexOf(q)>=0)});
 sets.forEach(function(s){
  var list=hit.filter(function(x){return x.set===s});if(!list.length)return;
  if(s.book)nr+=list.length;else{ns++;ni+=list.length}
  out.appendChild(s.book?bookCard(s.book,s.land,list):siteCard(s.site,list))});
 var parts=[];if(ns)parts.push('사이트 '+ns+'곳 · 자료 '+ni+'건');if(nr)parts.push(NG+' '+nr+'건');
 $('cnt').textContent=parts.join(' · ')||'이 폴더에는 찾는 자료가 없습니다.';
 if(!parts.length&&cur.id!=='all'){var b=el('button','wide','전체 자료에서 찾기');b.type='button';b.addEventListener('click',function(){choose(byId.all)});out.appendChild(b)}
}

['q','g','e','t'].forEach(function(i){$(i).addEventListener('input',draw)});
// 이웃 나라 사료를 못 받아도 도서관 목록은 보이게 합니다.
Promise.all([get('data/sources.json'),get('data/neighbors.json').catch(function(){return N})]).then(function(a){
 D=a[0];N=a[1];collect();build();
 var c={};entries.forEach(function(x){if(!x.set.book)c[x.view]=(c[x.view]||0)+1});
 $('pol').textContent=D.policy+' 관점 비율: 강단 '+(c['강단']||0)+'건 · 재야 '+(c['재야']||0)+'건 (목표 50:50), 공통 자료 '+(c['공통']||0)+'건. 수집일 '+D.collected_at+'.';
 apply();window.addEventListener('hashchange',apply);
}).catch(function(){$('cnt').textContent='자료 목록을 불러오지 못했습니다.'});
})();
