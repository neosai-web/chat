import { db, auth } from "./firebase-config.js";
import {
  signInWithEmailAndPassword,
  signOut,
  onAuthStateChanged
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js";
import {
  collection,
  doc,
  getDocs,
  updateDoc,
  deleteDoc,
  query,
  orderBy
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";

const loginSection = document.getElementById("login-section");
const adminPanel = document.getElementById("admin-panel");
const userEmailSpan = document.getElementById("admin-user-email");
const threadListEl = document.getElementById("admin-thread-list");
const postsSection = document.getElementById("admin-posts-section");
const selectedTitleEl = document.getElementById("admin-selected-thread-title");
const postsListEl = document.getElementById("admin-posts-list");

document.getElementById("login-form").addEventListener("submit", async (e) => {
  e.preventDefault();
  const email = document.getElementById("admin-email").value.trim();
  const password = document.getElementById("admin-password").value;
  try {
    await signInWithEmailAndPassword(auth, email, password);
  } catch (err) {
    alert("ログインに失敗しました: " + err.message);
  }
});

document.getElementById("logout-btn").addEventListener("click", () => signOut(auth));

onAuthStateChanged(auth, (user) => {
  if (user) {
    loginSection.style.display = "none";
    adminPanel.style.display = "block";
    userEmailSpan.textContent = user.email;
    loadAdminThreads();
  } else {
    loginSection.style.display = "block";
    adminPanel.style.display = "none";
    postsSection.style.display = "none";
  }
});

async function loadAdminThreads() {
  const q = query(collection(db, "threads"), orderBy("updated_at", "desc"));
  const snap = await getDocs(q);
  threadListEl.innerHTML = "";

  snap.forEach((docSnap) => {
    const t = docSnap.data();
    const li = document.createElement("li");

    const titleSpan = document.createElement("span");
    titleSpan.textContent = `${t.title} (${t.post_count || 0})`;

    const actions = document.createElement("div");
    actions.className = "admin-actions";

    const viewBtn = document.createElement("button");
    viewBtn.className = "btn-sub";
    viewBtn.textContent = "レス管理";
    viewBtn.onclick = () => loadAdminPosts(docSnap.id, t.title);

    const delBtn = document.createElement("button");
    delBtn.className = "btn-danger";
    delBtn.textContent = "スレ削除";
    delBtn.onclick = async () => {
      if (!confirm(`「${t.title}」を削除しますか？（中のレスも削除します）`)) return;
      try {
        const postsSnap = await getDocs(collection(db, "threads", docSnap.id, "posts"));
        for (const p of postsSnap.docs) {
          await deleteDoc(p.ref);
        }
        await deleteDoc(doc(db, "threads", docSnap.id));
        postsSection.style.display = "none";
        loadAdminThreads();
      } catch (err) {
        alert("削除に失敗しました（管理者UIDの設定を確認してください）: " + err.message);
      }
    };

    actions.appendChild(viewBtn);
    actions.appendChild(delBtn);
    li.appendChild(titleSpan);
    li.appendChild(actions);
    threadListEl.appendChild(li);
  });
}

async function loadAdminPosts(threadId, title) {
  postsSection.style.display = "block";
  selectedTitleEl.textContent = `レス管理: ${title}`;
  postsListEl.innerHTML = "読み込み中...";

  const q = query(collection(db, "threads", threadId, "posts"), orderBy("post_number", "asc"));
  const snap = await getDocs(q);
  postsListEl.innerHTML = "";

  snap.forEach((docSnap) => {
    const p = docSnap.data();
    const div = document.createElement("div");
    div.className = "post";

    const header = document.createElement("div");
    header.className = "post-header";
    header.textContent = `${p.post_number} ${p.name} (ID:${p.daily_id})`;

    const body = document.createElement("div");
    body.className = "post-body";
    body.textContent = p.body;

    const actions = document.createElement("div");
    actions.className = "admin-actions";

    const abornBtn = document.createElement("button");
    abornBtn.className = "btn-sub";
    abornBtn.textContent = "あぼーん";
    abornBtn.onclick = async () => {
      if (!confirm(`レス ${p.post_number} を「あぼーん」に書き換えますか？`)) return;
      try {
        await updateDoc(doc(db, "threads", threadId, "posts", docSnap.id), {
          name: "あぼーん",
          body: "管理人により削除されました。"
        });
        loadAdminPosts(threadId, title);
      } catch (err) {
        alert("更新に失敗しました: " + err.message);
      }
    };

    const delBtn = document.createElement("button");
    delBtn.className = "btn-danger";
    delBtn.textContent = "物理削除";
    delBtn.onclick = async () => {
      if (!confirm(`レス ${p.post_number} を完全に削除しますか？`)) return;
      try {
        await deleteDoc(doc(db, "threads", threadId, "posts", docSnap.id));
        loadAdminPosts(threadId, title);
      } catch (err) {
        alert("削除に失敗しました: " + err.message);
      }
    };

    actions.appendChild(abornBtn);
    actions.appendChild(delBtn);
    div.appendChild(header);
    div.appendChild(body);
    div.appendChild(actions);
    postsListEl.appendChild(div);
  });
}
