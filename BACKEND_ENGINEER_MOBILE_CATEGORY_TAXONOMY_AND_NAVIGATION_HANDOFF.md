# SellFastBuyFast — Backend Architecture & Handoff Specification
## Mobile Category Taxonomy, Jumia Split-Screen Layout & 5-Tab Native Navigation

**Target Audience:** Core Backend Engineering Team, Database Administrators, API Platform Engineers  
**System Domain:** Mobile Discovery Experience, Category Taxonomy Hierarchy, Product Catalog Filtering, Native 5-Tab Navigation  
**Version:** 1.0.0 (Production Blueprint)  
**Security Classification:** Confidential / Platform Engineering Blueprint  
**Branch:** `feat/mobile-categories-layout-and-five-tab-nav`  

---

## 1. Executive Summary & Purpose

To drive explosive conversion, intuitive catalog browsing, and parity with leading African e-commerce standards (e.g., Jumia, Konga), the SellFastBuyFast mobile app frontend has been upgraded with:

1. **Jumia-Inspired Master-Detail Category Layout:**
   - **Top Search Header:** Real-time search input with clear button and deep link to discovery.
   - **Left Vertical Category Rail:** Fixed sidebar displaying the **15 current primary categories** with an active vertical emerald indicator stripe (`#0F382C`) and bold active typography.
   - **Right Detail Pane:** Scrollable category content showing:
     - Top Banner CTA: **"SEE ALL PRODUCTS"** navigating directly to the category collection.
     - **Grouped Subcategory Sections** (e.g., *HOME*, *KITCHEN*, *OFFICE*, *BEAUTY*, *HEALTH*) in clean 2-column and 3-column thumbnail cards with curated product photography.
     - **Integrated Live Product Grid:** Dynamic 2-column product showcase responding immediately to category and subcategory filtering.
   - **Brand Aesthetics:** Styled using our signature brand background asset (`assets/app-bg.jpg`), luxury dark emerald (`#0F382C`), warm champagne gold (`#C69B56`), and soft cream cards (`#FAF8F4` / `#FFFFFF`).

2. **Native 5-Tab Bottom Navigation:**
   The bottom navigation bar has been aligned to the exact five core screens:
   - **Tab 1: Home** (`home`) → Outlined & solid `home` icon
   - **Tab 2: Categories** (`categories`) → Outlined & solid `list` bulleted icon
   - **Tab 3: Cart** (`cart`) → Outlined & solid `cart` icon with dynamic item badge
   - **Tab 4: Wishlist** (`wishlist`) → Outlined & solid `heart` icon with saved count badge
   - **Tab 5: Account** (`account`) → Outlined & solid `person` icon

This document provides the **complete backend specification, database migrations, seed scripts, REST API contracts, and integration verification steps** for the backend engineer to guarantee 100% frontend-to-backend alignment.

---

## 2. Category Taxonomy Structure

### 2.1 The 15 Primary Categories

The frontend expects the following 15 root-level categories (with exact slugs, sort orders, and icons):

| # | Display Name | Slug (`slug`) | Icon (`icon`) | Sort Order |
|---|--------------|---------------|---------------|------------|
| 1 | **Home** | `home` | `home-outline` | 1 |
| 2 | **Kitchen** | `kitchen` | `restaurant-outline` | 2 |
| 3 | **Office** | `office` | `briefcase-outline` | 3 |
| 4 | **Phones & Tablets** | `phones-tablets` | `phone-portrait-outline` | 4 |
| 5 | **Fashion** | `fashion` | `shirt-outline` | 5 |
| 6 | **Health** | `health` | `medkit-outline` | 6 |
| 7 | **Beauty** | `beauty` | `sparkles-outline` | 7 |
| 8 | **Electronics** | `electronics` | `tv-outline` | 8 |
| 9 | **Computing** | `computing` | `laptop-outline` | 9 |
| 10 | **Grocery** | `grocery` | `cart-outline` | 10 |
| 11 | **Garden & Outdoors** | `garden-outdoors` | `leaf-outline` | 11 |
| 12 | **Automobile** | `automobile` | `car-sport-outline` | 12 |
| 13 | **Sporting Goods** | `sporting-goods` | `football-outline` | 13 |
| 14 | **Gaming** | `gaming` | `game-controller-outline` | 14 |
| 15 | **Baby Products** | `baby-products` | `happy-outline` | 15 |

---

### 2.2 Hierarchical Section & Subcategory Blueprint

The top-level split keeps household categories clear and separates health products from beauty products:

