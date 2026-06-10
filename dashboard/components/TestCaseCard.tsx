'use client';

import { useState } from 'react';
import type { TestCase } from '@/types/session';

const PRIORITY_COLOR: Record<TestCase['priority'], string> = {
  High:   'text-red-400 bg-red-900/30',
  Medium: 'text-yellow-400 bg-yellow-900/30',
  Low:    'text-green-400 bg-green-900/30',
};

interface Props {
  tc: TestCase;
  onSave: (updated: TestCase) => void;
  onDelete: (id: string) => void;
}

export function TestCaseCard({ tc, onSave, onDelete }: Props) {
  const [expanded, setExpanded] = useState(false);
  const [editing, setEditing]   = useState(false);
  const [draft, setDraft]       = useState<TestCase>(tc);

  function handleSave() {
    onSave(draft);
    setEditing(false);
  }

  function handleCancel() {
    setDraft(tc);
    setEditing(false);
  }

  return (
    <div className="bg-[#1a1a2e] border border-[#2d2d4e] rounded-xl overflow-hidden">
      {/* Header */}
      <div
        className="flex items-start gap-3 p-4 cursor-pointer hover:bg-[#1e1e30] transition-colors"
        onClick={() => !editing && setExpanded(e => !e)}
      >
        <span className="text-xs text-[#55557a] font-mono mt-0.5 min-w-[44px]">{tc.id}</span>
        <div className="flex-1 min-w-0">
          <p className="text-sm font-medium text-[#e2e2f0] leading-snug">{tc.title}</p>
          <div className="flex items-center gap-2 mt-1.5">
            <span className={`text-xs px-2 py-0.5 rounded-full font-medium ${PRIORITY_COLOR[tc.priority]}`}>
              {tc.priority}
            </span>
            <span className={`text-xs px-2 py-0.5 rounded-full ${
              tc.type === 'verified'
                ? 'bg-violet-900/40 text-violet-400'
                : 'bg-blue-900/40 text-blue-400'
            }`}>
              {tc.type === 'verified' ? '✓ Verified' : '◦ AI-suggested'}
            </span>
          </div>
        </div>
        <button
          className="text-[#44446a] hover:text-[#9999bb] text-xs shrink-0"
          onClick={(e) => { e.stopPropagation(); setExpanded(v => !v); }}
        >
          {expanded ? '▲' : '▼'}
        </button>
      </div>

      {/* Body */}
      {expanded && !editing && (
        <div className="px-4 pb-4 border-t border-[#2d2d4e] pt-3 space-y-3 text-sm text-[#c0c0d8]">
          {tc.preconditions.length > 0 && (
            <div>
              <p className="text-xs uppercase text-[#55557a] font-semibold mb-1">Preconditions</p>
              <ul className="space-y-0.5 list-disc list-inside">
                {tc.preconditions.map((p, i) => <li key={i}>{p}</li>)}
              </ul>
            </div>
          )}
          <div>
            <p className="text-xs uppercase text-[#55557a] font-semibold mb-1">Steps</p>
            <ol className="space-y-0.5 list-decimal list-inside">
              {tc.steps.map((s, i) => <li key={i}>{s}</li>)}
            </ol>
          </div>
          <div>
            <p className="text-xs uppercase text-[#55557a] font-semibold mb-1">Expected result</p>
            <p>{tc.expectedResult}</p>
          </div>
          <div className="flex gap-2 pt-1">
            <button
              onClick={() => setEditing(true)}
              className="text-xs text-violet-400 hover:text-violet-300 border border-violet-500/30 hover:border-violet-400/50 px-3 py-1 rounded-lg transition-colors"
            >
              Edit
            </button>
            <button
              onClick={() => onDelete(tc.id)}
              className="text-xs text-red-400/70 hover:text-red-400 border border-red-500/20 hover:border-red-400/40 px-3 py-1 rounded-lg transition-colors"
            >
              Delete
            </button>
          </div>
        </div>
      )}

      {/* Edit form */}
      {expanded && editing && (
        <div className="px-4 pb-4 border-t border-[#2d2d4e] pt-3 space-y-3 text-sm">
          <Field label="Title">
            <input
              className="input"
              value={draft.title}
              onChange={e => setDraft(d => ({ ...d, title: e.target.value }))}
            />
          </Field>
          <Field label="Preconditions (one per line)">
            <textarea
              className="input"
              rows={2}
              value={draft.preconditions.join('\n')}
              onChange={e => setDraft(d => ({ ...d, preconditions: e.target.value.split('\n') }))}
            />
          </Field>
          <Field label="Steps (one per line)">
            <textarea
              className="input"
              rows={4}
              value={draft.steps.join('\n')}
              onChange={e => setDraft(d => ({ ...d, steps: e.target.value.split('\n') }))}
            />
          </Field>
          <Field label="Expected result">
            <textarea
              className="input"
              rows={2}
              value={draft.expectedResult}
              onChange={e => setDraft(d => ({ ...d, expectedResult: e.target.value }))}
            />
          </Field>
          <div className="flex gap-2">
            <button onClick={handleSave} className="text-xs bg-violet-600 hover:bg-violet-500 text-white px-4 py-1.5 rounded-lg transition-colors">
              Save
            </button>
            <button onClick={handleCancel} className="text-xs text-[#9999bb] border border-[#2d2d4e] px-4 py-1.5 rounded-lg hover:border-[#44446a] transition-colors">
              Cancel
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div>
      <p className="text-xs uppercase text-[#55557a] font-semibold mb-1">{label}</p>
      {children}
    </div>
  );
}
