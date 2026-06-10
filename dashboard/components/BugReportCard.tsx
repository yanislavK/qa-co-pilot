import type { BugReport } from '@/types/session';

const SEVERITY_COLOR: Record<BugReport['severity'], string> = {
  Critical: 'text-red-300 bg-red-900/50 border-red-500/40',
  High:     'text-orange-300 bg-orange-900/40 border-orange-500/30',
  Medium:   'text-yellow-300 bg-yellow-900/30 border-yellow-500/30',
  Low:      'text-blue-300 bg-blue-900/30 border-blue-500/30',
};

export function BugReportCard({ bug }: { bug: BugReport }) {
  return (
    <div className={`rounded-xl border p-5 space-y-3 text-sm ${SEVERITY_COLOR[bug.severity]}`}>
      <div className="flex items-start justify-between gap-3">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <span className="font-mono text-xs opacity-60">{bug.id}</span>
            {bug.isPossibleOnly && (
              <span className="text-xs bg-black/30 px-2 py-0.5 rounded-full opacity-80">
                Possible issue — needs verification
              </span>
            )}
          </div>
          <p className="font-semibold text-[#f0f0ff] leading-snug">{bug.title}</p>
        </div>
        <span className={`text-xs font-bold px-2.5 py-1 rounded-full shrink-0 border ${SEVERITY_COLOR[bug.severity]}`}>
          {bug.severity}
        </span>
      </div>

      {bug.detectedAt && (
        <p className="text-xs opacity-60">Detected at {new Date(bug.detectedAt).toLocaleTimeString()}</p>
      )}

      <Section label="Pre-conditions">
        <p className="text-[#c0c0d8]">{bug.preConditions}</p>
      </Section>

      <Section label="Steps to reproduce">
        <ol className="list-decimal list-inside space-y-0.5 text-[#c0c0d8]">
          {bug.stepsToReproduce.map((s, i) => <li key={i}>{s}</li>)}
        </ol>
      </Section>

      <div className="grid grid-cols-2 gap-4">
        <Section label="Actual result">
          <p className="text-red-300">{bug.actualResult}</p>
        </Section>
        <Section label="Expected result">
          <p className="text-green-300">{bug.expectedResult}</p>
        </Section>
      </div>
    </div>
  );
}

function Section({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div>
      <p className="text-xs uppercase font-semibold opacity-50 mb-1">{label}</p>
      {children}
    </div>
  );
}
