/**
 * 应用入口：加载题库、初始化本地存储、启动哈希路由。
 *
 * 路由（hash）：
 *   #/welcome            引导页（首次进入 / 清除数据后）
 *   #/home               大厅        ← tab
 *   #/map                闯关        ← tab
 *   #/collection         收藏        ← tab
 *   #/profile            我的        ← tab
 *   #/quiz?chapter=3     章节答题
 *   #/quiz?mode=random   随机挑战
 */
import { loadBank } from "./bank.js";
import { createStore } from "./store.js";
import * as ui from "./ui.js";

import { render as renderWelcome } from "./pages/welcome.js";
import { render as renderHome } from "./pages/home.js";
import { render as renderMap } from "./pages/map.js";
import { render as renderCollection } from "./pages/collection.js";
import { render as renderProfile } from "./pages/profile.js";
import { render as renderQuiz } from "./pages/quiz.js";

const TABS = [
  { path: "/home", label: "大厅", render: renderHome },
  { path: "/map", label: "闯关", render: renderMap },
  { path: "/collection", label: "收藏", render: renderCollection },
  { path: "/profile", label: "我的", render: renderProfile },
];

const PAGES = {
  "/welcome": { title: "地图探险家", render: renderWelcome },
  "/quiz": { title: "答题 · 地图探险家", render: renderQuiz },
};

const TAB_TITLES = {
  "/home": "大厅 · 地图探险家",
  "/map": "闯关 · 地图探险家",
  "/collection": "收藏 · 地图探险家",
  "/profile": "我的 · 地图探险家",
};

function parseHash() {
  const raw = (window.location.hash || "").replace(/^#/, "");
  const [pathPart, queryPart] = raw.split("?");
  const path = pathPart || "/home";
  return { path, query: new URLSearchParams(queryPart || "") };
}

async function boot() {
  const view = document.getElementById("view");
  const tabbar = document.getElementById("tabbar");

  let bank;
  try {
    bank = await loadBank();
  } catch (error) {
    view.innerHTML = `
      <div class="empty" style="padding: 1rem 0.4rem">
        <div style="font-size: 0.5rem">⚠</div>
        <div>题库加载失败</div>
        <div class="muted">${ui.escapeHtml(error.message)}</div>
        <div class="muted">如果你是双击 index.html 打开的，浏览器会因为安全限制读不到题库文件；请改用本地服务器或直接访问部署后的网址。</div>
      </div>`;
    return;
  }

  const store = createStore(bank);
  let cleanup = null;

  tabbar.querySelectorAll(".tab-item").forEach((item) => {
    item.addEventListener("click", () => navigate(item.dataset.path));
  });

  function setActiveTab(path) {
    tabbar.querySelectorAll(".tab-item").forEach((item) => {
      const active = item.dataset.path === path;
      item.classList.toggle("tab-active", active);
      if (active) item.setAttribute("aria-current", "page");
      else item.removeAttribute("aria-current");
    });
  }

  function renderRoute() {
    let { path, query } = parseHash();

    // 没有任何资料时，先走引导页
    if (!store.hasProfile() && path !== "/welcome") {
      navigate("/welcome", { replace: true });
      return;
    }
    // 已经有资料还去引导页，直接进大厅
    if (store.hasProfile() && path === "/welcome") {
      navigate("/home", { replace: true });
      return;
    }

    const tab = TABS.find((item) => item.path === path);
    const page = tab || PAGES[path];

    if (!page) {
      navigate("/home", { replace: true });
      return;
    }

    if (cleanup) {
      try {
        cleanup();
      } catch {
        /* 单页清理失败不应阻塞导航 */
      }
      cleanup = null;
    }

    document.title = tab ? TAB_TITLES[path] || "地图探险家" : page.title;

    tabbar.hidden = !tab;
    if (tab) setActiveTab(path);

    view.innerHTML = "";
    const result = page.render(view, {
      store,
      bank,
      query,
      navigate,
      ui,
    });
    if (typeof result === "function") cleanup = result;

    // 切页时回到顶部（答题页内部自己控制）
    if (path !== "/quiz") window.scrollTo({ top: 0 });
  }

  function navigate(path, { replace = false } = {}) {
    const hash = `#${path}`;
    if (window.location.hash === hash) {
      renderRoute();
      return;
    }
    if (replace) {
      window.history.replaceState(null, "", hash);
      renderRoute();
    } else {
      window.location.hash = hash;
    }
  }

  window.addEventListener("hashchange", renderRoute);

  if (!store.persistent) {
    ui.toast("浏览器禁用了本地存储，本次进度关闭页面后会丢失", 4200);
  }

  renderRoute();
}

boot();
