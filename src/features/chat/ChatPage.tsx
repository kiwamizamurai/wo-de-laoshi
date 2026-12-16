import { useRef, useState } from 'hono/jsx/dom';
import { AiStateView } from '../../ai/AiStateView';
import { getPreferredModel } from '../../ai/localLlm/modelPreference';
import type { LlmEngine } from '../../ai/localLlm/types';
import scenariosData from '../../data/scenarios.json';
import { pickLocalized } from '../../data/localized';
import type { ChatScenario } from '../../data/types';
import { useLocale, useT } from '../../i18n/LocaleContext';
import type { Locale } from '../../i18n/types';
import { useLocalLlm } from '../sentences/useLocalLlm';
import { ChatSessionManager } from './ChatSessionManager';
import { ChatMessage } from './ChatMessage';
import { TypingIndicator } from './TypingIndicator';
import { useChatSession } from './useChatSession';

const SCENARIOS = scenariosData as ChatScenario[];

interface ChatPageProps {
  scenarioId: string;
  onExit: () => void;
}

export function ChatPage({ scenarioId, onExit }: ChatPageProps) {
  const t = useT();
  const { locale } = useLocale();
  const scenario = SCENARIOS.find((s) => s.id === scenarioId);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <button className="btn" onClick={onExit}>
          {t.chat.backToScenarios}
        </button>
        {scenario ? <strong>{pickLocalized(scenario.title, locale)}</strong> : null}
      </div>
      {scenario ? <ChatPageBody scenario={scenario} /> : <p className="muted">{t.chat.scenarioNotFound}</p>}
    </div>
  );
}

function ChatPageBody({ scenario }: { scenario: ChatScenario }) {
  const t = useT();
  const { locale } = useLocale();
  const { state, retry } = useLocalLlm(getPreferredModel());

  return (
    <AiStateView state={state} onRetry={retry} featureLabel={t.chat.featureLabel}>
      {(engine) => <ChatConversation scenario={scenario} engine={engine} locale={locale} />}
    </AiStateView>
  );
}

function ChatConversation({
  scenario,
  engine,
  locale,
}: {
  scenario: ChatScenario;
  engine: LlmEngine;
  locale: Locale;
}) {
  const t = useT();
  const [input, setInput] = useState('');

  // 共有エンジンに紐づく会話マネージャを保持し、シナリオ/言語/モデルが変わったら作り直す
  const managerRef = useRef<ChatSessionManager | null>(null);
  if (!managerRef.current) managerRef.current = new ChatSessionManager();
  const manager = managerRef.current;
  const keyRef = useRef('');
  const key = `${scenario.id}|${locale}|${engine.modelId}`;
  if (keyRef.current !== key) {
    manager.init(scenario, locale, engine);
    keyRef.current = key;
  }

  const { turns, sending, reachedLimit, turnCount, maxTurns, sendMessage } = useChatSession(scenario, manager);

  function handleSend(): void {
    const text = input.trim();
    if (!text) return;
    setInput('');
    void sendMessage(text);
  }

  return (
    <>
      <div style={{ display: 'flex', flexDirection: 'column', gap: '0.6rem' }}>
        {turns.map((turn, i) => (
          <ChatMessage key={i} turn={turn} />
        ))}
        {sending && turns[turns.length - 1]?.role === 'user' ? <TypingIndicator /> : null}
      </div>
      {reachedLimit ? (
        <p className="muted" style={{ fontSize: '0.85rem' }}>
          {t.chat.turnLimitReached(maxTurns)}
        </p>
      ) : (
        <div style={{ display: 'flex', gap: '0.5rem' }}>
          <input
            value={input}
            onInput={(event: any) => setInput(event.target.value)}
            onKeyDown={(event: any) => {
              if (event.key === 'Enter') handleSend();
            }}
            placeholder={t.chat.inputPlaceholder}
            disabled={sending}
            style={{
              flex: 1,
              padding: '0.6rem',
              borderRadius: 'var(--radius-md)',
              border: '1px solid var(--color-border)',
              background: 'var(--color-surface)',
              color: 'var(--color-text)',
            }}
          />
          <button className="btn btn-primary" onClick={handleSend} disabled={sending}>
            {t.chat.send}
          </button>
        </div>
      )}
      <span className="muted" style={{ fontSize: '0.75rem' }}>
        {t.chat.turnCounter(turnCount, maxTurns)}
      </span>
    </>
  );
}
