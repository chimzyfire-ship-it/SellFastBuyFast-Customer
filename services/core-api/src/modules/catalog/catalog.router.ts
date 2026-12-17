import { discoveryRouter } from './discovery.js';
import { storefrontContent } from '../admin/admin.workers.js';
import { errors, sendError } from '../../lib/errors.js';
import { Router, Request, Response } from 'express';
import { db } from '../../db/client.js';
import { categories, products, productVariants, productMedia, merchants, inventoryLevels, orderLines, orders } from '../../db/schema.js';
import { alias } from 'drizzle-orm/pg-core';
import { z } from 'zod';
import { eq, and, or, gt, gte, lte, inArray, isNull, isNotNull, ilike, sql, getTableColumns } from 'drizzle-orm';
import { categorySlugsForFilter, LEGACY_CATEGORY_ALIASES } from './catalog.categoryAliases.js';

export const catalogRouter = Router();
catalogRouter.use(discoveryRouter);

const ratingFields = {
  ratingAverage: sql<number | null>`(select avg(r.stars)::float8 from product_ratings r where r.product_id = ${products.id})`,
  reviewCount: sql<number>`(select count(*)::int from product_ratings r where r.product_id = ${products.id})`,
};

catalogRouter.get('/content', async (_req, res) => {try {res.json({success:true,data:await storefrontContent()});}catch(error){sendError(res,error);}});

// GET /v1/catalog/categories/taxonomy
catalogRouter.get('/categories/taxonomy', async (_req: Request, res: Response) => {
  try {
    const allActive = await db
      .select()
      .from(categories)
      .where(eq(categories.isActive, true))
      .orderBy(categories.sortOrder);

    const roots = allActive.filter((c) => !c.parentId);
    const taxonomy = roots.map((root) => {
      const children = allActive.filter((child) => child.parentId === root.id);
      return {
        id: root.id,
        name: root.name,
        slug: root.slug,
        icon: root.icon,
        bannerTitle: 'SEE ALL PRODUCTS',
        subcategories: children,
      };
    });

    res.json({ success: true, data: taxonomy });
  } catch (err: any) {
    res.status(500).json({ success: false, error: { code: 'CATALOG_ERROR', message: err.message } });
  }
});

// GET /v1/catalog/categories/:slug/taxonomy
catalogRouter.get('/categories/:slug/taxonomy', async (req: Request, res: Response) => {
  try {
    const { slug } = req.params;
    const legacyAlias = LEGACY_CATEGORY_ALIASES[slug];
    if (legacyAlias) {
      const roots = await db
        .select()
        .from(categories)
        .where(and(inArray(categories.slug, legacyAlias.roots), isNull(categories.parentId), eq(categories.isActive, true)))
        .orderBy(categories.sortOrder);
      if (!roots.length) {
        res.status(404).json({ success: false, error: { code: 'NOT_FOUND', message: 'Category not found.' } });
        return;
      }
      const subcategories = await db
        .select({
          ...getTableColumns(categories),
          coverImageUrl: sql<string | null>`(
            select media.media_url
            from products listing
            join merchants store on store.id = listing.merchant_id
            join product_media media on media.product_id = listing.id
            where listing.category_id = categories.id
              and listing.status = 'published' and store.status = 'active'
              and media.media_type = 'image'
            order by listing.is_featured desc, listing.created_at desc,
              listing.id, media.sort_order, media.id
            limit 1
          )`,
        })
        .from(categories)
        .where(and(inArray(categories.parentId, roots.map((root) => root.id)), eq(categories.isActive, true)))
        .orderBy(categories.sortOrder);
      res.json({
        success: true,
        data: {
          id: roots[0].id,
          name: legacyAlias.name,
          slug,
          icon: legacyAlias.icon,
          bannerTitle: 'SEE ALL PRODUCTS',
          subcategories,
        },
      });
      return;
    }
    const [category] = await db
      .select()
      .from(categories)
      .where(and(eq(categories.slug, slug), eq(categories.isActive, true)))
      .limit(1);

    if (!category) {
      res.status(404).json({ success: false, error: { code: 'NOT_FOUND', message: 'Category not found.' } });
      return;
    }

    const subcategories = await db
      .select({
        ...getTableColumns(categories),
        coverImageUrl: sql<string | null>`(
          select media.media_url
          from products listing
          join merchants store on store.id = listing.merchant_id
          join product_media media on media.product_id = listing.id
          where listing.category_id = categories.id
            and listing.status = 'published' and store.status = 'active'
            and media.media_type = 'image'
          order by listing.is_featured desc, listing.created_at desc,
            listing.id, media.sort_order, media.id
          limit 1
        )`,
      })
      .from(categories)
      .where(and(eq(categories.parentId, category.id), eq(categories.isActive, true)))
      .orderBy(categories.sortOrder);

    res.json({
      success: true,
      data: {
        id: category.id,
        name: category.name,
        slug: category.slug,
        icon: category.icon,
        bannerTitle: 'SEE ALL PRODUCTS',
        subcategories,
      },
    });
  } catch (err: any) {
    res.status(500).json({ success: false, error: { code: 'CATALOG_ERROR', message: err.message } });
  }
});

