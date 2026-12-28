# Restaurant OMS - Project Analysis & New Feature Suggestions

**Project Name:** Restaurant Ordering Management System (OMS)
**Language:** Roman English (Urdu/Hindi in English script)
**Date:** 17 December 2026

---

## 1. PROJECT KYA HAI (Project Overview)

Ye ek **Restaurant Ordering Management System** hai. Is mein do alag portals hain:

| Portal | Kaam | Technology |
|--------|------|------------|
| **restaurant-admin** | Restaurant malik/manager ke liye admin panel | React + Express + MySQL |
| **restaurant-website** | Customers ke liye online ordering website | React (SSR/Vercel) + MySQL API |

Donon portals sirf environment URLs aur keys ke zariye ek dusre se jute hue hain.

---

## 2. PEHLE SE MOWJUD FEATURES (Existing Features)

### A. Admin Side (restaurant-admin)

1. **Dashboard** – Total sales, orders, pending orders ka overview
2. **POS** – Point of Sale (walk-in customers ke liye)
3. **Orders** – Orders management, status update, token number
4. **Rides** – Delivery/rider management
5. **Customers** – Grahkon ki list aur details
6. **Expenses** – Kharchon ka management, analytics, categories
7. **Products** – Masnooat, categories, addons, "Make it Meal", brands/collections, order reviews
8. **Abandoned Carts** – Chhode gaye carts ki recovery
9. **Reports** – All reports, branch overview, combined report, P&L statement, shift closing
10. **Marketing & Promotions** – Deals, sections, coupons, discounts, offers, card offers, integrations
11. **Settings** – Payment gateways, delivery charges, tax codes, order tracking, website theme, review invites, abandoned cart email, order update email, users & roles, branches
12. **RBAC** – Role based access control (kon kaunsa page dekh sakta hai)
13. **Multi-branch** – Kai shakhaon ka support
14. **Email Configuration** – Dynamic SMTP/Gmail/Karoo email setup, encryption, rate limiting, activity logs
15. **Thermal Printing** – Receipt printing
16. **Meta Pixel** – Facebook event tracking
17. **Discount Channel** – POS vs website alag alag discounts
18. **Cloudinary** – Image upload
### B. Customer Side (restaurant-website)

1. **Landing Page** – Hero banner, categories, menu search, hot deals, offers, featured products, reviews
2. **Menu Browsing** – Categories wise, variations, addons, meals
3. **Cart System** – Cart mein add karna, remove karna, quantity badalna
4. **Checkout** – 3 step (customer details → payment method → order review & confirm)
5. **Delivery / Pickup** – Ghar delivery ya branch se lena
6. **Branch Selection** – Shakha ka intekhab
7. **Coupon Validation** – Coupon code apply karna
8. **Shipping Methods** – Delivery tareeqay aur charges
9. **Payment Gateways** – Mukhtalif payment options
10. **Order Tracking** – Order ka real-time status
11. **Order Review** – Delivery ke baad review submit karna
12. **Theme Customization** – Website ke rang, sections ka nazm
13. **Abandoned Cart Recovery** – Email se yaad dahani
14. **Responsive Design** – Mobile par bhi chalta hai

### C. Database

MySQL mein 44+ migration tables hain (orders, customers, products, categories, addons, deals, discounts, branches, delivery areas, email configs, reviews, expenses, reports, waghera).

---

## 3. TAJVEEZ KARDA NAYE FEATURES (New Feature Suggestions)

### GRUPE A: Admin/Software Use Karne Ka Experience Behtar

| # | Feature | Faida |
|---|---------|-------|
| 1 | **WhatsApp/SMS Order Notifications** | Order ki situation ko grahak ko WhatsApp/SMS se batana (confirmation, out for delivery, delivered) |
| 2 | **Kitchen Display System (KDS)** | Kitchen mein screen par orders dikhana, printer par inhisar na karna |
| 3 | **Real-time Order Tracking (WebSocket/Socket.io)** | Admin aur grahak dono ko live order updates |
| 4 | **Low Stock Alerts** | Jab koi item khatam hone lage to admin ko notification |
| 5 | **Inventory Management** | Stock ki mukammal tracking, auto-reorder alerts |
| 6 | **Employee Time Tracking & Shifts** | Workers ki ana jana, shift management |
| 7 | **AI Sales Forecasting** | Agli sales ka andaza lagaana (ML based) |
| 8 | **Drag & Drop Menu Builder** | Menu banana aasaan hona |
| 9 | **Split Bill / Partial Payment** | Ek order ki adayegi kai logon ya kai tareekhon par |
| 10 | **QR Code Table Ordering** | Dine-in grahak QR scan kar ke mez se order den |
| 11 | **CSV/Excel Bulk Import-Export** | Masnooat aur grahkon ka bade peymanay par import export |
| 12 | **Multi-language (Urdu/English)** | Admin aur website dono zubano mein |
| 13 | **Scheduled Orders (Future Orders)** | Grahak aagli tareekh/waqt ke liye order book kar sake |
| 14 | **Loyalty Program (Admin)** | Grahkon ke points, ranks management |

### GRUPE B: Customer/Grahak Ke Liye (Shopping Experience Behtar)

