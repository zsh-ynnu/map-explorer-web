/**
 * 个人档案页。对应小程序 pages/profile。
 * 差异：原版"退出登录"变成「导出学习档案 / 清除本机数据」。
 */
import { wrongQuestions } from "../logic.js";
import { confirmDialog, escapeHtml, modal, toast } from "../ui.js";

export function render(root, ctx) {
  const { store, bank, navigate } = ctx;
  let activeTab = "profile";

  function paint() {
    const profile = store.profile;
    const progress = store.summary();
    const avatar = (profile.nickname || "探").slice(0, 1);
    const wrongs = wrongQuestions(store.progress, bank);

    root.innerHTML = `
      <div class="page profile-page">
        <div class="profile-hero">
          <div class="profile-avatar">${escapeHtml(avatar)}</div>
          <div>
            <span class="eyebrow light">PERSONAL ATLAS</span>
            <span class="profile-name">${escapeHtml(profile.nickname)}</span>
            <span>本机学习档案 · 数据只保存在这台设备</span>
          </div>
        </div>

        <div class="profile-stats">
          <div><span>${progress.points}</span><span>总积分</span></div>
          <div><span>${progress.answered}</span><span>累计答题</span></div>
          <div><span>${progress.correct}</span><span>答对题目</span></div>
          <div><span>${progress.mapReward.fragments}</span><span>地图碎片</span></div>
        </div>

        <div class="profile-tabs">
          <button type="button" class="${activeTab === "profile" ? "active" : ""}" data-tab="profile">我的资料</button>
          <button type="button" class="${activeTab === "wrong" ? "active" : ""}" data-tab="wrong">错题航标 ${wrongs.length ? `(${wrongs.length})` : ""}</button>
        </div>

        ${
          activeTab === "profile"
            ? `<div class="profile-card card">
                <span class="card-title">完善探险档案</span>
                <span class="muted">资料只用于你自己的学习档案，不会上传到任何服务器。</span>

                <span class="input-label">探险称号</span>
                <input id="nickname" maxlength="16" placeholder="例如：等高线旅人" value="${escapeHtml(profile.nickname)}" />

                <span class="input-label">学号（可选）</span>
                <input id="studentId" maxlength="40" placeholder="填写学号" value="${escapeHtml(profile.studentId)}" />

                <span class="input-label">班级（可选）</span>
                <input id="className" maxlength="80" placeholder="填写班级" value="${escapeHtml(profile.className)}" />

                <button type="button" class="primary-btn" id="save">保存资料</button>
              </div>

              <div class="profile-card card">
                <span class="card-title">学习档案</span>
                <span class="muted">可以导出 JSON 文件交给老师汇总，也可以清除本机记录从头开始。</span>
                <button type="button" class="ghost-btn" id="export">导出学习档案</button>
                <button type="button" class="logout" id="reset">清除本机数据</button>
              </div>`
            : `<div class="wrong-card card">
                <div class="wrong-head"><span>错题航标</span><span>${wrongs.length} 道</span></div>
                ${
                  wrongs.length
                    ? `<div>${wrongs
                        .map(
                          ({ question, record }) => `
                      <div class="wrong-row" data-id="${escapeHtml(question.id)}" role="button" tabindex="0">
                        <span>◌</span>
                        <div>
                          <span class="wrong-chapter">${escapeHtml(question.chapterName)} · 第 ${question.number} 题</span>
                          <span class="wrong-question">${escapeHtml(question.question).slice(0, 80)}</span>
                          <span>点击查看答案与解析（答过 ${record.attempts} 次）</span>
                        </div>
                      </div>`,
                        )
                        .join("")}</div>`
                    : `<div class="empty">
                        <div>✦</div>
                        <div>还没有需要回航的题目</div>
                        <div>答错的题目会自动收录在这里。</div>
                      </div>`
                }
              </div>`
        }
      </div>
    `;

    bind(wrongs);
  }

  function bind(wrongs) {
    root.querySelectorAll(".profile-tabs button").forEach((button) => {
      button.addEventListener("click", () => {
        activeTab = button.dataset.tab;
        paint();
      });
    });

    root.querySelector("#save")?.addEventListener("click", () => {
      const nickname = root.querySelector("#nickname").value.trim();
      if (!nickname) {
        toast("请填写探险称号");
        return;
      }
      store.saveProfile({
        nickname,
        studentId: root.querySelector("#studentId").value,
        className: root.querySelector("#className").value,
      });
      toast("资料已保存");
      paint();
    });

    root.querySelector("#export")?.addEventListener("click", () => {
      const profile = store.profile;
      const blob = new Blob([store.exportJSON()], { type: "application/json;charset=utf-8" });
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      const stamp = new Date().toISOString().slice(0, 10);
      const safeName = (profile.nickname || "探险家").replace(/[\\/:*?"<>|]/g, "_");
      link.href = url;
      link.download = `地图探险家-学习档案-${safeName}-${stamp}.json`;
      document.body.appendChild(link);
      link.click();
      link.remove();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
      toast("学习档案已导出");
    });

    root.querySelector("#reset")?.addEventListener("click", async () => {
      const ok = await confirmDialog(
        "清除本机数据",
        "会删除这台设备上的称号、答题记录、积分与地图碎片，且无法恢复。确定继续吗？",
        "确定清除",
      );
      if (!ok) return;
      store.reset();
      navigate("/welcome", { replace: true });
    });

    const openWrong = async (id) => {
      const item = wrongs.find(({ question }) => question.id === id);
      if (!item) return;
      const { question, record } = item;
      await modal({
        title: `第 ${question.number} 题 · ${question.typeLabel}`,
        html: `<div class="wrong-detail">
            <p>${escapeHtml(question.question)}</p>
            ${question.images.map((src) => `<img src="${escapeHtml(src)}" alt="题目配图" />`).join("")}
            <p class="answer">正确答案：${escapeHtml(question.correctAnswerText)}</p>
            <p>${escapeHtml(question.explanation)}</p>
            <p class="muted">你上次的作答：${escapeHtml(record.answer || "（空）")}</p>
          </div>`,
        confirmText: "知道了",
      });
    };

    root.querySelectorAll(".wrong-row").forEach((row) => {
      row.addEventListener("click", () => openWrong(row.dataset.id));
      row.addEventListener("keydown", (event) => {
        if (event.key === "Enter" || event.key === " ") {
          event.preventDefault();
          openWrong(row.dataset.id);
        }
      });
    });
  }

  paint();
  return undefined;
}
