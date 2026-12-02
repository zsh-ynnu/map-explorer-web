/**
 * 引导页（原小程序是"微信一键登录"，网页版没有微信登录，
 * 改成让使用者取一个探险称号，并把资料存在本机）。
 */
import { escapeHtml, toast } from "../ui.js";

export function render(root, ctx) {
  const { store, navigate } = ctx;
  const profile = store.profile;

  root.innerHTML = `
    <div class="login-page">
      <div class="constellation c1"></div>
      <div class="constellation c2"></div>
      <div class="compass">✦</div>
      <div class="login-title">
        <span class="eyebrow light">MAP EXPLORER</span>
        <span class="title">地图探险家</span>
        <span class="subtitle">用一场地图学冒险，点亮你的知识坐标。</span>
      </div>
      <div class="login-card">
        <span class="card-title">先取个称号，再开始航行</span>
        <span class="card-hint">答题进度、积分、地图碎片和收藏全部保存在这台设备的浏览器里，不会上传到任何服务器。</span>

        <span class="input-label">探险称号</span>
        <input class="nickname-input" id="nickname" maxlength="16" autocomplete="nickname"
               placeholder="例如：等高线旅人" value="${escapeHtml(profile.nickname)}" />

        <span class="input-label">学号（可选）</span>
        <input class="nickname-input" id="studentId" maxlength="40" inputmode="text"
               placeholder="填写学号" value="${escapeHtml(profile.studentId)}" />

        <span class="input-label">班级（可选）</span>
        <input class="nickname-input" id="className" maxlength="80" inputmode="text"
               placeholder="填写班级" value="${escapeHtml(profile.className)}" />

        <button type="button" class="primary-btn login-btn" id="start">开始探险　→</button>
        <span class="privacy">网页版权属于 Henry Zhang，试题来源于网络。所有学习数据仅保存在本机浏览器。</span>
      </div>
      <div class="login-foot">深海蓝 · 探险金 · 你的地图学旅程</div>
    </div>
  `;

  const nicknameInput = root.querySelector("#nickname");
  nicknameInput.focus({ preventScroll: true });

  const start = () => {
    const nickname = nicknameInput.value.trim();
    if (!nickname) {
      toast("请先取一个探险称号");
      nicknameInput.focus();
      return;
    }
    store.saveProfile({
      nickname,
      studentId: root.querySelector("#studentId").value,
      className: root.querySelector("#className").value,
    });
    navigate("/home", { replace: true });
  };

  root.querySelector("#start").addEventListener("click", start);
  root.querySelectorAll("input").forEach((input) => {
    input.addEventListener("keydown", (event) => {
      if (event.key === "Enter") {
        event.preventDefault();
        start();
      }
    });
  });
}
