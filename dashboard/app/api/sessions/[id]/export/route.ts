import { NextRequest, NextResponse } from 'next/server';
import { getSession, getAnalysis } from '@/lib/storage';
import type { TestCase } from '@/types/session';

const SEVERITY_MAP: Record<string, string> = {
  Blocker:  'blocker',
  Critical: 'critical',
  Major:    'major',
  Normal:   'normal',
  Minor:    'minor',
  Trivial:  'trivial',
  // Fallbacks from old schema
  High:     'major',
  Medium:   'normal',
  Low:      'minor',
};

function toQasePriority(p: TestCase['priority']): string {
  return p.toLowerCase(); // 'high' | 'medium' | 'low'
}

function toQaseSeverity(s?: string): string {
  return (s && SEVERITY_MAP[s]) ?? 'normal';
}

function buildSteps(tc: TestCase) {
  return tc.steps.map((action, i) => ({
    position: i + 1,
    action,
    expected_result: i === tc.steps.length - 1 ? tc.expectedResult : '',
    ...(i === 0 && tc.preconditions.length > 0
      ? { data: tc.preconditions.join(' | ') }
      : {}),
  }));
}

export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;

  const [session, analysis] = await Promise.all([getSession(id), getAnalysis(id)]);
  if (!session) return NextResponse.json({ error: 'Session not found' }, { status: 404 });
  if (!analysis) return NextResponse.json({ error: 'No analysis — run analyze first' }, { status: 404 });

  const projectName = session.project || 'QA Pilot';
  // Short task label used as prefix in case titles (mirrors TASK_NAME in the template)
  const taskLabel = projectName;

  const payload = {
    suites: [
      {
        id: 1,
        title: `${projectName} - ${session.taskDescription.slice(0, 80)}`,
        description: `Objective: ${session.taskDescription}`,
        preconditions: [
          `Staging environment: ${session.stagingUrl}`,
          session.figmaUrl ? `Design reference: ${session.figmaUrl}` : null,
        ]
          .filter(Boolean)
          .join('\n'),
        suites: [],
        cases: analysis.testCases.map((tc, idx) => ({
          id: idx + 1,
          title: `${taskLabel} - ${tc.title}`,
          description: tc.description ?? `Validates ${tc.title.toLowerCase()}.`,
          preconditions: tc.preconditions.join('\n') || 'User is on the staging environment.',
          priority:   toQasePriority(tc.priority),
          severity:   toQaseSeverity(tc.severity),
          type:       tc.testType   ?? 'functional',
          behavior:   tc.behavior   ?? 'positive',
          automation: 'ready-for-automation',
          status:     'actual',
          is_flaky:   'no',
          layer:      tc.layer ?? 'UI',
          steps_type: 'classic',
          steps:      buildSteps(tc),
          tags:       tc.tags ?? [],
          params:     [],
          is_muted:   'no',
        })),
      },
    ],
  };

  const filename = `qase-${projectName.replace(/\s+/g, '-').toLowerCase()}-${session.id}.json`;
  return new NextResponse(JSON.stringify(payload, null, 2), {
    headers: {
      'Content-Type': 'application/json',
      'Content-Disposition': `attachment; filename="${filename}"`,
    },
  });
}
