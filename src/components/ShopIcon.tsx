import profile from '@/assets/icons/shop/profile.webp';
import orders from '@/assets/icons/shop/orders.webp';
import settings from '@/assets/icons/shop/settings.webp';
import logout from '@/assets/icons/shop/logout.webp';
import search from '@/assets/icons/shop/search.webp';
import bag from '@/assets/icons/shop/bag.webp';
import cart from '@/assets/icons/shop/cart.webp';
import warning from '@/assets/icons/shop/warning.webp';
import maintenance from '@/assets/icons/shop/maintenance.webp';
import reviews from '@/assets/icons/shop/reviews.webp';
import cookie from '@/assets/icons/shop/cookie.webp';
import address from '@/assets/icons/contact/contact-address.webp';
import phone from '@/assets/icons/contact/contact-phone.webp';
import email from '@/assets/icons/contact/contact-email.webp';
import hours from '@/assets/icons/contact/contact-hours.webp';
import bouquets from '@/assets/icons/bouquet/bouquet-step-flowers.webp';
import calendar from '@/assets/icons/delivery/delivery-scheduled.webp';
import card from '@/assets/icons/delivery/payment-card-online.webp';
import bank from '@/assets/icons/delivery/payment-bank-transfer.webp';
import cash from '@/assets/icons/delivery/payment-cash-on-delivery.webp';
import pickup from '@/assets/icons/home/home-pickup.webp';
import delivery from '@/assets/icons/home/home-fast-delivery.webp';

const icons = {
  profile, orders, bouquets, settings, logout, search, bag, cart,
  address, phone, email, hours, calendar, pickup, delivery,
  card, bank, cash, warning, maintenance, reviews, cookie,
};

type ShopIconProps = {
  name: keyof typeof icons;
  className: string;
};

export function ShopIcon({ name, className }: ShopIconProps) {
  return (
    <img
      src={icons[name]}
      alt=""
      aria-hidden="true"
      draggable={false}
      className={`pointer-events-none shrink-0 object-contain ${className}`}
    />
  );
}

export function PaymentIcon({ code, className }: { code: string; className: string }) {
  switch (code) {
    case 'banknote':
    case 'map-pin':
      return <ShopIcon name="cash" className={className} />;
    case 'package-check':
    case 'landmark':
      return <ShopIcon name="bank" className={className} />;
    default:
      return <ShopIcon name="card" className={className} />;
  }
}
