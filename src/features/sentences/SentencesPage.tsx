import { useState } from 'hono/jsx/dom';
import { AiStateView } from '../../ai/AiStateView';
import { activeBackend } from '../../ai/localLlm/engine';
import { LOCAL_MODELS, MODEL_ORDER, type LocalModelId } from '../../ai/localLlm/models';
import { getPreferredModel, setPreferredModel } from '../../ai/localLlm/modelPreference';
import type { LlmEngine } from '../../ai/localLlm/types';
import { CopyButton } from '../../components/CopyButton';
import { SpeakButton } from '../../components/SpeakButton';
import { useT } from '../../i18n/LocaleContext';
import { PinyinLine } from '../translate/PinyinLine';
import { generateExamples, type ExampleSentence } from './sentenceGenerator';
import { useLocalLlm } from './useLocalLlm';

type GenState =
  | { status: 'idle' }
  | { status: 'generating' }
  | { status: 'done'; sentences: ExampleSentence[] }
  | { status: 'error' };

const COUNT_OPTIONS = [3, 5];

export function SentencesPage() {
  const t = useT();
  const backend = activeBackend();
  const [modelId, setModelId] = useState<LocalModelId>(getPreferredModel());
  const [term, setTerm] = useState('');
  const [count, setCount] = useState(3);
  const [gen, setGen] = useState<GenState>({ status: 'idle' });

  const { state, retry } = useLocalLlm(modelId);
  const spec = LOCAL_MODELS[modelId];
  const sizeMB = backend === 'wasm' ? LOCAL_MODELS['Qwen2.5-0.5B-Instruct-q4f16_1-MLC'].approxMB : spec.approxMB;

  async function handleGenerate(engine: LlmEngine): Promise<void> {
    if (!term.trim()) return;
    setGen({ status: 'generating' });
    try {
      const sentences = await generateExamples(engine, term.trim(), count);
      setGen({ status: 'done', sentences });
    } catch {
      setGen({ status: 'error' });
    }
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
      <div style={{ display: 'flex', flexDirection: 'column', gap: '0.3rem' }}>
        <h2 style={{ margin: 0 }}>{t.sentences.featureLabel}</h2>
        <p className="muted" style={{ margin: 0, fontSize: '0.9rem' }}>
          {t.sentences.intro}
        </p>
      </div>

      <div className="card" style={{ padding: '0.85rem', display: 'flex', flexDirection: 'column', gap: '0.6rem' }}>
        <span style={{ fontSize: '0.8rem', fontWeight: 700 }}>
          {t.sentences.localBadge(backend === 'wasm' ? t.sentences.backendWasm : t.sentences.backendWebgpu)}
        </span>
        {backend === 'webgpu' ? (
          <label style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', fontSize: '0.85rem' }}>
            <span className="muted">{t.sentences.modelLabel}</span>
            <select
              value={modelId}
              onChange={(event: any) => {
                const next = event.target.value as LocalModelId;
                setPreferredModel(next);
                setModelId(next);
                setGen({ status: 'idle' });
              }}
              style={{
                flex: 1,
                padding: '0.4rem',
                borderRadius: 'var(--radius-md)',
                border: '1px solid var(--color-border)',
                background: 'var(--color-surface)',
                color: 'var(--color-text)',
                fontFamily: 'inherit',
              }}
            >
              {MODEL_ORDER.map((id) => (
                <option key={id} value={id}>
                  {t.sentences.modelOption(LOCAL_MODELS[id].params, t.sentences.tier[LOCAL_MODELS[id].tier])}
                </option>
              ))}
            </select>
          </label>
        ) : null}
        <span className="muted" style={{ fontSize: '0.8rem' }}>
          {t.sentences.downloadNote(sizeMB)}
        </span>
      </div>

      <AiStateView
        state={state}
        onRetry={retry}
        featureLabel={t.sentences.featureLabel}
        unsupportedMessage={t.sentences.unsupported}
      >
        {(engine) => (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
            <input
              value={term}
              onInput={(event: any) => setTerm(event.target.value)}
              placeholder={t.sentences.inputPlaceholder}
              style={{
                padding: '0.7rem',
                borderRadius: 'var(--radius-md)',
                border: '1px solid var(--color-border)',
                background: 'var(--color-surface)',
                color: 'var(--color-text)',
                fontFamily: 'inherit',
              }}
            />
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
              <label style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', fontSize: '0.85rem' }}>
                <span className="muted">{t.sentences.countLabel}</span>
                <select
                  value={String(count)}
                  onChange={(event: any) => setCount(Number(event.target.value))}
                  style={{
                    padding: '0.4rem',
                    borderRadius: 'var(--radius-md)',
                    border: '1px solid var(--color-border)',
                    background: 'var(--color-surface)',
                    color: 'var(--color-text)',
                    fontFamily: 'inherit',
                  }}
                >
                  {COUNT_OPTIONS.map((n) => (
                    <option key={n} value={String(n)}>
                      {n}
                    </option>
                  ))}
                </select>
              </label>
              <button
                className="btn btn-primary"
                onClick={() => handleGenerate(engine)}
                disabled={gen.status === 'generating' || !term.trim()}
                style={{ flex: 1 }}
              >
                {gen.status === 'generating' ? t.sentences.generating : t.sentences.generate}
              </button>
            </div>

            {gen.status === 'error' ? <p className="muted">{t.sentences.error}</p> : null}
            {gen.status === 'done' && gen.sentences.length === 0 ? (
              <p className="muted">{t.sentences.error}</p>
            ) : null}

            {gen.status === 'done'
              ? gen.sentences.map((s, i) => (
                  <div
                    key={i}
                    className="card anim-slide-up-in"
                    style={{ padding: '0.85rem', display: 'flex', flexDirection: 'column', gap: '0.35rem' }}
                  >
                    <PinyinLine pinyin={s.pinyin || null} loading={false} />
                    <div style={{ display: 'flex', alignItems: 'flex-start', gap: '0.5rem' }}>
                      <p className="hanzi" style={{ margin: 0, flex: 1, fontSize: '1.3rem' }}>
                        {s.hanzi}
                      </p>
                      <SpeakButton text={s.hanzi} lang="zh-CN" />
                      <CopyButton text={s.hanzi} />
                    </div>
                    {s.ja ? (
                      <p className="muted" style={{ margin: 0, fontSize: '0.9rem' }}>
                        {s.ja}
                      </p>
                    ) : null}
                  </div>
                ))
              : null}
          </div>
        )}
      </AiStateView>
    </div>
  );
}
