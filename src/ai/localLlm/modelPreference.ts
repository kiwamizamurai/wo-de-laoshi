import { MODEL_ORDER, recommendModelId, type LocalModelId } from './models';

/**
 * アプリ全体で共有する「使用モデル」の設定。
 * 全機能（例文・翻訳・会話）が同じモデルを使うことで、ダウンロードは 1 回で済み、
 * engine.ts のシングルトンがそのまま再利用される。
 */
const STORAGE_KEY = 'wdl.localLlmModel';

function isValid(id: string): id is LocalModelId {
  return (MODEL_ORDER as string[]).includes(id);
}

export function getPreferredModel(): LocalModelId {
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (saved && isValid(saved)) return saved;
  } catch {
    // localStorage 不可の環境では端末推奨にフォールバック
  }
  return recommendModelId();
}

export function setPreferredModel(id: LocalModelId): void {
  try {
    localStorage.setItem(STORAGE_KEY, id);
  } catch {
    // 保存できなくても動作は継続する
  }
}
