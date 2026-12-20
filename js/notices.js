// 첫 화면 "새 소식": Firestore의 notices 컬렉션에서 최근 공지를 읽어 보여 줍니다.
// 문서 형식: { title: "제목", body: "내용", date: 타임스탬프, published: true }
import { firebaseConfig } from './firebase-config.js';
const box = document.getElementById('news');
if (box && firebaseConfig) {
  try {
    const V = '13.5.1';
    const { initializeApp } = await import(`https://www.gstatic.com/firebasejs/${V}/firebase-app.js`);
    const { getFirestore, collection, query, orderBy, limit, getDocs } = await import(`https://www.gstatic.com/firebasejs/${V}/firebase-firestore.js`);
    const db = getFirestore(initializeApp(firebaseConfig));
    const snap = await getDocs(query(collection(db, 'notices'), orderBy('date', 'desc'), limit(10)));
    const items = snap.docs.map(d => d.data()).filter(n => n.published !== false).slice(0, 5);
    if (items.length) {
      const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
      const day = t => t?.toDate ? t.toDate().toLocaleDateString('ko-KR') : '';
      box.querySelector('ul').innerHTML = items.map(n => `<li><time>${day(n.date)}</time><b>${esc(n.title)}</b>${n.body ? `<span>${esc(n.body)}</span>` : ''}</li>`).join('');
      box.hidden = false;
    }
  } catch (e) { console.warn('새 소식을 불러오지 못했습니다', e); }
}
