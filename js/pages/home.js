/**
 * 大厅页。对应小程序 pages/home。
 * 结构尽量与原来的 WXML 一一对应，类名保持一致。
 */
import { escapeHtml } from "../ui.js";

const EXPLORATION_MAP = "assets/exploration-map.jpg";

export function render(root, ctx) {
  const { store, bank, navigate } = ctx;
  const progress = store.summary();
  const profile = store.profile;
  const avatar = (profile.nickname || "探").slice(0, 1);

  const active = progress.activeChapter;
  const nextChapter = active
    ? {
        index: active.chapterIndex,
        name: active.chapterName,
        count: active.total,
        progress: { answered: active.answered },
      }
    : null;

  const missions = [
    {
      icon: "✦",
      title: "完成 10 道题",
      done: Math.min(active?.answered || 0, 10),
      target: 10,
      reward: "20 积分",
    },
    {
      icon: "◫",
      title: "推进地图碎片",
      done: progress.mapReward.fragments,
      target: progress.mapReward.totalFragments,
      reward: "完整地图",
    },
    {
      icon: "⚑",
      title: "完成当前章节",
      done: active?.answered || 0,
      target: active?.total || 1,
      reward: "开启新航线",
    },
  ];

  root.innerHTML = `
    <div class="ocean-page">
      <div class="hero">
        <div class="hero-head">
          <div>
            <span class="eyebrow light">WELCOME, EXPLORER</span>
            <span class="hello">你好，${escapeHtml(profile.nickname)}</span>
            <span class="hero-copy">每一道题都是一枚坐标。沿着光路出发，让地图学成为你的探险本能。</span>
          </div>
          <div class="avatar">${escapeHtml(avatar)}</div>
        </div>
        <div class="world-preview" id="world-preview" role="button" tabindex="0" aria-label="前往闯关地图">
          <img class="world-image" src="${EXPLORATION_MAP}" alt="" />
          <div class="world-overlay"></div>
          <div class="world-text">
            <span>沿着发光航线继续探索</span>
            <span class="world-percent">${progress.percent}%</span>
            <span>${progress.answered} / ${progress.total} 题已完成</span>
          </div>
        </div>
        <button type="button" class="primary-btn start-btn" id="start-quiz">开始探险　→</button>
      </div>

      <div class="stat-row">
        <div><b class="stat-value">${progress.points}</b><span>当前积分</span></div>
        <div><b class="stat-value">${progress.mapReward.fragments}</b><span>地图碎片</span></div>
        <div><b class="stat-value">${progress.correct}</b><span>答对题目</span></div>
      </div>

      ${
        nextChapter
          ? `<div class="next-card card">
              <div class="section-head"><span>当前航线</span><span class="tag">第 ${nextChapter.index} 章</span></div>
              <div class="next-inner">
                <div class="chapter-icon">⌖</div>
                <div>
                  <span class="next-title">${escapeHtml(nextChapter.name)}</span>
                  <span class="muted">${nextChapter.progress.answered} / ${nextChapter.count} 题已探索 · 完成后解锁更多模式</span>
                </div>
              </div>
              <button type="button" class="ghost-btn" id="go-map">查看关卡地图</button>
            </div>`
          : ""
      }

      <div class="mission-card card">
        <div class="section-head"><span>今日探索任务</span><span class="section-mini">DAILY QUESTS</span></div>
        ${missions
          .map(
            (mission) => `
          <div class="mission">
            <span class="mission-icon">${mission.icon}</span>
            <div class="mission-main">
              <span>${escapeHtml(mission.title)}</span>
              <div class="bar"><div style="width: ${Math.min(100, Math.round((mission.done / mission.target) * 100))}%;"></div></div>
              <span>${mission.done}/${mission.target} · ${escapeHtml(mission.reward)}</span>
            </div>
          </div>`,
          )
          .join("")}
      </div>

      <div class="quick-row">
        <button type="button" id="go-collection"><span>◫</span>我的地图收藏</button>
        <button type="button" id="go-map-2"><span>⌖</span>闯关世界地图</button>
      </div>
    </div>
  `;

  const goMap = () => navigate("/map");
  root.querySelector("#go-map")?.addEventListener("click", goMap);
  root.querySelector("#go-map-2").addEventListener("click", goMap);
  root.querySelector("#world-preview").addEventListener("click", goMap);
  root.querySelector("#world-preview").addEventListener("keydown", (event) => {
    if (event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      goMap();
    }
  });
  root.querySelector("#go-collection").addEventListener("click", () => navigate("/collection"));

  root.querySelector("#start-quiz").addEventListener("click", () => {
    if (!nextChapter) {
      navigate("/map");
      return;
    }
    navigate(`/quiz?chapter=${nextChapter.index}`);
  });
}
