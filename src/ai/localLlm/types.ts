/**
 * 完全ローカル（クラウド不使用）で動くLLMエンジンの共通インターフェース。
 * WebGPU が使えれば web-llm、使えなければ wllama(WASM) が同じ形を実装する。
 */

export type LlmBackend = 'webgpu' | 'wasm';

export interface ChatMsg {
  role: 'system' | 'user' | 'assistant';
  content: string;
}

export interface GenerateParams {
  messages: ChatMsg[];
  temperature?: number;
  maxTokens?: number;
  /**
   * 指定すると、この JSON Schema に沿った出力を文法制約デコードで強制する。
   * 小型モデル(0.5B/1.5B)は自由形式だと JSON を守れないことが多いため、
   * 構造化出力が必要な機能では必ず渡す。
   */
  jsonSchema?: object;
}

export interface LlmEngine {
  /** ロード済みモデルの識別子（表示用） */
  readonly modelId: string;
  readonly backend: LlmBackend;
  /** 1 回のチャット補完。生成されたテキスト本文を返す */
  generate(params: GenerateParams): Promise<string>;
  /** GPU/メモリ上のモデルを解放する */
  dispose(): Promise<void>;
}
