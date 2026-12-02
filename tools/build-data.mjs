#!/usr/bin/env node
/**
 * 把服务端使用的题库与问答题答案，预计算成网页版直接可用的 data/questions.json。
 *
 * 输入： <项目根>/question_bank.json
 *        <项目根>/MapQuizAssistant/.../EssayAnswerBank.kt
 * 输出： map-explorer-web/data/questions.json
 *
 * 关键点：
 * 1. 把服务端 server.js 里 answerText / explanationText / typeLabel 的逻辑在这里复刻一遍，
 *    这样浏览器端不需要再实现一遍解析文本的逻辑，产物里直接带 correctAnswerText / explanation。
 * 2. 把正确答案（answer）一并下发，因为纯前端只能本地判分。
 *    参考答案 correctAnswerText 与解析 explanation 本来就要反馈给学生，
 *    所以纯前端无法阻止查看源码作弊（README 已说明）。
 *
 * 用法： node tools/build-data.mjs
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const HERE = path.dirname(fileURLToPath(import.meta.url));
const WEB_DIR = path.resolve(HERE, "..");
const ROOT = path.resolve(WEB_DIR, "..");

const BANK_PATH = path.join(ROOT, "question_bank.json");
const ESSAY_PATH = path.join(
  ROOT,
  "MapQuizAssistant",
  "app",
  "src",
  "main",
  "java",
  "cn",
  "edu",
  "mapquiz",
  "data",
  "EssayAnswerBank.kt",
);
const OUT_PATH = path.join(WEB_DIR, "data", "questions.json");

const MIME_IMAGE_DIR = "assets/question_images";

/* ---------------- 与 server.js 保持一致的纯函数 ---------------- */

function typeLabel(type) {
  return { single: "单选", multiple: "多选", judge: "判断", fill: "填空", essay: "问答" }[type] || "题目";
}

function parseAnswerOptions(answer) {
  if (Array.isArray(answer)) {
    return [...new Set(answer.map(String).join("").toUpperCase().match(/[A-Z]/g) || [])].sort();
  }
  return [...new Set(String(answer || "").toUpperCase().match(/[A-Z]/g) || [])].sort();
}

function normalizeFillAnswer(text) {
  return String(text || "")
    .trim()
    .toLowerCase()
    .replace(/[“”"']/g, "")
    .replace(/\s+/g, "")
    .replace(/[。.!！?？,，、;；:：|/\\()（）[\]【】{}《》<>]/g, "");
}

function splitFillAnswer(text) {
  return String(text || "")
    .split(/[；;、,，|/\\\n]+/)
    .map((part) => part.trim())
    .filter(Boolean);
}

function answerText(question, essayAnswers = {}) {
  if (question.answer && String(question.answer).trim()) {
    if (question.type === "single" || question.type === "judge") {
      const option = question.options.find((item) => item.key === question.answer);
      return option ? `${question.answer}. ${option.text}` : question.answer;
    }
    if (question.type === "multiple") {
      const keys = parseAnswerOptions(question.answer);
      const lines = question.options
        .filter((item) => keys.includes(item.key))
        .map((item) => `${item.key}. ${item.text}`);
      return lines.length ? lines.join("\n") : keys.join("、");
    }
    return question.answer;
  }
  return (
    essayAnswers[question.id] ||
    "本题为开放性问答题，可从概念界定、核心要点、作用或特点、实例说明四个方面组织答案。"
  );
}

function explanationText(question, essayAnswers = {}) {
  if (question.analysis && question.analysis.trim()) return question.analysis.trim();
  const answer = answerText(question, essayAnswers);
  if (question.type === "single") {
    return `本题考查概念、分类或方法的准确辨析。正确选项为：${answer}。作答时应抓住题干中的限定条件，再与各选项的定义和适用范围逐一对应。`;
  }
  if (question.type === "judge") {
    if (question.answer === "A") {
      return "该表述符合地图学中的相关概念或规律，因此判断为正确。复习时还要注意这一结论的适用条件。";
    }
    return "该表述存在概念混淆、条件缺失或范围扩大，因此判断为错误。应以教材中的准确表述为准，尤其留意题干中的绝对化说法。";
  }
  if (question.type === "multiple") {
    return `本题需要同时满足题干要求的全部选项。正确答案包括：\n${answer}\n多选题建议逐项判断，不要因为某个选项表述熟悉就忽略其适用条件。`;
  }
  if (question.type === "fill") {
    return `参考答案：${answer}。本题考查核心术语或基本结论，填空时要保证概念完整，并注意各空之间的逻辑顺序。`;
  }
  if (question.type === "essay") {
    return `参考作答要点：\n${answer}\n问答题可按“概念界定—核心要点—作用或特点—实例”的顺序展开。答案表述可以不同，但关键知识点应完整。`;
  }
  return `参考答案：${answer}`;
}

/* ---------------- 判分用的规范化 + 哈希 ---------------- */

/* ---------------- 读取问答题答案（Kotlin 文件） ---------------- */

function loadEssayAnswers() {
  if (!fs.existsSync(ESSAY_PATH)) {
    console.warn(`[警告] 未找到问答题答案文件：${ESSAY_PATH}`);
    return {};
  }
  const text = fs.readFileSync(ESSAY_PATH, "utf8");
  const answers = {};
  const re = /"(\d+)"\s+to\s+"((?:[^"\\]|\\.)*)"/g;
  for (const match of text.matchAll(re)) {
    try {
      answers[match[1]] = JSON.parse(`"${match[2]}"`);
    } catch {
      answers[match[1]] = match[2];
    }
  }
  return answers;
}

