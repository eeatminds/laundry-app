// Suggested items for a new shop, without prices: the owner types their own.
export const STARTER: Record<string, { name: string; unit: 'kg' | 'piece' }[]> = {
  wash_fold: [{ name: 'Daily clothes, wash & fold', unit: 'kg' }],
  wash_iron: [{ name: 'Daily clothes, wash & iron', unit: 'kg' }],
  iron: [{ name: 'Shirt or T-shirt', unit: 'piece' }, { name: 'Trousers or jeans', unit: 'piece' }, { name: 'Saree', unit: 'piece' }, { name: 'Kurta', unit: 'piece' }],
  dry_clean: [{ name: 'Suit, 2 piece', unit: 'piece' }, { name: 'Saree, silk', unit: 'piece' }, { name: 'Lehenga', unit: 'piece' }, { name: 'Jacket or coat', unit: 'piece' }, { name: 'Sherwani', unit: 'piece' }],
  home: [{ name: 'Blanket, single', unit: 'piece' }, { name: 'Blanket, double', unit: 'piece' }, { name: 'Curtain panel', unit: 'piece' }, { name: 'Bedsheet', unit: 'piece' }],
  shoes: [{ name: 'Sports shoes, pair', unit: 'piece' }, { name: 'Leather shoes, pair', unit: 'piece' }, { name: 'Backpack', unit: 'piece' }],
  hotel_linen: [{ name: 'Bed linen, bulk', unit: 'kg' }, { name: 'Towels, bulk', unit: 'kg' }, { name: 'Table linen, bulk', unit: 'kg' }, { name: 'Staff uniform', unit: 'piece' }],
};
