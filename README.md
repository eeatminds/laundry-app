# Laundry app

Book laundry the way you order food. Customers choose a hotel or a local laundry, a driver collects the clothes, the shop washes them, and a driver brings them back.

| Part | Who uses it | Where |
|---|---|---|
| Customer and shop app | People who book laundry, and hotels and laundries that take orders | `apps/customer` |
| Driver app | Drivers: sign-up, pickups, deliveries, earnings | `apps/driver` |
| Office page | You: approve drivers and shops, orders, support, payouts, settings | `server/public/admin` |
| Server | Runs everything above | `server` |

Both apps run on Android, iPhone and in the browser from the same code. What is built, compared with Swiggy, is in [docs/FEATURES.md](docs/FEATURES.md).

## Try it on your computer

You need [Node.js](https://nodejs.org) version 22.13 or newer.

**Windows:** download this repository (green **Code** button, **Download ZIP**), unzip it and double-click `start-windows.bat`. The first start takes a few minutes.

**Mac or Linux:**

```bash
cp .env.example .env && npm ci && npm run build && npm start
```

Then open:

| Page | Address |
|---|---|
| Customers and shops | http://localhost:4000 |
| Drivers | http://localhost:4000/driver |
| Office (password `change-me`) | http://localhost:4000/admin/ |

It starts in **demo mode**: sample shops, login codes shown on the screen, pretend payments. Log in with:

| Phone number | Who |
|---|---|
| 9000000001 | Customer |
| 9000000002 | Owner of three laundries |
| 9000000003 | Owner of two hotels. Hotel Marigold Court already has Bubble Lane Laundry as its partner |
| 9000000010, 9000000011 | Approved drivers |
| Any other 10-digit number | A new person, to try the sign-up |

To see a full order, open the customer, shop, driver and office pages side by side. Use a private window for the second login on the same address.

### Test on an Android phone

The two test apps (`neel-test.apk` for customers and shops, `neel-rider-test.apk` for drivers) talk to the server on your computer.

1. Start the server as above. When Windows asks about Node.js and the network, choose **Allow**.
2. Find the line that starts with `Phone` in the server window, for example `192.168.1.5:4000`.
3. Connect the phone to the same Wi-Fi, install the apps and type that address when they ask.

The computer must stay on. Sample shops are in Bengaluru: in another city, tap **Show the demo area** in the customer app. The test driver is placed there by itself.

To make the test apps yourself, leave `EXPO_PUBLIC_API_URL` empty when you build. An app built without it asks for the address, and is not for the stores.

## How an order moves

1. The customer picks a shop, adds items and books a pickup time.
2. The shop's phone rings with the order on the full screen, and the shop accepts. If it does not answer in 15 minutes, the order is cancelled. A hotel can hand the wash to a partner laundry here.
3. The nearest free driver's phone rings with the trip, and the driver has 40 seconds to accept. Then the next driver is asked.
4. The driver collects the clothes with the customer's 4-digit code and drops them with the shop's code.
5. The shop weighs and counts. If the bill is more than 10% above the estimate, the customer must agree first.
6. The shop marks washing, drying, ironing and packing, then **Done, send it back**.
7. A driver is found again, collects with the shop's code and delivers with the customer's code.
8. The customer pays online, from the wallet or in cash, and rates the shop and the driver.

The office can change times, charges, commission and driver pay in **Settings**.

## Go live

1. **Server.** Any small Linux server with Docker works. Copy `.env.example` to `.env`, set `DEMO_MODE=false`, your own `ADMIN_PASSWORD`, `PUBLIC_URL` and `TRUST_PROXY=1`, then run:

   ```bash
   docker compose up -d --build
   ```

   Put an HTTPS proxy such as [Caddy](https://caddyserver.com) in front of port 4000. Run only one copy of the server.
2. **Login codes by SMS.** Open an [MSG91](https://msg91.com) account, get a DLT-approved OTP template and fill in `MSG91_AUTH_KEY` and `MSG91_TEMPLATE_ID`. Without them nobody can log in outside demo mode.
3. **Online payments.** Open a [Razorpay](https://razorpay.com) account and fill in the three `RAZORPAY_` values. In Razorpay, add the webhook `https://YOUR-ADDRESS/webhooks/razorpay` for `payment.captured` and `order.paid`. Without them customers can still pay in cash.
4. **Phone apps.** Change the name and the ids (next section), put your web address in `apps/*/eas.json`, then in `apps/customer` and again in `apps/driver` run:

   ```bash
   npx eas-cli@latest init
   ```

   ```bash
   npx eas-cli@latest build --platform android --profile preview
   ```

   This gives an APK to install on a phone. Use `--profile production` for the stores. Phone notifications also need [Firebase set up in Expo](https://docs.expo.dev/push-notifications/fcm-credentials/).
5. **Backups.** Copy the data folder (`server/data`, or the Docker volume `data`) every day. It holds the database, photos and ID documents, so keep the copies private.

**Before real customers:** ask a CA about GST on laundry, delivery and commission. A marketplace may have to collect GST for its sellers. Write a privacy policy and terms, because the app stores ID documents and locations. Maps use OpenStreetMap's free tiles, which are for light use only: get a paid tile provider when traffic grows (`server/public/map.html`).

## Change the name and colours

"Neel" is only a working name.

- Name and tagline: `packages/shared/src/brand.ts`, and `name` in `apps/customer/app.json` and `apps/driver/app.json`
- Phone app ids: `com.example.neel` and `com.example.neelrider` in the same two files. They cannot be changed after the first store release.
- Colours: `packages/shared/src/theme.ts` and the `:root` line of `server/public/admin/style.css`
- Drawings: `packages/shared/src/art-data.ts`, made for this app
- Icons: `apps/*/assets`

Run `npm run build` afterwards.

## For developers

| Command | What it does |
|---|---|
| `npm test` | Server tests |
| `npm run typecheck` | Checks both apps |
| `npm run build` | Builds both apps for the browser into `server/web` |
| `npx expo start` in `apps/customer` or `apps/driver` | Runs an app on a phone. It asks for the address of your server |

Money is stored in paise and times in milliseconds. The database is one SQLite file.
