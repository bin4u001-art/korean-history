# 한국사 연구소 웹사이트

인터넷 공간에만 있는 가상 연구소, 한국사 연구소의 공식 웹사이트입니다.
GitHub Pages로 배포하며, 자료 저장은 Firebase(프로젝트 `korean-history-6abc2`)를 씁니다.

## 페이지
- `index.html` 둘러보기: 조직도를 옮긴 가상 건물 평면도 (첫 화면)
- `about.html` 연구소 소개: 개요, 조직도, 구성원 등급, 로드맵, 정관 초안
- `translation.html` 한문 번역실 (예문 4편, 실시간 번역은 서버 연결 후)
- `tools.html` 연구 도구 목록
- `museum.html` 유물 전시관(중정 전시관): `data/artifacts.json`의 시대별 대표 유물 21점을 카드·지도·연표로 보여 줌. 사진은 `img/artifacts/`에 자유 이용 자료만 줄여 넣고 출처를 페이지에 표시. 항목에 `model3d`(Sketchfab 모델 uid, 저작자, 라이선스)가 있으면 상세 창에서 3D 뷰어를 띄움(국가유산청 KHS_Asset CC BY, 클리블랜드 미술관 CC0)
- `library.html` 도서관·사료관: `data/sources.json`(역사 사이트 20곳의 소개·대표 자료 요약과 링크)을 목록으로 보여 줌

## Firebase
- `js/firebase-config.js` 에 콘솔에서 받은 firebaseConfig를 넣습니다.
- `firestore.rules` 는 공개 읽기, 웹사이트에서 쓰기 금지 규칙입니다. Firebase 콘솔 > Firestore > 규칙 탭에 붙여 넣고 게시합니다.
- 유물 전시관은 Firestore `artifacts` 컬렉션도 읽습니다. 문서 id가 `data/artifacts.json`의 id와 같으면 내용을 덮어쓰고, 새 id면 유물을 더합니다(필드 형식 동일, `hidden: true`면 숨김, `featured: true`면 이달의 유물).
- 첫 화면 "새 소식"은 Firestore `notices` 컬렉션(title, body, date, published)을 읽습니다.
- Claude API 키는 절대 이 저장소나 브라우저 코드에 넣지 않습니다. 실시간 번역은 서버(Cloud Functions 등)를 거쳐 연결합니다.
