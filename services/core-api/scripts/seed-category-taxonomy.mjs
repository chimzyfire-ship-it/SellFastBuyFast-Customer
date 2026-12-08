#!/usr/bin/env node
/** Seed the canonical shopper roots and the uploadable leaf categories. */
import 'dotenv/config';
import postgres from 'postgres';

const databaseUrl = process.env.DATABASE_URL;
if (!databaseUrl) {
  console.error('Missing DATABASE_URL in environment');
  process.exit(1);
}

const sql = postgres(databaseUrl, { max: 1 });

const ROOT_CATEGORIES = [
  ['Home', 'home', 'home-outline', 1],
  ['Kitchen', 'kitchen', 'restaurant-outline', 2],
  ['Office', 'office', 'briefcase-outline', 3],
  ['Phones & Tablets', 'phones-tablets', 'phone-portrait-outline', 4],
  ['Fashion', 'fashion', 'shirt-outline', 5],
  ['Health', 'health', 'medkit-outline', 6],
  ['Beauty', 'beauty', 'sparkles-outline', 7],
  ['Electronics', 'electronics', 'tv-outline', 8],
  ['Computing', 'computing', 'laptop-outline', 9],
  ['Grocery', 'grocery', 'cart-outline', 10],
  ['Garden & Outdoors', 'garden-outdoors', 'leaf-outline', 11],
  ['Automobile', 'automobile', 'car-sport-outline', 12],
  ['Sporting Goods', 'sporting-goods', 'football-outline', 13],
  ['Gaming', 'gaming', 'game-controller-outline', 14],
  ['Baby Products', 'baby-products', 'happy-outline', 15],
];

