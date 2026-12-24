import { useState } from 'react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import remarkMath from 'remark-math';
import rehypeKatex from 'rehype-katex';
import { models, type ModelId } from '../shared/models';

type PanelId = 'left' | 'right';
type PanelState = {
  status: 'idle' | 'loading' | 'done' | 'error';
  answer: string;
  elapsedMs: number | null;
  tokens: number | null;
  error: string | null;
};
type StreamEvent = {
  panel: PanelId;
  type: 'delta' | 'done' | 'error';
  content?: string;
  elapsedMs?: number;
  tokens?: number | null;
  message?: string;
};

const emptyPanel = (): PanelState => ({ status: 'idle', answer: '', elapsedMs: null, tokens: null, error: null });
function formatDuration(milliseconds: number | null) {
  if (milliseconds === null) return '—';
  return milliseconds < 1_000 ? `${milliseconds} ms` : `${(milliseconds / 1_000).toFixed(1)} s`;
}

function ModelSelect({ value, onChange, side, disabled }: { value: ModelId; onChange: (value: ModelId) => void; side: 'A' | 'B'; disabled: boolean }) {
  const selected = models.find((model) => model.id === value)!;
  return (
    <label className="model-select">
      <span className="sr-only">Choose model for response {side}</span>
      <span className={`model-mark ${side === 'A' ? 'model-mark-a' : 'model-mark-b'}`}>{side}</span>
      <select value={value} disabled={disabled} onChange={(event) => onChange(event.target.value as ModelId)}>
        {models.map((model) => <option value={model.id} key={model.id}>{model.name} · {model.provider}</option>)}
      </select>
      <span className="select-chevron" aria-hidden="true">⌄</span>
      <span className="sr-only">Selected: {selected.name}</span>
    </label>
  );
}

function ResponsePanel({ side, modelId, state }: { side: 'A' | 'B'; modelId: ModelId; state: PanelState }) {
  const model = models.find((item) => item.id === modelId)!;
  const statusLabel = state.status === 'loading' ? 'Generating' : state.status === 'done' ? 'Complete' : state.status === 'error' ? 'Error' : 'Ready';
  return (
    <article className="response-card">
      <div className="response-heading">
        <div className="response-model">
          <div className={`provider-icon ${side === 'A' ? 'provider-a' : 'provider-b'}`}>{side === 'A' ? 'A' : 'B'}</div>
          <div>
            <h2>{model.name}</h2>
            <div className="provider-line"><span>{model.provider}</span><span className="mini-dot">·</span><span>{model.badge}</span></div>
          </div>
        </div>
        <span className={`status-pill status-${state.status}`}><i />{statusLabel}</span>
      </div>
      <div className={`answer ${state.status === 'idle' ? 'answer-empty' : ''}`} aria-live="polite">
        {state.answer ? <div className="answer-markdown"><ReactMarkdown remarkPlugins={[remarkGfm, remarkMath]} rehypePlugins={[rehypeKatex]} components={{ a: ({ children, ...props }) => <a {...props} target="_blank" rel="noreferrer">{children}</a> }}>{state.answer}</ReactMarkdown>{state.status === 'loading' && <span className="cursor" />}</div> : state.status === 'error' ? <div className="error-message"><strong>Couldn’t get a response</strong><span>{state.error}</span></div> : state.status === 'loading' ? <div className="thinking"><span /><span /><span />Waiting for the first tokens…</div> : <div className="placeholder"><span className="placeholder-icon">✳</span><span>Your response will appear here</span></div>}
      </div>
      <div className="metric-row">
        <div className="metric"><span className="metric-icon">◷</span><span className="metric-label">Response time</span><strong>{formatDuration(state.elapsedMs)}</strong></div>
        <div className="metric"><span className="metric-icon token-icon">#</span><span className="metric-label">Tokens</span><strong>{state.tokens === null ? 'N/A' : state.tokens.toLocaleString()}</strong></div>
      </div>
    </article>
  );
}

