import { checkLocalLlmAvailability, getLocalLlmEngine } from '../../ai/localLlm/engine';
import type { LocalModelId } from '../../ai/localLlm/models';
import type { LlmEngine } from '../../ai/localLlm/types';
import { useAiAvailability } from '../../ai/useAiAvailability';

/**
 * 既存の Chrome 内蔵 AI と同じ useAiAvailability 契約に、完全ローカルの
 * web-llm / wllama エンジンを載せる。モデルを変えると再初期化される。
 */
export function useLocalLlm(modelId: LocalModelId) {
  return useAiAvailability<LlmEngine>(
    {
      // WebGPU が無くても WASM フォールバックがあるので常にサポート扱い
      isSupported: () => true,
      checkAvailability: () => checkLocalLlmAvailability(modelId),
      createInstance: (onProgress) => getLocalLlmEngine(modelId, onProgress),
      // エンジンはモジュール側で 1 つ保持するので、アンマウント時には破棄しない
      disposeInstance: () => {},
    },
    [modelId],
  );
}
