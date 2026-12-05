import {
  CATEGORIES as MOCK_CATEGORIES,
  CATEGORY_TAXONOMY as MOCK_TAXONOMY,
  PRODUCTS as MOCK_PRODUCTS,
} from '../data/mockData';
import { apiRequest } from './apiClient';

const mocksEnabled = process.env.EXPO_PUBLIC_ENABLE_MOCKS === 'true';

function mockOrThrow(fallback, error) {
  if (mocksEnabled) return fallback;
  throw error;
}

export async function fetchLiveCategories() {
  try {
    const data = await apiRequest('/v1/catalog/categories?root=true', { auth: false });
    if (Array.isArray(data)) {
      return data.map((category) => ({
        id: category.slug,
        name: category.name,
        slug: category.slug,
        iconName: category.icon || 'grid-outline',
      }));
    }
    throw new Error('Could not load categories.');
  } catch (error) {
    return mockOrThrow(MOCK_CATEGORIES, error);
  }
}

function groupedTaxonomy(data) {
  const children = new Map(data.subcategories.map(child => [child.slug, child]));
  const sections = [];
  for (const section of MOCK_TAXONOMY[data.slug]?.sections || []) {
    const subcategories = [];
    for (const tile of section.subcategories) {
      const child = children.get(tile.slug);
      if (child) {
        subcategories.push({ ...tile, ...child });
        children.delete(tile.slug);
      }
    }
    if (subcategories.length) sections.push({ ...section, subcategories });
  }
  if (children.size) {
    sections.push({ id: 'other-' + data.slug, title: 'Subcategories', subcategories: [...children.values()] });
  }
  return { ...data, sections };
}

export async function fetchCategoryTaxonomy(categorySlug) {
  try {
    if (!categorySlug || categorySlug === 'all') {
      const data = await apiRequest('/v1/catalog/categories/taxonomy', { auth: false });
      return data.map(groupedTaxonomy);
    }
    const data = await apiRequest(`/v1/catalog/categories/${categorySlug}/taxonomy`, { auth: false });
    return groupedTaxonomy(data);
  } catch (error) {
    if (categorySlug && categorySlug !== 'all') {
      return mockOrThrow(MOCK_TAXONOMY[categorySlug] || null, error);
    }
    return mockOrThrow(Object.values(MOCK_TAXONOMY), error);
  }
}

function formatProduct(product) {
  const variant = product.variants?.find((item) => Number(item.availableQuantity) > 0) || product.variants?.[0];
  const priceMinor = Number(variant?.priceMinor ?? product.basePriceMinor);
  const attributes = variant?.attributes || {};
  return {
    id: product.id,
    defaultVariantId: variant?.id,
    name: product.title,
    category: product.categorySlug || 'general',
    subCategory: product.subCategorySlug || null,
    price: priceMinor / 100,
    formattedPrice: `₦ ${(priceMinor / 100).toLocaleString()}`,
    rating: 4.8,
    reviewsCount: 18,
    merchant: product.merchantName,
    merchantId: product.merchantId,
    badge: product.isFeatured ? 'Featured' : null,
    image: product.media?.[0]?.mediaUrl || 'https://images.unsplash.com/photo-1546868871-7041f2a55e12?auto=format&fit=crop&w=800&q=80',
    description: product.description,
    colors: Array.isArray(attributes.colors) ? attributes.colors : [],
    sizes: Array.isArray(attributes.sizes) ? attributes.sizes : [variant?.title || 'Default'],
    inStock: Number(variant?.availableQuantity || 0) > 0,
  };
}

export async function fetchLiveProducts(filterInput) {
  const options = typeof filterInput === 'string' ? { categorySlug: filterInput } : (filterInput || {});
  const { categorySlug, subCategorySlug, search, pageSize, after } = options;
  const params = new URLSearchParams();
  if (categorySlug && categorySlug !== 'all') params.set('categorySlug', categorySlug);
  for (const [key, value] of Object.entries({ subCategorySlug, search, pageSize, after })) {
    if (value) params.set(key, String(value));
  }
  try {
    const data = await apiRequest('/v1/catalog/products?' + params.toString(), { auth: false });
    if (!pageSize) return data.map(formatProduct);
    return { items: data.items.map(formatProduct), nextCursor: data.nextCursor };
  } catch (error) {
    if (!mocksEnabled || after) throw error;
    const query = search?.trim().toLowerCase();
    const items = MOCK_PRODUCTS.filter(product =>
      (!categorySlug || categorySlug === 'all' || product.category === categorySlug) &&
      (!subCategorySlug || product.subCategory === subCategorySlug) &&
      (!query || product.name.toLowerCase().includes(query))
    );
    return pageSize ? { items, nextCursor: null } : items;
  }
}

export function fetchStorefrontContent() { return apiRequest('/v1/catalog/content', { auth: false }); }

