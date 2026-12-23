# 한국사 연구소 작업 공간

## 프로젝트 개요
"한국사 연구소"는 인터넷 공간에만 있는 가상 연구소의 공식 웹사이트입니다. GitHub Pages로 배포하고, 자료 저장은 Firebase(프로젝트 `korean-history-6abc2`)를 씁니다. `schedule-app`(청어람학원/에듀엔진·몽후 Planner) 저장소와는 완전히 무관한 별도 프로젝트입니다 — 두 저장소를 서로 혼동하지 말 것.

## 페이지 구성 (README.md 요약)
- `index.html` 둘러보기: 조직도를 옮긴 가상 건물 3D 모형과 평면도(첫 화면). 건물은 `js/building3d.js`, 조경은 `js/garden3d.js`, 방 고르기·"건물 크게 보기"는 `js/plan3d.js`가 맡음.
- `walk.html` 선비와 걷기: 선비 캐릭터로 건물 내부를 걷는 전체화면 3D. 조작·시점은 `js/walk.js`, 내부 공간·충돌·현판은 `js/interior3d.js`, 캐릭터는 `js/seonbi3d.js`. 방 이름·배치를 바꾸면 `index.html`의 `R`·`GEO`와 `js/walk.js`의 `ROOMS`를 함께 고칠 것.
- `about.html` 연구소 소개(개요·조직도·구성원 등급·로드맵·정관 초안)
- `translation.html` 한문 번역실, `tools.html` 연구 도구 목록
- `museum.html` 유물 전시관: `data/artifacts.json`의 유물을 보여주고, Firestore `artifacts` 컬렉션으로 추가·덮어쓰기(문서 id가 json의 id와 같으면 덮어씀, `hidden:true`면 숨김, `featured:true`면 이달의 유물).
- `library.html` 도서관·사료관: `data/sources.json`을 보여줌. 왼쪽 폴더(분야별·시대별·주제별)와 목록은 `js/library.js`가 자료에서 저절로 만듦.
- `maps.html` 역사지도 사료실: 시대별 지도(`data/history-maps.json`)와 옛 지도(`data/old-maps.json`, `img/maps/`). 화면은 `js/maps.js`. 세력 범위는 개략이므로 견해가 갈리는 점(`debate`)을 꼭 함께 적을 것. 견해가 갈리는 시기는 `views`에 강단·재야 두 견해를 같은 비중(근거·출처 수 같게)으로 싣고, 출처를 읽어 확인한 것만 넣을 것. 《환단고기》는 근거로 세지 않고 '진위 논란 문헌'으로 따로 밝힐 것.
- `debate.html` 역사 토론: 가상 토론 기록(`data/debates.json`). 결론은 열어 두고, 강단·재야의 발언 수와 자료 수를 같게 하며, 양쪽 발언마다 출처를 붙일 것. 고친 뒤 `node --test tests/debates.test.mjs`.

## Firebase / 데이터 — 중요
- `firestore.rules`: `notices`/`sources`/`glossary`/`artifacts`/`translations` 5개 컬렉션만 공개 읽기를 허용하고, **웹사이트에서는 전혀 쓸 수 없음**(`allow write: if false`) — 자료 입력은 관리자가 Firebase 콘솔에서 직접 함. 새 컬렉션을 쓰게 되면 이 허용 목록(`col in [...]`)에 추가하고 배포해야 읽힌다. 이 "읽기 전용" 설계를 쓰기 허용으로 느슨하게 바꾸는 건 되돌리기 어려운 보안 변경이므로 반드시 먼저 확인받을 것.
- `js/firebase-config.js`에 Firebase 콘솔에서 받은 설정을 둠.
- **Claude API 키 등 비밀값은 이 저장소나 브라우저 코드에 절대 넣지 않는다**(README 명시) — 실시간 번역 등 AI 연결 기능은 반드시 서버(Cloud Functions 등)를 거쳐서만 구현할 것.
- 이 저장소는 **공개(public) 저장소**다 — 커밋에 개인정보·API 키·비밀번호 등 민감한 내용을 남기지 않도록 각별히 주의할 것.

## PWA(앱 설치)
새 페이지를 만들면 `<head>`의 manifest·apple-touch-icon·theme-color 줄과 `js/pwa.js`를 다른 페이지처럼 넣고, `sw.js`의 `CORE` 목록에 추가한 뒤 `VERSION`을 올릴 것 — 안 올리면 설치된 PWA가 캐시된 옛 페이지를 계속 보여준다. 유물 사진처럼 같은 파일명으로 내용만 바꿀 때도 `VERSION`을 올려야 한다.

## 작업 규칙
- **코딩 요청은 테스트까지 마치면 자동으로 merge·push까지 완료할 것.** 매 단계 승인을 구하지 않고 끝까지 진행한다. 단, 되돌리기 어렵거나 위험한 작업(강제 삭제, force push, Firestore 데이터 일괄 변경/마이그레이션, `firestore.rules` 완화처럼 접근 범위를 넓히는 변경 등)은 반드시 먼저 몽후님께 확인받을 것. (schedule-app 저장소의 공통 규칙 6번과 같은 원칙 — 다만 이 저장소는 보통 한 세션만 작업하므로 다른 세션과의 병합 충돌 위험은 낮다.)
- 작업 시작 전 `git fetch origin main`으로 최신 상태부터 확인할 것. main에 `git push --force`는 쓰지 말 것.
- 일정 규모 이상의 변경(새 기능·여러 파일에 걸친 수정·Firestore 규칙 변경 등)은 배포 전에 `code-review` 스킬로 diff를 한 번 더 검토할 것.
