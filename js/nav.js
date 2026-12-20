// 모든 페이지에 같은 상단 메뉴와 바닥글을 넣습니다.
(function(){
  var pages=[['index.html','둘러보기'],['about.html','연구소 소개'],['translation.html','한문 번역실'],['library.html','도서관·사료관'],['tools.html','연구 도구']];
  var here=location.pathname.split('/').pop()||'index.html';
  var nav=document.createElement('nav');nav.className='sitenav';nav.setAttribute('aria-label','사이트 메뉴');
  nav.innerHTML='<div class="in"><a class="logo" href="index.html"><i>史</i>한국사 연구소</a>'+
    pages.map(function(p){return '<a class="m" href="'+p[0]+'"'+(p[0]===here?' aria-current="page"':'')+'>'+p[1]+'</a>'}).join('')+'</div>';
  document.body.insertBefore(nav,document.body.firstChild);
  var f=document.createElement('footer');f.className='sitefoot';
  f.innerHTML='<div class="in"><span>한국사 연구소 · 인터넷 공간에만 있는 가상 연구소 (설립 준비 중)</span><span><a href="about.html#charter">정관 초안</a> · <a href="about.html#org">조직도</a></span></div>';
  document.body.appendChild(f);
})();
