# Rentals (RentFlow) — Landlord & Tenant Rental Management App

A clean, mobile-first **Landlord & Tenant Rental Management** platform built for the Indian rental ecosystem (₹ INR), featuring real-time cross-app sync via a shared **MongoDB Atlas** database and **Cloudinary** media storage.

- **Live Landlord App:** https://rentflow-silk.vercel.app/landlord
- **Live Tenant App:** https://rentflow-silk.vercel.app/tenant

---

## Core Features

### Landlord App (`/landlord`)
- **4-Digit PIN Authentication:** Quick Register, Login, Forgot PIN recovery, and bfcache-safe Logout.
- **Home Dashboard:** Total Revenue card (with Hide/Show figures), Occupants & Pending Maintenance summary, Quick Actions (`New Tenant`, `Payments`, `Broadcast`, `New Property`, `Send Reminder`, `Create Invoice`), and Recent Activity.
- **Property & Tenant Onboarding:** Add properties/units and onboard tenants directly from mobile contacts (`Pick from Contacts`) with unique Invite Codes.
- **Bills & Invoice Generator (`/billing`):** Monthly summary cards (`Expected`, `Collected`, `Pending`, `Overdue`), itemized invoice generator (Base Rent + Electricity meter units × rate, Water, Maintenance, Late Fee), Paid Rent/Bills list, and **Notify Tenants for Rent**.
- **Payments & Bank QR (`/payments`):** Upload Bank/UPI QR code, send payment reminders with QR, verify/dispute payments, and view HRA-compliant receipts.
- **Announcements & Maintenance (`/operations`):** Broadcast notices to all properties, a specific building/floor, or a single flat with live read receipts, and manage repair requests.
- **Profile & Call (`/profile`, `/call`):** Manage Landlord photo, PAN for HRA receipts, Bank/UPI QR, Change 4-Digit PIN, Delete Profile, and one-tap Call to any tenant.

### Tenant App (`/tenant`)
- **4-Digit PIN Authentication:** Quick Register, Login, Forgot PIN recovery, and bfcache-safe Logout.
- **Home Dashboard:** Current month rent status, Quick Actions (`Pay Now`, `Statement`, `HRA Receipt`, `Notices`, `Profile`, `Split Rent`), and Recent Activity.
- **Bills & Meter Upload (`/billing`):** Select month from calendar, enter Room Rent, Previous & Current Electricity Units, Rate (₹/unit), upload meter photo, auto-calculate total, pay directly via UPI app (`upi://pay`), and save to **Paid Bills History (Every Month)** with auto-generated receipts.
- **Pay & Roommate Splitwise (`/payments`):** Scan Landlord's Bank/UPI QR or tap **Open UPI App to Pay**, split total monthly rent equally among roommates (2 by default) with WhatsApp request, and view Payment Ledger & HRA Receipts.
- **Issues & Notices (`/operations`):** View Landlord announcements (with automatic read receipts) and raise maintenance/repair requests.
- **Call Landlord (`/call`):** One-tap direct call to the Landlord.

---

## Screenshots

### Landlord App
| Login (4-Digit PIN) | Home Dashboard |
| :---: | :---: |
| ![Landlord Login](docs/screenshots/landlord-login.png) | ![Landlord Home](docs/screenshots/landlord-home.png) |

### Tenant App
| Quick Actions | Bills & Meter Upload |
| :---: | :---: |
| ![Tenant Quick Actions](docs/screenshots/tenant-actions.png) | ![Tenant Bills](docs/screenshots/tenant-bills.png) |

---

## Tech Stack
- **Framework:** Next.js 16.5.3 (App Router, Turbopack) + TypeScript
- **Styling:** Tailwind CSS + Lucide Icons + Framer Motion
- **Database:** MongoDB Atlas (`MONGODB_URI`)
- **Media Storage:** Cloudinary (`CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET`)
- **Deployment:** Vercel

---

## Local Development

```bash
npm install
npm run dev
```

Open:
- Landlord: `http://localhost:3000/landlord`
- Tenant: `http://localhost:3000/tenant`
