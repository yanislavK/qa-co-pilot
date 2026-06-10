import { NextRequest, NextResponse } from 'next/server';
import { getSession, getAnalysis, saveAnalysis } from '@/lib/storage';
import { analyzeSession } from '@/lib/claude';

export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;
  const analysis = await getAnalysis(id);
  if (!analysis) return NextResponse.json({ error: 'No analysis yet' }, { status: 404 });
  return NextResponse.json(analysis);
}

export async function POST(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;

  const session = await getSession(id);
  if (!session) return NextResponse.json({ error: 'Session not found' }, { status: 404 });

  try {
    const analysis = await analyzeSession(session);
    await saveAnalysis(analysis);
    return NextResponse.json(analysis);
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Unknown error';
    return NextResponse.json({ error: `Analysis failed: ${message}` }, { status: 500 });
  }
}

// Update test cases after manual editing
export async function PUT(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;
  const body = await req.json();

  const existing = await getAnalysis(id);
  if (!existing) return NextResponse.json({ error: 'No analysis found' }, { status: 404 });

  const updated = { ...existing, ...body };
  await saveAnalysis(updated);
  return NextResponse.json(updated);
}
