// All money maths in one place. Pure functions, amounts in paise.

export function lineTotal(line) {
  return Math.round(line.price * line.qty);
}

/** One fee covers both trips: pickup from the customer and return delivery. */
export function deliveryFee({ km, isMember, subtotal, settings }) {
  if (isMember && subtotal >= settings.memberMinOrder) return 0;
  const extra = Math.max(0, km - settings.deliveryBaseKm);
  return roundRupee(settings.deliveryBase + extra * settings.deliveryPerKm);
}

export function driverFare(km, settings) {
  return roundRupee(settings.driverBase + km * settings.driverPerKm);
}

export const roundRupee = (paise) => Math.round(paise / 100) * 100;

export function couponDiscount(coupon, { charge, delivery }) {
  if (!coupon) return 0;
  if (coupon.kind === 'delivery') return delivery;
  let d = coupon.kind === 'pct' ? Math.round((charge * coupon.value) / 100) : coupon.value;
  if (coupon.max_discount) d = Math.min(d, coupon.max_discount);
  return Math.min(d, charge);
}

export function priceOrder({ lines, shop, express, coupon, delivery, platformFee, tip = 0, settings }) {
  const subtotal = lines.reduce((sum, l) => sum + lineTotal(l), 0);
  const expressFee = express ? Math.round((subtotal * shop.express_pct) / 100) : 0;
  const charge = subtotal + expressFee;
  const discount = couponDiscount(coupon, { charge, delivery });
  // A shop's own coupon comes out of the shop's share; ours comes out of ours.
  const shopDiscount = coupon?.shop_id ? discount : 0;
  const taxable = charge - (coupon?.kind === 'delivery' ? 0 : discount);
  const tax = shop.gstin ? Math.round((taxable * settings.gstPct) / 100) : 0;
  const raw = charge - discount + tax + delivery + platformFee + tip;
  const total = roundRupee(raw);
  const commission = Math.round(((charge - shopDiscount) * settings.commissionPct) / 100);
  return {
    subtotal, express_fee: expressFee, discount, shop_discount: shopDiscount, delivery_fee: delivery,
    platform_fee: platformFee, tax, tip, rounding: total - raw, total, commission,
    shop_earning: charge - shopDiscount - commission + tax,
  };
}

/** The customer declined the final bill: clothes go back unwashed and only the trips are charged. */
export function priceUnwashed({ delivery, platformFee, tip = 0 }) {
  const raw = delivery + platformFee + tip;
  const total = roundRupee(raw);
  return {
    subtotal: 0, express_fee: 0, discount: 0, shop_discount: 0, delivery_fee: delivery, platform_fee: platformFee,
    tax: 0, tip, rounding: total - raw, total, commission: 0, shop_earning: 0,
  };
}
