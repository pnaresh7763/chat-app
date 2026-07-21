export function ChatListSkeleton() {
  return (
    <div className="space-y-2 p-3">
      {Array.from({ length: 8 }).map((_, i) => (
        <div key={i} className="flex animate-pulse items-center gap-3 rounded-lg p-2">
          <div className="h-11 w-11 rounded-full bg-[var(--border)]" />
          <div className="flex-1 space-y-2">
            <div className="h-3 w-1/2 rounded bg-[var(--border)]" />
            <div className="h-3 w-3/4 rounded bg-[var(--border)]" />
          </div>
        </div>
      ))}
    </div>
  );
}

export function MessageSkeleton() {
  return (
    <div className="space-y-3 p-4">
      {Array.from({ length: 6 }).map((_, i) => (
        <div
          key={i}
          className={`flex animate-pulse ${i % 2 === 0 ? 'justify-start' : 'justify-end'}`}
        >
          <div className="h-12 w-48 rounded-xl bg-[var(--border)]" />
        </div>
      ))}
    </div>
  );
}
