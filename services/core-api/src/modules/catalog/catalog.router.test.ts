import assert from 'node:assert/strict';
import test from 'node:test';
import { categorySlugsForFilter } from './catalog.categoryAliases.js';

test('catalog taxonomy grouping correctly organizes root categories and nested subcategories', () => {
  const allActiveCategories = [
    { id: '1', name: 'Home', slug: 'home', icon: 'home-outline', parentId: null, sortOrder: 1, isActive: true },
    { id: '3', name: 'Kitchen', slug: 'kitchen', icon: 'restaurant-outline', parentId: null, sortOrder: 2, isActive: true },
    { id: '4', name: 'Office', slug: 'office', icon: 'briefcase-outline', parentId: null, sortOrder: 3, isActive: true },
    { id: '2', name: 'Phones & Tablets', slug: 'phones-tablets', icon: 'phone-portrait-outline', parentId: null, sortOrder: 2, isActive: true },
    { id: '5', name: 'Health', slug: 'health', icon: 'medkit-outline', parentId: null, sortOrder: 4, isActive: true },
    { id: '6', name: 'Beauty', slug: 'beauty', icon: 'sparkles-outline', parentId: null, sortOrder: 5, isActive: true },
    { id: 'sub-1', name: 'Appliances', slug: 'appliances', icon: 'cube-outline', parentId: '1', sortOrder: 1, isActive: true },
    { id: 'sub-2', name: 'Cookware', slug: 'cookware', icon: 'restaurant-outline', parentId: '3', sortOrder: 1, isActive: true },
    { id: 'sub-4', name: 'Office Supplies', slug: 'office-supplies-stationery', icon: 'briefcase-outline', parentId: '4', sortOrder: 1, isActive: true },
    { id: 'sub-3', name: 'Smartphones', slug: 'smartphones', icon: 'phone-portrait-outline', parentId: '2', sortOrder: 1, isActive: true },
  ];

  const roots = allActiveCategories.filter((c) => !c.parentId);
  assert.equal(roots.length, 6);

  const taxonomy = roots.map((root) => {
    const children = allActiveCategories.filter((child) => child.parentId === root.id);
    return {
      id: root.id,
      name: root.name,
      slug: root.slug,
      icon: root.icon,
      bannerTitle: 'SEE ALL PRODUCTS',
      subcategories: children,
    };
  });

  assert.equal(taxonomy[0].slug, 'home');
  assert.equal(taxonomy[0].bannerTitle, 'SEE ALL PRODUCTS');
  assert.equal(taxonomy[0].subcategories.length, 1);
  assert.equal(taxonomy[0].subcategories[0].slug, 'appliances');
  assert.equal(taxonomy[1].subcategories[0].slug, 'cookware');
  assert.equal(taxonomy[2].subcategories[0].slug, 'office-supplies-stationery');
  assert.equal(taxonomy[3].subcategories[0].slug, 'smartphones');
  assert.ok(!roots.some((root) => ['home-office', 'health-beauty', 'home-beauty'].includes(root.slug)));
});

test('categorySlug and search filters correctly match products', () => {
  const sampleProducts = [
    { id: 'p1', title: 'Smart Watch Series 9', categorySlug: 'electronics' },
    { id: 'p2', title: 'Classic Leather Sneakers', categorySlug: 'fashion' },
    { id: 'p3', title: 'Front-Load Washer 8kg', categorySlug: 'home' },
  ];

  const filterProducts = (categorySlug?: string, search?: string) => {
    return sampleProducts.filter((p) => {
      if (categorySlug && categorySlug !== 'all' && p.categorySlug !== categorySlug) return false;
      if (search && !p.title.toLowerCase().includes(search.toLowerCase())) return false;
      return true;
    });
  };

  assert.equal(filterProducts('home').length, 1);
  assert.equal(filterProducts('home')[0].id, 'p3');
  assert.equal(filterProducts('all').length, 3);
  assert.equal(filterProducts(undefined, 'watch').length, 1);
  assert.equal(filterProducts(undefined, 'watch')[0].id, 'p1');
});

test('legacy combined root filters map to the replacement roots', () => {
  assert.deepEqual(categorySlugsForFilter('home-office'), ['home', 'kitchen', 'office']);
  assert.deepEqual(categorySlugsForFilter('home-living'), ['home']);
  assert.deepEqual(categorySlugsForFilter('health-beauty'), ['health', 'beauty']);
  assert.deepEqual(categorySlugsForFilter('home-beauty'), ['home-beauty']);
});
