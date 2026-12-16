import type { LlmEngine } from './types';

/**
 * ローカル Qwen LLM を使う機能別タスク。例文生成・翻訳・会話が同じ engine.generate 上で動く。
 * 小型 Qwen は日本語の指示より中国語の指示の方が精度が高いため、system prompt は中国語で書く。
 */

const LANG_NAME_ZH: Record<string, string> = {
  zh: '简体中文',
  ja: '日语',
  en: '英语',
};

function langNameZh(code: string): string {
  return LANG_NAME_ZH[code] ?? code;
}

/** text を source 言語から target 言語へ翻訳する。訳文のみを返す。 */
export async function llmTranslate(
  engine: LlmEngine,
  text: string,
  source: string,
  target: string,
): Promise<string> {
  const out = await engine.generate({
    messages: [
      {
        role: 'system',
        content:
          `你是专业翻译。把用户输入的${langNameZh(source)}翻译成${langNameZh(target)}。` +
          '只输出译文本身，不要加任何解释、原文或引号。',
      },
      { role: 'user', content: text },
    ],
    temperature: 0.3,
    maxTokens: 800,
  });
  return stripWrappingQuotes(out.trim());
}

function stripWrappingQuotes(s: string): string {
  if (s.length >= 2 && /^["'「『]/.test(s) && /["'」』]$/.test(s)) {
    return s.slice(1, -1).trim();
  }
  return s;
}
