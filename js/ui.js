/**
 * 轻提示 / 弹窗 / HTML 转义。替代小程序的 wx.showToast、wx.showModal。
 */

const LAYER_ID = "overlay-layer";

function layer() {
  let node = document.getElementById(LAYER_ID);
  if (!node) {
    node = document.createElement("div");
    node.id = LAYER_ID;
    node.className = "overlay-layer";
    document.body.appendChild(node);
  }
  return node;
}

/** 把用户输入插进 innerHTML 之前必须转义 */
export function escapeHtml(value) {
  return String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

let toastTimer = null;

/** 轻提示，自动消失 */
export function toast(message, duration = 2000) {
  const host = layer();
  let node = host.querySelector(".toast");
  if (!node) {
    node = document.createElement("div");
    node.className = "toast";
    node.setAttribute("role", "status");
    host.appendChild(node);
  }
  node.textContent = String(message);
  node.classList.add("visible");
  if (toastTimer) clearTimeout(toastTimer);
  toastTimer = setTimeout(() => {
    node.classList.remove("visible");
    toastTimer = null;
  }, duration);
}

/**
 * 弹窗。
 * @param {{title?: string, body?: string, confirmText?: string, cancelText?: string,
 *          showCancel?: boolean, html?: string}} options
 * @returns {Promise<boolean>} 点确定返回 true
 */
export function modal(options = {}) {
  const {
    title = "提示",
    body = "",
    html = "",
    confirmText = "知道了",
    cancelText = "取消",
    showCancel = false,
  } = options;

  return new Promise((resolve) => {
    const host = layer();
    const mask = document.createElement("div");
    mask.className = "modal-mask";
    mask.innerHTML = `
      <div class="modal-card" role="dialog" aria-modal="true" aria-label="${escapeHtml(title)}">
        <div class="modal-title">${escapeHtml(title)}</div>
        <div class="modal-body">${html || escapeHtml(body).replace(/\n/g, "<br />")}</div>
        <div class="modal-actions">
          ${showCancel ? `<button type="button" class="ghost-btn" data-act="cancel">${escapeHtml(cancelText)}</button>` : ""}
          <button type="button" class="primary-btn" data-act="confirm">${escapeHtml(confirmText)}</button>
        </div>
      </div>
    `;
    host.appendChild(mask);
    requestAnimationFrame(() => mask.classList.add("visible"));

    const close = (value) => {
      mask.classList.remove("visible");
      setTimeout(() => mask.remove(), 180);
      resolve(value);
    };

    mask.addEventListener("click", (event) => {
      const target = event.target.closest("[data-act]");
      if (target) close(target.dataset.act === "confirm");
      else if (event.target === mask) close(false);
    });

    const confirmButton = mask.querySelector('[data-act="confirm"]');
    if (confirmButton) confirmButton.focus({ preventScroll: true });
    mask.addEventListener("keydown", (event) => {
      if (event.key === "Escape") close(false);
      if (event.key === "Enter") close(true);
    });
  });
}

/** 只有确定按钮的提示 */
export function alertDialog(title, body) {
  return modal({ title, body, confirmText: "知道了" });
}

/** 二次确认 */
export function confirmDialog(title, body, confirmText = "确定") {
  return modal({ title, body, confirmText, showCancel: true });
}