const SUBCATEGORIES = [
  // Home
  ['Large Appliances', 'appliances', 'cube-outline', 'home', 1],
  ['Bedding & Linens', 'bedding', 'bed-outline', 'home', 2],
  ['Home Decor', 'home-decor', 'flower-outline', 'home', 3],
  ['Dining & Furniture', 'dining-furniture', 'file-tray-stacked-outline', 'home', 4],
  ['Cleaning & Laundry Supplies', 'cleaning-laundry-supplies', 'home-outline', 'home', 5],
  ['Bath Accessories', 'bath-accessories', 'home-outline', 'home', 6],
  ['Lighting', 'lighting', 'bulb-outline', 'home', 7],
  ['Tools & Home Improvement', 'tools-home-improvement', 'hammer-outline', 'home', 8],

  // Kitchen
  ['Small Appliances', 'small-appliances', 'cafe-outline', 'kitchen', 1],
  ['Cookware', 'cookware', 'restaurant-outline', 'kitchen', 2],
  ['Bakeware', 'bakeware', 'pizza-outline', 'kitchen', 3],
  ['Cutlery & Accessories', 'cutlery', 'cutlery-outline', 'kitchen', 4],
  ['Kitchen Storage & Organization', 'kitchen-storage-organization', 'business-outline', 'kitchen', 5],
  ['Drinkware', 'drinkware', 'cafe-outline', 'kitchen', 6],

  // Office
  ['Office Supplies & Stationery', 'office-supplies-stationery', 'briefcase-outline', 'office', 1],

  // Phones & Tablets
  ['Smartphones', 'smartphones', 'phone-portrait-outline', 'phones-tablets', 1],
  ['Basic Phones', 'basic-phones', 'call-outline', 'phones-tablets', 2],
  ['iPads & Tablets', 'ipads', 'tablet-portrait-outline', 'phones-tablets', 3],
  ['Cases & Covers', 'cases-covers', 'shield-outline', 'phones-tablets', 4],
  ['Chargers & Cables', 'chargers-cables', 'battery-charging-outline', 'phones-tablets', 5],

  // Fashion
  ['Dresses', 'dresses', 'woman-outline', 'fashion', 1],
  ['Handbags & Clutches', 'handbags', 'bag-handle-outline', 'fashion', 2],
  ['Men Sneakers & Shoes', 'men-sneakers', 'footsteps-outline', 'fashion', 3],
  ['Shirts & Polos', 'shirts-polos', 'shirt-outline', 'fashion', 4],
  ['Watches & Accessories', 'men-watches', 'watch-outline', 'fashion', 5],

  // Health and Beauty
  ['Oral Care', 'oral-care', 'medkit-outline', 'health', 1],
  ['Luxury Perfumes', 'luxury-perfumes', 'sparkles-outline', 'beauty', 1],
  ['Skincare Serums', 'serums-oils', 'water-outline', 'beauty', 2],
  ['Sunscreen & Lotions', 'sunscreen', 'sunny-outline', 'beauty', 3],
  ['Face Cleansers & Moisturisers', 'face-cleansers-moisturisers', 'sparkles-outline', 'beauty', 4],
  ['Makeup & Tools', 'makeup-tools', 'sparkles-outline', 'beauty', 5],
  ['Hair Care & Styling', 'hair-care-styling', 'sparkles-outline', 'beauty', 6],
  ['Bath & Body Care', 'bath-body-care', 'sparkles-outline', 'beauty', 7],
  ['Men’s Grooming', 'mens-grooming', 'sparkles-outline', 'beauty', 8],
  ['Nail Care', 'nail-care', 'sparkles-outline', 'beauty', 9],

  // Electronics and Computing
  ['Smart TVs', 'smart-tvs', 'tv-outline', 'electronics', 1],
  ['Headphones & Earbuds', 'headphones', 'headset-outline', 'electronics', 2],
  ['Bluetooth Speakers', 'bluetooth-speakers', 'volume-high-outline', 'electronics', 3],
  ['Wearables', 'wearables', 'watch-outline', 'electronics', 4],
  ['MacBooks & Laptops', 'macbooks', 'laptop-outline', 'computing', 1],
  ['External Storage', 'external-drives', 'save-outline', 'computing', 2],
  ['Keyboards & Mice', 'keyboards-mice', 'hardware-chip-outline', 'computing', 3],

  // Grocery and Gaming
  ['Rice & Pantry Staples', 'rice-grains', 'cart-outline', 'grocery', 1],
  ['Cooking Oils', 'cooking-oils', 'water-outline', 'grocery', 2],
  ['Coffee & Tea', 'coffee-tea', 'cafe-outline', 'grocery', 3],
  ['PlayStation 5', 'playstation-5', 'game-controller-outline', 'gaming', 1],
  ['Xbox Series', 'xbox-series', 'game-controller-outline', 'gaming', 2],
  ['Controllers', 'controllers', 'game-controller-outline', 'gaming', 3],
];

async function seed() {
  try {
    console.log('Seeding canonical category taxonomy...');
    for (const [name, slug, icon, sortOrder] of ROOT_CATEGORIES) {
      await sql`
        INSERT INTO public.categories (name, slug, icon, parent_id, sort_order, is_active)
        VALUES (${name}, ${slug}, ${icon}, NULL, ${sortOrder}, TRUE)
        ON CONFLICT (slug) DO UPDATE SET
          name = EXCLUDED.name,
          icon = EXCLUDED.icon,
          parent_id = NULL,
          sort_order = EXCLUDED.sort_order,
          is_active = TRUE
      `;
    }

    for (const [name, slug, icon, parentSlug, sortOrder] of SUBCATEGORIES) {
      await sql`
        INSERT INTO public.categories (name, slug, icon, parent_id, sort_order, is_active)
        SELECT ${name}, ${slug}, ${icon}, parent.id, ${sortOrder}, TRUE
        FROM public.categories parent
        WHERE parent.slug = ${parentSlug} AND parent.parent_id IS NULL
        ON CONFLICT (slug) DO UPDATE SET
          name = EXCLUDED.name,
          icon = EXCLUDED.icon,
          parent_id = EXCLUDED.parent_id,
          sort_order = EXCLUDED.sort_order,
          is_active = TRUE
      `;
    }

    console.log(`Seeded ${ROOT_CATEGORIES.length} roots and ${SUBCATEGORIES.length} subcategories.`);
  } finally {
    await sql.end();
  }
}

seed().catch((err) => {
  console.error('Seed failed:', err);
  process.exitCode = 1;
});
