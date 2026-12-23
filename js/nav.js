// 모든 페이지에 같은 상단 메뉴와 바닥글을 넣습니다.
(function(){
  var pages=[['index.html','둘러보기'],['about.html','연구소 소개'],['translation.html','한문 번역실'],['museum.html','유물 전시관'],['library.html','도서관·사료관'],['debate.html','역사 토론'],['tools.html','연구 도구']];
  var here=location.pathname.split('/').pop()||'index.html';
  var nav=document.createElement('nav');nav.className='sitenav';nav.setAttribute('aria-label','사이트 메뉴');
  nav.innerHTML='<div class="in"><a class="logo" href="index.html"><i><svg viewBox="0 0 100 100" width="28" height="28" aria-hidden="true"><rect x="17" y="22" width="66" height="56" fill="none" stroke="#ebe6dc" stroke-width="2.5"></rect><rect x="7" y="15" width="13" height="70" rx="6.5" fill="#ebe6dc"></rect><rect x="80" y="15" width="13" height="70" rx="6.5" fill="#ebe6dc"></rect><path d="M33 32V68M43 32V62M53 32V66" stroke="#ebe6dc" stroke-width="3.5" stroke-linecap="round"></path><rect x="61" y="31" width="12" height="12" fill="#c8432b"></rect></svg></i>한국사 연구소</a>'+
    pages.map(function(p){return '<a class="m" href="'+p[0]+'"'+(p[0]===here?' aria-current="page"':'')+'>'+p[1]+'</a>'}).join('')+'</div>';
  document.body.insertBefore(nav,document.body.firstChild);
  var f=document.createElement('footer');f.className='sitefoot';
  f.innerHTML='<div class="in"><span>한국사 연구소 · 인터넷 공간에만 있는 가상 연구소 (설립 준비 중)</span><span><a href="about.html#charter">정관 초안</a> · <a href="about.html#org">조직도</a></span></div>';
  document.body.appendChild(f);
  if(!document.querySelector('link[rel=icon]')){var l=document.createElement('link');l.rel='icon';l.type='image/svg+xml';l.href='img/favicon.svg';document.head.appendChild(l);}
})();
