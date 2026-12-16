import type { LlmEngine, ChatMsg } from '../../ai/localLlm/types';
import { toPinyin } from '../../lib/pinyin';
import type { ChatScenario } from '../../data/types';
import type { Locale } from '../../i18n/types';

export interface FeedbackResult {
  correctedText: string;
  explanation: string;
  score: number;
}

const FEEDBACK_SCHEMA = {
  type: 'object',
  properties: {
    correctedText: { type: 'string' },
    explanation: { type: 'string' },
    score: { type: 'integer', minimum: 0, maximum: 5 },
  },
  required: ['correctedText', 'explanation', 'score'],
} as const;

/**
 * ロールプレイ応答を簡体字と訳の2項目で返させる JSON Schema。
 * ピンインは LLM に出させず pinyin-pro で付与する（小型モデルはピンインを誤るため）。
 */
const REPLY_SCHEMA = {
  type: 'object',
  properties: {
    hanzi: { type: 'string' },
    ja: { type: 'string' },
  },
  required: ['hanzi', 'ja'],
} as const;

// 小型 Qwen は中国語の指示の方が精度が高いため、添削の指示も中国語で書く。
const FEEDBACK_SYSTEM_PROMPT: Record<Locale, string> = {
  ja: '你是中文老师。评价学习者说的中文。correctedText 给出自然的中文修改句，explanation 用日语做简短说明，score 给0到5的评分。',
  en: '你是中文老师。评价学习者说的中文。correctedText 给出自然的中文修改句，explanation 用英语做简短说明，score 给0到5的评分。',
};

/**
 * ロールプレイ用のシステムプロンプトを中国語で組み立てる。
 * シナリオの日本語 systemPrompt をそのまま渡すと小型モデルは応答をエコーしがちなので、
 * 役割(role)と HSK レベルから中国語の指示を生成する。ja 翻訳フィールドの言語は UI ロケールに合わせる。
 */
function buildRolePrompt(scenario: ChatScenario, locale: Locale): string {
  const studentZh = locale === 'ja' ? '学习中文的日本学生' : '学习中文的学生';
  const transLang = locale === 'ja' ? '日语' : '英语';
  return (
    `你在做角色扮演。你的角色：${scenario.role}。` +
    `请只用简体中文和${studentZh}对话。` +
    `要求：用 HSK${scenario.hskLevel} 级左右的简单词语和短句；不要纠正对方的语法；` +
    `自然地推进对话；每次只回复1~2句话；绝对不要重复学生说过的话。` +
    `每次回复提供 hanzi(你的中文回复) 和 ja(这句话的${transLang}翻译)。`
  );
}

export interface ChatTurnResult {
  /** "中国語\nピンイン\n訳文" の3行形式（parseAiReply が構造化表示する） */
  aiReply: string;
  feedback: FeedbackResult | null;
}

/**
 * ローカル Qwen LLM でロールプレイ会話と添削を行う。
 * ロールプレイは会話履歴を保持し、添削は 1 発話ごとに独立評価する。
 */
export class ChatSessionManager {
  #engine: LlmEngine | null = null;
  #history: ChatMsg[] = [];
  #feedbackPrompt = '';

  init(scenario: ChatScenario, locale: Locale, engine: LlmEngine): void {
    this.#engine = engine;
    this.#history = [{ role: 'system', content: buildRolePrompt(scenario, locale) }];
    this.#feedbackPrompt = FEEDBACK_SYSTEM_PROMPT[locale];
  }

  async sendUserMessage(text: string): Promise<ChatTurnResult> {
    const engine = this.#engine;
    if (!engine) throw new Error('ChatSessionManager is not initialized');

    this.#history.push({ role: 'user', content: text });
    const raw = await engine.generate({
      messages: this.#history,
      temperature: 0.8,
      maxTokens: 320,
      jsonSchema: REPLY_SCHEMA,
    });
    const reply = parseReply(raw);
    // 会話文脈は中国語本文だけを履歴に残す
    this.#history.push({ role: 'assistant', content: reply.hanzi || raw });

    const feedback = await engine
      .generate({
        messages: [
          { role: 'system', content: this.#feedbackPrompt },
          { role: 'user', content: text },
        ],
        temperature: 0.3,
        maxTokens: 400,
        jsonSchema: FEEDBACK_SCHEMA,
      })
      .then(parseFeedback)
      .catch(() => null);

    return { aiReply: `${reply.hanzi}\n${toPinyin(reply.hanzi)}\n${reply.ja}`, feedback };
  }

  dispose(): void {
    // engine は全機能で共有するシングルトンなので破棄しない。履歴のみクリア。
    this.#engine = null;
    this.#history = [];
  }
}

function parseReply(raw: string): { hanzi: string; ja: string } {
  try {
    const obj = JSON.parse(raw) as { hanzi?: unknown; ja?: unknown };
    return { hanzi: String(obj.hanzi ?? '').trim(), ja: String(obj.ja ?? '').trim() };
  } catch {
    return { hanzi: raw.trim(), ja: '' };
  }
}

function parseFeedback(raw: string): FeedbackResult | null {
  try {
    const obj = JSON.parse(raw) as Partial<FeedbackResult>;
    if (typeof obj.correctedText !== 'string' || typeof obj.explanation !== 'string') return null;
    const score = Math.max(0, Math.min(5, Math.round(Number(obj.score ?? 0))));
    return { correctedText: obj.correctedText, explanation: obj.explanation, score };
  } catch {
    return null;
  }
}
