/**
 * 收藏页。对应小程序 pages/collection。
 * 答题积分自动兑换地图碎片，集齐 12 枚拼合完整地图。
 */
import { escapeHtml } from "../ui.js";

const MAP_IMAGE = "assets/map.jpg";

export function render(root, ctx) {
  const { store, navigate } = ctx;
  const progress = store.summary();
  const reward = progress.mapReward;
  const fragments = Array.from({ length: reward.totalFragments }, (_, index) => ({
    index,
    owned: index < reward.fragments,
  }));

  root.innerHTML = `
    <div class="page collection-page">
      <div class="vault-hero">
        <span class="eyebrow">ATLAS VAULT</span>
        <div>
          <span class="vault-title">地图收藏馆</span>
          <span class="vault-points">✦ ${progress.points} 积分</span>
        </div>
        <span class="muted">答题积累积分，自动兑换地图碎片；集齐后即可拼合完整地图。</span>
      </div>

      <div class="map-card card">
        <div class="map-window">
          <img src="${MAP_IMAGE}" alt="长安地图底图" />
          <div class="fragment-grid">
            ${fragments
              .map((fragment) => `<div class="fragment ${fragment.owned ? "owned" : ""}">${fragment.owned ? "" : "<span>?</span>"}</div>`)
              .join("")}
          </div>
          ${reward.complete ? '<div class="complete-stamp">地图已拼合</div>' : ""}
        </div>
        <div class="map-info">
          <span class="eyebrow">TREASURE MAP</span>
          <span class="map-title">长安地图收藏</span>
          <span class="muted">沿着古地图纹理收集知识碎片，完成地图学探险的首张纪念地图。</span>
          <div class="map-count">
            <span>◫ ${reward.fragments} / ${reward.totalFragments}</span>
            ${
              reward.complete
                ? "<span>恭喜，完整地图已收入图鉴</span>"
                : `<span>再获得 ${reward.pointsToNextFragment} 积分可点亮下一片</span>`
            }
          </div>
        </div>
      </div>

      <div class="rules card">
        <span>探险积分规则</span>
        <div>
          <div><span>每次答题</span><span>获得学习积分</span></div>
          <div><span>每满 ${reward.pointsPerFragment} 分</span><span>自动获得 1 枚碎片</span></div>
          <div><span>集齐 ${reward.totalFragments} 枚</span><span>拼合完整地图</span></div>
        </div>
      </div>

      <button type="button" class="primary-btn" id="go-map">继续前往闯关地图　→</button>
    </div>
  `;

  root.querySelector("#go-map").addEventListener("click", () => navigate("/map"));
}
