// 첫 화면 배너에 다음 토론 주제(data/debates.json의 planned)를 적습니다. 못 읽으면 기본 문구가 그대로 남습니다.
(function(){
  var bar=document.getElementById('debbar');
  if(!bar)return;
  fetch('data/debates.json',{cache:'no-cache'}).then(function(r){if(!r.ok)throw new Error(r.status);return r.json()}).then(function(d){
    if(!d.planned)return;
    bar.querySelector('small').textContent='매주 여는 역사 토론 · '+d.planned.label;
    bar.querySelector('b').textContent=d.planned.title;
  }).catch(function(e){console.warn('토론 배너를 채우지 못했습니다',e)});
})();