// GET /v1/catalog/categories
catalogRouter.get('/categories', async (req: Request, res: Response) => {
  try {
    const { parentId, tree, root } = req.query;

    const baseConditions = [eq(categories.isActive, true)];
    if (parentId && typeof parentId === 'string') {
      baseConditions.push(eq(categories.parentId, parentId));
    } else if (root === 'true') {
      baseConditions.push(isNull(categories.parentId));
    }

    const list = await db
      .select()
      .from(categories)
      .where(and(...baseConditions))
      .orderBy(categories.sortOrder);

    if (tree === 'true') {
      const allActive = await db
        .select()
        .from(categories)
        .where(eq(categories.isActive, true))
        .orderBy(categories.sortOrder);

      const roots = allActive.filter((c) => !c.parentId);
      const treeData = roots.map((parent) => ({
        ...parent,
        subcategories: allActive.filter((child) => child.parentId === parent.id),
      }));

      res.json({ success: true, data: treeData });
      return;
    }

    res.json({ success: true, data: list });
  } catch (err: any) {
    res.status(500).json({ success: false, error: { code: 'CATALOG_ERROR', message: err.message } });
  }
});

const parentCategory = alias(categories, 'parent_category');
const sectionSlugsQuery = z.string().max(1000)
  .transform(value => value.split(','))
  .pipe(z.array(z.string().regex(/^[a-z0-9-]{1,80}$/)).min(1).max(20))
  .optional();

const pageQuery = z.object({
  ids: z.string().max(1850).transform(s => s.split(',')).pipe(z.array(z.string().uuid()).min(1).max(50)).optional(),
  sectionSlugs: sectionSlugsQuery,
  pageSize: z.string().regex(/^\d+$/).transform(Number).pipe(z.number().int().min(1).max(100)).optional(),
  after: z.string().max(300).optional(),
  merchantId: z.string().uuid().optional(),
  q: z.string().trim().min(1).max(120).optional(),
  sortBy: z.enum(['id', 'recommended', 'newest', 'best-selling', 'top-sellers', 'price-low', 'price-high']).default('id'),
  minPriceMinor: z.string().regex(/^\d+$/).transform(Number).pipe(z.number().int().max(Number.MAX_SAFE_INTEGER)).optional(),
  maxPriceMinor: z.string().regex(/^\d+$/).transform(Number).pipe(z.number().int().max(Number.MAX_SAFE_INTEGER)).optional(),
  brand: z.string().trim().min(1).max(80).optional(),
  color: z.string().trim().min(1).max(60).optional(),
  discounted: z.enum(['true', 'false']).optional(),
  inStock: z.enum(['true', 'false']).optional(),
});

