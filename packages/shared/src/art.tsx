// Shows our own drawings (art-data.ts), and picks a drawing for a service, an item or a shop.

import { memo, useId, useMemo } from 'react';
import { Image, StyleProp, View, ViewStyle } from 'react-native';
import { SvgXml } from 'react-native-svg';
import { absolute } from './api';
import { ART, coverSvg } from './art-data';

/** Colour ids must differ between copies: a copy on a hidden tab would otherwise lose the colours of the others. */
function useDrawing(svg: string) {
  const id = useId().replace(/\W/g, '');
  return useMemo(() => svg.replace(/id="(\w+)"/g, `id="$1${id}"`).replace(/url\(#(\w+)\)/g, `url(#$1${id})`), [svg, id]);
}
export const Art = memo(function Art({ name, size = 64, width, style }: { name: string; size?: number; width?: number; style?: StyleProp<ViewStyle> }) {
  const xml = useDrawing(ART[name] || ART.bag);
  return <View style={[{ width: width || (name === 'rider' ? size * 1.25 : size), height: size }, style]} aria-hidden><SvgXml xml={xml} width="100%" height="100%" /></View>;
});

/** The shop's own photo, or a drawn shop front that stays the same for that shop. */
export const Cover = memo(function Cover({ shop, height, style }: { shop: { id: number; kind: string; photo?: string }; height: number; style?: StyleProp<ViewStyle> }) {
  const xml = useDrawing(useMemo(() => coverSvg(shop.kind, shop.id), [shop.kind, shop.id]));
  return (
    <View style={[{ height, width: '100%', overflow: 'hidden' }, style]} aria-hidden>
      {shop.photo ? <Image source={{ uri: absolute(shop.photo) }} style={{ width: '100%', height: '100%' }} resizeMode="cover" /> : <SvgXml xml={xml} width="100%" height="100%" preserveAspectRatio="xMidYMid slice" />}
    </View>
  );
});

export const CATEGORY_ART: Record<string, string> = { wash_fold: 'fold', wash_iron: 'shirt', iron: 'iron', dry_clean: 'suit', home: 'bed', shoes: 'shoe', hotel_linen: 'towels' };
const BY_NAME: [RegExp, string][] = [
  [/uniform/i, 'uniform'], [/saree|sari|lehenga|dupatta|silk/i, 'saree'], [/jacket|sweater|hoodie|woollen/i, 'jacket'], [/suit|blazer|coat|sherwani|tuxedo/i, 'suit'],
  [/dress|gown|kurta|kurti|salwar|frock|skirt/i, 'dress'], [/trouser|pant|jean|shorts/i, 'trousers'], [/^t-?shirt/i, 'tshirt'], [/shirt/i, 'shirt'], [/curtain|drape/i, 'curtain'],
  [/handbag|purse|\bbag\b/i, 'handbag'], [/shoe|sneaker|boot|sandal|heel/i, 'shoe'], [/towel|napkin|bath|robe/i, 'towels'], [/bed ?sheet|pillow|linen|table ?cloth/i, 'sheet'], [/blanket|quilt|comforter|duvet|mattress|carpet|rug/i, 'bed'], [/iron|press/i, 'iron'], [/fold/i, 'fold'],
];
export const itemArt = (item: { name: string; category?: string }) => BY_NAME.find(([r]) => r.test(item.name))?.[1] || CATEGORY_ART[item.category || ''] || 'bag';

/** The picture of one item: the shop's photo when it has one, otherwise our drawing on a soft tile. */
export function ItemPicture({ item, size = 96, bg }: { item: { name: string; category?: string; photo?: string }; size?: number; bg?: string }) {
  return (
    <View style={{ width: size, height: size, borderRadius: size * 0.17, overflow: 'hidden', backgroundColor: bg || '#EDF0FC', alignItems: 'center', justifyContent: 'center' }}>
      {item.photo ? <Image source={{ uri: absolute(item.photo) }} style={{ width: size, height: size }} accessibilityLabel={item.name} /> : <Art name={itemArt(item)} size={size * 0.78} />}
    </View>
  );
}
