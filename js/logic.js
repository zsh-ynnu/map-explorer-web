/**
 * 判分 / 积分 / 进度统计的纯函数。
 *
 * 这些规则原本在 MapQuizWeb/server.js 里，这里逐条复刻，保证网页版与原来的
 * 小程序 / 网页版算出来的积分、章节完成状态完全一致：
 *   - 每次提交都得分（重复作答也会累计，与原服务端行为一致）
 *   - 答对客观题额外加分，问答题提交即得"参与分"
 *   - 每 20 积分兑换 1 枚地图碎片，最多 12 枚
 *   - 一道题被作答过（answered 里有记录）即计入进度；
 *     一个章节的全部题目都作答过，该章节才算完成
 *
 * 本文件不碰 DOM、不碰 localStorage，可以在 Node 里直接单元测试。
 */

export const POINTS_PER_ANSWER = 1;
export const CORRECT_BONUS_POINTS = 2;
export const ESSAY_SUBMIT_BONUS_POINTS = 1;
export const POINTS_PER_MAP_FRAGMENT = 20;
export const MAP_FRAGMENT_COUNT = 12;

/** 把作答/答案里的字母选项提取成去重升序数组，如 "AB" / ["A","B"] -> ["A","B"] */
export function parseAnswerOptions(answer) {
  if (Array.isArray(answer)) {
    return [...new Set(answer.map(String).join("").toUpperCase().match(/[A-Z]/g) || [])].sort();
  }
  return [...new Set(String(answer || "").toUpperCase().match(/[A-Z]/g) || [])].sort();
}

