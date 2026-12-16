import { pinyin } from 'pinyin-pro';

/**
 * 簡体字中国語に声調記号つきピンインを付ける（決定的・辞書ベース）。
 * 小型 LLM はピンインを誤りやすいため、ピンインは LLM ではなく pinyin-pro で確定させる。
 * 中国語以外の文字（句読点・英数字）はそのまま残す。
 */
export function toPinyin(hanzi: string): string {
  const text = hanzi.trim();
  if (!text) return '';
  return pinyin(text, { toneType: 'symbol', type: 'string', nonZh: 'consecutive' }).trim();
}
