// Hipercentro rules (from the published hours): weekdays 20h to 7h; Saturday 14h to Monday 7h.
// Holidays are free too, but they are not computed here (the copy says so).
// day: 0 = Sunday ... 6 = Saturday
export function hipercentroOpen(day: number, hour: number) {
  if (day === 0) return true;
  if (day === 6) return hour < 7 || hour >= 14;
  if (day === 1 && hour < 7) return true;
  return hour >= 20 || hour < 7;
}
