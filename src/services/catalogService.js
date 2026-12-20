import { availablePage } from './recommendations';
import {
  CATEGORIES as MOCK_CATEGORIES,
  CATEGORY_TAXONOMY as MOCK_TAXONOMY,
  PRODUCTS as MOCK_PRODUCTS,
} from '../data/mockData';
import { apiRequest } from './apiClient';

const mocksEnabled = process.env.EXPO_PUBLIC_ENABLE_MOCKS === 'true';

const productPriceMinor = product => Number(product.priceMinor ?? (Number(product.price || 0) * 100));

function mockOrThrow(fallback, error) {
  if (mocksEnabled) return fallback;
  throw error;
}

function splitLegacyProductContent(description) {
  const source = String(description || '');
  const sectionPattern = /\n{2}(Care instructions|Key Highlights|Product Specifications):\s*\n/g;
  const matches = [...source.matchAll(sectionPattern)];
  if (!matches.length) return { description: source, highlights: [], specifications: {} };

  const sections = new Map();
  matches.forEach((match, index) => {
    const start = match.index + match[0].length;
    const end = matches[index + 1]?.index ?? source.length;
    sections.set(match[1], source.slice(start, end).trim());
  });
  const highlights = (sections.get('Key Highlights') || '')
    .split('\n')
    .map((line) => line.replace(/^\s*[•*-]\s*/, '').trim())
    .filter(Boolean);
  const specifications = {};
  for (const line of (sections.get('Product Specifications') || '').split('\n')) {
    const match = line.match(/^\s*[•*-]\s*([^:]{1,80}):\s*(.+?)\s*$/);
    if (match) specifications[match[1].trim()] = match[2].trim();
  }
  return {
    description: source.slice(0, matches[0].index).trim(),
    highlights,
    specifications: {
      ...specifications,
      ...(sections.has('Care instructions') ? { 'Care instructions': sections.get('Care instructions') } : {}),
    },
  };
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
        subcategories.push(child);
        children.delete(tile.slug);
      }
    }
    if (subcategories.length) sections.push({ ...section, subcategories });
  }
  if (children.size) {
    sections.push({ id: 'other-' + data.slug, title: 'Browse by type', isUngrouped: true, subcategories: [...children.values()] });
  }
  return { ...data, sections };
}

export async function fetchCategoryTaxonomy(categorySlug) {
  try {
    if (!categorySlug || categorySlug === 'all') {
      const data = await apiRequest('/v1/catalog/categories/taxonomy', { auth: false });
      return data.map(groupedTaxonomy);
    }
    const data = await apiRequest(`/v1/catalog/categories/${encodeURIComponent(categorySlug)}/taxonomy`, { auth: false });
    return groupedTaxonomy(data);
  } catch (error) {
    if (categorySlug && categorySlug !== 'all') {
      return mockOrThrow(MOCK_TAXONOMY[categorySlug] || null, error);
    }
    return mockOrThrow(
      MOCK_CATEGORIES.map(category => MOCK_TAXONOMY[category.slug]).filter(Boolean),
      error,
    );
  }
}

function formatProduct(product) {
  const variants = [...(product.variants || [])].sort((a, b) => a.priceMinor - b.priceMinor || a.id.localeCompare(b.id));
  const variant = variants.find(item => Number(item.availableQuantity) > 0) || variants[0];
  const priceMinor = Number(variant?.priceMinor ?? product.basePriceMinor);
  const images = (product.media || []).filter(item => item.mediaType !== 'video').map(item => item.mediaUrl);
  const legacyContent = splitLegacyProductContent(product.description);
  return {
    id: product.id,
    variants, images, priceMinor,
    brand: product.brand || null,
    basePriceMinor: Number(product.basePriceMinor ?? priceMinor),
    comparePriceMinor: product.comparePriceMinor == null ? null : Number(product.comparePriceMinor),
    isFeatured: Boolean(product.isFeatured),
    createdAt: product.createdAt || null,
    productUnitsSold: Number(product.productUnitsSold || 0),
    merchantUnitsSold: Number(product.merchantUnitsSold || 0),
    merchantVacationMode: product.merchantVacationMode,
    defaultVariantId: variant?.id,
    name: product.title,
    category: product.categorySlug || 'general',
    subCategory: product.subCategorySlug || null,
    price: priceMinor / 100,
    formattedPrice: `₦ ${(priceMinor / 100).toLocaleString()}`,
    merchant: product.merchantName,
    merchantId: product.merchantId,
    merchantSlug: product.merchantSlug,
    merchantVerified: Boolean(product.merchantVerified),
    badge: product.isFeatured ? 'Featured' : null,
    image: images[0] || null,
    description: legacyContent.description,
    highlights: product.highlights?.length ? product.highlights : legacyContent.highlights,
    specifications: { ...legacyContent.specifications, ...(product.specifications || {}) },
    condition: product.condition,
    sku: variant?.sku || null,
    weightKg: product.weightKg,
    dimensionsCm: product.dimensionsCm,
    returnPolicy: product.returnPolicy,
    warranty: product.warranty,
    reviews: (product.reviews || []).map((review, i) => ({
      id: String(i), verified: true, rating: review.rating, feedback: review.feedback,
      date: new Date(review.updatedAt).toLocaleDateString('en-GB'),
    })),
    ratingAverage: product.ratingAverage ?? null,
    reviewCount: Number(product.reviewCount || 0),
    colors: variant?.optionColor ? [variant.optionColor] : (product.variants?.length ? [] : (product.colors || [])),
    sizes: [variant?.optionSize || variant?.title || 'Standard'],
    inStock: Number(variant?.availableQuantity || 0) > 0,
    discountPercent: product.comparePriceMinor > priceMinor
      ? Math.round((1 - priceMinor / Number(product.comparePriceMinor)) * 100)
      : 0,
  };
}

