window.addEventListener("load", () => {

  // ===== Firebase（あなたのプロジェクト）=====
  const firebaseConfig = {
    apiKey: "AIzaSyA7iTx_v9Dr-fTV2ahqf7Vje7fG-atMyJY",
    authDomain: "rine-39f35.firebaseapp.com",
    databaseURL: "https://rine-39f35-default-rtdb.asia-southeast1.firebasedatabase.app",
    projectId: "rine-39f35",
    storageBucket: "rine-39f35.firebasestorage.app",
    messagingSenderId: "306272716985",
    appId: "1:306272716985:web:fd1bb503b16c3a23873368",
    measurementId: "G-GPDSC5FT0V"
  };

  if (!firebase.apps.length) firebase.initializeApp(firebaseConfig);
  const db = firebase.database();

  // ===== 設定 =====
  const ADMIN_PASS = "code120101pens";
  const EMOJIS = ["😀","😎","🫠","🧐","🥰","🐶","🐱","🐸","🐧","🦊","🐻","🍎","🍊","🍀","🎮","💫","⭐","❤️","🎨","🧠"];

  let nickname = "";
  let icon = "🙂";
  let isAdmin = false;

  let roomsListener = null;
  let chatListener = null;
  let currentChatRef = null;
  let connectedListener = null;

  const $ = s => document.querySelector(s);
  const adminSwitch = $("#adminSwitch");
  const adminLabel  = $("#adminLabel");

  updateAdminLabel();
  renderSetup();

  adminSwitch.checked = false;
  adminSwitch.addEventListener("change", () => {
    if (adminSwitch.checked && !isAdmin) openAdminModal();
    else if (!adminSwitch.checked && isAdmin) {
      if (confirm("管理者モードをOFFにしますか？")) {
        isAdmin = false;
        updateAdminLabel();
        if ($("#roomContainer")) renderRooms();
      } else adminSwitch.checked = true;
    }
  });

  function updateAdminLabel(){
    adminLabel.textContent = `管理者：${isAdmin ? "ON" : "OFF"}`;
  }

  function toHalfLower(s){
    return (s || "")
      .replace(/[！-～]/g, c => String.fromCharCode(c.charCodeAt(0) - 0xFEE0))
      .toLowerCase();
  }

  function openAdminModal(){
    const modal = document.createElement("div");
    modal.className = "modal-bg";
    modal.innerHTML = `
      <div class="modal-card">
        <h3>🔒 管理者コード</h3>
        <input type="password" id="passInput" autocomplete="off">
        <button class="modal-ok" id="okBtn">OK</button>
        <button class="modal-cancel" id="cancelBtn">キャンセル</button>
        <div class="modal-msg" id="modalMsg"></div>
      </div>`;
    document.body.appendChild(modal);

    $("#cancelBtn").onclick = () => { adminSwitch.checked = false; close(); };
    $("#okBtn").onclick = () => {
      if (toHalfLower($("#passInput").value) === toHalfLower(ADMIN_PASS)) {
        isAdmin = true;
        updateAdminLabel();
        setTimeout(close, 250);
        if ($("#roomContainer")) renderRooms();
      } else {
        $("#modalMsg").textContent = "❌ パスワード違い";
      }
    };

    modal.onclick = e => { if (e.target === modal) close(); };
    function close(){ modal.remove(); }
  }

  function toggleTheme(){
    document.body.classList.toggle("theme-light");
    document.body.classList.toggle("theme-dark");
  }

  // ===== 初期画面（1ボタンUI＋プレビュー＋トリミング）=====
  function renderSetup(){
    offAllListeners();

    $("#app").innerHTML = `
      <div class="titlebar">
        <h1>オンラインチャット</h1>
        <button class="btn small" id="theme-toggle">🌙</button>
      </div>

      <div class="setup">
        <input id="nickname" placeholder="ニックネーム">

        <div class="emoji-list" id="emojiList"></div>

        <div class="icon-area">
          <div class="icon-preview-wrap">
            <div class="icon-preview" id="iconPreview">🙂</div>
          </div>

          <label class="icon-upload">
            📷 アイコン画像を選ぶ
            <input type="file" id="iconInput" accept="image/*">
          </label>

          <div class="icon-hint" id="iconHint">絵文字を選ぶか，画像を選べます。</div>
        </div>

        <button class="start-btn" id="nextBtn">次へ</button>
        <div class="modal-msg" id="bootMsg" style="margin-top:10px;"></div>
      </div>
    `;

    $("#theme-toggle").onclick = toggleTheme;

    // 接続確認（表示だけ）
    connectedListener = snap => {
      const ok = !!snap.val();
      const el = $("#bootMsg");
      if (el) el.textContent = ok ? "Firebase接続：OK" : "Firebase接続：未接続（databaseURL/ルール/通信を確認）";
    };
    db.ref(".info/connected").on("value", connectedListener);

    // 絵文字
    const list = $("#emojiList");
    EMOJIS.forEach(e => {
      const s = document.createElement("span");
      s.className = "emoji-item";
      s.textContent = e;

      s.onclick = () => {
        document.querySelectorAll(".emoji-item").forEach(x => x.classList.remove("selected"));
        s.classList.add("selected");
        icon = e;

        const p = $("#iconPreview");
        if (p) p.textContent = e;

        const hint = $("#iconHint");
        if (hint) hint.textContent = "絵文字を選択しました。画像に切り替えることもできます。";
      };

      list.appendChild(s);
    });

    // 画像選択（トリミング）
    $("#iconInput").onchange = async () => {
      const input = $("#iconInput");
      const f = input.files && input.files[0];
      if (!f) return;

      try {
        const raw = await readFileAsDataURL(f);

        const cropped = await openCropModal(raw, {
          title: "アイコン画像をトリミング",
          outputSize: 256
        });

        if (!cropped) return; // キャンセル

        icon = cropped;

        document.querySelectorAll(".emoji-item").forEach(x => x.classList.remove("selected"));

        const p = $("#iconPreview");
        if (p) p.innerHTML = `<img src="${icon}" alt="icon">`;

        const hint = $("#iconHint");
        if (hint) hint.textContent = "トリミングして設定しました。";

      } catch (err) {
        alert("画像の読み込みに失敗しました。別の画像で試してください。");
        console.error(err);
      } finally {
        // 同じファイルを連続で選べるように
        input.value = "";
      }
    };

    // 次へ
    $("#nextBtn").onclick = () => {
      nickname = ($("#nickname").value || "").trim() || "ゲスト";
      renderRoomSelect();
    };
  }

  // ===== 部屋一覧 =====
  function renderRoomSelect(){
    offAllListeners();

    $("#app").innerHTML = `
      <div class="titlebar">
        <button class="back-btn" id="back">←</button>
        <h1>部屋一覧</h1>
        <div style="display:flex;gap:10px;align-items:center;">
          ${isAdmin ? `<button class="btn small" id="addRoomBtn">＋部屋</button>` : ``}
          <button class="btn small" id="theme-toggle">🌙</button>
        </div>
      </div>
      <div class="room-container" id="roomContainer"></div>
    `;

    $("#theme-toggle").onclick = toggleTheme;
    $("#back").onclick = renderSetup;

    const add = $("#addRoomBtn");
    if (add) add.onclick = () => openRoomModal({ mode: "create" });

    renderRooms();
  }

  function renderRooms(){
    const c = $("#roomContainer");
    if (!c) return;

    if (roomsListener) db.ref("rooms").off("value", roomsListener);

    roomsListener = snap => {
      c.innerHTML = "";
      const rooms = snap.val() || {};

      Object.entries(rooms).forEach(([id, r]) => {
        const d = document.createElement("div");
        d.className = "room";

        d.innerHTML = `
          ${isAdmin ? `<button class="edit-btn" title="編集">✏️</button>` : ``}
          ${isAdmin ? `<button class="delete-btn" title="削除">🗑️</button>` : ``}
          <div class="name">${escapeHtml(r.name || "（無題）")}</div>
        `;

        d.onclick = () => openChat(id, r.name || "（無題）");

        if (isAdmin) {
          const editBtn = d.querySelector(".edit-btn");
          const delBtn  = d.querySelector(".delete-btn");

          if (editBtn) {
            editBtn.style.display = "block";
            editBtn.onclick = (e) => {
              e.stopPropagation();
              openRoomModal({ mode: "edit", roomId: id, roomName: r.name || "" });
            };
          }

          if (delBtn) {
            delBtn.style.display = "block";
            delBtn.onclick = async (e) => {
              e.stopPropagation();
              const ok = confirm(`部屋「${r.name || "（無題）"}」を削除しますか？\n（チャット履歴も削除します）`);
              if (!ok) return;
              await db.ref("rooms/" + id).remove();
              await db.ref("chats/" + id).remove();
            };
          }
        }

        c.appendChild(d);
      });
    };

    db.ref("rooms").on("value", roomsListener);
  }

  function openRoomModal({ mode, roomId = null, roomName = "" }){
    const modal = document.createElement("div");
    modal.className = "modal-bg";
    modal.innerHTML = `
      <div class="modal-card">
        <h3>${mode === "create" ? "➕ 部屋を作成" : "✏️ 部屋名を変更"}</h3>
        <input type="text" id="roomNameInput" placeholder="部屋名" value="${escapeAttr(roomName)}">
        <button class="modal-ok" id="roomOkBtn">OK</button>
        <button class="modal-cancel" id="roomCancelBtn">キャンセル</button>
        <div class="modal-msg" id="roomMsg"></div>
      </div>`;
    document.body.appendChild(modal);

    const input = $("#roomNameInput");
    input.focus();

    $("#roomCancelBtn").onclick = () => close();
    $("#roomOkBtn").onclick = async () => {
      const name = (input.value || "").trim();
      if (!name) {
        $("#roomMsg").textContent = "部屋名を入力してください。";
        return;
      }

      if (mode === "create") {
        const ref = db.ref("rooms").push();
        await ref.set({ name, created: Date.now() });
      } else {
        await db.ref("rooms/" + roomId + "/name").set(name);
      }

      close();
    };

    modal.onclick = e => { if (e.target === modal) close(); };
    function close(){ modal.remove(); }
  }

  // ===== チャット =====
  function openChat(roomId, roomName){
    offAllListeners();

    $("#app").innerHTML = `
      <div class="titlebar">
        <button class="back-btn" id="back">←</button>
        <h1>${escapeHtml(roomName)}</h1>
        <button class="btn small" id="theme-toggle">🌙</button>
      </div>

      <div class="chat-container" id="chat"></div>

      <div class="chat-input">
        <button id="imgBtn" title="画像">📷</button>
        <input type="file" id="imgInput" accept="image/*" hidden>
        <input id="msgInput" placeholder="メッセージ">
        <button id="sendBtn">送信</button>
      </div>
    `;

    $("#theme-toggle").onclick = toggleTheme;
    $("#back").onclick = renderRoomSelect;

    const chat = $("#chat");
    currentChatRef = db.ref("chats/" + roomId);

    chatListener = snap => {
      const m = snap.val();
      if (!m) return;

      // 既読付与（自分以外のメッセージ）
      if (m.name !== nickname) {
        const reads = m.reads || {};
        if (!reads[nickname]) {
          snap.ref.child("reads/" + nickname).set(true);
        }
      }

      addMsg(m.name === nickname ? "self" : "other", m);
    };

    currentChatRef.orderByChild("created").on("child_added", chatListener);

    $("#sendBtn").onclick = sendMsg;
    $("#msgInput").onkeydown = e => { if (e.key === "Enter") sendMsg(); };

    $("#imgBtn").onclick = () => $("#imgInput").click();

    // 画像送信（トリミング）
    $("#imgInput").onchange = async () => {
      const input = $("#imgInput");
      const f = input.files && input.files[0];
      if (!f) return;

      try {
        const raw = await readFileAsDataURL(f);

        const cropped = await openCropModal(raw, {
          title: "送信画像をトリミング",
          outputSize: 512
        });

        if (!cropped) return; // キャンセル

        currentChatRef.push({
          name: nickname,
          icon,
          image: cropped,
          created: Date.now(),
          reads: { [nickname]: true }
        });

      } catch (err) {
        alert("画像の読み込みに失敗しました。別の画像で試してください。");
        console.error(err);
      } finally {
        input.value = "";
      }
    };

    function sendMsg(){
      const t = ($("#msgInput").value || "").trim();
      if (!t) return;

      currentChatRef.push({
        name: nickname,
        icon,
        text: t,
        created: Date.now(),
        reads: { [nickname]: true }
      });

      $("#msgInput").value = "";
    }

    function formatTime(ts){
      const d = new Date(ts);
      const y = d.getFullYear();
      const m = (d.getMonth() + 1).toString().padStart(2, "0");
      const da = d.getDate().toString().padStart(2, "0");
      const h = d.getHours().toString().padStart(2, "0");
      const mi = d.getMinutes().toString().padStart(2, "0");
      return `${y}/${m}/${da} ${h}:${mi}`;
    }

    function addMsg(type, m){
      const readCount = m.reads ? Object.keys(m.reads).length : 0;

const iconHtml = m.icon && m.icon.startsWith("data:image")
  ? `<img src="${m.icon}" class="avatar-img">`
  : (m.icon || "🙂");

      const d = document.createElement("div");
      d.className = "message " + type;

      d.innerHTML = `
        <div class="icon">${iconHtml}</div>
        <div class="msg-body">
          <div class="msg-name">${escapeHtml(m.name || "ゲスト")}</div>
          ${m.text ? `<div class="bubble">${escapeHtml(m.text)}</div>` : ""}
          ${m.image ? `<img src="${m.image}">` : ""}
          <div style="font-size:.7rem;opacity:.6;margin-top:2px;">
            ${formatTime(m.created)}
            ${type === "self" ? ` ・既読 ${readCount}` : ""}
          </div>
        </div>
      `;

      chat.appendChild(d);
      chat.scrollTop = chat.scrollHeight;
    }
  }

  // ===== リスナー解除 =====
  function offAllListeners(){
    if (roomsListener) db.ref("rooms").off("value", roomsListener);
    if (currentChatRef && chatListener) currentChatRef.off("child_added", chatListener);
    if (connectedListener) db.ref(".info/connected").off("value", connectedListener);

    roomsListener = null;
    chatListener = null;
    connectedListener = null;
    currentChatRef = null;
  }

  // ===== ファイル読込（Promise）=====
  function readFileAsDataURL(file){
    return new Promise((resolve, reject) => {
      const r = new FileReader();
      r.onload = () => resolve(r.result);
      r.onerror = () => reject(r.error || new Error("FileReader error"));
      r.readAsDataURL(file);
    });
  }

  // ===== 画像を正方形トリミングするモーダル =====
  // 返り値：dataURL（jpeg） or null（キャンセル）
  function openCropModal(srcDataUrl, { title = "画像をトリミング", outputSize = 256 } = {}) {
    return new Promise((resolve) => {
      const bg = document.createElement("div");
      bg.className = "crop-bg";

      bg.innerHTML = `
        <div class="crop-card">
          <div class="crop-title">${escapeHtml(title)}</div>

          <div class="crop-stage" id="cropStage">
            <canvas id="cropCanvas"></canvas>
          </div>

          <div class="crop-controls">
            <span style="font-size:.9rem;opacity:.75;">拡大</span>
            <input id="cropZoom" type="range" min="1" max="3" step="0.01" value="1">
          </div>

          <div class="crop-actions">
            <button class="crop-btn crop-cancel" id="cropCancel">キャンセル</button>
            <button class="crop-btn crop-ok" id="cropOk">決定</button>
          </div>
        </div>
      `;

      document.body.appendChild(bg);

      const stage  = bg.querySelector("#cropStage");
      const canvas = bg.querySelector("#cropCanvas");
      const zoomEl = bg.querySelector("#cropZoom");

      // 表示座標はCSSピクセルで扱う（dprは吸収）
      const ctx = canvas.getContext("2d", { alpha: false });

      let img = new Image();
      img.onload = () => {
        // ステージのCSSサイズ
        const rect = stage.getBoundingClientRect();
        const w = Math.max(1, Math.floor(rect.width));
        const h = Math.max(1, Math.floor(rect.height));

        // canvasをCSSピクセルに固定（dpr補正しない。描画が軽い）
        canvas.width = w;
        canvas.height = h;

        // 初期：画像がステージを覆う縮尺
        const baseScale = Math.max(w / img.width, h / img.height);

        let zoom = 1;
        let offsetX = 0;
        let offsetY = 0;

        // ドラッグ
        let dragging = false;
        let lastX = 0;
        let lastY = 0;

        function clampOffsets(){
          const scale = baseScale * zoom;
          const iw = img.width * scale;
          const ih = img.height * scale;

          const maxX = Math.max(0, (iw - w) / 2);
          const maxY = Math.max(0, (ih - h) / 2);

          offsetX = Math.min(maxX, Math.max(-maxX, offsetX));
          offsetY = Math.min(maxY, Math.max(-maxY, offsetY));
        }

        function draw(){
          ctx.clearRect(0,0,w,h);

          // 背景（透明防止）
          ctx.fillStyle = "#000";
          ctx.fillRect(0,0,w,h);

          const scale = baseScale * zoom;
          const iw = img.width * scale;
          const ih = img.height * scale;

          const cx = w / 2;
          const cy = h / 2;

          const dx = cx - iw / 2 + offsetX;
          const dy = cy - ih / 2 + offsetY;

          ctx.drawImage(img, dx, dy, iw, ih);
        }

        function setZoom(v){
          zoom = Number(v);
          clampOffsets();
          draw();
        }

        zoomEl.oninput = () => setZoom(zoomEl.value);

        function getPoint(e){
          const r = stage.getBoundingClientRect();
          if (e.touches && e.touches[0]) {
            return { x: e.touches[0].clientX - r.left, y: e.touches[0].clientY - r.top };
          }
          return { x: e.clientX - r.left, y: e.clientY - r.top };
        }

        function down(e){
          dragging = true;
          const p = getPoint(e);
          lastX = p.x;
          lastY = p.y;
        }

        function move(e){
          if (!dragging) return;
          const p = getPoint(e);
          offsetX += (p.x - lastX);
          offsetY += (p.y - lastY);
          lastX = p.x;
          lastY = p.y;
          clampOffsets();
          draw();
        }

        function up(){
          dragging = false;
        }

        stage.addEventListener("mousedown", down);
        window.addEventListener("mousemove", move);
        window.addEventListener("mouseup", up);

        stage.addEventListener("touchstart", (e)=>{ e.preventDefault(); down(e); }, { passive:false });
        stage.addEventListener("touchmove",  (e)=>{ e.preventDefault(); move(e); }, { passive:false });
        stage.addEventListener("touchend",   up);

        // 初回描画
        setZoom(1);

        bg.querySelector("#cropCancel").onclick = () => {
          cleanup();
          resolve(null);
        };

        bg.querySelector("#cropOk").onclick = () => {
          // 表示canvas（w×h）の内容を，出力サイズへ縮小
          const out = document.createElement("canvas");
          out.width = outputSize;
          out.height = outputSize;
          const octx = out.getContext("2d", { alpha: false });

          octx.drawImage(canvas, 0, 0, outputSize, outputSize);

          const result = out.toDataURL("image/jpeg", 0.92);
          cleanup();
          resolve(result);
        };

        bg.onclick = (e) => {
          if (e.target === bg) {
            cleanup();
            resolve(null);
          }
        };

        function cleanup(){
          bg.remove();
        }
      };

      img.onerror = () => {
        bg.remove();
        resolve(null);
      };

      img.src = srcDataUrl;
    });
  }

  // ===== XSS対策（最低限）=====
  function escapeHtml(s){
    return String(s ?? "")
      .replaceAll("&", "&amp;")
      .replaceAll("<", "&lt;")
      .replaceAll(">", "&gt;")
      .replaceAll('"', "&quot;")
      .replaceAll("'", "&#39;");
  }

  function escapeAttr(s){
    return escapeHtml(s).replaceAll("\n", " ");
  }

});
