# Riva Shopping

## Overview

Riva Shopping is a mobile-first e-commerce/shopping management app built with Expo (React Native) and an Express.js backend. The app provides features for tracking orders, viewing latest orders, managing direct sales listings (with image uploads), and contacting the business through social media links. It uses a purple-themed UI with Poppins fonts, animations, and haptic feedback. The app targets iOS, Android, and web platforms.

## User Preferences

Preferred communication style: Simple, everyday language.

## System Architecture

### Frontend (Expo / React Native)
- **Framework**: Expo SDK 54 with React Native 0.81, using the new architecture (`newArchEnabled: true`)
- **Routing**: Expo Router (file-based routing) with typed routes. Screens are defined as files in the `app/` directory:
  - `index.tsx` — Home screen with menu navigation (Direct Sales, Reservations, Size Guide, Contact)
  - `track-orders.tsx` — Order tracking with tracking number input and simulated step progress (also accessible from manage-orders)
  - `latest-orders.tsx` — Staff management panel with order creation, pinned orders (redesigned with actions menu, replace items, cancel-to-direct-sales flow, manual received item count), accounting system, shipment tracking (متابعة الشحن) with shipping status management (add/edit/delete tracked shipments with 10-step progress)
  - `direct-sales.tsx` — Grid display of direct sale items with price, size, and type fields. Professional photo gallery with fullscreen swipe view, 9:16 story card generator, and social media sharing
  - `size-guide.tsx` — SHEIN size guide with charts for clothes, shoes, accessories, and makeup
  - `contact.tsx` — Social media links (Facebook, Instagram, WhatsApp)
- **State Management**: React Query (`@tanstack/react-query`) for server state; React `useState` for local state
- **Local Storage**: `@react-native-async-storage/async-storage` is used for persisting order and sales data locally on device
- **UI Libraries**: 
  - `expo-linear-gradient` for gradient backgrounds
  - `react-native-reanimated` for animations (FadeInDown, FadeInUp, springify)
  - `expo-haptics` for haptic feedback on button presses
  - `expo-image` for optimized image rendering
  - `expo-image-picker` for selecting images from device
  - `react-native-gesture-handler` and `react-native-keyboard-controller` for gesture and keyboard handling
- **Fonts**: Poppins (Regular, Medium, SemiBold, Bold) via `@expo-google-fonts/poppins`
- **Design System**: Centralized color constants in `constants/colors.ts` using a purple theme palette
- **Error Handling**: Custom `ErrorBoundary` class component with `ErrorFallback` UI

### Backend (Express.js)
- **Runtime**: Node.js with TypeScript (compiled via `tsx` in dev, `esbuild` for production builds)
- **Server**: Express 5 with a custom CORS setup that dynamically allows Replit domains and localhost origins
- **API Pattern**: Routes registered in `server/routes.ts`, prefixed with `/api`. Active routes:
  - `POST /api/backup` — Save device data backup to PostgreSQL
  - `GET /api/backup/:deviceId` — Restore data backup from PostgreSQL
  - `GET /api/health` — Health check endpoint
- **Storage Layer**: Abstracted via `IStorage` interface in `server/storage.ts`. Uses `MemStorage` for user auth; PostgreSQL (`server/db.ts`) for data backups
- **Static Serving**: In production, the server serves the Expo web build from a `dist/` directory. A landing page template exists at `server/templates/landing-page.html`

### Database
- **ORM**: Drizzle ORM configured for PostgreSQL
- **Schema**: Defined in `shared/schema.ts` — tables: `users` (UUID id, username, password) and `data_backups` (serial id, deviceId, data JSON, timestamps)
- **Validation**: `drizzle-zod` generates Zod schemas from Drizzle table definitions for insert validation
- **Migrations**: Drizzle Kit configured to output migrations to `./migrations` directory. Use `npm run db:push` to push schema changes
- **Connection**: Requires `DATABASE_URL` environment variable for PostgreSQL connection
- **Security**: Staff passwords are hashed using SHA-256 (expo-crypto) before storage. Input sanitization applied to customer data. Phone number and price validation enforced.
- **Data Backup**: Device-based backup/restore system stores all app data (orders, direct sales, reserved products, staff) to PostgreSQL via `/api/backup` endpoint. Accessible from staff management panel (admin only).
- **Cloud Sync**: Visual sync status indicator with last sync timestamp, quick sync button, and online/offline detection (30-second polling to `/api/health`)
- **WhatsApp Templates**: Pre-built WhatsApp message templates for order confirmation, shipping updates, and delivery notifications. Opens WhatsApp with pre-filled customer-specific messages.
- **Data Export**: CSV export of all orders with customer details, totals, status, and tracking numbers. Uses expo-file-system + expo-sharing on mobile, Blob download on web.
- **Offline Mode**: Network status detection with visual offline banner. Disables sync when offline.
- **Utilities**: `utils/hash.ts` provides `hashPassword`, `sanitizeInput`, `validatePhoneNumber`, `validatePrice` helper functions