/* ---------------- 主流程 ---------------- */

function main() {
  if (!fs.existsSync(BANK_PATH)) {
    console.error(`[失败] 找不到题库：${BANK_PATH}`);
    process.exit(1);
  }

  const raw = JSON.parse(fs.readFileSync(BANK_PATH, "utf8"));
  const essayAnswers = loadEssayAnswers();
  console.log(`问答题参考答案：${Object.keys(essayAnswers).length} 条`);

  let dropped = 0;
  const chapters = (raw.chapters || [])
    .map((chapter, chapterIdx) => {
      const index = chapterIdx + 1;
      const questions = (chapter.questions || []).map((question, questionIdx) => {
        const type = question.type;
        const options = (question.options || []).map((option) => ({
          key: String(option.key || "").trim().toUpperCase(),
          text: String(option.text || "").trim(),
        }));
        const base = {
          id: String(question.id),
          number: Number(question.number || questionIdx + 1),
          type,
          typeLabel: question.typeLabel || typeLabel(type),
          question: question.question || question.text || "",
          options,
          images: (question.images || []).map((name) => `${MIME_IMAGE_DIR}/${name}`),
          chapterIndex: index,
          chapterName: chapter.name,
        };
        const forText = { ...base, answer: question.answer || "", analysis: question.analysis || "" };
        return {
          ...base,
          // 纯前端必须把答案下发到浏览器才能即时判分；参考答案与解析本来也要展示给学生，
          // 因此这里不做隐藏（README 里已说明纯前端无法防止查看源码作弊）。
          answer: question.answer || "",
          correctAnswerText: answerText(forText, essayAnswers),
          explanation: explanationText(forText, essayAnswers),
        };
      });
      if (!questions.length) dropped += 1;
      return { index, name: chapter.name, count: questions.length, questions };
    })
    .filter((chapter) => chapter.count > 0);

  const total = chapters.reduce((sum, chapter) => sum + chapter.count, 0);
  const payload = {
    meta: {
      title: raw.title || "地图学刷题小助手",
      generatedAt: new Date().toISOString(),
      total,
      chapterCount: chapters.length,
      note: "由 tools/build-data.mjs 从 question_bank.json 与 EssayAnswerBank.kt 生成，请勿手工编辑。",
      copyright: "网页版权属于 Henry Zhang，试题来源于网络。",
    },
    chapters,
  };

  fs.mkdirSync(path.dirname(OUT_PATH), { recursive: true });
  fs.writeFileSync(OUT_PATH, `${JSON.stringify(payload)}\n`, "utf8");

  const size = fs.statSync(OUT_PATH).size;
  console.log("");
  console.log(`章节：${chapters.length}（跳过空章节 ${dropped} 个）`);
  console.log(`题目：${total}`);
  console.log(`输出：${OUT_PATH}`);
  console.log(`大小：${(size / 1024).toFixed(0)} KB`);

  const missingImages = [];
  for (const chapter of chapters) {
    for (const question of chapter.questions) {
      for (const image of question.images) {
        if (!fs.existsSync(path.join(WEB_DIR, image))) missingImages.push(image);
      }
    }
  }
  if (missingImages.length) {
    console.warn(`[警告] 缺少 ${missingImages.length} 张配图，例如：${missingImages.slice(0, 3).join(", ")}`);
  } else {
    console.log("配图检查：全部存在。");
  }
}

main();
