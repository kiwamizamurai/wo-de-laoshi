import type { LlmEngine } from '../../ai/localLlm/types';
import { toPinyin } from '../../lib/pinyin';

export interface ExampleSentence {
  /** 簡体字の中国語の文 */
  hanzi: string;
  /** 声調記号つきピンイン（pinyin-pro で決定的に生成） */
  pinyin: string;
  /** 日本語訳 */
  ja: string;
}

// 小型 Qwen は日本語の指示より中国語の指示の方が精度が高いため、system prompt は中国語で書く。
const SYSTEM_PROMPT =
  '你是对日本人教中文的老师。根据用户给的词语、短语或语法点，造自然、实用的简体中文例句。' +
  '优先使用日常口语表达，并保证每句都真正用到指定的词语。' +
  '每个例句提供 hanzi(简体中文句子) 和 ja(该句子的自然日语翻译)。';

/** 文法制約デコード用の JSON Schema。ピンインは LLM に出させず pinyin-pro で付ける。 */
const SENTENCES_SCHEMA = {
  type: 'object',
  properties: {
    sentences: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          hanzi: { type: 'string' },
          ja: { type: 'string' },
        },
        required: ['hanzi', 'ja'],
      },
    },
  },
  required: ['sentences'],
} as const;

/** かな（ひらがな・カタカナ）を含むなら日本語入力とみなす。漢字は中日共通なので判定に使わない。 */
function isJapaneseInput(term: string): boolean {
  return /[぀-ゟ゠-ヿ]/.test(term);
}

/**
 * 日本語の語を対応する簡体字中国語の語に正規化する。
 * 小型 Qwen は「日本語の語で例文を作れ」を一発でこなせず日本語のまま返すため、
 * 先に語を中国語へ翻訳してから例文生成に渡す。
 */
async function normalizeTermToChinese(engine: LlmEngine, term: string): Promise<string> {
  if (!isJapaneseInput(term)) return term;
  const zh = await engine.generate({
    messages: [
      {
        role: 'system',
        content:
          '你是中日词典。把用户输入的日语词语或短语翻译成对应的简体中文词语。' +
          '只输出最常用的中文词语本身，不要加拼音、解释或标点。',
      },
      { role: 'user', content: term },
    ],
    temperature: 0.2,
    maxTokens: 40,
  });
  const cleaned = zh.trim().replace(/[「」『』"'。、，\s]/g, '');
  return cleaned.length > 0 && !isJapaneseInput(cleaned) ? cleaned : term;
}

/**
 * 退化した生成結果かどうかを判定する。
 * - 語をそのまま並べただけ（文になっていない）
 * - かな混入（小型モデルが中国語に変換しきれず日本語を出した）
 */
function hasKana(s: string): boolean {
  return /[぀-ゟ゠-ヿ]/.test(s);
}

function looksDegenerate(sentences: ExampleSentence[], term: string): boolean {
  if (sentences.length === 0) return true;
  return sentences.some(
    (s) => hasKana(s.hanzi) || s.hanzi.replace(/[。！？．，、\s]/g, '') === term,
  );
}

/**
 * 指定した語句を使った例文を count 件生成する。
 * - 日本語入力は先に中国語へ正規化（例: 週末 → 周末）。
 * - 小型モデルは稀に語だけ返すので、退化した結果なら一度だけ強めに作り直す。
 * - ピンインは pinyin-pro で決定的に付与。
 */
export async function generateExamples(
  engine: LlmEngine,
  term: string,
  count: number,
): Promise<ExampleSentence[]> {
  const zhTerm = await normalizeTermToChinese(engine, term);

  const run = (temperature: number, nudge = '') =>
    engine.generate({
      messages: [
        { role: 'system', content: SYSTEM_PROMPT },
        { role: 'user', content: `请用「${zhTerm}」造${count}个例句。${nudge}` },
      ],
      temperature,
      maxTokens: 900,
      jsonSchema: SENTENCES_SCHEMA,
    });

  let sentences = parseSentences(await run(0.7));
  if (looksDegenerate(sentences, zhTerm)) {
    sentences = parseSentences(await run(0.5, '每句必须是完整的句子，不能只写这个词。'));
  }
  return sentences;
}

/**
 * モデル出力から例文配列を取り出し、ピンインを pinyin-pro で付与する。
 * 素の JSON.parse が失敗したら最初の `{` から最後の `}` までを抜き出して再試行する。
 */
export function parseSentences(raw: string): ExampleSentence[] {
  const parsed = tryParse(raw) ?? tryParse(extractJsonObject(raw));
  if (!parsed || !Array.isArray(parsed.sentences)) {
    throw new Error('例文の解析に失敗しました');
  }
  return parsed.sentences
    .map((s): ExampleSentence => {
      const hanzi = String(s?.hanzi ?? '').trim();
      return { hanzi, pinyin: toPinyin(hanzi), ja: String(s?.ja ?? '').trim() };
    })
    .filter((s) => s.hanzi.length > 0);
}

interface ParsedShape {
  sentences?: Array<{ hanzi?: unknown; ja?: unknown }>;
}

function tryParse(text: string | null): ParsedShape | null {
  if (!text) return null;
  try {
    return JSON.parse(text) as ParsedShape;
  } catch {
    return null;
  }
}

function extractJsonObject(text: string): string | null {
  const start = text.indexOf('{');
  const end = text.lastIndexOf('}');
  if (start === -1 || end === -1 || end <= start) return null;
  return text.slice(start, end + 1);
}