| # | Feature | Faida |
|---|---------|-------|
| 1 | **Order History & Reorder** | Purane orders dekhna aur ek click se dobara order karna |
| 2 | **Wishlist / Favorites** | Pasandida ashya mehfooz karna |
| 3 | **Saved Addresses** | Pata mehfooz karna taake baar baar type na karna pare |
| 4 | **Delivery Time Slot Selection** | Grahak apna pasandeeda delivery waqt muntakhib kare |
| 5 | **Order Cancellation / Reschedule** | Order mansookh karna ya waqt badalna |
| 6 | **Tipping Option** | Delivery boy/ristoran ko dene ka option |
| 7 | **Guest Checkout** | Registration ke baghair order dene ka option |
| 8 | **Saved Payment Methods** | Credit card/debit card ki tafseelat mehfooz karna |
| 9 | **Allergen / Dietary Filters** | Veg, non-veg, nuts-free, gluten-free waghera |
| 10 | **Nutritional Information** | Calories, protein waghera ki maloomat |
| 11 | **Group Ordering** | Kai log ikatha kar ke ek order karein (offices ke liye) |
| 12 | **Referral Program** | Doston ko invite karne par discount |
| 13 | **Subscription / Meal Plans** | Hafta war ya mahana khane ka plan |
| 14 | **In-app Chat with Restaurant** | Ristoran se seedhi baat cheet (order ki tarmiim, sawalat) |
| 15 | **Order on Map Tracking** | Delivery boy ki live location map par |

---

## 4. IMPLEMENTATION PLAN (Kaise Shuru Karein)

Agar aap marhala war kaam karna chahte hain:

**Marhala 1 (Fauri):** Order History & Reorder + Saved Addresses
- Grahkon ke shopping experience par sab se zyada asar parega
- Code bhi aasaan hai

**Marhala 2:** WhatsApp/SMS Notifications
- Order ki situation ka pata chalne se grahak mutmain rehta hai

**Marhala 3:** Low Stock Alerts + Inventory Management
- Admin ke liye software ko zyada useful banaye ga

**Marhala 4:** QR Table Ordering
- Agar ristoran mein dine-in hai to ye bada differentiating factor hoga

**Marhala 5:** Loyalty Program + Referral
- Grahak ko wapas lane ke liye behtareen tool hai

---

## 5. TECHNICAL DETAILS (Implementation Guide)

### 5.1 Order History & Reorder (Customer Side)

**Database Tables Nayi:**
```sql
CREATE TABLE customer_orders_history (
    id VARCHAR(50) PRIMARY KEY,
    customer_id VARCHAR(50),
    order_id VARCHAR(50),
    order_date DATETIME,
    total_amount DECIMAL(10,2),
    status VARCHAR(20),
    items JSON,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);
```

**Frontend Component:** `customer-order-history.jsx`
- Routes: `/order-history`, `/reorder/:orderId`
- API: GET `/api/customer/orders`, POST `/api/customer/reorder`

### 5.2 WhatsApp/SMS Notifications (Admin Side)

**Provider Options:** Twilio, Msg91, ClickSend, Local SMS gateway

**Database Table:**
```sql
CREATE TABLE notification_templates (
    id VARCHAR(50) PRIMARY KEY,
    template_name VARCHAR(100),
    message_text TEXT,
    event_type VARCHAR(50), -- order_confirmed, out_for_delivery, delivered
    is_active BOOLEAN DEFAULT 1
);
```

**Backend Service:** `notification.service.js`
- Send WhatsApp message on order status change
- Send SMS on order confirmation

### 5.3 Saved Addresses (Customer Side)

**Database Table:**
```sql
CREATE TABLE customer_addresses (
    id VARCHAR(50) PRIMARY KEY,
    customer_id VARCHAR(50),
    label VARCHAR(50), -- Home, Office, etc.
    address_line TEXT,
    city VARCHAR(50),
    area VARCHAR(50),
    landmark VARCHAR(100),
    is_default BOOLEAN DEFAULT 0,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);
```

### 5.4 Delivery Time Slot Selection

**Database Table:**
```sql
CREATE TABLE delivery_time_slots (
    id VARCHAR(50) PRIMARY KEY,
    branch_id VARCHAR(50),
    start_time TIME,
    end_time TIME,
    max_orders INT,
    is_active BOOLEAN DEFAULT 1,
    delivery_fee DECIMAL(10,2)
);
```

**Checkout mein naya step:** Delivery time slot select karne ka option add karein.

---

## 6. FILE STRUCTURE (Nayi Files Jaanchne Ke Liye)

Agar aap nayi features implement karna chahte hain to in files par dhyan dein:

**Backend:**
- `restaurant-admin/backend/src/controllers/` - Nayi controllers yahan banayein
- `restaurant-admin/backend/src/services/` - Business logic yahan
- `restaurant-admin/backend/src/models/` - Database models yahan
- `restaurant-admin/backend/src/routes/` - API routes yahan register karein

**Frontend (Customer):**
- `restaurant-website/frontend/src/components/landing/` - Nayi customer components yahan
- `restaurant-website/frontend/src/routes/` - Nayi routes yahan
- `restaurant-website/frontend/src/store/` - Cart/store state management

**Frontend (Admin):**
- `restaurant-admin/frontend/src/components/` - Admin components
- `restaurant-admin/frontend/src/components/layout/AppSidebar.jsx` - Sidebar mein nayi menu items add karein

---

## 7. CONTACT aur AGLE QADAM

Agar aap chahte hain ke main kisi ek feature ka **detailed code implementation** shuru karun, to batayein. Misal ke tor par:

- Customer ke liye: **Order History & Reorder**
- Admin ke liye: **WhatsApp Notifications**
- Admin ke liye: **Low Stock Alerts**

Main us feature ki mukammal code, database migration, aur frontend component ready kar sakta hoon.

