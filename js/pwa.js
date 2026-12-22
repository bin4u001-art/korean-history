// 앱 설치(PWA): 서비스 워커 등록, 상단 "앱 설치" 버튼, 오프라인 안내
(function(){
  var standalone=matchMedia('(display-mode: standalone)').matches||navigator.standalone===true;
  if('serviceWorker' in navigator){
    addEventListener('load',function(){
      navigator.serviceWorker.register('sw.js').then(function(){return navigator.serviceWorker.ready}).then(function(r){
        var c=navigator.connection;
        if(standalone&&!(c&&c.saveData))r.active.postMessage('save-artifacts');
      }).catch(function(e){console.warn('오프라인 기능을 켜지 못했습니다',e)});
    });
  }

  var bar=document.querySelector('.sitenav .in'),foot=document.querySelector('.sitefoot .in'),prompt=null;
  var btn=document.createElement('button');
  btn.type='button';btn.className='install';btn.textContent='앱 설치';btn.hidden=true;
  bar.insertBefore(btn,bar.children[1]);
  addEventListener('beforeinstallprompt',function(e){e.preventDefault();prompt=e;btn.hidden=false});
  addEventListener('appinstalled',function(){prompt=null;btn.hidden=true});
  btn.addEventListener('click',function(){
    if(!prompt)return;
    var p=prompt;prompt=null;btn.hidden=true; // 설치 창은 한 번만 쓸 수 있고, 취소하면 브라우저가 다시 알려 줍니다.
    p.prompt();
  });
  // 아이폰·아이패드는 설치 버튼을 지원하지 않아 방법을 글로 안내합니다.
  var ios=/iPhone|iPad|iPod/.test(navigator.userAgent)||(navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1);
  if(ios&&!standalone){var h=document.createElement('span');h.textContent='앱으로 쓰기: 공유 버튼 → 홈 화면에 추가';foot.appendChild(h)}

  var off=document.createElement('div');off.className='offbar';off.setAttribute('role','status');
  document.body.insertBefore(off,document.querySelector('.sitenav').nextSibling);
  function net(){off.textContent=navigator.onLine?'':'오프라인입니다. 저장해 둔 내용을 보여 드립니다.'}
  addEventListener('online',net);addEventListener('offline',net);net();
})();
