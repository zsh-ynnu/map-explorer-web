#!/usr/bin/env node
/**
 * 判分与进度逻辑的单元测试（不需要浏览器）。
 *
 * 这些断言是在核对：网页版的判分规则是否与原来的服务端 MapQuizWeb/server.js 一致。
 *
 * 用法： node tools/test-logic.mjs
 */
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

import {
  MAP_FRAGMENT_COUNT,
  POINTS_PER_MAP_FRAGMENT,
  evaluateAnswer,
  isChapterUnlocked,
  mapRewardSummary,
  pointsForResult,
  summarizeChapter,
  summarizeUser,
} from "../js/logic.js";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const raw = JSON.parse(fs.readFileSync(path.join(ROOT, "data", "questions.json"), "utf8"));

const chapters = raw.chapters;
const byId = new Map();
for (const chapter of chapters) {
  for (const question of chapter.questions) byId.set(question.id, question);
}
const bank = {
  meta: raw.meta,
  chapters,
  byId,
  byChapter: new Map(chapters.map((chapter) => [chapter.index, chapter])),
  total: (raw.meta && raw.meta.total) || chapters.reduce((sum, chapter) => sum + chapter.questions.length, 0),
};

let passed = 0;
function check(name, fn) {
  try {
    fn();
    passed += 1;
    console.log(`  ok   ${name}`);
  } catch (error) {
    console.error(`  FAIL ${name}`);
    console.error(`       ${error.message}`);
    process.exitCode = 1;
  }
}

function findQuestion(type) {
  for (const chapter of chapters) {
    const found = chapter.questions.find((question) => question.type === type);
    if (found) return found;
  }
  throw new Error(`题库里没有 ${type} 类型的题`);
}

console.log("题库");
check("章节数为 8", () => assert.equal(chapters.length, 8));
check("题目总数为 586", () => assert.equal(bank.total, 586));
check("所有题目都能按 id 找到", () => assert.equal(byId.size, bank.total));
check("每道题都有参考答案与解析", () => {
  for (const chapter of chapters) {
    for (const question of chapter.questions) {
      assert.ok(question.correctAnswerText, `缺参考答案：${question.id}`);
      assert.ok(question.explanation, `缺解析：${question.id}`);
    }
  }
});

console.log("单选题判分");
check("选对得 true", () => {
  const question = findQuestion("single");
  assert.equal(evaluateAnswer(question, question.answer).correct, true);
});
check("选错得 false", () => {
  const question = findQuestion("single");
  const wrong = question.options.find((option) => option.key !== question.answer).key;
  assert.equal(evaluateAnswer(question, wrong).correct, false);
});

console.log("判断题判分");
check("判断答案 A/B 都能判", () => {
  const question = findQuestion("judge");
  assert.equal(evaluateAnswer(question, question.answer).correct, true);
});

console.log("多选题判分");
check("全对得 true（与顺序无关）", () => {
  const question = findQuestion("multiple");
  const reversed = question.answer.split("").reverse().join("");
  assert.equal(evaluateAnswer(question, reversed).correct, true);
});
check("少选得 false", () => {
  const question = findQuestion("multiple");
  const partial = question.answer.slice(0, Math.max(1, question.answer.length - 1));
  if (partial.length === question.answer.length) return; // 单选项多选，跳过
  assert.equal(evaluateAnswer(question, partial).correct, false);
});
check("多选得 false", () => {
  const question = findQuestion("multiple");
  const extra = question.answer.includes("D") ? "ABC" : "ABCD";
  assert.equal(evaluateAnswer(question, extra).correct, false);
});

console.log("填空题判分");
check("标准答案判对", () => {
  const question = findQuestion("fill");
  assert.equal(evaluateAnswer(question, question.answer).correct, true);
});
check("忽略空格与标点", () => {
  const question = findQuestion("fill");
  const messy = ` ${question.answer} 。`;
  assert.equal(evaluateAnswer(question, messy).correct, true);
});
check("错误答案判错", () => {
  const question = findQuestion("fill");
  assert.equal(evaluateAnswer(question, "完全不相关的答案XYZ").correct, false);
});
check("多空答案：包含全部要点即判对", () => {
  const multi = chapters
    .flatMap((chapter) => chapter.questions)
    .find((question) => question.type === "fill" && /[；;、,，]/.test(question.answer));
  if (!multi) {
    console.log("       （题库中没有多空填空题，跳过）");
    return;
  }
  const parts = multi.answer.split(/[；;、,，]/).map((part) => part.trim()).filter(Boolean);
  assert.ok(parts.length > 1);
  assert.equal(evaluateAnswer(multi, parts.join("；")).correct, true);
});

