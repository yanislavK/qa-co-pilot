import Link from 'next/link';
import { listSessions } from '@/lib/storage';
import type { SessionMeta } from '@/types/session';

function formatDate(iso: string) {
  return new Date(iso).toLocaleString('en-GB', {
    day: '2-digit', month: 'short', year: 'numeric',
    hour: '2-digit', minute: '2-digit',
  });
}

function EventBadge({ count }: { count: number }) {
  return (
    <span className="text-xs bg-[#1e1e2e] text-[#9999bb] px-2 py-0.5 rounded-full">
      {count} events
    </span>
  );
}

function SessionRow({ session }: { session: SessionMeta & { eventCount: number } }) {
  return (
    <Link
      href={`/sessions/${session.id}`}
      className="block bg-[#1a1a2e] hover:bg-[#1e1e30] border border-[#2d2d4e] hover:border-violet-500/40 rounded-xl p-5 transition-all"
    >
      <div className="flex items-start justify-between gap-4">
        <div className="flex-1 min-w-0">
          <p className="font-medium text-[#f0f0ff] truncate">{session.taskDescription}</p>
          <p className="text-xs text-[#55557a] mt-1">
            {session.project && <span className="mr-3 text-[#7777aa]">{session.project}</span>}
            {session.stagingUrl}
          </p>
        </div>
        <EventBadge count={session.eventCount} />
      </div>
      <div className="flex items-center gap-3 mt-3">
        <span className="text-xs text-[#55557a]">{formatDate(session.startedAt)}</span>
        {session.status === 'recording' && (
          <span className="text-xs bg-red-900/40 text-red-400 px-2 py-0.5 rounded-full">Live</span>
        )}
      </div>
    </Link>
  );
}

export default async function HomePage() {
  const sessions = await listSessions();

  return (
    <div>
      <div className="flex items-center justify-between mb-8">
        <div>
          <h1 className="text-2xl font-bold text-[#f0f0ff]">Sessions</h1>
          <p className="text-sm text-[#55557a] mt-1">
            {sessions.length === 0
              ? 'No sessions yet — start recording from the Chrome extension'
              : `${sessions.length} session${sessions.length !== 1 ? 's' : ''}`}
          </p>
        </div>
      </div>

      {sessions.length === 0 ? (
        <div className="border border-dashed border-[#2d2d4e] rounded-xl p-12 text-center">
          <p className="text-[#55557a] text-sm">Sessions recorded from the extension will appear here.</p>
        </div>
      ) : (
        <div className="flex flex-col gap-3">
          {sessions.map((s) => (
            <SessionRow key={s.id} session={s as SessionMeta & { eventCount: number }} />
          ))}
        </div>
      )}
    </div>
  );
}
