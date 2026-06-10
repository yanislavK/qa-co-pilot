'use client';

import { useState, useEffect, useCallback } from 'react';
import { useParams, useRouter } from 'next/navigation';
import type { Session, Analysis, TestCase, SessionEvent } from '@/types/session';
import { TestCaseCard } from '@/components/TestCaseCard';
import { BugReportCard } from '@/components/BugReportCard';

type Tab = 'testcases' | 'bugs' | 'events';

// ── Event log ────────────────────────────────────────────────────────────────

function EventRow({ event, index }: { event: SessionEvent; index: number }) {
  const [open, setOpen] = useState(false);

  const typeColor =
    event.type === 'console_error' ? 'text-red-400' :
    event.type === 'network'       ? 'text-blue-400' :
    event.type === 'click'         ? 'text-violet-400' :
    event.type === 'input'         ? 'text-emerald-400' :
    event.type === 'navigation'    ? 'text-yellow-400' :
    'text-[#7777aa]';

  const summary = (() => {
    switch (event.type) {
      case 'click':        return `${event.element?.tag} "${(event.element?.text || event.element?.ariaLabel || event.element?.placeholder || '').slice(0, 80)}"`;
      case 'input':        return `${event.element?.name || event.element?.placeholder || event.element?.selector} = "${String(event.value ?? '').slice(0, 80)}"`;
      case 'navigation':   return event.url;
      case 'network':      return `${event.network?.method} ${event.network?.url} → ${event.network?.status}`;
      case 'console_error': return event.message?.slice(0, 120);
      case 'dom_snapshot': return `${event.snapshot?.interactive.length ?? 0} interactive elements`;
      default:             return '';
    }
  })();

  const hasDetail =
    event.type === 'network' ||
    event.type === 'click' ||
    event.type === 'dom_snapshot';

  return (
    <div className="font-mono text-xs">
      <div
        className={`flex gap-3 bg-[#1a1a2e] rounded px-3 py-1.5 ${hasDetail ? 'cursor-pointer hover:bg-[#1e1e30]' : ''} transition-colors`}
        onClick={() => hasDetail && setOpen(o => !o)}
      >
        <span className="text-[#44446a] min-w-[24px] text-right">{index}</span>
        <span className="text-[#44446a] min-w-[70px]">
          {new Date(event.timestamp).toLocaleTimeString('en-GB')}
        </span>
        <span className={`min-w-[90px] font-semibold ${typeColor}`}>{event.type}</span>
        <span className="text-[#c0c0d8] truncate">{summary}</span>
        {hasDetail && (
          <span className="text-[#44446a] ml-auto shrink-0">{open ? '▲' : '▼'}</span>
        )}
      </div>

      {open && event.type === 'network' && event.network && (
        <div className="mx-3 mb-1 bg-[#0f0f17] border border-[#2d2d4e] rounded-b p-3 space-y-2 text-[11px]">
          <div><span className="text-[#55557a]">URL: </span><span className="text-[#c0c0d8] break-all">{event.network.url}</span></div>
          {event.network.requestBody && (
            <div><span className="text-[#55557a]">Request: </span><span className="text-yellow-300 break-all">{event.network.requestBody}</span></div>
          )}
          {event.network.responseBody && (
            <div><span className="text-[#55557a]">Response: </span><span className="text-emerald-300 break-all">{event.network.responseBody}</span></div>
          )}
          {event.network.error && (
            <div><span className="text-[#55557a]">Error: </span><span className="text-red-400">{event.network.error}</span></div>
          )}
        </div>
      )}

      {open && event.type === 'click' && event.element && (
        <div className="mx-3 mb-1 bg-[#0f0f17] border border-[#2d2d4e] rounded-b p-3 text-[11px] text-[#9999bb]">
          <span className="text-[#55557a]">selector: </span>{event.element.selector}
          {event.element.id && <><span className="text-[#55557a]"> · id: </span>{event.element.id}</>}
          {event.coordinates && <><span className="text-[#55557a]"> · coords: </span>{event.coordinates.x},{event.coordinates.y}</>}
        </div>
      )}

      {open && event.type === 'dom_snapshot' && event.snapshot && (
        <div className="mx-3 mb-1 bg-[#0f0f17] border border-[#2d2d4e] rounded-b p-3 text-[11px] space-y-0.5 max-h-40 overflow-y-auto">
          {event.snapshot.interactive.slice(0, 30).map((el, i) => (
            <div key={i} className="text-[#9999bb]">
              <span className="text-violet-400">{el.tag}</span>
              {el.text && <span className="text-[#c0c0d8]"> "{el.text.slice(0, 60)}"</span>}
              <span className="text-[#44446a]"> {el.selector}</span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

function EventsLog({ events }: { events: SessionEvent[] }) {
  const [filter, setFilter] = useState<string>('all');

  const types = ['all', 'click', 'input', 'network', 'navigation', 'console_error', 'dom_snapshot'];
  const filtered = filter === 'all' ? events : events.filter(e => e.type === filter);

  return (
    <div className="space-y-2">
      <div className="flex gap-1 flex-wrap">
        {types.map(t => (
          <button
            key={t}
            onClick={() => setFilter(t)}
            className={`text-xs px-2.5 py-1 rounded-lg transition-colors ${
              filter === t
                ? 'bg-violet-600/30 text-violet-300 border border-violet-500/40'
                : 'text-[#55557a] border border-[#2d2d4e] hover:border-[#44446a]'
            }`}
          >
            {t === 'all' ? `All (${events.length})` : t}
          </button>
        ))}
      </div>
      <div className="space-y-0.5">
        {filtered.map((e, i) => (
          <EventRow key={i} event={e} index={events.indexOf(e)} />
        ))}
      </div>
    </div>
  );
}

// ── Main page ─────────────────────────────────────────────────────────────────

export default function SessionPage() {
  const { id } = useParams<{ id: string }>();
  const router  = useRouter();

  const [session,   setSession]   = useState<Session | null>(null);
  const [analysis,  setAnalysis]  = useState<Analysis | null>(null);
  const [tab,       setTab]       = useState<Tab>('events');
  const [loading,   setLoading]   = useState(true);
  const [analyzing, setAnalyzing] = useState(false);
  const [error,     setError]     = useState('');

  const fetchData = useCallback(async () => {
    const [sessRes, anRes] = await Promise.all([
      fetch(`/api/sessions/${id}`),
      fetch(`/api/sessions/${id}/analyze`),
    ]);

    if (!sessRes.ok) { setError('Session not found'); setLoading(false); return; }

    const sess = await sessRes.json();
    setSession(sess);
    if (anRes.ok) {
      setAnalysis(await anRes.json());
      setTab('testcases');
    }
    setLoading(false);
  }, [id]);

  useEffect(() => { fetchData(); }, [fetchData]);

  async function handleAnalyze() {
    setAnalyzing(true);
    setError('');
    const res = await fetch(`/api/sessions/${id}/analyze`, { method: 'POST' });
    if (res.ok) {
      setAnalysis(await res.json());
      setTab('testcases');
    } else {
      const body = await res.json().catch(() => ({}));
      setError(body.error || 'Analysis failed');
    }
    setAnalyzing(false);
  }

  async function handleSaveTestCase(updated: TestCase) {
    if (!analysis) return;
    const next = { ...analysis, testCases: analysis.testCases.map(tc => tc.id === updated.id ? updated : tc) };
    setAnalysis(next);
    await fetch(`/api/sessions/${id}/analyze`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ testCases: next.testCases }),
    });
  }

  function handleDeleteTestCase(tcId: string) {
    if (!analysis) return;
    const next = { ...analysis, testCases: analysis.testCases.filter(tc => tc.id !== tcId) };
    setAnalysis(next);
    fetch(`/api/sessions/${id}/analyze`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ testCases: next.testCases }),
    });
  }

  if (loading) return <div className="text-[#55557a] text-sm">Loading…</div>;
  if (!session) return <div className="text-red-400 text-sm">{error || 'Session not found'}</div>;

  const tabs: { id: Tab; label: string }[] = [
    ...(analysis ? [
      { id: 'testcases' as Tab, label: `Test Cases (${analysis.testCases.length})` },
      { id: 'bugs'      as Tab, label: `Bug Reports (${analysis.bugReports.length})` },
    ] : []),
    { id: 'events', label: `Session Events (${session.events.length})` },
  ];

  return (
    <div className="space-y-6">
      <button onClick={() => router.push('/')} className="text-xs text-[#55557a] hover:text-[#9999bb] transition-colors">
        ← All sessions
      </button>

      {/* Session header */}
      <div className="bg-[#1a1a2e] border border-[#2d2d4e] rounded-xl p-6 space-y-3">
        <div className="flex items-start justify-between gap-4">
          <div className="flex-1">
            <p className="text-xs uppercase text-[#55557a] font-semibold tracking-wide mb-1">Task</p>
            <p className="text-[#f0f0ff] font-medium leading-snug">{session.taskDescription}</p>
          </div>
          {analysis && (
            <button
              onClick={() => window.location.href = `/api/sessions/${id}/export`}
              className="shrink-0 text-xs bg-[#252540] hover:bg-[#2d2d4e] text-[#c0c0d8] border border-[#2d2d4e] px-4 py-2 rounded-lg transition-colors"
            >
              Export Qase.io JSON
            </button>
          )}
        </div>
        <div className="flex flex-wrap gap-4 text-xs text-[#55557a]">
          {session.project && <span className="text-[#9999bb]">{session.project}</span>}
          <span>{session.stagingUrl}</span>
          <span>{new Date(session.startedAt).toLocaleString('en-GB')}</span>
          <span>{session.events.length} events</span>
        </div>
      </div>

      {/* AI analysis section */}
      {!analysis && !analyzing && (
        <div className="flex items-center gap-4 bg-[#1a1a2e] border border-[#2d2d4e] rounded-xl px-6 py-4">
          <div className="flex-1">
            <p className="text-sm text-[#c0c0d8] font-medium">Ready to analyze</p>
            <p className="text-xs text-[#55557a] mt-0.5">Claude will generate test cases and detect bugs from your session.</p>
          </div>
          <button
            onClick={handleAnalyze}
            className="shrink-0 bg-violet-600 hover:bg-violet-500 text-white font-semibold px-6 py-2.5 rounded-xl transition-colors text-sm"
          >
            Analyze with AI
          </button>
        </div>
      )}

      {analyzing && (
        <div className="flex items-center gap-3 bg-[#1a1a2e] border border-[#2d2d4e] rounded-xl px-6 py-4 text-[#9999bb] text-sm">
          <span className="animate-spin text-violet-400 text-lg">◌</span>
          Analyzing session with Claude… this may take 20–40 seconds.
        </div>
      )}

      {error && (
        <div className="text-sm text-red-400 bg-red-900/20 border border-red-500/30 rounded-lg px-4 py-3">
          {error}
        </div>
      )}

      {/* Tabs — always show events, show TC/bugs only when analyzed */}
      <div className="space-y-4">
        {analysis && (
          <div className="flex items-center gap-4 text-xs text-[#55557a]">
            <span>Generated {new Date(analysis.generatedAt).toLocaleString('en-GB')}</span>
            <button onClick={handleAnalyze} className="text-violet-400 hover:text-violet-300 transition-colors">
              Re-analyze
            </button>
          </div>
        )}

        <div className="flex gap-1 border-b border-[#2d2d4e]">
          {tabs.map(t => (
            <button
              key={t.id}
              onClick={() => setTab(t.id)}
              className={`px-4 py-2 text-sm transition-colors ${
                tab === t.id
                  ? 'text-violet-400 border-b-2 border-violet-500'
                  : 'text-[#55557a] hover:text-[#9999bb]'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        {tab === 'testcases' && analysis && (
          <div className="space-y-2">
            {analysis.testCases.length === 0
              ? <p className="text-[#55557a] text-sm py-6 text-center">No test cases generated.</p>
              : analysis.testCases.map(tc => (
                  <TestCaseCard key={tc.id} tc={tc} onSave={handleSaveTestCase} onDelete={handleDeleteTestCase} />
                ))}
          </div>
        )}

        {tab === 'bugs' && analysis && (
          <div className="space-y-3">
            {analysis.bugReports.length === 0
              ? <p className="text-[#55557a] text-sm py-6 text-center">No bugs detected.</p>
              : analysis.bugReports.map(bug => <BugReportCard key={bug.id} bug={bug} />)}
          </div>
        )}

        {tab === 'events' && (
          <EventsLog events={session.events} />
        )}
      </div>
    </div>
  );
}
