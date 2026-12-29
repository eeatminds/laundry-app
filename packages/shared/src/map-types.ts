export type Marker = { id: string; lat: number; lng: number; kind: 'home' | 'shop' | 'driver' };
export type MapProps = {
  height?: number;
  /** Square corners, for a map that fills the top of the page with a rounded sheet over its lower edge. */
  flat?: boolean;
  markers?: Marker[];
  /** Choosing a place: the pin stays in the middle and the map moves under it. */
  pick?: { lat: number; lng: number };
  onPick?: (p: { lat: number; lng: number }) => void;
};
export const mapMessage = (p: MapProps) => JSON.stringify({ type: 'set', markers: p.markers || [], pick: p.pick || null });
