/** Paise -> "₹1,250" or "₹12.50" */
export function money(paise: number): string {
  const v = Math.abs(paise) / 100;
  const s = Number.isInteger(v) ? v.toString() : v.toFixed(2);
  const [whole, frac] = s.split('.');
  const grouped = whole.length > 3 ? whole.slice(0, -3).replace(/\B(?=(\d{2})+$)/g, ',') + ',' + whole.slice(-3) : whole;
  return `${paise < 0 ? '−' : ''}₹${grouped}${frac ? `.${frac}` : ''}`;
}
export const qty = (n: number, unit: string) => (unit === 'kg' ? `${+n.toFixed(2)} kg` : `${n}`);
export const perUnit = (price: number, unit: string) => `${money(price)}${unit === 'kg' ? '/kg' : ' each'}`;
/** Text typed by a person ("120" or "120.5") -> paise, or null when it is not a price. */
export function toPaise(text: string): number | null {
  const t = text.replace(/[₹,\s]/g, '');
  return /^\d+(\.\d{1,2})?$/.test(t) ? Math.round(Number(t) * 100) : null;
}
export const hours = (h: number) => (h >= 48 && h % 24 === 0 ? `${h / 24} days` : `${h} hours`);
export const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;

export const ORDER_STATUS: Record<string, { label: string; tone: 'blue' | 'amber' | 'green' | 'red' | 'grey' }> = {
  placed: { label: 'Waiting for shop', tone: 'amber' },
  accepted: { label: 'Pickup booked', tone: 'blue' },
  picked_up: { label: 'On the way to shop', tone: 'blue' },
  at_shop: { label: 'Being weighed', tone: 'blue' },
  awaiting_approval: { label: 'Check your bill', tone: 'amber' },
  processing: { label: 'In the wash', tone: 'blue' },
  ready: { label: 'Ready', tone: 'blue' },
  out_for_delivery: { label: 'Out for delivery', tone: 'blue' },
  delivered: { label: 'Delivered', tone: 'green' },
  cancelled: { label: 'Cancelled', tone: 'red' },
};
export const STAGE_LABEL: Record<string, string> = { washing: 'Washing', drying: 'Drying', ironing: 'Ironing', packing: 'Packing' };
export const DOOR_LABEL: Record<string, string> = { no_bell: 'Do not ring the bell', call: 'Call when you arrive', gate: 'Meet at the gate' };
/** A deal in two short pieces: "20% off" and "above ₹400, up to ₹150". */
export const dealBig = (d: any) => (d.kind === 'pct' ? `${d.value}% off` : d.kind === 'flat' ? `${money(d.value)} off` : 'Free delivery');
export const dealSmall = (d: any) => [d.minOrder ? `above ${money(d.minOrder)}` : '', d.maxDiscount ? `up to ${money(d.maxDiscount)}` : ''].filter(Boolean).join(', ') || 'on any order';
