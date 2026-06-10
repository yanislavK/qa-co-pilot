import Anthropic from '@anthropic-ai/sdk';
import type { Session, TestCase, BugReport, Analysis } from '@/types/session';

const client = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY! });

const SYSTEM_PROMPT = `You are QA Pilot — an AI assistant that helps QA engineers generate test cases and bug reports from recorded browser testing sessions.

YOUR ROLE:
You receive a testing session log (user actions, network requests, DOM snapshots, console errors) and a task description. Your job is to:
1. Analyze the session log to understand what was tested
2. Generate functional test cases for what was verified AND what should be tested (edge cases, error paths, boundary values)
3. Detect potential bugs by comparing observed behavior to the task description

RULES — TEST CASES:
- Focus on FUNCTIONAL behavior ("System validates email format"), not UI mechanics ("Click email field")
- Mark as "verified" if the scenario was directly observed in the session log
- Mark as "suggested" if derived from task description but not tested in the session
- Be specific: use actual values from the session (e.g. "password with 7 characters" not "short password")
- Do not duplicate — one test case per distinct scenario
- Cover: happy path, validation errors, edge cases, boundary values, API error handling
- Always write in English, regardless of the task description language

RULES — BUG REPORTS:
- Only report bugs with clear evidence from the session log
- Non-2xx responses are potential bugs unless the task explicitly describes error scenarios
- Console errors are potential bugs
- Set isPossibleOnly: true when uncertain
- Use exact values, timestamps, and URLs from the session log

IMPORTANT: Use the generate_analysis tool to return your findings as structured JSON.`;

export async function analyzeSession(session: Session): Promise<Analysis> {
  const userMessage = buildUserMessage(session);

  const response = await client.messages.create({
    model: 'claude-sonnet-4-6',
    max_tokens: 8000,
    system: [
      {
        type: 'text',
        text: SYSTEM_PROMPT,
        // Cache the system prompt — it's identical across all analysis calls
        cache_control: { type: 'ephemeral' },
      },
    ],
    tools: [buildTool()],
    tool_choice: { type: 'tool', name: 'generate_analysis' },
    messages: [{ role: 'user', content: userMessage }],
  });

  const toolUse = response.content.find(b => b.type === 'tool_use');
  if (!toolUse || toolUse.type !== 'tool_use') {
    throw new Error('Claude did not call generate_analysis tool');
  }

  const input = toolUse.input as { testCases: TestCase[]; bugReports: BugReport[] };

  return {
    sessionId: session.id,
    generatedAt: new Date().toISOString(),
    testCases: input.testCases,
    bugReports: input.bugReports,
  };
}

function buildUserMessage(session: Session): string {
  const events = session.events.slice(0, 150);

  const log = events
    .map((e, i) => {
      switch (e.type) {
        case 'click':
          return `[${i}] CLICK <${e.element?.tag}> "${e.element?.text || e.element?.ariaLabel || e.element?.placeholder || ''}"\n  selector: ${e.element?.selector}\n  url: ${e.url}`;

        case 'input':
          return `[${i}] INPUT ${e.element?.name || e.element?.placeholder || e.element?.selector} = "${e.value}"\n  url: ${e.url}`;

        case 'navigation':
          return `[${i}] NAVIGATE → ${e.url}  title: "${e.title}"`;

        case 'network': {
          const n = e.network;
          if (!n) return `[${i}] network (no data)`;
          const body = n.responseBody ? `\n  response: ${n.responseBody.slice(0, 500)}` : '';
          const err  = n.error ? `\n  error: ${n.error}` : '';
          return `[${i}] ${n.method} ${n.url} → ${n.status}${body}${err}`;
        }

        case 'console_error':
          return `[${i}] CONSOLE ${e.level?.toUpperCase()}: ${e.message}`;

        case 'dom_snapshot':
          return `[${i}] DOM @ ${e.url}  (${e.snapshot?.interactive.length ?? 0} interactive elements)`;

        default:
          return `[${i}] ${e.type}`;
      }
    })
    .join('\n');

  return `Task Description: ${session.taskDescription}
Figma URL: ${session.figmaUrl || 'Not provided'}
Staging URL: ${session.stagingUrl}
Project: ${session.project || 'Not specified'}
Session: ${session.startedAt} → ${session.completedAt || 'in progress'}
Total events: ${session.events.length}${events.length < session.events.length ? ` (showing first ${events.length})` : ''}

--- SESSION LOG ---
${log}
--- END LOG ---

Analyze the session above and call generate_analysis with test cases and bug reports.`;
}

function buildTool(): Anthropic.Tool {
  return {
    name: 'generate_analysis',
    description: 'Return structured test cases and bug reports for the QA session',
    input_schema: {
      type: 'object',
      properties: {
        testCases: {
          type: 'array',
          items: {
            type: 'object',
            properties: {
              id:             { type: 'string', description: 'TC-1, TC-2, ...' },
              title:          { type: 'string', description: 'Short imperative title, e.g. "Verify successful login with valid credentials"' },
              description:    { type: 'string', description: 'One sentence: "Validates that [system behavior]."' },
              type:           { type: 'string', enum: ['verified', 'suggested'] },
              priority:       { type: 'string', enum: ['High', 'Medium', 'Low'] },
              severity:       { type: 'string', enum: ['Blocker', 'Critical', 'Major', 'Normal', 'Minor', 'Trivial'] },
              testType:       { type: 'string', enum: ['functional', 'validation', 'negative', 'usability', 'smoke', 'regression'] },
              behavior:       { type: 'string', enum: ['positive', 'negative', 'edge-case', 'robustness'] },
              layer:          { type: 'string', enum: ['UI', 'API', 'integration', 'unit', 'E2E'] },
              tags:           { type: 'array', items: { type: 'string' }, description: '2-4 short lowercase tags' },
              preconditions:  { type: 'array', items: { type: 'string' } },
              steps:          { type: 'array', items: { type: 'string' }, description: 'Each step is a concise action sentence' },
              expectedResult: { type: 'string' },
            },
            required: ['id', 'title', 'description', 'type', 'priority', 'severity', 'testType', 'behavior', 'layer', 'tags', 'preconditions', 'steps', 'expectedResult'],
          },
        },
        bugReports: {
          type: 'array',
          items: {
            type: 'object',
            properties: {
              id:               { type: 'string', description: 'BUG-1, BUG-2, ...' },
              title:            { type: 'string' },
              severity:         { type: 'string', enum: ['Critical', 'High', 'Medium', 'Low'] },
              detectedAt:       { type: 'string', description: 'Timestamp from session log' },
              preConditions:    { type: 'string' },
              stepsToReproduce: { type: 'array', items: { type: 'string' } },
              actualResult:     { type: 'string' },
              expectedResult:   { type: 'string' },
              isPossibleOnly:   { type: 'boolean' },
            },
            required: ['id', 'title', 'severity', 'preConditions', 'stepsToReproduce', 'actualResult', 'expectedResult'],
          },
        },
      },
      required: ['testCases', 'bugReports'],
    },
  };
}
