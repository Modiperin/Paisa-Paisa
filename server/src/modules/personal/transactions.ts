type Row = Record<string, any>;
export const orders = {
  Date: "Newest first",
  Oldest: "Oldest first",
  Amount: "Highest amount",
  Lowest: "Lowest amount",
  Title: "Title A–Z",
  ReverseTitle: "Title Z–A",
  Type: "Transaction type",
};
export function filter(rows: Row[], q: Row) {
  return rows
    .filter(
      (t) =>
        (!q.from || t.date >= q.from) &&
        (!q.to || t.date <= q.to) &&
        (!q.type || t.type === q.type) &&
        (!q.account || [t.account, t.destination].includes(q.account)) &&
        (!q.category || t.category === q.category) &&
        (!q.search ||
          [t.title, t.notes]
            .join(" ")
            .toLowerCase()
            .includes(String(q.search).toLowerCase())) &&
        (!q.min || t.amount >= Number(q.min)) &&
        (!q.max || t.amount <= Number(q.max)),
    )
    .sort((a, b) => {
      const recent =
        b.date.localeCompare(a.date) ||
        (b.time || "").localeCompare(a.time || "") ||
        new Date(b.createdAt || 0).getTime() -
          new Date(a.createdAt || 0).getTime() ||
        String(b._id).localeCompare(String(a._id));
      switch (q.sort) {
        case "Oldest":
          return -recent;
        case "Amount":
          return b.amount - a.amount || recent;
        case "Lowest":
          return a.amount - b.amount || recent;
        case "Title":
          return (
            a.title.localeCompare(b.title, "en-IN", { sensitivity: "base" }) ||
            recent
          );
        case "ReverseTitle":
          return (
            b.title.localeCompare(a.title, "en-IN", { sensitivity: "base" }) ||
            recent
          );
        case "Type":
          return a.type.localeCompare(b.type) || recent;
        default:
          return recent;
      }
    });
}
