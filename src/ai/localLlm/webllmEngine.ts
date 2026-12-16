import type { LlmEngine, GenerateParams } from './types';
import type { LocalModelId } from './models';

/** モデルの重みが既に Cache Storage にあるか（＝ダウンロード不要か）を確認する。 */
export async function isWebllmModelCached(modelId: LocalModelId): Promise<boolean> {
  const webllm = await import('@mlc-ai/web-llm');
  try {
    return await webllm.hasModelInCache(modelId);
  } catch {
    return false;
  }
}

/**
 * web-llm(WebGPU) エンジンを生成する。初回はモデルの重みを HuggingFace から取得し
 * Cache Storage に保存する（onProgress は 0..1）。2 回目以降はキャッシュから高速起動。
 */
export async function createWebllmEngine(
  modelId: LocalModelId,
  onProgress: (ratio: number) => void,
): Promise<LlmEngine> {
  const webllm = await import('@mlc-ai/web-llm');
  const engine = await webllm.CreateMLCEngine(modelId, {
    initProgressCallback: (report: { progress: number }) => onProgress(report.progress),
  });

  return {
    modelId,
    backend: 'webgpu',
    async generate(params: GenerateParams): Promise<string> {
      const completion = await engine.chat.completions.create({
        messages: params.messages as never,
        temperature: params.temperature ?? 0.7,
        max_tokens: params.maxTokens ?? 700,
        // web-llm の json_object は schema 文字列が必須（未指定だと grammar matcher が落ちる）
        ...(params.jsonSchema
          ? { response_format: { type: 'json_object' as const, schema: JSON.stringify(params.jsonSchema) } }
          : {}),
      });
      return completion.choices[0]?.message?.content ?? '';
    },
    async dispose(): Promise<void> {
      await engine.unload();
    },
  };
}
