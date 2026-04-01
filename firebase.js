// ═══════════════════════════════════════════════
//  FRESHORA — Firebase Config & Shared Utilities
//  Auth: Firebase Authentication
//  DB:   Firestore (real-time)
//  QR:   Generated via qrcode CDN on backend-less path
// ═══════════════════════════════════════════════

const firebaseConfig = {
  apiKey:            "AIzaSyB7t6_t7SObsDMph-WI5donx18VCINUKcE",
  authDomain:        "freshora-1b2e0.firebaseapp.com",
  projectId:         "freshora-1b2e0",
  storageBucket:     "freshora-1b2e0.firebasestorage.app",
  messagingSenderId: "822333888632",
  appId:             "1:822333888632:web:23c1d4639238224bcbf58d",
  measurementId:     "G-N55C6BKN8V"
};

// Initialize
firebase.initializeApp(firebaseConfig);
const auth = firebase.auth();
const db   = firebase.firestore();

// ── Auth helpers ──────────────────────────────────────────
async function signUp(name, email, password) {
  const cred = await auth.createUserWithEmailAndPassword(email, password);
  await cred.user.updateProfile({ displayName: name });
  await db.collection("users").doc(cred.user.uid).set({
    name, email, createdAt: firebase.firestore.FieldValue.serverTimestamp()
  });
  return cred.user;
}

async function signIn(email, password) {
  const cred = await auth.signInWithEmailAndPassword(email, password);
  return cred.user;
}

async function signOut() {
  await auth.signOut();
  window.location.href = "index.html";
}

function requireAuth(callback) {
  auth.onAuthStateChanged(user => {
    if (!user) { window.location.href = "index.html"; return; }
    callback(user);
  });
}

// ── Firestore items CRUD ──────────────────────────────────
function itemsRef(uid) {
  return db.collection("users").doc(uid).collection("items");
}

async function addItem(uid, item) {
  // Generate QR code data URL
  const qrPayload = JSON.stringify({
    name: item.name, quantity: item.quantity,
    category: item.category, expiry: item.expiry,
    entryDate: item.entryDate
  });
  let qrCode = null;
  try {
    qrCode = await QRCode.toDataURL(qrPayload, {
      width: 400, margin: 2,
      color: { dark: "#0a0f0b", light: "#ffffff" },
      errorCorrectionLevel: "M"
    });
  } catch(e) { console.warn("QR gen failed:", e); }

  const doc = await itemsRef(uid).add({
    ...item,
    qrCode,
    createdAt: firebase.firestore.FieldValue.serverTimestamp()
  });
  return { id: doc.id, ...item, qrCode };
}

async function deleteItem(uid, itemId) {
  await itemsRef(uid).doc(itemId).delete();
}

async function updateItem(uid, itemId, data) {
  await itemsRef(uid).doc(itemId).update(data);
}

function listenItems(uid, callback) {
  return itemsRef(uid)
    .orderBy("createdAt", "desc")
    .onSnapshot(snap => {
      const items = snap.docs.map(d => ({ id: d.id, ...d.data() }));
      callback(items);
    });
}

// ── Date utilities ────────────────────────────────────────
function today() {
  const d = new Date(); d.setHours(0,0,0,0); return d;
}

function daysDiff(expiryStr) {
  const e = new Date(expiryStr); e.setHours(0,0,0,0);
  return Math.ceil((e - today()) / 86400000);
}

function itemStatus(expiryStr) {
  const d = daysDiff(expiryStr);
  if (d < 0)  return { label: `${Math.abs(d)}d ago`, cls: "expired",  badge: "badge-red" };
  if (d <= 3) return { label: `${d}d left`,           cls: "expiring", badge: "badge-orange" };
  return       { label: `${d}d left`,                  cls: "fresh",   badge: "badge-green" };
}

function catIcon(cat) {
  return { Dairy:"🥛", Vegetables:"🥦", Fruits:"🍎", Packaged:"📦",
           Meat:"🥩", Beverages:"🧃", Grains:"🌾", Other:"🍽️" }[cat] || "🍽️";
}

// ── Toast ─────────────────────────────────────────────────
function toast(msg, type = "ok") {
  let area = document.getElementById("toastArea");
  if (!area) {
    area = document.createElement("div");
    area.id = "toastArea";
    area.style.cssText = "position:fixed;top:24px;left:50%;transform:translateX(-50%);z-index:9999;display:flex;flex-direction:column;gap:10px;pointer-events:none;width:min(420px,calc(100vw - 40px))";
    document.body.appendChild(area);
  }
  const icons = { ok:"✅", err:"❌", wrn:"⚠️", info:"ℹ️" };
  const el = document.createElement("div");
  el.className = `fr-toast fr-toast-${type}`;
  el.innerHTML = `<span>${icons[type]||"ℹ️"}</span><span>${msg}</span>`;
  area.appendChild(el);
  setTimeout(() => el.classList.add("hide"), 2700);
  setTimeout(() => el.remove(), 3200);
}

// ── Escape HTML ───────────────────────────────────────────
function esc(s) {
  return String(s||"").replace(/[&<>"']/g, c =>
    ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
}