const paidOrderStatuses = ['payment_confirmed', 'processing', 'in_transit', 'delivered', 'completed'] as const;
const availablePriceMinor = sql<number>`coalesce(
  (select min(pv.price_minor) from product_variants pv
    inner join inventory_levels il on il.variant_id = pv.id
    where pv.product_id = ${products.id} and il.available_quantity > 0),
  (select min(pv.price_minor) from product_variants pv where pv.product_id = ${products.id}),
  ${products.basePriceMinor}
)`;
const productUnitsSold = sql<number>`coalesce((
  select sum(ol.quantity)::int
  from order_lines ol
  inner join product_variants pv on pv.id = ol.variant_id
  inner join orders o on o.id = ol.order_id
  where pv.product_id = ${products.id} and o.status in ('payment_confirmed', 'processing', 'in_transit', 'delivered', 'completed')
), 0)`;
const merchantUnitsSold = sql<number>`coalesce((
  select sum(ol.quantity)::int
  from order_lines ol
  inner join orders o on o.id = ol.order_id
  where o.merchant_id = ${products.merchantId} and o.status in ('payment_confirmed', 'processing', 'in_transit', 'delivered', 'completed')
), 0)`;

function decodeCursor(cursor: string | undefined, sortBy: string) {
  if (!cursor) return null;
  // Continue cursors issued by older shopper builds while keeping their ID ordering.
  if (z.string().uuid().safeParse(cursor).success && sortBy === 'id') {
    return { sortBy, id: cursor, key: [] as unknown[] };
  }
  try {
    const value = JSON.parse(Buffer.from(cursor, 'base64url').toString('utf8'));
    const expectedKeyLength = sortBy === 'recommended' || sortBy === 'top-sellers' ? 2
      : sortBy === 'id' ? 0 : 1;
    const validDate = (item: unknown) => typeof item === 'string' && Number.isFinite(Date.parse(item));
    const validKey = Array.isArray(value?.key) && value.key.length === expectedKeyLength
      && (sortBy === 'recommended'
        ? typeof value.key[0] === 'boolean' && validDate(value.key[1])
        : sortBy === 'newest'
          ? validDate(value.key[0])
          : value.key.every((item: unknown) => typeof item === 'number' && Number.isSafeInteger(item) && item >= 0));
    if (value?.sortBy !== sortBy || !z.string().uuid().safeParse(value.id).success || !validKey) {
      throw new Error('invalid cursor');
    }
    return value as { sortBy: string; id: string; key: unknown[] };
  } catch {
    throw errors.validation('This product page could not continue. Refresh the listing and try again.');
  }
}

function afterSortCursor(cursor: { sortBy: string; id: string; key: unknown[] }) {
  const idClause = gt(products.id, cursor.id);
  if (cursor.sortBy === 'id') return idClause;
  const components = cursor.sortBy === 'recommended'
    ? [
      { expression: products.isFeatured, direction: 'desc', value: cursor.key[0] },
      { expression: products.createdAt, direction: 'desc', value: new Date(String(cursor.key[1])) },
    ]
    : cursor.sortBy === 'newest'
      ? [{ expression: products.createdAt, direction: 'desc', value: new Date(String(cursor.key[0])) }]
      : cursor.sortBy === 'price-low'
        ? [{ expression: availablePriceMinor, direction: 'asc', value: Number(cursor.key[0]) }]
        : cursor.sortBy === 'price-high'
          ? [{ expression: availablePriceMinor, direction: 'desc', value: Number(cursor.key[0]) }]
          : cursor.sortBy === 'top-sellers'
            ? [
              { expression: merchantUnitsSold, direction: 'desc', value: Number(cursor.key[0]) },
              { expression: productUnitsSold, direction: 'desc', value: Number(cursor.key[1]) },
            ]
            : [{ expression: productUnitsSold, direction: 'desc', value: Number(cursor.key[0]) }];

  let clause = idClause;
  for (let index = components.length - 1; index >= 0; index -= 1) {
    const component = components[index];
    const expression = component.expression;
    const comparison = component.direction === 'desc' ? sql`${expression} < ${component.value}` : sql`${expression} > ${component.value}`;
    clause = sql`(${comparison} or (${expression} = ${component.value} and (${clause})))`;
  }
  return clause;
}

function cursorKeyFor(product: any, sortBy: string) {
  if (sortBy === 'recommended') return [product.isFeatured, product.createdAt];
  if (sortBy === 'newest') return [product.createdAt];
  if (sortBy === 'price-low' || sortBy === 'price-high') return [Number(product.effectivePriceMinor)];
  if (sortBy === 'top-sellers') return [Number(product.merchantUnitsSold), Number(product.productUnitsSold)];
  if (sortBy === 'best-selling') return [Number(product.productUnitsSold)];
  return [];
}

