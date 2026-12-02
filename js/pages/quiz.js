/**
 * 答题页。对应小程序 pages/quiz。
 *
 * 与原版的差异：
 * 1. 原版每场只取章节里前 8 道客观题，导致 8 题以上的章节永远无法"完成"
 *    （完成判定要求全章题目都作答过）。网页版改为按章节顺序走完全部题目，
 *    并且包含问答题（提交后展示参考要点，不自动判分），这样章节可以真正通关。
 * 2. 支持从「第一道未作答的题」继续，中途退出不丢进度。
 */
import { chapterQuestions, firstUnansweredIndex, randomQuestions } from "../bank.js";
import { isChapterUnlocked } from "../logic.js";
import { escapeHtml, toast } from "../ui.js";

const AUTO_NEXT_DELAY = 1200;

export function render(root, ctx) {
  const { store, bank, navigate, query } = ctx;
  const mode = query.get("mode") === "random" ? "random" : "chapter";
  const chapterIndex = Number(query.get("chapter") || 1);

  if (mode === "chapter" && !isChapterUnlocked(store.progress, bank, chapterIndex)) {
    root.innerHTML = `
      <div class="quiz-page">
        <div class="empty">
          <div>⌑</div>
          <div>这片区域还在迷雾里</div>
          <div class="muted">完成上一章后会自动解锁。</div>
          <button type="button" class="primary-btn" id="back" style="margin-top:0.4rem">返回闯关地图</button>
        </div>
      </div>`;
    root.querySelector("#back").addEventListener("click", () => navigate("/map", { replace: true }));
    return undefined;
  }

  const questions =
    mode === "random" ? randomQuestions(bank, 8) : chapterQuestions(bank, chapterIndex);

  if (!questions.length) {
    root.innerHTML = `
      <div class="quiz-page">
        <div class="empty">
          <div>✦</div>
          <div>这一章暂时没有可挑战的题目</div>
          <button type="button" class="primary-btn" id="back" style="margin-top:0.4rem">返回闯关地图</button>
        </div>
      </div>`;
    root.querySelector("#back").addEventListener("click", () => navigate("/map", { replace: true }));
    return undefined;
  }

  const title = mode === "random" ? "自由探索航线" : questions[0].chapterName;

  let index = mode === "chapter" ? firstUnansweredIndex(store.progress, questions) : 0;
  let selected = new Set();
  let feedback = null;
  let submitting = false;
  let result = null;
  let sessionAnswered = 0;
  let timer = null;

  const current = () => questions[index];

  function clearTimer() {
    if (timer) {
      clearTimeout(timer);
      timer = null;
    }
  }

  function goNext() {
    clearTimer();
    if (index + 1 >= questions.length) {
      finish();
      return;
    }
    index += 1;
    selected = new Set();
    feedback = null;
    submitting = false;
    paint();
    root.scrollIntoView({ block: "start" });
  }

  function finish() {
    const summary = store.summary();
    result = { records: sessionAnswered, points: summary.points };
    paint();
  }

  function optionHtml(question) {
    return question.options
      .map(
        (option) => `
      <button type="button" class="option ${selected.has(option.key) ? "selected" : ""}"
              data-key="${escapeHtml(option.key)}" ${feedback ? "disabled" : ""}>
        <span class="key">${escapeHtml(option.key)}</span>
        <span>${escapeHtml(option.text)}</span>
      </button>`,
      )
      .join("");
  }

  function inputHtml(question) {
    if (question.type === "fill") {
      return `
        <div class="fill-box">
          <span>填写你的答案</span>
          <input id="fill-input" placeholder="输入核心术语" autocomplete="off" ${feedback ? "disabled" : ""} />
        </div>`;
    }
    if (question.type === "essay") {
      return `
        <div class="fill-box">
          <span>写下你的作答要点</span>
          <textarea id="essay-input" class="essay-input" rows="5"
                    placeholder="按「概念界定—核心要点—作用或特点—实例」组织答案，提交后可与参考要点对照"
                    ${feedback ? "disabled" : ""}></textarea>
        </div>`;
    }
    return "";
  }

  function feedbackHtml() {
    const correct = feedback.correct === true;
    const isEssay = feedback.correct === null;
    const titleText = correct ? "答案正确，航标已点亮！" : isEssay ? "已提交，请对照参考要点自评" : "这次航向偏离了一点，看看解析后继续前进。";
    return `
      <div class="feedback ${correct ? "correct" : "wrong"}">
        <div class="feedback-title">
          <span>${correct ? "✦" : "⌁"}</span>
          <div>
            <span class="feedback-message">${escapeHtml(titleText)}</span>
            ${
              correct
                ? `<span>+${feedback.pointsEarned} 积分${feedback.newFragments ? `，新获得 ${feedback.newFragments} 枚地图碎片` : ""}，即将自动进入下一题</span>`
                : `<span>+${feedback.pointsEarned} 积分</span>`
            }
          </div>
        </div>
        ${
          correct
            ? ""
            : `<div class="analysis">
                 <span class="answer">参考答案：${escapeHtml(feedback.correctAnswer || "见解析").replace(/\n/g, "<br />")}</span>
                 <span>${escapeHtml(feedback.explanation || "").replace(/\n/g, "<br />")}</span>
                 ${isEssay ? "" : '<span class="wrong-note">这道题已自动收入错题航标</span>'}
               </div>
               <button type="button" class="primary-btn" id="next">继续挑战　→</button>`
        }
      </div>`;
  }

  function paint() {
    clearTimer();

    if (result) {
      root.innerHTML = `
        <div class="quiz-page">
          <div class="settlement">
            <span class="settle-stars">✦　✦　✦</span>
            <div class="settle-grade">✓</div>
            <span class="eyebrow">EXPEDITION COMPLETE</span>
            <span class="settle-title">本段航线已完成</span>
            <span class="muted">本段完成 ${result.records} 道题，记录已保存到本机学习档案。</span>
            <div class="settle-points">
              <span>✦</span>
              <div><span class="settle-point-value">${result.points}</span><span>当前总积分</span></div>
              <span>◫</span>
            </div>
            <button type="button" class="primary-btn" id="return-map">返回闯关地图</button>
            <button type="button" class="ghost-btn settle-secondary" id="continue">继续自由探索</button>
          </div>
        </div>`;
      root.querySelector("#return-map").addEventListener("click", () => navigate("/map", { replace: true }));
      root.querySelector("#continue").addEventListener("click", () => navigate("/quiz?mode=random", { replace: true }));
      return;
    }

    const question = current();
    const percent = Math.round((index / questions.length) * 100);
    const summary = store.summary();

    root.innerHTML = `
      <div class="quiz-page">
        <div class="quiz-top">
          <button type="button" class="back-btn" id="back">← 保存退出</button>
          <div>
            <span>${escapeHtml(title)}</span>
            <span>第 ${index + 1} / ${questions.length} 题</span>
          </div>
          <span class="point-chip">✦ ${summary.points}</span>
        </div>
        <div class="quiz-bar"><div style="width: ${percent}%;"></div></div>
        <div class="question-card">
          <div class="question-meta">
            <span class="type-tag">${escapeHtml(question.typeLabel)}</span>
            <span>${escapeHtml(question.chapterName)}</span>
          </div>
          <span class="question-title">${escapeHtml(question.question).replace(/\n/g, "<br />")}</span>
          ${
            question.images.length
              ? `<div class="question-images">${question.images
                  .map((src) => `<img src="${escapeHtml(src)}" alt="题目配图" loading="lazy" />`)
                  .join("")}</div>`
              : ""
          }
          ${question.type === "fill" || question.type === "essay" ? inputHtml(question) : `<div class="options">${optionHtml(question)}</div>`}
          ${
            feedback
              ? feedbackHtml()
              : `<div class="submit-area">
                   <span>${
                     question.type === "multiple"
                       ? "多选题：请选择所有正确选项"
                       : question.type === "essay"
                         ? "问答题：提交后展示参考要点"
                         : "确认答案后再提交"
                   }</span>
                   <button type="button" class="primary-btn" id="submit" ${submitting ? "disabled" : ""}>${submitting ? "提交中…" : "确认提交　→"}</button>
                 </div>`
          }
        </div>
      </div>`;

    bind();
  }

  function bind() {
    root.querySelector("#back").addEventListener("click", () => {
      clearTimer();
      toast("进度已保存");
      navigate("/map", { replace: true });
    });

    root.querySelectorAll(".option").forEach((button) => {
      button.addEventListener("click", () => {
        if (feedback) return;
        const key = button.dataset.key;
        const question = current();
        if (question.type === "multiple") {
          if (selected.has(key)) selected.delete(key);
          else selected.add(key);
        } else {
          selected = new Set([key]);
        }
        paint();
      });
    });

    root.querySelector("#submit")?.addEventListener("click", submit);
    root.querySelector("#next")?.addEventListener("click", goNext);
  }

  function submit() {
    if (submitting || feedback) return;
    const question = current();
    let answer = "";

    if (question.type === "fill") {
      answer = (root.querySelector("#fill-input")?.value || "").trim();
    } else if (question.type === "essay") {
      answer = (root.querySelector("#essay-input")?.value || "").trim();
    } else {
      answer = [...selected].join(",");
    }

    if (!answer) {
      toast(question.type === "fill" || question.type === "essay" ? "请先填写答案" : "请先选择答案");
      return;
    }

    submitting = true;
    const response = store.submitAnswer(question, answer);
    submitting = false;
    sessionAnswered += 1;
    feedback = response;
    paint();

    if (response.correct === true) {
      timer = setTimeout(goNext, AUTO_NEXT_DELAY);
    }
  }

  paint();

  return () => clearTimer();
}