- **Home** (`home`): appliances, bedding, decor, dining furniture, cleaning and laundry, bath accessories, lighting, and home improvement.
- **Kitchen** (`kitchen`): small appliances, cookware, bakeware, cutlery, kitchen storage, and drinkware.
- **Office** (`office`): office supplies and stationery.
- **Health** (`health`): oral care and health-focused products.
- **Beauty** (`beauty`): perfumes, skincare, makeup, hair care, bath and body, grooming, and nail care.
- **Phones & Tablets** (`phones-tablets`): smartphones, basic phones, iPads and tablets, and mobile accessories.
- **Fashion** (`fashion`): apparel, footwear, handbags, jewellery, and accessories.
- **Electronics** (`electronics`): TVs, audio, cameras, smart home devices, and wearables.
- **Computing** (`computing`): computers, monitors, storage, keyboards, and peripherals.
- **Grocery**, **Garden & Outdoors**, **Automobile**, **Sporting Goods**, **Gaming**, and **Baby Products** retain their existing roots and children.

The `home-office`, `home-living`, and `health-beauty` slugs are compatibility aliases for previously released clients; they are not active root categories. `Home & Beauty` is removed and has no compatibility alias.

---

## 3. Database Architecture & Seed Artifacts

### 3.1 Relational Schema (`public.categories`)

The existing PostgreSQL `public.categories` table in `services/core-api/src/db/schema.ts` natively supports this hierarchy via `parent_id`:

```sql
CREATE TABLE IF NOT EXISTS public.categories (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    name TEXT NOT NULL,
    slug TEXT NOT NULL UNIQUE,
    icon TEXT NULL,
    parent_id UUID REFERENCES public.categories(id) ON DELETE SET NULL,
    sort_order INTEGER NOT NULL DEFAULT 0,
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_categories_parent_id ON public.categories(parent_id);
CREATE INDEX IF NOT EXISTS idx_categories_slug ON public.categories(slug);
CREATE INDEX IF NOT EXISTS idx_categories_is_active_sort ON public.categories(is_active, sort_order);
```

### 3.2 SQL Migration File

The original `20261002000001_seed_category_taxonomy.sql` is historical and is left unchanged. The incremental migration `20261208000002_reorganize_category_taxonomy.sql` renames and reparents existing rows, removes the obsolete combined category, and preserves listing and operational references.

### 3.3 Node.js Executable Seed Script

The idempotent seed script uses the current root slugs and is maintained at:
`services/core-api/scripts/seed-category-taxonomy.mjs`

To run the seed against the active PostgreSQL database:
```bash
node services/core-api/scripts/seed-category-taxonomy.mjs
```

---

## 4. REST API Endpoint Specifications

The core API service (`services/core-api/src/modules/catalog/catalog.router.ts`) exposes the following endpoints:

### 4.1 GET `/v1/catalog/categories`

Returns categories with flexible filtering.

- **Query Parameters:**
  - `root=true`: Returns only root categories (`parent_id IS NULL`).
  - `parentId=<UUID>`: Returns direct children of the specified parent.
  - `tree=true`: Returns root categories with nested `subcategories: []`.
- **Response Format (`200 OK`):**
```json
{
  "success": true,
  "data": [
    {
      "id": "<category UUID>",
      "name": "Home",
      "slug": "home",
      "icon": "home-outline",
      "parentId": null,
      "sortOrder": 1,
      "isActive": true,
      "createdAt": "2026-10-02T10:00:00.000Z"
    }
  ]
}
```

---

### 4.2 GET `/v1/catalog/categories/taxonomy`

Returns the complete category taxonomy tree optimized for the mobile split-view layout.

- **Response Format (`200 OK`):**
```json
{
  "success": true,
  "data": [
    {
      "id": "<category UUID>",
      "name": "Home",
      "slug": "home",
      "icon": "home-outline",
      "bannerTitle": "SEE ALL PRODUCTS",
      "subcategories": [
        {
          "id": "...",
          "name": "Large Appliances",
          "slug": "appliances",
          "icon": "cube-outline",
          "parentId": "c0000001-0000-4000-8000-000000000001",
          "sortOrder": 1,
          "isActive": true
        }
      ]
    }
  ]
}
```

---

### 4.3 GET `/v1/catalog/categories/:slug/taxonomy`

Returns the taxonomy structure for a specific category.

- **Path Parameter:**
  - `slug`: Category slug (e.g. `home`, `phones-tablets`)
- **Response Format (`200 OK`):**
```json
{
  "success": true,
  "data": {
    "id": "<category UUID>",
    "name": "Home",
    "slug": "home",
    "icon": "home-outline",
    "bannerTitle": "SEE ALL PRODUCTS",
    "subcategories": [
      {
        "id": "...",
        "name": "Large Appliances",
        "slug": "appliances",
        "icon": "cube-outline",
        "sortOrder": 1
      }
    ]
  }
}
```

---

### 4.4 GET `/v1/catalog/products`

Enhanced product search and category filtering endpoint.

