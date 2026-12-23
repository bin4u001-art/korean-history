# 한국사 연구소 웹사이트

인터넷 공간에만 있는 가상 연구소, 한국사 연구소의 공식 웹사이트입니다.
GitHub Pages로 배포하며, 자료 저장은 Firebase(프로젝트 `korean-history-6abc2`)를 씁니다.

## 페이지
- `index.html` 둘러보기: 조직도를 옮긴 가상 건물 3D 모형과 평면도 (첫 화면). 건물 모형은 `js/building3d.js`가 코드로 짓고, 조경은 `js/garden3d.js`, 방 고르기·"건물 크게 보기" 감상 창은 `js/plan3d.js`가 맡음. 1단위는 약 0.264m. 가운데 탑은 황룡사 9층 목탑을 모티브로 했고 지붕 곡선·층별 비율·상륜부는 추정
- `walk.html` 선비와 걷기: 선비 캐릭터로 정문·로비·회랑·조선관 통로를 지나 9층 탑 1층과 고대관까지 걷는 전체 화면 3D. 조작과 시점은 `js/walk.js`, 내부 공간·벽 충돌·현판은 `js/interior3d.js`, 캐릭터는 `js/seonbi3d.js`, 바닥을 눌러 걷는 길 찾기는 `js/route3d.js`. 탑 1층 벽을 따라 `data/artifacts.json`의 유물을 시대별로(벽마다 여섯 점까지) 전시하고, 다가가거나 누르면 설명과 3D가 열림. 고대관은 나라별 다섯 칸(고조선·부여, 고구려·발해, 백제, 가야, 신라)이고 글 판·사료·유적 사진의 내용은 `data/ancient.json`에 있음(유적 모형은 `js/interior3d.js`의 `SITE`에 있는 간략 모형). 마우스는 끌어서 둘러보고, 휠로 당기거나 밀며, 끝까지 당기면 선비 눈으로 보면서 휠로 앞으로 걸음. 걷기 화면은 Firestore `artifacts`를 읽지 않음. 방 이름이나 배치를 바꾸면 `index.html`의 `R`·`GEO`와 `js/walk.js`의 `ROOMS`를 함께 고침. `walk.html#lobby`(또는 `cloister`, `tower`, `ancient`)로 시작 위치를 정함
- `about.html` 연구소 소개: 개요, 조직도, 구성원 등급, 로드맵, 정관 초안
- `translation.html` 한문 번역실 (예문 4편, 실시간 번역은 서버 연결 후)
- `skyrecords.html` 천문 기록 검증기: 삼국사기·고려사 천문지·조선왕조실록의 일식·월식·행성 접근 기록을 계산과 맞춰 봄. 화면은 `js/skyrecords.js`, 일식 계산은 `js/eclipse-core.js`(화면 의존 없음). `data/sky-records.json`은 기록과 미리 셈한 판정(`v`: ok 맞음, faint 날짜만 맞음, near·loose·swap 조금 어긋남, none 맞는 것 없음, open 날짜를 정할 수 없음), `data/eclipse-elements.json`은 일식마다의 베셀 요소(JPL DE406), `data/east-asia.json`은 지도 해안선(Natural Earth). `sky-records.json`의 `e`와 `c`는 `eclipse-elements.json`의 줄 번호이므로 두 파일은 함께 바꿔야 함. `skyrecords.html#ss1`처럼 기록 하나를 바로 열 수 있음. 《환단고기》 기록은 진위 논란이 있어 `skyrecords.html#disputed` 절에 따로 적고 `sky-records.json`과 건수에는 넣지 않음
- `tools.html` 연구 도구 목록
- `chronology.html` 연대 환산기: 왕력·간지·연호·음력 날짜(1000~1910년)를 서기로 바꾸고 같은 해의 임금과 연호를 비교. 계산은 `js/chronology-core.js`(화면과 무관한 ES 모듈), 화면은 `js/chronology.js`, 자료는 `data/chronology.json`. 자료의 연도는 천문학식(기원전 57년 = -56)이고 배열의 순서는 `js/chronology-core.js` 첫머리에 적혀 있음. 고친 뒤에는 `node --test tests/chronology.test.mjs`로 확인. `chronology.html#q=세종 25년`처럼 물음을 주소로 넘길 수 있음
- `museum.html` 유물 전시관(중정 전시관): `data/artifacts.json`의 시대별 대표 유물 21점을 카드·지도·연표로 보여 줌. 사진은 `img/artifacts/`에 자유 이용 자료만 줄여 넣고 출처를 페이지에 표시. 항목에 `model3d`(Sketchfab 모델 uid, 저작자, 라이선스)가 있으면 상세 창에서 3D 뷰어를 띄움(국가유산청 KHS_Asset CC BY, 클리블랜드 미술관 CC0)
- 유물 상세 창은 `js/artifact-view.js`(내용)와 `css/artifact.css`(모양)를 유물 전시관과 걷기 화면이 함께 씀
- `library.html` 도서관·사료관: `data/sources.json`(역사 사이트 20곳의 소개·대표 자료 요약과 링크)을 목록으로 보여 줌. `data/neighbors.json`의 이웃 나라 사료도 함께 검색됨. 왼쪽 폴더(분야별·시대별·주제별)와 목록은 `js/library.js`가 자료에서 저절로 만듦.
- `maps.html` 역사지도 사료실: 시대별 지도(`data/history-maps.json`)와 옛 지도 보관함(`data/old-maps.json`, 사진은 `img/maps/`). 화면은 `js/maps.js`, 바탕 지형은 `data/korea-base.json`(Natural Earth 10m. 이 자료에 없는 대동강·금강 등은 개략 좌표로 더함). 시기마다 `areas`(세력 범위, 손으로 그린 개략), `names`(경계를 긋지 않고 이름만), `points`(도읍 cap·고을 town·싸움터 war·유적 site·성 fort·항구 port), `routes`(길), `debate`(견해가 갈리는 점)가 있고 좌표는 [경도, 위도]. 견해가 갈리는 시기에는 `views`에 강단·재야 두 견해를 같은 틀(`side`, `name`, `who` 주장한 이, `claim`, `grounds` 근거, `critique` 상대 쪽의 비판, `refs` 출처, `areas`·`names`·`points`·`routes`)로 넣고 근거와 출처의 수를 두 쪽이 같게 맞춤. 이때 시기의 `areas`는 비우고 `points`·`names`에는 두 지도에 함께 나올 것만 둠. `refs`의 `how`는 읽음(글을 읽고 확인) 또는 초록(초록만 확인). 옛 지도 사진은 `id.jpg`와 목록용 `id-s.jpg` 두 장씩 넣음. `maps.html#p5`(시기)나 `maps.html#old-daedong`(옛 지도)처럼 바로 열 수 있음
- `debate.html` 역사 토론: 견해가 갈리는 주제로 연 가상 토론의 기록. 화면은 `js/debate.js`, 내용은 `data/debates.json`. 새 토론은 `debates` 배열에 하나 더하면 됨(가장 최근 날짜가 먼저 열림, `label`은 "제1회"처럼 적음). 예정된 토론은 `planned`(첫 화면 배너에도 나옴, `js/debate-banner.js`), 그 밖의 후보는 `upcoming`. `debate.html#d0`으로 바로 열 수 있음. 지킬 원칙: 결론을 내지 않고 뜻이 모인 점(`agreed`)·갈리는 점(`split`)·과제(`next`)로 끝맺음, 강단(`gang`)과 재야(`jaeya`)의 발언 수와 자료(`sources`의 `view`) 수를 같게 함, 양쪽의 모든 발언에 출처(`src`)를 붙임, 직접 맞춰 보지 못한 원문은 `note`에 밝힘, 토론자는 실존 인물로 오해받지 않을 가상 인물로 함. 고친 뒤 `node --test tests/debates.test.mjs`로 확인
- `foreign.html` 대외관계사 연구실(이웃 나라 사료): `data/neighbors.json`의 사료를 중국·일본·북방 세 칸으로 보여 줌. `books`(책)와 `records`(책별로 모아 적는 구절: 원문 `orig`, 번역 `ko`, 관련 나라 `people`, 시대 `era`, 주제 `topic`, 권별 원문 주소 `src`는 선택)로 나뉘고, 번역 검수가 끝난 구절은 `review`를 `reviewed`로 바꿈. 저작권이 끝난 옛 원문만 싣고 현대 번역문은 옮기지 않음