// GET /v1/catalog/products
catalogRouter.get('/products', async (req: Request, res: Response) => {
  try {
    const { categoryId, categorySlug, subCategorySlug, featured, search } = req.query;
    const {
      ids, pageSize, after, merchantId, q, sortBy, minPriceMinor, maxPriceMinor, sectionSlugs,
      brand, color, discounted, inStock,
    } = pageQuery.parse(req.query);
    if (after && !pageSize) throw errors.validation('A page size is required with a cursor.');
    if (minPriceMinor !== undefined && maxPriceMinor !== undefined && minPriceMinor > maxPriceMinor) {
      throw errors.validation('Minimum price must be less than or equal to maximum price.');
    }

    // Approval controls listing visibility. Store registration is reviewed separately;
    // inactive merchants remain hidden.
    const conditions = [
      eq(products.status, 'published'),
      eq(merchants.status, 'active'),
    ];
    if (ids) conditions.push(inArray(products.id, ids));
    if (categoryId && typeof categoryId === 'string') {
      conditions.push(eq(products.categoryId, categoryId));
    } else if (categorySlug && typeof categorySlug === 'string' && categorySlug !== 'all') {
      const rootSlugs = categorySlugsForFilter(categorySlug);
      conditions.push(or(inArray(categories.slug, rootSlugs), inArray(parentCategory.slug, rootSlugs))!);
    }
    if (typeof subCategorySlug === 'string' && subCategorySlug) {
      conditions.push(isNotNull(categories.parentId), eq(categories.slug, subCategorySlug));
    }
    if (sectionSlugs) conditions.push(isNotNull(categories.parentId), inArray(categories.slug, sectionSlugs));
    if (merchantId) conditions.push(eq(products.merchantId, merchantId));
    if (q) {
      // Match the existing GIN index, including prefixes while shoppers type.
      const tokens = q.match(/[\p{L}\p{N}]+/gu) ?? [];
      const term = tokens.join(' ');
      const prefix = tokens.map(token => token + ':*').join(' & ');
      conditions.push(tokens.length ? or(
        sql`to_tsvector('english', coalesce(${products.title}, '') || ' ' || coalesce(${products.brand}, '') || ' ' || coalesce(${products.description}, ''))
            @@ to_tsquery('english', ${prefix})`,
        inArray(products.merchantId, db.select({ id: merchants.id }).from(merchants).where(ilike(merchants.businessName, '%' + term + '%'))),
        ilike(categories.name, '%' + term + '%'),
        ilike(parentCategory.name, '%' + term + '%'),
      )! : sql`false`);
    }
    if (featured === 'true') {
      conditions.push(eq(products.isFeatured, true));
    }
    if (search && typeof search === 'string' && search.trim()) {
      conditions.push(ilike(products.title, `%${search.trim()}%`));
    }
    if (brand) conditions.push(ilike(products.brand, brand));
    if (color) conditions.push(sql`exists (
      select 1 from product_variants pv
      where pv.product_id = ${products.id} and pv.option_color ilike ${color}
    )`);
    if (minPriceMinor !== undefined) conditions.push(gte(availablePriceMinor, minPriceMinor));
    if (maxPriceMinor !== undefined) conditions.push(lte(availablePriceMinor, maxPriceMinor));
    if (discounted === 'true') conditions.push(sql`${products.comparePriceMinor} > ${availablePriceMinor}`);
    if (discounted === 'false') conditions.push(or(isNull(products.comparePriceMinor), lte(products.comparePriceMinor, products.basePriceMinor))!);
    if (inStock === 'true') conditions.push(sql`${merchants.vacationMode} is not true`, sql`exists (
      select 1 from product_variants pv
      inner join inventory_levels il on il.variant_id = pv.id
      where pv.product_id = ${products.id} and il.available_quantity > 0
    )`);
    if (inStock === 'false') conditions.push(sql`not exists (
      select 1 from product_variants pv
      inner join inventory_levels il on il.variant_id = pv.id
      where pv.product_id = ${products.id} and il.available_quantity > 0
    )`);
    const cursor = decodeCursor(after, sortBy);
    if (cursor) conditions.push(afterSortCursor(cursor));

    const listing = db
      .select({
        id: products.id,
        title: products.title,
        slug: products.slug,
        description: products.description,
        brand: products.brand,
        condition: products.condition,
        basePriceMinor: products.basePriceMinor,
        comparePriceMinor: products.comparePriceMinor,
        weightKg: products.weightKg,
        dimensionsCm: products.dimensionsCm,
        returnPolicy: products.returnPolicy,
        warranty: products.warranty,
        tags: products.tags,
        ...ratingFields,
        highlights: products.highlights,
        specifications: products.specifications,
        currency: products.currency,
        isFeatured: products.isFeatured,
        createdAt: products.createdAt,
        effectivePriceMinor: availablePriceMinor,
        productUnitsSold: ['best-selling', 'top-sellers'].includes(sortBy) ? productUnitsSold : sql<number>`0`,
        merchantUnitsSold: sortBy === 'top-sellers' ? merchantUnitsSold : sql<number>`0`,
        merchantId: products.merchantId,
        merchantName: merchants.businessName,
        merchantSlug: merchants.slug,
        merchantVacationMode: merchants.vacationMode,
        merchantVerified: sql<boolean>`exists (
          select 1 from merchant_verifications mv
          where mv.merchant_id = ${products.merchantId} and mv.status = 'approved'
        )`,
        categoryName: sql<string | null>`coalesce(${parentCategory.name}, ${categories.name})`,
        categorySlug: sql<string | null>`coalesce(${parentCategory.slug}, ${categories.slug})`,
        subCategorySlug: sql<string | null>`case when ${categories.parentId} is not null then ${categories.slug} end`,
      })
      .from(products)
      .innerJoin(merchants, eq(products.merchantId, merchants.id))
      .leftJoin(categories, eq(products.categoryId, categories.id))
      .leftJoin(parentCategory, eq(categories.parentId, parentCategory.id))
      .where(and(...conditions))
      .orderBy(
        ...(sortBy === 'id'
          ? [products.id]
          : sortBy === 'recommended'
            ? [sql`${products.isFeatured} desc`, sql`${products.createdAt} desc`, products.id]
            : sortBy === 'newest'
              ? [sql`${products.createdAt} desc`, products.id]
              : sortBy === 'price-low'
                ? [sql`${availablePriceMinor} asc`, products.id]
                : sortBy === 'price-high'
                  ? [sql`${availablePriceMinor} desc`, products.id]
                  : sortBy === 'top-sellers'
                    ? [sql`${merchantUnitsSold} desc`, sql`${productUnitsSold} desc`, products.id]
                    : [sql`${productUnitsSold} desc`, products.id]),
      );
    // Preserve the array contract for existing consumers. Paged callers get a continuation cursor.
    const rows = await (pageSize ? listing.limit(pageSize + 1) : listing);
    const productList = pageSize ? rows.slice(0, pageSize) : rows;
    const nextCursor = pageSize && rows.length > pageSize
      ? Buffer.from(JSON.stringify({
        sortBy,
        id: productList[pageSize - 1].id,
        key: cursorKeyFor(productList[pageSize - 1], sortBy),
      })).toString('base64url')
      : null;

    if (productList.length === 0) {
      res.json({ success: true, data: pageSize ? { items: [], nextCursor: null } : [] });
      return;
    }

    const productIds = productList.map((product) => product.id);
    const [variants, media] = await Promise.all([
      db
        .select({
          id: productVariants.id,
          productId: productVariants.productId,
          sku: productVariants.sku,
          title: productVariants.title,
          optionSize: productVariants.optionSize,
          optionColor: productVariants.optionColor,
          priceMinor: productVariants.priceMinor,
          attributes: productVariants.attributes,
          availableQuantity: inventoryLevels.availableQuantity,
        })
        .from(productVariants)
        .leftJoin(inventoryLevels, eq(inventoryLevels.variantId, productVariants.id))
        .where(inArray(productVariants.productId, productIds)),
      db.select().from(productMedia).where(inArray(productMedia.productId, productIds)).orderBy(productMedia.sortOrder),
    ]);

    const items = productList.map((product) => {
      const {
        effectivePriceMinor: _effectivePriceMinor,
        productUnitsSold: _productUnitsSold,
        merchantUnitsSold: _merchantUnitsSold,
        ...publicProduct
      } = product;
      return {
      ...publicProduct,
      variants: variants.filter((variant) => variant.productId === product.id),
      media: media.filter((item) => item.productId === product.id),
      };
    });
    res.json({ success: true, data: pageSize ? { items, nextCursor } : items });
  } catch (err) {
    sendError(res, err);
  }
});

