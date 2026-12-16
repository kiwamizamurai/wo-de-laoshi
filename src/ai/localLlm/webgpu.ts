/** このブラウザ/端末で WebGPU が利用可能かを判定する。 */
export function hasWebGpu(): boolean {
  return typeof navigator !== 'undefined' && 'gpu' in navigator && !!(navigator as { gpu?: unknown }).gpu;
}

/**
 * WebGPU アダプタが実際に取得できるかまで確認する（gpu オブジェクトはあるが
 * アダプタが無い環境を弾くため）。呼び出しは非同期。
 */
export async function webGpuAdapterAvailable(): Promise<boolean> {
  if (!hasWebGpu()) return false;
  try {
    const gpu = (navigator as unknown as { gpu: { requestAdapter(): Promise<unknown> } }).gpu;
    const adapter = await gpu.requestAdapter();
    return adapter != null;
  } catch {
    return false;
  }
}
