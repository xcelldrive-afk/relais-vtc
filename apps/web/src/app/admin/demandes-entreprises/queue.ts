export type QueueGroup = "action" | "waiting" | "history";
export type QueueFilter = QueueGroup | "all";

type QueueRow = {
  past: boolean;
  date: string;
  booking?: { status: string } | null;
  quote?: { expires: string; published?: boolean; response?: "proceed" | "decline" | null } | null;
};

export function parseQueueFilter(value: string | string[] | undefined): QueueFilter {
  return value === "action" || value === "waiting" || value === "history" ? value : "all";
}

export function groupBusinessQueue<T extends QueueRow>(rows: readonly T[], nowParis: string): Record<QueueGroup,T[]> {
  const groups: Record<QueueGroup,T[]> = { action: [], waiting: [], history: [] };
  for (const row of rows) {
    const quote = row.quote;
    if (row.booking) (["completed","cancelled","no_show"].includes(row.booking.status) ? groups.history : groups.waiting).push(row);
    else if (row.past || quote?.response === "decline") groups.history.push(row);
    else if (!quote?.published || quote.response === "proceed") groups.action.push(row);
    else if (quote.expires <= nowParis) groups.history.push(row);
    else groups.waiting.push(row);
  }
  groups.action.sort((a,b) => a.date.localeCompare(b.date));
  groups.waiting.sort((a,b) => (a.booking ? a.date : a.quote?.expires ?? "").localeCompare(b.booking ? b.date : b.quote?.expires ?? ""));
  groups.history.sort((a,b) => b.date.localeCompare(a.date));
  return groups;
}
