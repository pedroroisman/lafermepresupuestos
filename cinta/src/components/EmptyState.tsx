export function EmptyState({ text, note }: { text: string; note?: string }) {
  return (
    <div className="card rise" style={{ alignItems: "flex-start", maxWidth: 560 }}>
      <div className="tape" aria-hidden="true" style={{ width: 160 }} />
      <p style={{ fontSize: 18 }}>{text}</p>
      {note && <p className="muted">{note}</p>}
    </div>
  );
}
