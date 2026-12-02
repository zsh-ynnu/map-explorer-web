/**
 * 闯关页。对应小程序 pages/map。
 *
 * 与原版的差异：原来需要管理员"发布"某章才能做，纯静态网页没有管理员，
 * 改为「完成上一章自动解锁下一章」，全部完成后开放随机挑战。
 */
import { escapeHtml, toast } from "../ui.js";

const REGION_NAMES = [
  "地图基础岛",
  "比例尺山谷",
  "投影法高原",
  "等高线峡谷",
  "坐标系统沙漠",
  "GIS 智慧城",
  "遥感观测站",
  "地图综合王国",
];
const REGION_ICONS = ["⌁", "⌖", "◒", "△", "⌘", "◈", "◉", "♜"];

export function render(root, ctx) {
  const { store, bank, navigate } = ctx;
  const progress = store.summary();

  const chapters = bank.chapters.map((chapter, position) => {
    const summary = progress.chapters[position];
    const percent = chapter.count ? Math.round((summary.answered / chapter.count) * 100) : 0;
    const completed = summary.completed;
    const locked = !completed && position > 0 && !progress.chapters[position - 1].completed;
    return {
      index: chapter.index,
      name: chapter.name,
      count: chapter.count,
      regionName: REGION_NAMES[position] || `探索区域 ${position + 1}`,
      icon: REGION_ICONS[position] || "✦",
      percent,
      completed,
      locked,
      status: completed ? "done" : locked ? "locked" : "ready",
      statusText: completed ? "已通关" : locked ? "迷雾未散" : "可挑战",
      progress: summary,
    };
  });

  const completedCount = chapters.filter((chapter) => chapter.completed).length;
  const total = chapters.length;

  root.innerHTML = `
    <div class="page map-page">
      <div class="map-heading">
        <span class="eyebrow">THE WORLD OF CARTOGRAPHY</span>
        <span class="page-title">闯关世界地图</span>
        <span class="muted">跟随发光航标逐章完成，通关一片区域，迷雾就会散开一片。</span>
        <div class="world-progress">
          <span>${completedCount} / ${total} 区域已探索</span>
          <div><div style="width: ${total ? Math.round((completedCount / total) * 100) : 0}%;"></div></div>
        </div>
      </div>

      <div class="region-list">
        ${chapters
          .map(
            (chapter) => `
          <div class="region-card ${chapter.status}" data-index="${chapter.index}" role="button" tabindex="0"
               aria-label="第 ${chapter.index} 区域 ${escapeHtml(chapter.name)}，${chapter.statusText}">
            <div class="region-glow"></div>
            <div class="region-top">
              <div class="region-icon">${chapter.icon}</div>
              <div>
                <span class="region-no">第 ${chapter.index} 区域</span>
                <span class="region-title">${escapeHtml(chapter.regionName)}</span>
                <span class="region-chapter">${escapeHtml(chapter.name)}</span>
              </div>
              <span class="status ${chapter.status}">${chapter.statusText}</span>
            </div>
            <div class="region-body">
              <span>${chapter.progress.answered} / ${chapter.count} 题已探索</span>
              ${chapter.progress.completed ? "<span>★ ★ ★</span>" : "<span>难度航标　◆ ◆</span>"}
            </div>
            <div class="region-bar"><div style="width: ${chapter.percent}%;"></div></div>
            <div class="route-nodes">
              <span class="node ${chapter.status}">${chapter.completed ? "⚑" : chapter.locked ? "⌑" : "✦"}</span>
              <span class="dash">······</span>
              <span class="node end ${chapter.status}">${chapter.completed ? "★" : chapter.locked ? "⌑" : "⌖"}</span>
            </div>
          </div>`,
          )
          .join("")}
      </div>

      ${
        progress.allChaptersCompleted
          ? `<div class="free-mode card">
              <div>
                <span class="eyebrow">FREE EXPLORE UNLOCKED</span>
                <span>自由探索已开启</span>
                <span class="muted">所有章节已经完成，可以随时来一场随机挑战巩固记忆。</span>
              </div>
              <button type="button" class="primary-btn" id="random">随机挑战</button>
            </div>`
          : ""
      }
    </div>
  `;

  const openChapter = (chapter) => {
    if (chapter.locked) {
      toast("完成上一章后自动解锁");
      return;
    }
    navigate(`/quiz?chapter=${chapter.index}`);
  };

  root.querySelectorAll(".region-card").forEach((card) => {
    const chapter = chapters.find((item) => item.index === Number(card.dataset.index));
    card.addEventListener("click", () => openChapter(chapter));
    card.addEventListener("keydown", (event) => {
      if (event.key === "Enter" || event.key === " ") {
        event.preventDefault();
        openChapter(chapter);
      }
    });
  });

  root.querySelector("#random")?.addEventListener("click", () => navigate("/quiz?mode=random"));
}