console.log("问答题");
check("不自动判分（correct 为 null）且给参考要点", () => {
  const question = findQuestion("essay");
  const result = evaluateAnswer(question, "我的作答");
  assert.equal(result.correct, null);
  assert.ok(result.correctAnswer && result.correctAnswer.length > 10);
});

console.log("积分规则");
check("答对客观题 = 1 + 2 = 3 分", () => assert.equal(pointsForResult({ correct: true }), 3));
check("答错客观题 = 1 分", () => assert.equal(pointsForResult({ correct: false }), 1));
check("提交问答题 = 1 + 1 = 2 分", () => assert.equal(pointsForResult({ correct: null }), 2));

console.log("地图碎片");
check("0 积分 0 碎片", () => assert.equal(mapRewardSummary(0).fragments, 0));
check("19 积分 0 碎片", () => assert.equal(mapRewardSummary(19).fragments, 0));
check("20 积分 1 碎片", () => assert.equal(mapRewardSummary(20).fragments, 1));
check("240 积分集满 12 片", () => {
  const reward = mapRewardSummary(240);
  assert.equal(reward.fragments, MAP_FRAGMENT_COUNT);
  assert.equal(reward.complete, true);
  assert.equal(reward.pointsToNextFragment, 0);
});
check("超过 240 也不超过 12 片", () => assert.equal(mapRewardSummary(9999).fragments, MAP_FRAGMENT_COUNT));
check("距下一片的积分计算正确", () => {
  const reward = mapRewardSummary(25);
  assert.equal(reward.fragments, 1);
  assert.equal(reward.nextFragmentPoints, 2 * POINTS_PER_MAP_FRAGMENT);
  assert.equal(reward.pointsToNextFragment, 15);
});

console.log("章节解锁与完成");
check("初始状态只有第 1 章解锁", () => {
  const empty = { answered: {}, chapterCompletedAt: {}, points: 0 };
  assert.equal(isChapterUnlocked(empty, bank, 1), true);
  assert.equal(isChapterUnlocked(empty, bank, 2), false);
  assert.equal(isChapterUnlocked(empty, bank, 8), false);
});
check("全章答完后该章标记完成并解锁下一章", () => {
  const progress = { answered: {}, chapterCompletedAt: {}, points: 0 };
  const first = chapters[0];
  for (const question of first.questions) {
    progress.answered[question.id] = {
      questionId: question.id,
      chapterIndex: first.index,
      correct: true,
      attempts: 1,
    };
  }
  const summary = summarizeChapter(progress, first);
  assert.equal(summary.completed, true);
  assert.equal(summary.answered, first.count);
  assert.equal(isChapterUnlocked(progress, bank, 2), true);
  assert.equal(isChapterUnlocked(progress, bank, 3), false);
});
check("整体进度百分比按总题数计算", () => {
  const progress = { answered: {}, chapterCompletedAt: {}, points: 0 };
  const question = chapters[0].questions[0];
  progress.answered[question.id] = { questionId: question.id, chapterIndex: 1, correct: true, attempts: 1 };
  const summary = summarizeUser(progress, bank);
  assert.equal(summary.answered, 1);
  assert.equal(summary.percent, Math.round((1 / bank.total) * 100));
});
check("全部章节完成才开启自由探索", () => {
  const progress = { answered: {}, chapterCompletedAt: {}, points: 0 };
  for (const chapter of chapters) {
    for (const question of chapter.questions) {
      progress.answered[question.id] = { questionId: question.id, chapterIndex: chapter.index, correct: true, attempts: 1 };
    }
  }
  const summary = summarizeUser(progress, bank);
  assert.equal(summary.allChaptersCompleted, true);
  assert.equal(summary.canUseOtherModes, true);
});

console.log("");
if (process.exitCode) {
  console.error("有测试失败。");
} else {
  console.log(`全部通过（${passed} 项）。`);
}