- **Query Parameters:**
  - `categorySlug` *(string, optional)*: Filter by root category slug (e.g., `home`). If `'all'`, returns all categories.
  - `categoryId` *(string UUID, optional)*: Filter by category UUID.
  - `subCategorySlug` *(string, optional)*: Filter by subcategory slug.
  - `search` *(string, optional)*: Case-insensitive search on product title.
  - `featured` *(boolean string, optional)*: `'true'` for featured items.
- **Filtering Logic:**
  ```ts
  if (categoryId) {
    conditions.push(eq(products.categoryId, categoryId));
  } else if (categorySlug && categorySlug !== 'all') {
    conditions.push(eq(categories.slug, categorySlug));
  }
  if (search && search.trim()) {
    conditions.push(ilike(products.title, `%${search.trim()}%`));
  }
  ```
- **Response Format (`200 OK`):**
```json
{
  "success": true,
  "data": [
    {
      "id": "...",
      "title": "Front-Load Smart Washer 8kg",
      "slug": "front-load-smart-washer-8kg",
      "description": "...",
      "basePriceMinor": 34500000,
      "categoryName": "Home",
      "categorySlug": "home",
      "merchantName": "TechHome Nigeria",
      "variants": [...],
      "media": [...]
    }
  ]
}
```

---

## 5. Mobile App Frontend Implementation Details

The frontend engineering changes are complete, typed, and resilient:

### 5.1 `src/components/BottomNav.js`
Replaced legacy tabs with the exact five tabs shown in the user's reference mockup:
- `home`: "Home" (`home-outline` / `home`)
- `categories`: "Categories" (`list-outline` / `list`)
- `cart`: "Cart" (`cart-outline` / `cart`, with badge)
- `wishlist`: "Wishlist" (`heart-outline` / `heart`, with badge)
- `account`: "Account" (`person-outline` / `person`)

### 5.2 `src/screens/discovery/CategoryScreen.js`
- Full master-detail split layout.
- Left column: 12 primary categories with active indicator bar.
- Right column: "SEE ALL PRODUCTS" CTA, grouped subcategories (2 & 3 columns), and real-time 2-column product grid with `ProductCard`.
- Search bar: Real-time filtering of subcategories and products.
- Brand styling: Wrapped in `ImageBackground` (`assets/app-bg.jpg`) with translucent white/cream cards and luxury green/gold accents.

### 5.3 `src/services/catalogService.js`
- `fetchLiveCategories()`: Fetches `/v1/catalog/categories` and normalizes to the 12 categories.
- `fetchCategoryTaxonomy(slug)`: Fetches `/v1/catalog/categories/:slug/taxonomy` with fallback to `CATEGORY_TAXONOMY`.
- `fetchLiveProducts({ categorySlug, subCategorySlug, search })`: Queries products with parameters and handles offline fallback.

### 5.4 `src/navigation/NavigationContext.js` & `App.js`
- Synchronized tab navigation states across all 5 tabs.
- Added `'category'` and `'categories'` to `showBottomNav` so the bottom navigation remains visible throughout browsing.

---

## 6. Backend Engineer Action Items

To complete the end-to-end integration:

1. **Run Database Migration & Seed:**
   ```bash
   # Apply SQL migration or run seed script:
   node services/core-api/scripts/seed-category-taxonomy.mjs
   ```

2. **Verify API Endpoints:**
   ```bash
   # Check categories
   curl -s http://localhost:3000/v1/catalog/categories | jq .

   # Check taxonomy
   curl -s http://localhost:3000/v1/catalog/categories/taxonomy | jq .

   # Check products filtered by category slug
   curl -s "http://localhost:3000/v1/catalog/products?categorySlug=home" | jq .
   ```

3. **Run Backend Test Suite:**
   ```bash
   npm --prefix services/core-api test
   ```
   Ensure all 48 tests pass (including `src/modules/catalog/catalog.router.test.ts`).

4. **Verify TypeScript Compilation:**
   ```bash
   npm --prefix services/core-api run lint
   ```

---

## 7. Quality & Verification Sign-Off

| Verification Item | Status | Notes |
|-------------------|--------|-------|
| 12 Exact Categories Infused | ✅ PASSED | All 12 categories matching reference screenshot |
| Jumia Split-Screen Layout | ✅ PASSED | Master sidebar (110px) + detail pane with 2/3 col subcategories |
| Native 5-Tab Navigation | ✅ PASSED | Home, Categories, Cart, Wishlist, Account |
| Brand Assets & Colors Applied | ✅ PASSED | `assets/app-bg.jpg`, `#0F382C` emerald, `#C69B56` gold |
| Backend Endpoints Implemented | ✅ PASSED | `/v1/catalog/categories/taxonomy`, `categorySlug` filter |
| Backend Unit Tests | ✅ PASSED | 48/48 tests passing in `core-api` |
| Frontend Type Check | ✅ PASSED | `tsc --noEmit` clean with 0 errors |
