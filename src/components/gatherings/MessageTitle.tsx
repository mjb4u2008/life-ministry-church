// Keep the pastor's exact wording. A subtitle gets its own line only when
// the first complete phrase is short enough to stand alone.
export function MessageTitle({ topic }: { topic: string }) {
  const part = topic.match(/\s+[-–—]\s+Part\s+(?:[IVXLCDM]+|\d+)\s*$/i)?.[0] ?? "";
  const title = topic.slice(0, topic.length - part.length);
  const lead = title.match(/^.{3,22}?[!?:]+(?=\s+.{6,})/u)?.[0];
  const split = lead && lead.length <= 16 && title.length <= 54;
  const size = title.length > 82 ? "extended" : title.length > 48 ? "long" : title.length > 25 ? "medium" : "short";

  return (
    <h1 className="message-title" data-size={size} data-split={!!split} aria-label={topic}>
      {split ? <>{lead}<em>{title.slice(lead.length)}{part && <small>{part}</small>}</em></> :
        <>{title}{part && <small>{part}</small>}</>}
    </h1>
  );
}