export default function App() {
  const [leftModel, setLeftModel] = useState<ModelId>(models[0].id);
  const [rightModel, setRightModel] = useState<ModelId>(models[1].id);
  const [prompt, setPrompt] = useState('');
  const [submittedPrompt, setSubmittedPrompt] = useState('');
  const [panels, setPanels] = useState<Record<PanelId, PanelState>>({ left: emptyPanel(), right: emptyPanel() });
  const [running, setRunning] = useState(false);
  const [notice, setNotice] = useState('');

  const updatePanel = (panel: PanelId, update: (state: PanelState) => PanelState) => {
    setPanels((current) => ({ ...current, [panel]: update(current[panel]) }));
  };

  async function compare() {
    const cleanPrompt = prompt.trim();
    if (!cleanPrompt || running) return;
    setRunning(true);
    setNotice('');
    setSubmittedPrompt(cleanPrompt);
    setPanels({ left: { ...emptyPanel(), status: 'loading' }, right: { ...emptyPanel(), status: 'loading' } });
    try {
      const response = await fetch('/api/compare', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ prompt: cleanPrompt, leftModel, rightModel }),
      });
      if (!response.ok) {
        const data = await response.json() as { error?: string };
        throw new Error(data.error ?? 'The comparison could not be started.');
      }
      if (!response.body) throw new Error('Streaming is not available in this browser.');
      const reader = response.body.getReader();
      const decoder = new TextDecoder();
      let buffer = '';
      while (true) {
        const { value, done } = await reader.read();
        buffer += decoder.decode(value, { stream: !done });
        const lines = buffer.split('\n');
        buffer = lines.pop() ?? '';
        for (const line of lines) {
          if (!line.trim()) continue;
          const event = JSON.parse(line) as StreamEvent;
          if (event.type === 'delta') updatePanel(event.panel, (state) => ({ ...state, answer: state.answer + (event.content ?? '') }));
          if (event.type === 'done') updatePanel(event.panel, (state) => ({ ...state, status: 'done', elapsedMs: event.elapsedMs ?? null, tokens: event.tokens ?? null }));
          if (event.type === 'error') updatePanel(event.panel, (state) => ({ ...state, status: 'error', elapsedMs: event.elapsedMs ?? null, error: event.message ?? 'The request failed.' }));
        }
        if (done) break;
      }
    } catch (error) {
      const message = error instanceof Error ? error.message : 'A network error interrupted the comparison.';
      setNotice(message);
      setPanels((current) => ({
        left: current.left.status === 'loading' ? { ...current.left, status: 'error', error: message } : current.left,
        right: current.right.status === 'loading' ? { ...current.right, status: 'error', error: message } : current.right,
      }));
    } finally {
      setRunning(false);
    }
  }

  function clearComparison() {
    setPrompt('');
    setSubmittedPrompt('');
    setPanels({ left: emptyPanel(), right: emptyPanel() });
    setNotice('');
  }

  function onComposerKeyDown(event: React.KeyboardEvent<HTMLTextAreaElement>) {
    if (event.key === 'Enter' && !event.shiftKey) {
      event.preventDefault();
      void compare();
    }
  }

  const completeCount = Number(panels.left.status === 'done' || panels.left.status === 'error') + Number(panels.right.status === 'done' || panels.right.status === 'error');

  return (
    <div className="app-shell">
      <header className="topbar">
        <a className="brand" href="#top" aria-label="Model Bench home"><span className="brand-glyph"><i /><i /></span><span>model<span className="brand-light">bench</span></span></a>
        <div className="topbar-right"><span className="local-indicator"><i />Local workspace</span><span className="topbar-divider" /><span className="openrouter-label"><span className="router-icon">↗</span> Powered by OpenRouter</span></div>
      </header>

      <main id="top" className="main-content">
        <section className="intro-row">
          <div className="intro-copy"><div className="eyebrow"><span />MODEL COMPARISON WORKSPACE</div><h1>One prompt.<br /><span>Two perspectives.</span></h1><p>Compare how leading AI models think, respond, and solve problems.</p></div>
          <div className="intro-art" aria-hidden="true"><div className="art-ring ring-one" /><div className="art-ring ring-two" /><div className="art-core"><span>A</span><b>×</b><span>B</span></div><div className="art-label label-one">SAME INPUT</div><div className="art-label label-two">DUAL OUTPUT</div></div>
        </section>

        <section className="compare-section" aria-label="Model comparison">
          <div className="section-bar"><div className="section-title"><span className="section-count">01</span><h2>Choose your models</h2><span className="section-rule" /></div><div className="sync-note"><span className="sync-symbol">⇄</span> Same prompt sent to both</div></div>
          <div className="selector-grid"><ModelSelect side="A" value={leftModel} onChange={setLeftModel} disabled={running} /><div className="versus">VS</div><ModelSelect side="B" value={rightModel} onChange={setRightModel} disabled={running} /></div>

          <div className="section-bar prompt-bar"><div className="section-title"><span className="section-count">02</span><h2>Your prompt</h2></div>{submittedPrompt && <button className="text-button" onClick={clearComparison} disabled={running}><span>↻</span> Clear comparison</button>}</div>
          {submittedPrompt && <div className="submitted-prompt"><span className="prompt-tag">PROMPT</span><p>{submittedPrompt}</p></div>}
          <div className={`composer ${submittedPrompt ? 'composer-followup' : ''}`}>
            <textarea value={prompt} onChange={(event) => setPrompt(event.target.value)} onKeyDown={onComposerKeyDown} placeholder="Ask a question, give an instruction, or explore an idea…" maxLength={20_000} aria-label="Prompt to compare" />
            <div className="composer-bottom"><div className="composer-hint"><span className="enter-key">↵</span> <span>Enter to compare</span><span className="hint-separator">·</span><span>Shift + Enter for a new line</span></div><div className="composer-actions"><span className="char-count">{prompt.length.toLocaleString()} / 20,000</span><button className="compare-button" onClick={() => void compare()} disabled={!prompt.trim() || running}>{running ? <><span className="button-spinner" /> Comparing</> : <><span>Compare responses</span><span className="button-arrow">↗</span></>}</button></div></div>
          </div>
          {notice && !submittedPrompt && <p className="notice" role="alert">{notice}</p>}

          <div className="section-bar responses-bar"><div className="section-title"><span className="section-count">03</span><h2>Responses</h2>{running && <span className="live-badge"><i /> LIVE</span>}</div><span className="response-progress">{running ? `${completeCount} / 2 complete` : submittedPrompt ? 'Comparison complete' : 'Waiting for prompt'}</span></div>
          <div className="response-grid"><ResponsePanel side="A" modelId={leftModel} state={panels.left} /><ResponsePanel side="B" modelId={rightModel} state={panels.right} /></div>
        </section>
      </main>
      <footer className="footer"><span>MODEL BENCH <i>·</i> BUILT FOR BETTER COMPARISONS</span><span>Responses are generated by your selected providers.</span></footer>
    </div>
  );
}
