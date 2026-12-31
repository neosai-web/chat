import { db } from "./firebase-config.js";
import {
  collection,
  doc,
  addDoc,
  getDoc,
  getDocs,
  query,
  orderBy,
  serverTimestamp,
  runTransaction
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";

// --- ユーティリティ ---
function getClientToken() {
  const key = "bbs_client_token";
  let token = localStorage.getItem(key);
  if (!token) {
    token = crypto.randomUUID
      ? crypto.randomUUID()
      : Math.random().toString(36).slice(2) + Date.now().toString(36);
    localStorage.setItem(key, token);
  }
  return token;
}

async function generateDailyId(threadId) {
  const today = new Date().toISOString().slice(0, 10); // YYYY-MM-DD
  const raw = `${today}:${threadId}:${getClientToken()}`;
  const data = new TextEncoder().encode(raw);
  const hashBuffer = await crypto.subtle.digest("SHA-256", data);
  const hashArray = Array.from(new Uint8Array(hashBuffer));
  const hex = hashArray.map((b) => b.toString(16).padStart(2, "0")).join("");
  return hex.slice(0, 8);
}

function formatDate(ts) {
  if (!ts) return "----/--/-- --:--:--";
  const d = ts.toDate ? ts.toDate() : new Date(ts);
  return d.toLocaleString("ja-JP", {
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit"
  });
}

// XSS対策しながら >>数字 のみ <a> タグにする
function appendBodyWithAnchors(container, text) {
  const regex = /(>>\d+)/g;
  const parts = text.split(regex);
  parts.forEach((part) => {
    if (/^>>\d+$/.test(part)) {
      const num = part.slice(2);
      const a = document.createElement("a");
      a.href = `#post-${num}`;
      a.textContent = part;
      container.appendChild(a);
    } else {
      container.appendChild(document.createTextNode(part));
    }
  });
}

// --- スレッド一覧ページ (index.html) ---
async function initIndexPage() {
  const listEl = document.getElementById("thread-list");
  if (!listEl) return;

  async function loadThreads() {
    const q = query(collection(db, "threads"), orderBy("updated_at", "desc"));
    const snapshot = await getDocs(q);
    listEl.innerHTML = "";

    if (snapshot.empty) {
      const li = document.createElement("li");
      li.textContent = "まだスレッドはありません。";
      listEl.appendChild(li);
      return;
    }

    snapshot.forEach((docSnap) => {
      const t = docSnap.data();
      const li = document.createElement("li");

      const a = document.createElement("a");
      a.href = `thread.html?id=${encodeURIComponent(docSnap.id)}`;
      a.textContent = `${t.title} (${t.post_count || 0})`;

      const meta = document.createElement("span");
      meta.className = "thread-meta";
      meta.textContent = formatDate(t.updated_at);

      li.appendChild(a);
      li.appendChild(meta);
      listEl.appendChild(li);
    });
  }

  await loadThreads();

  const form = document.getElementById("create-thread-form");
  const btn = document.getElementById("create-thread-btn");

  form.addEventListener("submit", async (e) => {
    e.preventDefault();
    const title = document.getElementById("thread-title").value.trim();
    const name = document.getElementById("thread-name").value.trim() || "名無しさん";
    const body = document.getElementById("thread-body").value.trim();
    if (!title || !body) return;

    btn.disabled = true;
    try {
      const threadRef = await addDoc(collection(db, "threads"), {
        title,
        post_count: 1,
        created_at: serverTimestamp(),
        updated_at: serverTimestamp()
      });

      const dailyId = await generateDailyId(threadRef.id);
      await addDoc(collection(db, "threads", threadRef.id, "posts"), {
        post_number: 1,
        name,
        body,
        daily_id: dailyId,
        created_at: serverTimestamp()
      });

      window.location.href = `thread.html?id=${encodeURIComponent(threadRef.id)}`;
    } catch (err) {
      alert("スレッドの作成に失敗しました: " + err.message);
      btn.disabled = false;
    }
  });
}

// --- スレッド詳細ページ (thread.html) ---
async function initThreadPage() {
  const postsContainer = document.getElementById("posts-container");
  if (!postsContainer) return;

  const params = new URLSearchParams(window.location.search);
  const threadId = params.get("id");
  const heading = document.getElementById("thread-title-heading");

  if (!threadId) {
    heading.textContent = "スレッドが見つかりません。";
    return;
  }

  const threadRef = doc(db, "threads", threadId);

  async function loadThread() {
    const threadSnap = await getDoc(threadRef);
    if (!threadSnap.exists()) {
      heading.textContent = "このスレッドは存在しないか、削除されました。";
      document.getElementById("reply-section").style.display = "none";
      return;
    }

    const thread = threadSnap.data();
    document.title = `${thread.title} | シンプル匿名掲示板`;
    heading.textContent = thread.title;

    // 1000件上限チェック
    if ((thread.post_count || 0) >= 1000) {
      document.getElementById("closed-notice").style.display = "block";
      document.getElementById("reply-section").style.display = "none";
    }

    const postsQuery = query(
      collection(db, "threads", threadId, "posts"),
      orderBy("post_number", "asc")
    );
    const postsSnap = await getDocs(postsQuery);
    postsContainer.innerHTML = "";

    postsSnap.forEach((docSnap) => {
      const p = docSnap.data();
      const postDiv = document.createElement("div");
      postDiv.className = "post";
      postDiv.id = `post-${p.post_number}`;

      const header = document.createElement("div");
      header.className = "post-header";

      const numSpan = document.createElement("span");
      numSpan.textContent = `${p.post_number} `;

      const nameSpan = document.createElement("span");
      nameSpan.className = "post-name";
      nameSpan.textContent = p.name || "名無しさん";

      const metaSpan = document.createElement("span");
      metaSpan.className = "post-meta";
      metaSpan.textContent = `${formatDate(p.created_at)} ID:${p.daily_id || "unknown"}`;

      header.appendChild(numSpan);
      header.appendChild(nameSpan);
      header.appendChild(metaSpan);

      const bodyDiv = document.createElement("div");
      bodyDiv.className = "post-body";
      appendBodyWithAnchors(bodyDiv, p.body || "");

      postDiv.appendChild(header);
      postDiv.appendChild(bodyDiv);
      postsContainer.appendChild(postDiv);
    });
  }

  await loadThread();

  const replyForm = document.getElementById("reply-form");
  const replyBtn = document.getElementById("reply-btn");

  replyForm.addEventListener("submit", async (e) => {
    e.preventDefault();
    const name = document.getElementById("reply-name").value.trim() || "名無しさん";
    const mail = document.getElementById("reply-mail").value.trim().toLowerCase();
    const body = document.getElementById("reply-body").value.trim();
    if (!body) return;

    const isSage = mail === "sage";
    replyBtn.disabled = true;

    try {
      const dailyId = await generateDailyId(threadId);
      const newPostRef = doc(collection(db, "threads", threadId, "posts"));

      await runTransaction(db, async (transaction) => {
        const tDoc = await transaction.get(threadRef);
        if (!tDoc.exists()) throw new Error("スレッドが存在しません。");

        const currentCount = tDoc.data().post_count || 0;
        if (currentCount >= 1000) throw new Error("1000レスに達したため書き込みできません。");

        const nextNumber = currentCount + 1;
        const updateData = { post_count: nextNumber };
        if (!isSage) {
          updateData.updated_at = serverTimestamp(); // age
        }

        transaction.update(threadRef, updateData);
        transaction.set(newPostRef, {
          post_number: nextNumber,
          name,
          body,
          daily_id: dailyId,
          created_at: serverTimestamp()
        });
      });

      document.getElementById("reply-body").value = "";
      await loadThread();

      // 5秒間の連投防止クールダウン
      setTimeout(() => {
        replyBtn.disabled = false;
      }, 5000);
    } catch (err) {
      alert("書き込みに失敗しました: " + err.message);
      replyBtn.disabled = false;
    }
  });
}

initIndexPage();
initThreadPage();
