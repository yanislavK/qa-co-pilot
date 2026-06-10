import { NextRequest, NextResponse } from 'next/server';
import { saveSession, listSessions } from '@/lib/storage';
import type { Session } from '@/types/session';

// CORS for Chrome extension origin
function cors(res: NextResponse) {
  res.headers.set('Access-Control-Allow-Origin', '*');
  res.headers.set('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
  res.headers.set('Access-Control-Allow-Headers', 'Content-Type');
  return res;
}

export async function OPTIONS() {
  return cors(new NextResponse(null, { status: 204 }));
}

export async function GET() {
  const sessions = await listSessions();
  return cors(NextResponse.json(sessions));
}

export async function POST(request: NextRequest) {
  const session = (await request.json()) as Session;

  if (!session?.id || !session?.taskDescription) {
    return cors(NextResponse.json({ error: 'Invalid session payload' }, { status: 400 }));
  }

  await saveSession(session);
  return cors(NextResponse.json({ ok: true, id: session.id }, { status: 201 }));
}