// GET /v1/catalog/products/filter-options
catalogRouter.get('/products/filter-options', async (req: Request, res: Response) => {
  try {
    const { categorySlug, subCategorySlug, sectionSlugs, q } = z.object({
      sectionSlugs: sectionSlugsQuery,
      categorySlug: z.string().trim().min(1).max(80).optional(),
      subCategorySlug: z.string().trim().min(1).max(80).optional(),
      q: z.string().trim().min(1).max(120).optional(),
    }).parse(req.query);
    const conditions = [eq(products.status, 'published'), eq(merchants.status, 'active')];
    if (categorySlug && categorySlug !== 'all') {
      const rootSlugs = categorySlugsForFilter(categorySlug);
      conditions.push(or(inArray(categories.slug, rootSlugs), inArray(parentCategory.slug, rootSlugs))!);
    }
    if (subCategorySlug) conditions.push(isNotNull(categories.parentId), eq(categories.slug, subCategorySlug));
    if (sectionSlugs) conditions.push(isNotNull(categories.parentId), inArray(categories.slug, sectionSlugs));
    if (q) {
      const tokens = q.match(/[\p{L}\p{N}]+/gu) ?? [];
      const term = tokens.join(' ');
      const prefix = tokens.map(token => token + ':*').join(' & ');
      conditions.push(tokens.length ? or(
        sql`to_tsvector('english', coalesce(${products.title}, '') || ' ' || coalesce(${products.brand}, '') || ' ' || coalesce(${products.description}, ''))
            @@ to_tsquery('english', ${prefix})`,
        inArray(products.merchantId, db.select({ id: merchants.id }).from(merchants).where(ilike(merchants.businessName, '%' + term + '%'))),
        ilike(categories.name, '%' + term + '%'),
        ilike(parentCategory.name, '%' + term + '%'),
      )! : sql`false`);
    }

    const [brandRows, colorRows, priceRows] = await Promise.all([
      db.selectDistinct({ value: products.brand })
        .from(products)
        .innerJoin(merchants, eq(products.merchantId, merchants.id))
        .leftJoin(categories, eq(products.categoryId, categories.id))
        .leftJoin(parentCategory, eq(categories.parentId, parentCategory.id))
        .where(and(...conditions))
        .orderBy(products.brand)
        .limit(80),
      db.selectDistinct({ value: productVariants.optionColor })
        .from(productVariants)
        .innerJoin(products, eq(productVariants.productId, products.id))
        .innerJoin(merchants, eq(products.merchantId, merchants.id))
        .leftJoin(categories, eq(products.categoryId, categories.id))
        .leftJoin(parentCategory, eq(categories.parentId, parentCategory.id))
        .where(and(...conditions, isNotNull(productVariants.optionColor)))
        .orderBy(productVariants.optionColor)
        .limit(80),
      db.select({
        minPriceMinor: sql<number | null>`min(coalesce(${productVariants.priceMinor}, ${products.basePriceMinor}))`,
        maxPriceMinor: sql<number | null>`max(coalesce(${productVariants.priceMinor}, ${products.basePriceMinor}))`,
        hasDiscount: sql<boolean>`coalesce(bool_or(${products.comparePriceMinor} > ${products.basePriceMinor}), false)`,
        hasSales: sql<boolean>`coalesce(bool_or(${orders.id} is not null), false)`,
      })
        .from(products)
        .innerJoin(merchants, eq(products.merchantId, merchants.id))
        .leftJoin(categories, eq(products.categoryId, categories.id))
        .leftJoin(parentCategory, eq(categories.parentId, parentCategory.id))
        .leftJoin(productVariants, eq(productVariants.productId, products.id))
        .leftJoin(orderLines, eq(orderLines.variantId, productVariants.id))
        .leftJoin(orders, and(eq(orders.id, orderLines.orderId), inArray(orders.status, paidOrderStatuses)))
        .where(and(...conditions)),
    ]);

    res.json({
      success: true,
      data: {
        brands: brandRows.map(row => row.value).filter(Boolean),
        colors: colorRows.map(row => row.value).filter(Boolean),
        minPriceMinor: priceRows[0]?.minPriceMinor ?? null,
        maxPriceMinor: priceRows[0]?.maxPriceMinor ?? null,
        hasDiscount: Boolean(priceRows[0]?.hasDiscount),
        hasSales: Boolean(priceRows[0]?.hasSales),
      },
    });
  } catch (err) {
    sendError(res, err);
  }
});

