/**
 * 题库加载与索引。
 *
 * data/questions.json 由 tools/build-data.mjs 生成，
 * 里面已经把服务端的 correctAnswerText / explanation 预计算好了。
 */

export const DATA_URL = "data/questions.json";

/**
 * @param {string} url
 * @returns {Promise<{meta: object, chapters: Array, byId: Map, byChapter: Map, total: number}>}
 */
export async function loadBank(url = DATA_URL) {
  let response;
  try {
    response = await fetch(url, { cache: "no-cache" });
  } catch (error) {
    throw new Error(
      `题库加载失败：${error.message}。如果你是用双击 index.html 的方式打开的，请改用本地服务器（见 README）。`,
    );
  }
  if (!response.ok) {
    throw new Error(`题库加载失败：HTTP ${response.status}。请确认 data/questions.json 存在。`);
  }
  const data = await response.json();
  if (!data || !Array.isArray(data.chapters) || !data.chapters.length) {
    throw new Error("题库格式不正确：没有找到章节数据。");
  }

  const byId = new Map();
  const byChapter = new Map();
  for (const chapter of data.chapters) {
    byChapter.set(chapter.index, chapter);
    for (const question of chapter.questions) {
      byId.set(question.id, question);
    }
  }
  const total = data.chapters.reduce((sum, chapter) => sum + chapter.questions.length, 0);

  return { meta: data.meta || {}, chapters: data.chapters, byId, byChapter, total };
}

/** 章节内全部题目（按题库顺序） */
export function chapterQuestions(bank, chapterIndex) {
  const chapter = bank.byChapter.get(Number(chapterIndex));
  return chapter ? chapter.questions.slice() : [];
}

/** 从全部客观题里随机取 n 道（自由探索用） */
export function randomQuestions(bank, count = 8) {
  const pool = [];
  for (const chapter of bank.chapters) {
    for (const question of chapter.questions) {
      if (["single", "multiple", "judge", "fill"].includes(question.type)) pool.push(question);
    }
  }
  for (let i = pool.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [pool[i], pool[j]] = [pool[j], pool[i]];
  }
  return pool.slice(0, count);
}

/** 找到该章节里第一道还没作答的题；全部作答过则返回 0（从第一题开始复习） */
export function firstUnansweredIndex(progress, questions) {
  const index = questions.findIndex((question) => !progress.answered[question.id]);
  return index === -1 ? 0 : index;
}
