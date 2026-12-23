const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

function dayMonth(iso: string): [number, string] {
  return [Number(iso.slice(8, 10)), MONTHS[Number(iso.slice(5, 7)) - 1] ?? ""];
}

/** "6–8 Mar", or "30 Oct – 1 Nov" when the weekend spans two months. */
export function weekendDates(friday: string, sunday: string): string {
  const [startDay, startMonth] = dayMonth(friday);
  const [endDay, endMonth] = dayMonth(sunday);
  return startMonth === endMonth
    ? `${startDay}–${endDay} ${endMonth}`
    : `${startDay} ${startMonth} – ${endDay} ${endMonth}`;
}