export async function fetchLiveProducts(filterInput) {
  const options = typeof filterInput === 'string' ? { categorySlug: filterInput } : (filterInput || {});
  const {
    ids, categorySlug, subCategorySlug, sectionSlugs, search, merchantId, q, pageSize, after,
    sortBy, minPriceMinor, maxPriceMinor, brand, color, discounted, inStock,
  } = options;
  const params = new URLSearchParams();
  if (categorySlug && categorySlug !== 'all') params.set('categorySlug', categorySlug);
  for (const [key, value] of Object.entries({
    ids, subCategorySlug, sectionSlugs, search, merchantId, q, pageSize, after, sortBy,
    minPriceMinor, maxPriceMinor, brand, color,
    discounted: discounted ? 'true' : undefined,
    inStock: inStock === undefined ? undefined : String(inStock),
  })) {
    if (value !== undefined && value !== null && value !== '') params.set(key, String(value));
  }
  try {
    const data = await apiRequest('/v1/catalog/products?' + params.toString(), { auth: false });
    if (!pageSize) return data.map(formatProduct);
    if (merchantId && data.items.some(item => item.merchantId !== merchantId)) throw new Error('Could not load this store.');
    if (inStock === true && sortBy === 'recommended' && !merchantId) {
      return availablePage(data, cursor => {
        params.set('after',cursor);
        return apiRequest('/v1/catalog/products?'+params.toString(),{auth:false});
      },formatProduct);
    }
    return { items: data.items.map(formatProduct), nextCursor: data.nextCursor };
  } catch (error) {
    if (!mocksEnabled || after) throw error;
    if (merchantId) throw error;
    const query = (q || search)?.trim().toLowerCase();
    const section = sectionSlugs?.split(',');
    let items = MOCK_PRODUCTS.filter(product =>
      (!categorySlug || categorySlug === 'all' || product.category === categorySlug) &&
      (!subCategorySlug || product.subCategory === subCategorySlug) &&
      (!section || section.includes(product.subCategory)) &&
      (!query || [product.name, product.merchant, product.category, product.brand].some(value => value?.toLowerCase().includes(query))) &&
      (!brand || product.brand?.toLowerCase() === brand.toLowerCase()) &&
      (!color || product.colors?.some(value => value.toLowerCase() === color.toLowerCase())) &&
      (minPriceMinor === undefined || productPriceMinor(product) >= minPriceMinor) &&
      (maxPriceMinor === undefined || productPriceMinor(product) <= maxPriceMinor) &&
      (!discounted || Number(product.comparePriceMinor || 0) > productPriceMinor(product)) &&
      (inStock === undefined || Boolean(product.inStock) === inStock)
    );
    if (sortBy === 'price-low') items = [...items].sort((a, b) => productPriceMinor(a) - productPriceMinor(b));
    if (sortBy === 'price-high') items = [...items].sort((a, b) => productPriceMinor(b) - productPriceMinor(a));
    if (sortBy === 'newest') items = [...items].sort((a, b) => new Date(b.createdAt || 0).getTime() - new Date(a.createdAt || 0).getTime());
    if (sortBy === 'best-selling') items = [...items].sort((a, b) => Number(b.productUnitsSold || 0) - Number(a.productUnitsSold || 0));
    if (sortBy === 'top-sellers') items = [...items].sort((a, b) => Number(b.merchantUnitsSold || 0) - Number(a.merchantUnitsSold || 0));
    return pageSize ? { items, nextCursor: null } : items;
  }
}

export async function fetchCatalogFilterOptions(filterInput = {}) {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(filterInput)) {
    if (value) params.set(key, String(value));
  }
  try {
    return await apiRequest('/v1/catalog/products/filter-options?' + params.toString(), { auth: false });
  } catch (error) {
    if (!mocksEnabled) throw error;
    const products = await fetchLiveProducts(filterInput);
    const prices = products.map(productPriceMinor).filter(Number.isFinite).filter(Boolean);
    return {
      brands: [...new Set(products.map(product => product.brand).filter(Boolean))],
      colors: [...new Set(products.flatMap(product => product.colors || []))],
      minPriceMinor: prices.length ? Math.min(...prices) : null,
      maxPriceMinor: prices.length ? Math.max(...prices) : null,
      hasDiscount: products.some(product => product.discountPercent > 0),
      hasSales: products.some(product => Number(product.productUnitsSold || product.merchantUnitsSold || 0) > 0),
    };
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

export async function fetchByIds(ids) {
  const unique = [...new Set(ids.filter(Boolean))];
  const products = [];
  for (let i = 0; i < unique.length; i += 50) {
    const batch = unique.slice(i, i + 50);
    const page = await fetchLiveProducts({ ids: batch.join(','), pageSize: 50 });
    products.push(...page.items.filter(p => batch.includes(p.id)));
  }
  const byId = new Map(products.map(p => [p.id, p]));
  return unique.map(id => byId.get(id)).filter(Boolean);
}

export async function fetchCollections() {
  const groups = await apiRequest('/v1/catalog/collections', { auth: false });
  const items = await fetchByIds(Object.values(groups).flat());
  const byId = new Map(items.filter(p => p.inStock && !p.merchantVacationMode).map(p => [p.id, p]));
  return Object.fromEntries(Object.entries(groups).map(([name, ids]) =>
    [name, ids.map(id => byId.get(id)).filter(Boolean)]));
}

export function fetchSuggestions(term) {
  return apiRequest('/v1/catalog/suggestions?q=' + encodeURIComponent(term), { auth: false, timeoutMs: 4500 });
}
