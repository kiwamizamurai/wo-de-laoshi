import { isMobileDevice } from '../../lib/device';

/**
 * web-llm(WebGPU) で動かす Qwen2.5 の量子化済みモデル ID。
 * いずれも prebuiltAppConfig に含まれる（@mlc-ai/web-llm）。
 */
export type LocalModelId =
  | 'Qwen2.5-0.5B-Instruct-q4f16_1-MLC'
  | 'Qwen2.5-1.5B-Instruct-q4f16_1-MLC'
  | 'Qwen2.5-3B-Instruct-q4f16_1-MLC';

export type ModelTier = 'light' | 'balanced' | 'quality';

export interface LocalModelSpec {
  id: LocalModelId;
  /** "0.5B" のようなパラメータ数表示 */
  params: string;
  /** おおよその初回ダウンロード量(MB)。UX 警告の目安に使う */
  approxMB: number;
  tier: ModelTier;
}

export const LOCAL_MODELS: Record<LocalModelId, LocalModelSpec> = {
  'Qwen2.5-0.5B-Instruct-q4f16_1-MLC': { id: 'Qwen2.5-0.5B-Instruct-q4f16_1-MLC', params: '0.5B', approxMB: 350, tier: 'light' },
  'Qwen2.5-1.5B-Instruct-q4f16_1-MLC': { id: 'Qwen2.5-1.5B-Instruct-q4f16_1-MLC', params: '1.5B', approxMB: 1100, tier: 'balanced' },
  'Qwen2.5-3B-Instruct-q4f16_1-MLC': { id: 'Qwen2.5-3B-Instruct-q4f16_1-MLC', params: '3B', approxMB: 1900, tier: 'quality' },
};

export const MODEL_ORDER: LocalModelId[] = [
  'Qwen2.5-0.5B-Instruct-q4f16_1-MLC',
  'Qwen2.5-1.5B-Instruct-q4f16_1-MLC',
  'Qwen2.5-3B-Instruct-q4f16_1-MLC',
];

/**
 * 端末に応じた既定モデルを決める。
 * - PC: 3B（品質重視）
 * - モバイルで RAM が明らかに少ない(<6GB): 0.5B へ自動降格
 * - それ以外のモバイル: 1.5B（品質とサイズの分岐点）
 * iOS Safari は deviceMemory を公開しないため 1.5B 既定。メモリ上限が厳しい端末は
 * UI から手動で 0.5B に切り替えられる。
 */
export function recommendModelId(nav: Navigator = navigator): LocalModelId {
  if (!isMobileDevice(nav)) return 'Qwen2.5-3B-Instruct-q4f16_1-MLC';
  const deviceMemory = (nav as Navigator & { deviceMemory?: number }).deviceMemory;
  if (typeof deviceMemory === 'number' && deviceMemory < 6) {
    return 'Qwen2.5-0.5B-Instruct-q4f16_1-MLC';
  }
  return 'Qwen2.5-1.5B-Instruct-q4f16_1-MLC';
}