### Shared Code
- The `shared/` directory contains code shared between frontend and backend (schema definitions, types)
- Path aliases configured: `@/*` maps to root, `@shared/*` maps to `./shared/*`

### Build & Deployment
- **Dev mode**: Two processes run together — Expo dev server (`expo:dev`) and Express server (`server:dev`)
- **Production build**: Custom build script at `scripts/build.js` handles Expo static web export, then `server:build` bundles the server with esbuild
- **Production run**: `server:prod` runs the bundled server which serves both the API and the static Expo web build
- **Proxy**: In development, `http-proxy-middleware` is used to proxy requests between the Expo dev server and Express backend

## External Dependencies

### Required Services
- **PostgreSQL Database**: Required for Drizzle ORM. Needs `DATABASE_URL` environment variable. Used for user data persistence, data backups, and shared team sync

### Shared Team Sync
- **Real-time sync**: All staff devices share the same data through PostgreSQL `shared_data` table
- **Auto-sync**: Polls server every 10 seconds for version changes; pulls updates when server version > local version
- **Push on change**: Every data modification (orders, sales, tracking, stories, staff) is immediately pushed to server
- **Versioned data**: Each data type (orders, directSales, reservedProducts, trackedOrders, stories, staffMembers) has an incrementing version number
- **API endpoints**: `GET /api/sync/version` (check versions), `GET /api/sync/:dataType` (pull data), `POST /api/sync/:dataType` (push data), `POST /api/order-sequence/next` (atomic order number)
- **Order sequence sync**: Order numbers are generated atomically on the server via `POST /api/order-sequence/next` to prevent duplicate numbers across devices. Falls back to local AsyncStorage if offline
- **Staff sync**: Staff member add/remove operations push to server immediately via `saveStaffAndSync`
- **Manage-orders sync**: `manage-orders.tsx` pulls tracked orders from server on load, pushes changes, and auto-polls every 10 seconds
- **Reservations sync**: `reservations.tsx` and `home.tsx` pull reserved products from server on load
- **Image sync**: Images are uploaded to server via `POST /api/upload-image` (base64) and served via `GET /api/images/:filename`. All image URIs (products, account screenshots, direct sales, stories) are converted to server URLs before syncing
- **Direct sales sync**: `direct-sales.tsx` pulls from server on load and auto-syncs every 10 seconds; deletions are also pushed to server
- **Story sync**: Stories are synced via the shared sync system; `StoryContext` pushes on add/delete and pulls every 10 seconds
- **Offline resilient**: Sync errors are silently logged; local AsyncStorage serves as cache when offline

### Key NPM Packages
- **expo** (~54.0.27) — Core mobile framework
- **express** (^5.0.1) — Backend HTTP server
- **drizzle-orm** (^0.39.3) + **pg** (^8.16.3) — Database ORM and PostgreSQL driver
- **@tanstack/react-query** (^5.83.0) — Async state management
- **zod** + **drizzle-zod** — Schema validation
- **patch-package** — Applied via postinstall for dependency patches

### Environment Variables
- `DATABASE_URL` — PostgreSQL connection string (required for database operations)
- `EXPO_PUBLIC_DOMAIN` — Public domain for API calls from the frontend
- `REPLIT_DEV_DOMAIN` — Replit development domain (auto-set by Replit)
- `REPLIT_DOMAINS` — Comma-separated list of Replit domains for CORS
- `REPLIT_INTERNAL_APP_DOMAIN` — Replit deployment domain
- `META_PAGE_TOKENS` — JSON object mapping Facebook Page IDs to their long-lived access tokens
- `META_USER_TOKEN` — Long-lived Meta user token (never expires) with full permissions
- `META_IG_ACCOUNTS` — JSON object mapping Page IDs to their connected Instagram Business Account IDs
- `META_APP_SECRET` — Meta App Secret for token exchange

### Messenger Inbox
- **Endpoint**: `GET /api/messenger/conversations` — Fetches conversations from all 6 Riva Facebook pages + Instagram (when approved)
- **Messages**: `GET /api/messenger/messages/:convId?pageId=X` — Fetches messages for a specific conversation
- **Send**: `POST /api/messenger/send` — Sends reply via `{recipientId, pageId, messageText}`
- **Instagram**: Code ready, awaiting Meta App Review approval for `instagram_manage_messages` permission
- **WhatsApp**: Code ready, awaiting WhatsApp Business Account connection in developers.facebook.com
- **Page IDs**: hijab=571774829363096, shoes=663584456837762, lingerie=604408832763962, makeup=563474780172553, accessories=598004980067194, women_clothes=445234366221894
- **Instagram Account IDs**: hijab=17841474438857223, accessories=17841469018282801, women_clothes=17841444260114758