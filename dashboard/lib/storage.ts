import fs from 'fs/promises';
import path from 'path';
import type { Session, SessionMeta, Analysis } from '@/types/session';

// Stored under dashboard/data/ — fine for local MVP; swap for a DB in production
const DATA_DIR      = path.join(process.cwd(), 'data');
const SESSIONS_DIR  = path.join(DATA_DIR, 'sessions');
const ANALYSES_DIR  = path.join(DATA_DIR, 'analyses');

async function ensureDirs() {
  await fs.mkdir(SESSIONS_DIR, { recursive: true });
  await fs.mkdir(ANALYSES_DIR, { recursive: true });
}

function stripScreenshots(session: Session): Session {
  return {
    ...session,
    events: session.events.map(({ screenshotData: _, ...rest }) => rest),
  };
}

export async function saveSession(session: Session): Promise<void> {
  await ensureDirs();
  const clean = stripScreenshots(session);
  await fs.writeFile(
    path.join(SESSIONS_DIR, `${session.id}.json`),
    JSON.stringify(clean, null, 2),
  );
}

export async function getSession(id: string): Promise<Session | null> {
  try {
    const raw = await fs.readFile(path.join(SESSIONS_DIR, `${id}.json`), 'utf-8');
    return JSON.parse(raw);
  } catch {
    return null;
  }
}

export async function listSessions(): Promise<SessionMeta[]> {
  await ensureDirs();
  const files = await fs.readdir(SESSIONS_DIR);
  const metas = await Promise.all(
    files
      .filter(f => f.endsWith('.json'))
      .map(async (f) => {
        const raw = await fs.readFile(path.join(SESSIONS_DIR, f), 'utf-8');
        const s = JSON.parse(raw) as Session;
        const { events, ...rest } = s;
        return { ...rest, eventCount: events?.length ?? 0 } as SessionMeta;
      }),
  );
  return metas.sort(
    (a, b) => new Date(b.startedAt).getTime() - new Date(a.startedAt).getTime(),
  );
}

export async function saveAnalysis(analysis: Analysis): Promise<void> {
  await ensureDirs();
  await fs.writeFile(
    path.join(ANALYSES_DIR, `${analysis.sessionId}.json`),
    JSON.stringify(analysis, null, 2),
  );
}

export async function getAnalysis(sessionId: string): Promise<Analysis | null> {
  try {
    const raw = await fs.readFile(path.join(ANALYSES_DIR, `${sessionId}.json`), 'utf-8');
    return JSON.parse(raw);
  } catch {
    return null;
  }
}