// GET /v1/catalog/products/:id
catalogRouter.get('/products/:id', async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    if (!z.string().uuid().safeParse(id).success) throw errors.notFound('Product not found.');

    const [product] = await db
      .select({
        id: products.id,
        merchantId: products.merchantId,
        merchantName: merchants.businessName,
        merchantSlug: merchants.slug,
        merchantVacationMode: merchants.vacationMode,
        merchantVerified: sql<boolean>`exists (
          select 1 from merchant_verifications mv
          where mv.merchant_id = ${products.merchantId} and mv.status = 'approved'
        )`,
        categoryId: products.categoryId,
        categorySlug: sql<string | null>`coalesce(${parentCategory.slug}, ${categories.slug})`,
        subCategorySlug: sql<string | null>`case when ${categories.parentId} is not null then ${categories.slug} end`,
        brandId: products.brandId,
        title: products.title,
        slug: products.slug,
        description: products.description,
        brand: products.brand,
        condition: products.condition,
        basePriceMinor: products.basePriceMinor,
        comparePriceMinor: products.comparePriceMinor,
        weightKg: products.weightKg,
        dimensionsCm: products.dimensionsCm,
        returnPolicy: products.returnPolicy,
        warranty: products.warranty,
        tags: products.tags,
        ...ratingFields,
        highlights: products.highlights,
        specifications: products.specifications,
        productUnitsSold,
        currency: products.currency,
        isFeatured: products.isFeatured,
        createdAt: products.createdAt,
        updatedAt: products.updatedAt,
      })
      .from(products)
      .innerJoin(merchants, eq(products.merchantId, merchants.id))
      .leftJoin(categories, eq(products.categoryId, categories.id))
      .leftJoin(parentCategory, eq(categories.parentId, parentCategory.id))
      .where(and(
        eq(products.id, id),
        eq(products.status, 'published'),
        eq(merchants.status, 'active'),
      ))
      .limit(1);

    if (!product) {
      res.status(404).json({ success: false, error: { code: 'NOT_FOUND', message: 'Product not found.' } });
      return;
    }

    const variants = await db
      .select({
        id: productVariants.id,
        productId: productVariants.productId,
        sku: productVariants.sku,
        title: productVariants.title,
        optionSize: productVariants.optionSize,
        optionColor: productVariants.optionColor,
        priceMinor: productVariants.priceMinor,
        attributes: productVariants.attributes,
        availableQuantity: inventoryLevels.availableQuantity,
      })
      .from(productVariants)
      .leftJoin(inventoryLevels, eq(inventoryLevels.variantId, productVariants.id))
      .where(eq(productVariants.productId, id));

    const media = await db
      .select()
      .from(productMedia)
      .where(eq(productMedia.productId, id))
      .orderBy(productMedia.sortOrder);

    const reviews = product.reviewCount ? await db.execute(sql`
      select stars as rating, feedback, updated_at as "updatedAt" from product_ratings
      where product_id = ${id} order by updated_at desc limit 12`) : [];
    res.json({
      success: true,
      data: {
        ...product, reviews,
        variants,
        media,
      }
    });
  } catch (err) {
    sendError(res, err);
  }
});