## 출처 표시
- 사진·지도·자료마다 오른쪽 아래에 작은 글씨로 출처를 적습니다. 모양은 `css/nav.css`의 `.cite`, 글은 `js/cite.js`. 옛 지도를 크게 볼 때만 확대 단추와 겹치지 않게 왼쪽 아래에 둡니다.
- 사진은 `img`의 `by`(저작자·소장처), `lic`(이용 조건), `page`(원본 주소)를, 옛 원문은 `from`(글자를 맞춰 본 위키문헌 주소)을, 해설은 `src`(유물·고대관)나 `ref`(옛 지도)를 읽습니다. 비어 있으면 '확인 필요'가 저절로 나오므로, 모르는 출처를 추측해서 채우지 않습니다.
- 시대별 지도의 세력 범위는 옛 지도를 옮긴 것이 아니라 연구소가 그린 개략이라고 지도 아래에 적습니다.

## Firebase
- `js/firebase-config.js` 에 콘솔에서 받은 firebaseConfig를 넣습니다.
- `firestore.rules` 는 공개 읽기, 웹사이트에서 쓰기 금지 규칙입니다. Firebase 콘솔 > Firestore > 규칙 탭에 붙여 넣고 게시합니다.
- 유물 전시관은 Firestore `artifacts` 컬렉션도 읽습니다. 문서 id가 `data/artifacts.json`의 id와 같으면 내용을 덮어쓰고, 새 id면 유물을 더합니다(필드 형식 동일, `hidden: true`면 숨김, `featured: true`면 이달의 유물).
- 첫 화면 "새 소식"은 Firestore `notices` 컬렉션(title, body, date, published)을 읽습니다.
- Claude API 키는 절대 이 저장소나 브라우저 코드에 넣지 않습니다. 실시간 번역은 서버(Cloud Functions 등)를 거쳐 연결합니다.

## 앱 설치(PWA)
- `manifest.webmanifest` 앱 이름·아이콘·색·바로가기, `sw.js` 오프라인 저장(서비스 워커), `js/pwa.js` 등록과 "앱 설치" 버튼, `offline.html` 저장되지 않은 페이지 안내. 아이콘은 `img/icons/`에 있습니다.
- 사이트 파일은 인터넷에서 먼저 받으므로 고친 내용이 바로 보입니다. 끊겼을 때만 저장본을 씁니다.
- 새 페이지를 만들면 `<head>`의 manifest·apple-touch-icon·theme-color 줄과 `js/pwa.js`를 다른 페이지처럼 넣고, `sw.js`의 `CORE` 목록에 더한 뒤 `VERSION`을 올립니다.
- 유물 사진은 한 번 받으면 저장본을 계속 씁니다. 같은 파일 이름으로 사진을 바꿀 때도 `VERSION`을 올립니다.
