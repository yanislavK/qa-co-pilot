export interface ElementInfo {
  tag: string | null;
  id: string | null;
  className: string | null;
  text: string;
  placeholder: string | null;
  ariaLabel: string | null;
  type: string | null;
  name: string | null;
  selector: string;
}

export interface DomSnapshot {
  url: string;
  title: string;
  interactive: ElementInfo[];
}

export interface NetworkEvent {
  url: string;
  method: string;
  status: number;
  requestBody: string | null;
  responseBody: string | null;
  error?: string;
}

export interface SessionEvent {
  type: 'click' | 'input' | 'navigation' | 'network' | 'console_error' | 'dom_snapshot';
  timestamp: string;
  url?: string;
  element?: ElementInfo;
  coordinates?: { x: number; y: number };
  value?: string | boolean;
  network?: NetworkEvent;
  snapshot?: DomSnapshot;
  level?: string;
  message?: string;
  title?: string;
  // Stripped server-side before storage
  screenshotData?: string;
}

export interface Session {
  id: string;
  taskDescription: string;
  figmaUrl?: string | null;
  stagingUrl: string;
  project?: string | null;
  startedAt: string;
  completedAt?: string;
  status: 'recording' | 'completed';
  events: SessionEvent[];
}

export interface SessionMeta extends Omit<Session, 'events'> {
  eventCount: number;
}

export interface TestCase {
  id: string;
  title: string;
  type: 'verified' | 'suggested';
  priority: 'High' | 'Medium' | 'Low';
  preconditions: string[];
  steps: string[];
  expectedResult: string;
  // Qase export fields — populated by Claude
  description?: string;
  severity?: 'Blocker' | 'Critical' | 'Major' | 'Normal' | 'Minor' | 'Trivial';
  testType?: 'functional' | 'validation' | 'negative' | 'usability' | 'smoke' | 'regression';
  behavior?: 'positive' | 'negative' | 'edge-case' | 'robustness';
  layer?: 'UI' | 'API' | 'integration' | 'unit' | 'E2E';
  tags?: string[];
}

export interface BugReport {
  id: string;
  title: string;
  severity: 'Critical' | 'High' | 'Medium' | 'Low';
  detectedAt?: string;
  preConditions: string;
  stepsToReproduce: string[];
  actualResult: string;
  expectedResult: string;
  isPossibleOnly?: boolean;
}

export interface Analysis {
  sessionId: string;
  generatedAt: string;
  testCases: TestCase[];
  bugReports: BugReport[];
}
