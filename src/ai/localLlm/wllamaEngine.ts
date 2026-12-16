import wasmUrl from '@wllama/wllama/esm/wasm/wllama.wasm?url';
import type { LlmEngine, GenerateParams } from './types';

/**
 * WebGPU が無い端末向けのフォールバック（WASM / CPU 推論）。
 * web-llm と違い WebGPU 不要で動くが遅いので、最小の 0.5B(GGUF) を使う。
 * モデルは HuggingFace の公開 GGUF を取得して Cache Storage に保存する。
 */
const FALLBACK_GGUF_URL =
  'https://huggingface.co/Qwen/Qwen2.5-0.5B-Instruct-GGUF/resolve/main/qwen2.5-0.5b-instruct-q4_k_m.gguf';

export async function createWllamaEngine(onProgress: (ratio: number) => void): Promise<LlmEngine> {
  const { Wllama } = await import('@wllama/wllama');
  const wllama = new Wllama({ default: wasmUrl });

  await wllama.loadModelFromUrl(FALLBACK_GGUF_URL, {
    progressCallback: ({ loaded, total }: { loaded: number; total: number }) =>
      onProgress(total > 0 ? loaded / total : 0),
  });

  return {
    modelId: 'Qwen2.5-0.5B-Instruct (GGUF / WASM)',
    backend: 'wasm',
    async generate(params: GenerateParams): Promise<string> {
      const completion = await wllama.createChatCompletion({
        messages: params.messages,
        temperature: params.temperature ?? 0.7,
        max_tokens: params.maxTokens ?? 700,
        ...(params.jsonSchema
          ? { response_format: { type: 'json_schema' as const, json_schema: { name: 'output', schema: params.jsonSchema } } }
          : {}),
      });
      return completion.choices[0]?.message?.content ?? '';
    },
    async dispose(): Promise<void> {
      await wllama.exit();
    },
  };
}