/** 填空题答案归一化：去空白、去标点、统一小写 */
export function normalizeFillAnswer(text) {
  return String(text || "")
    .trim()
    .toLowerCase()
    .replace(/[“”"']/g, "")
    .replace(/\s+/g, "")
    .replace(/[。.!！?？,，、;；:：|/\\()（）[\]【】{}《》<>]/g, "");
}

/** 填空题标准答案可能是"要点1；要点2"这种多空形式 */
export function splitFillAnswer(text) {
  return String(text || "")
    .split(/[；;、,，|/\\\n]+/)
    .map((part) => part.trim())
    .filter(Boolean);
}

/**
 * 判分。
 * @returns {{storedAnswer: string, correct: boolean|null, correctAnswer: string, explanation: string}}
 *   correct 为 null 表示问答题（不自动判分）
 */
export function evaluateAnswer(question, submitted) {
  let storedAnswer = "";
  let correct = false;

  if (question.type === "multiple") {
    const selected = parseAnswerOptions(submitted);
    const expected = parseAnswerOptions(question.answer);
    storedAnswer = selected.join("、");
    correct = expected.length === selected.length && expected.every((key, index) => key === selected[index]);
  } else if (question.type === "single" || question.type === "judge") {
    const selected = parseAnswerOptions(submitted)[0] || String(submitted || "").trim().toUpperCase();
    storedAnswer = selected;
    correct = selected === String(question.answer || "").trim().toUpperCase();
  } else if (question.type === "fill") {
    storedAnswer = String(submitted || "").trim();
    const expectedParts = splitFillAnswer(question.answer);
    const normalizedSubmitted = normalizeFillAnswer(storedAnswer);
    if (expectedParts.length > 1) {
      correct = expectedParts.every((part) => normalizedSubmitted.includes(normalizeFillAnswer(part)));
    } else {
      correct = normalizedSubmitted === normalizeFillAnswer(question.answer);
    }
  } else if (question.type === "essay") {
    storedAnswer = String(submitted || "").trim();
    correct = null;
  }

  return {
    storedAnswer,
    correct,
    correctAnswer: question.correctAnswerText,
    explanation: question.explanation,
  };
}

/** 本次提交获得多少积分（与 server.js 的 pointsForResult 一致） */
export function pointsForResult(result) {
  let points = POINTS_PER_ANSWER;
  if (result.correct === true) points += CORRECT_BONUS_POINTS;
  if (result.correct === null) points += ESSAY_SUBMIT_BONUS_POINTS;
  return points;
}

/** 积分 -> 地图碎片 */
export function mapRewardSummary(points = 0) {
  const safePoints = Math.max(0, Number(points) || 0);
  const fragments = Math.min(MAP_FRAGMENT_COUNT, Math.floor(safePoints / POINTS_PER_MAP_FRAGMENT));
  const complete = fragments >= MAP_FRAGMENT_COUNT;
  const nextFragmentPoints = complete ? null : (fragments + 1) * POINTS_PER_MAP_FRAGMENT;
  return {
    points: safePoints,
    fragments,
    totalFragments: MAP_FRAGMENT_COUNT,
    pointsPerFragment: POINTS_PER_MAP_FRAGMENT,
    nextFragmentPoints,
    pointsToNextFragment: complete ? 0 : Math.max(0, nextFragmentPoints - safePoints),
    complete,
  };
}

export function createEmptyProgress() {
  return { answered: {}, chapterCompletedAt: {}, points: 0 };
}

/** 单章节进度 */
export function summarizeChapter(progress, chapter) {
  const ids = new Set(chapter.questions.map((question) => question.id));
  const records = Object.entries(progress.answered)
    .filter(([questionId]) => ids.has(questionId))
    .map(([, record]) => record);
  const answered = records.length;
  const correct = records.filter((record) => record.correct === true).length;
  const objectiveAnswered = records.filter((record) => record.correct !== null).length;
  return {
    chapterIndex: chapter.index,
    chapterName: chapter.name,
    total: chapter.count,
    answered,
    correct,
    objectiveAnswered,
    completed: answered >= chapter.count,
    completedAt: progress.chapterCompletedAt[chapter.index] || "",
  };
}

/**
 * 整体进度。
 * 注意：原来的小程序由管理员"发布"某章后学生才能做；
 * 纯静态网页没有管理员，改成"通关后自动解锁下一章"。
 */
export function summarizeUser(progress, bank) {
  const chapters = bank.chapters.map((chapter) => summarizeChapter(progress, chapter));
  const answeredRecords = Object.values(progress.answered).filter((record) => bank.byId.has(record.questionId));
  const answered = answeredRecords.length;
  const correct = answeredRecords.filter((record) => record.correct === true).length;
  const wrong = answeredRecords.filter((record) => record.correct === false).length;
  const allChaptersCompleted = chapters.length > 0 && chapters.every((chapter) => chapter.completed);
  const activeChapter = chapters.find((chapter) => !chapter.completed) || chapters[0] || null;

  return {
    total: bank.total,
    answered,
    correct,
    wrong,
    points: progress.points || 0,
    mapReward: mapRewardSummary(progress.points || 0),
    percent: bank.total ? Math.round((answered / bank.total) * 100) : 0,
    allChaptersCompleted,
    canUseOtherModes: allChaptersCompleted,
    activeChapter,
    chapters,
  };
}

/** 章节是否已解锁：第 1 章永远开放，之后需要上一章完成 */
export function isChapterUnlocked(progress, bank, chapterIndex) {
  const summary = summarizeUser(progress, bank);
  if (summary.allChaptersCompleted) return true;
  const position = bank.chapters.findIndex((chapter) => chapter.index === Number(chapterIndex));
  if (position <= 0) return position === 0;
  return summary.chapters[position - 1].completed;
}

/** 下一章该做什么：第一个未完成且已解锁的章节 */
export function nextChapterToPlay(progress, bank) {
  const summary = summarizeUser(progress, bank);
  const position = summary.chapters.findIndex((chapter) => !chapter.completed);
  if (position === -1) return summary.chapters[0] || null;
  if (position > 0 && !summary.chapters[position - 1].completed) {
    // 理论上不会发生（顺序解锁），兜底回退到上一个未完成章节
    return summary.chapters[position - 1];
  }
  return { ...summary.chapters[position], chapter: bank.byChapter.get(summary.chapters[position].chapterIndex) };
}

/** 错题列表（去重按题目顺序无关，按最近作答排序） */
export function wrongQuestions(progress, bank) {
  return Object.values(progress.answered)
    .filter((record) => record.correct === false)
    .map((record) => {
      const question = bank.byId.get(record.questionId);
      return question ? { question, record } : null;
    })
    .filter(Boolean)
    .sort((a, b) => String(b.record.lastAnsweredAt).localeCompare(String(a.record.lastAnsweredAt)));
}

/**
 * 每章完成时写入完成时间戳。
 * 直接修改传入的 progress（与 server.js 的 markCompletedChapters 行为一致）。
 */
export function markCompletedChapters(progress, bank, nowIso) {
  for (const chapter of bank.chapters) {
    const answeredAll = chapter.questions.every((question) => progress.answered[question.id]);
    if (answeredAll && !progress.chapterCompletedAt[chapter.index]) {
      progress.chapterCompletedAt[chapter.index] = nowIso || new Date().toISOString();
    }
  }
}
