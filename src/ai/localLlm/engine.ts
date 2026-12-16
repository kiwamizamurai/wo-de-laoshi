import type { AvailabilityState } from '../types';
import type { LlmEngine } from './types';
import type { LocalModelId } from './models';
import { hasWebGpu } from './webgpu';

/**
 * ロード済みエンジンをモジュール内に 1 つだけ保持する。ページを離れて戻っても
 * 再ダウンロード/再初期化しないためのキャッシュ。モデルを切り替えたときだけ破棄する。
 */
let current: { key: string; engine: LlmEngine } | null = null;
let inflight: { key: string; promise: Promise<LlmEngine> } | null = null;

/**
 * 選択モデルが「すぐ使える(available)」か「初回ダウンロードが要る(downloadable)」かを返す。
 * useAiAvailability がこの結果で opt-in ダウンロード UI を出し分ける。
 */
export async function checkLocalLlmAvailability(modelId: LocalModelId): Promise<AvailabilityState> {
  if (current && current.key === cacheKey(modelId)) return 'available';
  if (hasWebGpu()) {
    const { isWebllmModelCached } = await import('./webllmEngine');
    return (await isWebllmModelCached(modelId)) ? 'available' : 'downloadable';
  }
  // WASM フォールバックは常に opt-in（キャッシュ判定を省略）
  return 'downloadable';
}

/**
 * 選択モデルのエンジンを取得する。WebGPU があれば web-llm、無ければ wllama(WASM)。
 * onProgress は 0..1 のダウンロード/初期化進捗。
 */
export async function getLocalLlmEngine(
  modelId: LocalModelId,
  onProgress: (ratio: number) => void,
): Promise<LlmEngine> {
  const key = cacheKey(modelId);
  if (current && current.key === key) {
    onProgress(1);
    return current.engine;
  }
  // 同じモデルのロードが進行中ならそれを共有。別モデルなら新たに開始する（モデル切替対応）。
  if (inflight && inflight.key === key) return inflight.promise;

  const promise = (async () => {
    if (current) {
      await current.engine.dispose().catch(() => {});
      current = null;
    }
    const engine = hasWebGpu()
      ? await (await import('./webllmEngine')).createWebllmEngine(modelId, onProgress)
      : await (await import('./wllamaEngine')).createWllamaEngine(onProgress);
    current = { key, engine };
    return engine;
  })();
  inflight = { key, promise };

  try {
    return await promise;
  } finally {
    if (inflight?.key === key) inflight = null;
  }
}

/** どのバックエンドが使われるか（UI 表示用）。 */
export function activeBackend(): 'webgpu' | 'wasm' {
  return hasWebGpu() ? 'webgpu' : 'wasm';
}

function cacheKey(modelId: LocalModelId): string {
  // WASM フォールバック時はモデル ID に関わらず固定の 0.5B を使うのでキーを分ける
  return hasWebGpu() ? `webgpu:${modelId}` : 'wasm:fallback';
}
