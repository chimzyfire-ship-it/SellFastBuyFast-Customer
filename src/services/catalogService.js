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
  const variants = [...(product.variants || [])].sort((a, b) => a.priceMinor - b.priceMinor || a.id.localeCompare(b.id));
  const variant = variants.find(item => Number(item.availableQuantity) > 0) || variants[0];
  const priceMinor = Number(variant?.priceMinor ?? product.basePriceMinor);
  const images = (product.media || []).filter(item => item.mediaType !== 'video').map(item => item.mediaUrl);
  return {
    id: product.id,
    variants, images, priceMinor,
    merchantVacationMode: product.merchantVacationMode,
    defaultVariantId: variant?.id,
    name: product.title,
    category: product.categorySlug || 'general',
    subCategory: product.subCategorySlug || null,
    price: priceMinor / 100,
    formattedPrice: `₦ ${(priceMinor / 100).toLocaleString()}`,
    merchant: product.merchantName,
    merchantId: product.merchantId,
    badge: product.isFeatured ? 'Featured' : null,
    image: images[0] || null,
    description: product.description,
    colors: variant?.optionColor ? [variant.optionColor] : [],
    sizes: [variant?.optionSize || variant?.title || 'Standard'],
    inStock: Number(variant?.availableQuantity || 0) > 0,
  };
}

export async function fetchLiveProducts(filterInput) {
  const options = typeof filterInput === 'string' ? { categorySlug: filterInput } : (filterInput || {});
  const { categorySlug, subCategorySlug, search, merchantId, q, pageSize, after } = options;
  const params = new URLSearchParams();
  if (categorySlug && categorySlug !== 'all') params.set('categorySlug', categorySlug);
  for (const [key, value] of Object.entries({ subCategorySlug, search, merchantId, q, pageSize, after })) {
    if (value) params.set(key, String(value));
  }
  try {
    const data = await apiRequest('/v1/catalog/products?' + params.toString(), { auth: false });
    if (!pageSize) return data.map(formatProduct);
    if (merchantId && data.items.some(item => item.merchantId !== merchantId)) throw new Error('Could not load this store.');
    return { items: data.items.map(formatProduct), nextCursor: data.nextCursor };
  } catch (error) {
    if (!mocksEnabled || after) throw error;
    if (merchantId) throw error;
    const query = (q || search)?.trim().toLowerCase();
    const items = MOCK_PRODUCTS.filter(product =>
      (!categorySlug || categorySlug === 'all' || product.category === categorySlug) &&
      (!subCategorySlug || product.subCategory === subCategorySlug) &&
      (!query || [product.name, product.merchant, product.category].some(value => value?.toLowerCase().includes(query)))
    );
    return pageSize ? { items, nextCursor: null } : items;
  }
}

export function fetchStorefrontContent() { return apiRequest('/v1/catalog/content', { auth: false }); }

export async function fetchProduct(id) {
  if (!id) return null;
  if (mocksEnabled && /^p[0-9]+$/.test(id)) return MOCK_PRODUCTS.find(p => p.id === id) || null;
  try {
    return formatProduct(await apiRequest('/v1/catalog/products/' + encodeURIComponent(id), { auth: false }));
  } catch (error) {
    if (error.status === 404) return null;
    throw error;
  }
}
