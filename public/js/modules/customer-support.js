(async function () {
  if (window.__idebisnisproSupportChatLoaded || window.__idebisnisproSupportChatPending) return;
  window.__idebisnisproSupportChatPending = true;
  try {
    const moduleResponse = await fetch("/api/public/project-modules", { cache: "no-store" });
    if (!moduleResponse.ok) {
      window.__idebisnisproSupportChatPending = false;
      return;
    }
    const modulePayload = await moduleResponse.json();
    if (modulePayload.success !== true ||
        !Array.isArray(modulePayload.enabledModuleIds) ||
        !modulePayload.enabledModuleIds.includes("customer-support")) {
      window.__idebisnisproSupportChatPending = false;
      return;
    }
  } catch (_) {
    window.__idebisnisproSupportChatPending = false;
    return;
  }
  window.__idebisnisproSupportChatPending = false;
  window.__idebisnisproSupportChatLoaded = true;
  const WA_NUMBER = "6285163617149";
  const visitorKey = "idebisnispro_support_visitor";
  const conversationKey = "idebisnispro_support_conversation";
  function id() {
    try {
      let value = localStorage.getItem(visitorKey);
      if (!value) {
        value = window.crypto && crypto.randomUUID ? crypto.randomUUID() : "visitor-" + Date.now() + "-" + Math.random().toString(36).slice(2);
        localStorage.setItem(visitorKey, value);
      }
      return value;
    } catch (_) { return "visitor-" + Math.random().toString(36).slice(2) + Date.now(); }
  }
  async function readApiResponse(response) {
    const raw = await response.text();
    if (!raw.trim()) throw new Error("Server mengirim respons kosong. Lihat terminal npm run dev untuk detail kendala.");
    try { return JSON.parse(raw); }
    catch (_) { throw new Error("Server tidak mengirim respons yang valid. Lihat terminal npm run dev untuk detail kendala."); }
  }
  const visitorId = id();
  let conversationId = "";
  let legacyConversationId = "";
  try { legacyConversationId = localStorage.getItem(conversationKey) || ""; } catch (_) {}
  let busy = false;
  const style = document.createElement("style");
  style.textContent =
    "#ib-support-launcher{position:fixed;right:22px;bottom:22px;z-index:99990;width:62px;height:62px;border:0;border-radius:50%;background:#176b45;color:#fff;box-shadow:0 10px 30px #0d3b2750;display:flex;align-items:center;justify-content:center;cursor:pointer}" +
    "#ib-support-launcher svg{width:29px;height:29px}#ib-support-panel{position:fixed;right:22px;bottom:96px;z-index:99991;width:min(390px,calc(100vw - 28px));height:min(620px,calc(100dvh - 125px));background:#fff;border:1px solid #dce9e1;border-radius:19px;box-shadow:0 20px 70px #102e2040;display:none;overflow:hidden;font-family:Arial,sans-serif;color:#173c2b}" +
    "#ib-support-panel.is-open{display:flex;flex-direction:column}.ib-support-head{background:linear-gradient(135deg,#145c3c,#218454);color:#fff;padding:17px 18px;display:flex;align-items:center;gap:11px}" +
    ".ib-support-avatar{width:39px;height:39px;border-radius:13px;background:#ffffff25;display:grid;place-items:center;font-size:20px}.ib-support-head strong{display:block;font-size:14px}.ib-support-head small{display:block;margin-top:4px;font-size:11px;color:#d7eee0}" +
    ".ib-support-new{margin-left:auto;border:1px solid #ffffff70;border-radius:18px;padding:7px 10px;background:#ffffff18;color:#fff;font-size:11px;font-weight:700;white-space:nowrap;cursor:pointer}.ib-support-close{border:0;background:transparent;color:#fff;font-size:25px;cursor:pointer}.ib-support-body{flex:1;overflow:auto;padding:15px;background:#f7faf8;display:flex;flex-direction:column;gap:10px}" +
    ".ib-support-intro{font-size:12px;line-height:1.55;color:#5d7065;margin:0 0 3px}.ib-support-msg{max-width:88%;padding:11px 12px;border-radius:13px;font-size:12px;line-height:1.55;white-space:pre-wrap;overflow-wrap:anywhere}" +
    ".ib-support-msg.bot{align-self:flex-start;background:#fff;border:1px solid #e1ebe4;border-bottom-left-radius:4px}.ib-support-msg.visitor{align-self:flex-end;background:#dff3e6;color:#17482f;border-bottom-right-radius:4px}" +
    ".ib-support-suggestions{display:flex;flex-wrap:wrap;gap:7px}.ib-support-suggestions button{border:1px solid #cfe1d5;background:#fff;color:#286144;border-radius:20px;padding:8px 10px;font-size:11px;cursor:pointer}" +
    ".ib-support-handoff{display:block;background:#176b45;color:#fff!important;text-decoration:none;text-align:center;padding:11px 13px;border-radius:10px;font-size:12px;font-weight:700}.ib-support-hint{font-size:10px;color:#788a7e;text-align:center;line-height:1.45}" +
    ".ib-support-compose{padding:11px;border-top:1px solid #e5ede8;background:#fff;display:flex;gap:8px}.ib-support-compose input{flex:1;min-width:0;border:1px solid #d9e5dd;border-radius:22px;padding:11px 13px;font-size:12px;outline:none}" +
    ".ib-support-compose input:focus{border-color:#278052;box-shadow:0 0 0 3px #27805218}.ib-support-compose button{width:42px;height:42px;border:0;border-radius:50%;background:#176b45;color:#fff;font-size:18px;cursor:pointer}.ib-support-compose button:disabled{opacity:.5;cursor:wait}" +
    "@media(max-width:480px){#ib-support-launcher{right:14px;bottom:14px;width:56px;height:56px}#ib-support-panel{right:8px;bottom:80px;width:calc(100vw - 16px);height:min(650px,calc(100dvh - 96px))}}";
  document.head.appendChild(style);
  const launcher = document.createElement("button");
  launcher.id = "ib-support-launcher"; launcher.type = "button";
  launcher.setAttribute("aria-label", "Buka Pusat Bantuan IdeBisnisPro");
  launcher.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 11.5a8.5 8.5 0 0 1-8.5 8.5 9 9 0 0 1-4-.9L3 21l1.9-5.5a9 9 0 0 1-.9-4A8.5 8.5 0 0 1 12.5 3H13a8.5 8.5 0 0 1 8 8.5Z"/><path d="M8 12h8M8 8.5h5"/></svg>';
  const panel = document.createElement("section");
  panel.id = "ib-support-panel"; panel.setAttribute("aria-label", "Pusat Bantuan IdeBisnisPro");
  panel.innerHTML = '<div class="ib-support-head"><div class="ib-support-avatar">✦</div><div><strong>Pusat Bantuan IdeBisnisPro</strong><small>Chatbot bantuan · WhatsApp CS tersedia</small></div><button class="ib-support-new" type="button">＋ Chat Baru</button><button class="ib-support-close" type="button" aria-label="Tutup">×</button></div><div class="ib-support-body"><p class="ib-support-intro">Halo! 👋 Ada yang bisa kami bantu? Pilih topik berikut atau tulis pertanyaan Anda. Chat FAQ tidak disimpan. Percakapan yang dialihkan ke CS akan dicatat oleh petugas.</p><div class="ib-support-suggestions"><button type="button" data-question="Bagaimana cara membeli ebook di IdeBisnisPro?">Produk & ebook</button><button type="button" data-question="Bagaimana cara membayar menggunakan QRIS Manual?">Pembayaran</button><button type="button" data-question="Bagaimana cara membeli poin AI?">Saldo & poin AI</button><button type="button" data-question="Bagaimana cara membagikan tautan referral?">Referral & bonus</button><button type="button" data-question="Apa fungsi tools bisnis di IdeBisnisPro?">Tools bisnis</button><button type="button" data-question="Bagaimana cara menghubungi Customer Service?">Hubungi CS</button></div></div><div class="ib-support-compose"><input type="text" maxlength="2000" placeholder="Tulis pertanyaan Anda..." aria-label="Tulis pertanyaan"/><button type="button" aria-label="Kirim pesan">➤</button></div>';
  document.body.appendChild(launcher); document.body.appendChild(panel);
  const body = panel.querySelector(".ib-support-body");
  const input = panel.querySelector("input");
  const sendButton = panel.querySelector(".ib-support-compose button");
  function renderWelcome() {
    body.innerHTML = '<p class="ib-support-intro">Halo! 👋 Ada yang bisa kami bantu? Pilih topik berikut atau tulis pertanyaan Anda. Chat FAQ tidak disimpan. Percakapan yang dialihkan ke CS akan dicatat oleh petugas.</p><div class="ib-support-suggestions"><button type="button" data-question="Bagaimana cara membeli ebook di IdeBisnisPro?">Produk & ebook</button><button type="button" data-question="Bagaimana cara membayar menggunakan QRIS Manual?">Pembayaran</button><button type="button" data-question="Bagaimana cara membeli poin AI?">Saldo & poin AI</button><button type="button" data-question="Bagaimana cara membagikan tautan referral?">Referral & bonus</button><button type="button" data-question="Apa fungsi tools bisnis di IdeBisnisPro?">Tools bisnis</button><button type="button" data-question="Bagaimana cara menghubungi Customer Service?">Hubungi CS</button></div>';
    body.querySelectorAll("[data-question]").forEach((button) => button.addEventListener("click", () => void sendMessage(button.getAttribute("data-question"))));
  }
  async function startNewChat() {
    if (busy) return;
    const oldConversationId = conversationId || legacyConversationId;
    if (oldConversationId) {
      try {
        await fetch("/api/support/chat?visitorId=" + encodeURIComponent(visitorId) + "&conversationId=" + encodeURIComponent(oldConversationId), { method: "DELETE" });
      } catch (_) {}
    }
    conversationId = "";
    legacyConversationId = "";
    try { localStorage.removeItem(conversationKey); } catch (_) {}
    input.value = "";
    renderWelcome();
  }
  function appendMessage(sender, content) {
    const node = document.createElement("div"); node.className = "ib-support-msg " + sender;
    node.textContent = content; body.appendChild(node); body.scrollTop = body.scrollHeight;
  }
  function appendHandoff(reason, url) {
    const link = document.createElement("a"); link.className = "ib-support-handoff";
    link.href = url || ("https://wa.me/" + WA_NUMBER + "?text=" + encodeURIComponent("Halo Customer Service IdeBisnisPro. ID percakapan: " + conversationId + ". Alasan: " + reason));
    link.target = "_blank"; link.rel = "noopener noreferrer"; link.textContent = "Hubungi Customer Service melalui WhatsApp";
    body.appendChild(link);
    const hint = document.createElement("div"); hint.className = "ib-support-hint";
    hint.textContent = "Ringkasan bantuan telah disiapkan. Petugas akan membantu melalui WhatsApp.";
    body.appendChild(hint); body.scrollTop = body.scrollHeight;
  }
  function openPanel() { panel.classList.add("is-open"); launcher.style.display = "none"; setTimeout(() => input.focus(), 80); }
  function closePanel() { panel.classList.remove("is-open"); launcher.style.display = "flex"; }
  async function sendMessage(value) {
    const message = (value || input.value).trim();
    if (busy || message.length < 2) return;
    busy = true; sendButton.disabled = true; input.value = "";
    const suggestions = body.querySelector(".ib-support-suggestions"); if (suggestions) suggestions.remove();
    appendMessage("visitor", message);
    const waiting = document.createElement("div"); waiting.className = "ib-support-msg bot"; waiting.textContent = "Sedang mencari jawaban...";
    body.appendChild(waiting); body.scrollTop = body.scrollHeight;
    try {
      const response = await fetch("/api/support/chat", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ visitorId, conversationId, message }),
      });
      const result = await response.json(); waiting.remove();
      if (response.status === 409) {
        conversationId = "";
        appendMessage("bot", "Percakapan dengan Customer Service ini sudah ditutup. Tekan Chat Baru untuk memulai percakapan.");
        return;
      }
      if (!response.ok || !result.success) throw new Error(result.message || "Pesan belum dapat diproses.");
      if (result.conversationId) {
        conversationId = result.conversationId;
        legacyConversationId = result.conversationId;
        try { localStorage.setItem(conversationKey, result.conversationId); } catch (_) {}
      }
      appendMessage("bot", result.answer);
      if (result.handoffUrl) appendHandoff("Permintaan bantuan khusus", result.handoffUrl);
    } catch (error) {
      waiting.textContent = error instanceof Error ? error.message : "Layanan bantuan sedang bermasalah. Silakan coba lagi.";
    } finally { busy = false; sendButton.disabled = false; input.focus(); }
  }
  launcher.addEventListener("click", openPanel);
  panel.querySelector(".ib-support-close").addEventListener("click", closePanel);
  panel.querySelector(".ib-support-new").addEventListener("click", startNewChat);
  renderWelcome();
  sendButton.addEventListener("click", () => void sendMessage());
  input.addEventListener("keydown", (event) => { if (event.key === "Enter") void sendMessage(); });
})();