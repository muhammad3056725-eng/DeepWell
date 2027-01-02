import { firebaseConfig } from "./firebase-config.js";
const V = "https://www.gstatic.com/firebasejs/10.12.2/";
export const ready = !!(firebaseConfig.apiKey && firebaseConfig.projectId);
let loading;
export function fb() {
  return loading ||= (async () => {
    const [app, auth, db] = await Promise.all(["app","auth","firestore"].map(n => import(V + `firebase-${n}.js`)));
    const a = app.initializeApp(firebaseConfig);
    return { auth: auth.getAuth(a), db: db.getFirestore(a), A: auth, D: db };
  })();
}
