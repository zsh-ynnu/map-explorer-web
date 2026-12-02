/**
 * 本地存储：把学习进度存在浏览器 localStorage 里。
 *
 * 数据结构尽量照搬原服务端 data/db.json 里的 progress：
 *   { answered: { [questionId]: {...} }, chapterCompletedAt: { [chapterIndex]: iso }, points }
 * 这样以后如果要接回后端（或导出学习档案），字段是对得上的。
 */
import {
  createEmptyProgress,
  evaluateAnswer,
  mapRewardSummary,
  markCompletedChapters,
  pointsForResult,
  summarizeChapter,
  summarizeUser,
} from "./logic.js";

const STORAGE_KEY = "map-explorer-web::v1";

function nowIso() {
  return new Date().toISOString();
}

function defaultState() {
  return {
    version: 1,
    profile: { nickname: "", studentId: "", className: "" },
    progress: createEmptyProgress(),
    createdAt: nowIso(),
    updatedAt: nowIso(),
  };
}

function safeParse(raw) {
  try {
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== "object") return null;
    const state = defaultState();
    return {
      ...state,
      ...parsed,
      profile: { ...state.profile, ...(parsed.profile || {}) },
      progress: {
        ...createEmptyProgress(),
        ...(parsed.progress || {}),
        answered: { ...((parsed.progress || {}).answered || {}) },
        chapterCompletedAt: { ...((parsed.progress || {}).chapterCompletedAt || {}) },
      },
    };
  } catch {
    return null;
  }
}

/** localStorage 在隐私模式/禁用 Cookie 时可能抛错，这里用内存兜底，避免整站不可用。 */
function createBackend() {
  try {
    const probe = "__map_explorer_probe__";
    window.localStorage.setItem(probe, "1");
    window.localStorage.removeItem(probe);
    return {
      persistent: true,
      read: () => window.localStorage.getItem(STORAGE_KEY),
      write: (value) => window.localStorage.setItem(STORAGE_KEY, value),
      clear: () => window.localStorage.removeItem(STORAGE_KEY),
    };
  } catch {
    let memory = null;
    return {
      persistent: false,
      read: () => memory,
      write: (value) => {
        memory = value;
      },
      clear: () => {
        memory = null;
      },
    };
  }
}

export function createStore(bank) {
  const backend = createBackend();
  let state = safeParse(backend.read()) || defaultState();

  function persist() {
    state.updatedAt = nowIso();
    backend.write(JSON.stringify(state));
  }

  function replaceProgress(nextProgress) {
    state.progress = {
      ...createEmptyProgress(),
      ...(nextProgress || {}),
      answered: { ...((nextProgress || {}).answered || {}) },
      chapterCompletedAt: { ...((nextProgress || {}).chapterCompletedAt || {}) },
    };
    persist();
  }

  return {
    /** 是否支持持久化（隐私模式下为 false，仅本次会话有效） */
    get persistent() {
      return backend.persistent;
    },

    get profile() {
      return { ...state.profile };
    },

    get progress() {
      return state.progress;
    },

    get raw() {
      return state;
    },

    hasProfile() {
      return Boolean(String(state.profile.nickname || "").trim());
    },

    saveProfile(patch = {}) {
      state.profile = {
        ...state.profile,
        nickname: String(patch.nickname ?? state.profile.nickname).trim().slice(0, 16) || state.profile.nickname,
        studentId: String(patch.studentId ?? state.profile.studentId).trim().slice(0, 40),
        className: String(patch.className ?? state.profile.className).trim().slice(0, 80),
      };
      persist();
      return this.profile;
    },

    /** 当前整体进度（积分、碎片、各章完成情况） */
    summary() {
      return summarizeUser(state.progress, bank);
    },

    /**
     * 提交一道题的答案。行为与服务端 POST /api/answer 一致。
     * @returns {{correct: boolean|null, correctAnswer: string, explanation: string,
     *            pointsEarned: number, newFragments: number, mapReward: object,
     *            progress: object, chapterProgress: object}}
     */
    submitAnswer(question, submitted) {
      const result = evaluateAnswer(question, submitted);
      const previous = state.progress.answered[question.id];
      const beforeReward = mapRewardSummary(state.progress.points || 0);
      const pointsEarned = pointsForResult(result);

      state.progress.points = (state.progress.points || 0) + pointsEarned;
      const afterReward = mapRewardSummary(state.progress.points);

      state.progress.answered[question.id] = {
        questionId: question.id,
        chapterIndex: question.chapterIndex,
        questionNumber: question.number,
        answer: result.storedAnswer,
        correct: result.correct,
        attempts: (previous?.attempts || 0) + 1,
        pointsEarned: (previous?.pointsEarned || 0) + pointsEarned,
        firstAnsweredAt: previous?.firstAnsweredAt || nowIso(),
        lastAnsweredAt: nowIso(),
      };

      markCompletedChapters(state.progress, bank, nowIso());
      persist();

      return {
        correct: result.correct,
        correctAnswer: result.correctAnswer,
        explanation: result.explanation,
        pointsEarned,
        newFragments: Math.max(0, afterReward.fragments - beforeReward.fragments),
        mapReward: afterReward,
        progress: summarizeUser(state.progress, bank),
        chapterProgress: summarizeChapter(state.progress, bank.byChapter.get(question.chapterIndex)),
      };
    },

    /** 导出学习档案（给老师收数据用） */
    exportJSON() {
      return JSON.stringify(
        {
          exportedAt: nowIso(),
          profile: state.profile,
          progress: state.progress,
          summary: summarizeUser(state.progress, bank),
        },
        null,
        2,
      );
    },

    reset() {
      state = defaultState();
      backend.clear();
      persist();
    },

    /** 仅清空学习进度，保留昵称等资料 */
    resetProgress() {
      replaceProgress(createEmptyProgress());
    },
  };
}
