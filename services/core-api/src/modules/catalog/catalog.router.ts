import { storefrontContent } from '../admin/admin.workers.js';
import { errors, sendError } from '../../lib/errors.js';
import { Router, Request, Response } from 'express';
import { db } from '../../db/client.js';
import { categories, products, productVariants, productMedia, merchants, inventoryLevels } from '../../db/schema.js';
import { alias } from 'drizzle-orm/pg-core';
import { z } from 'zod';
import { eq, and, or, gt, inArray, isNull, isNotNull, ilike, sql } from 'drizzle-orm';

export const catalogRouter = Router();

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
      .select()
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
const pageQuery = z.object({
  pageSize: z.string().regex(/^\d+$/).transform(Number).pipe(z.number().int().min(1).max(100)).optional(),
  after: z.string().uuid().optional(),
  merchantId: z.string().uuid().optional(),
  q: z.string().trim().min(1).max(120).optional(),
});

// GET /v1/catalog/products
catalogRouter.get('/products', async (req: Request, res: Response) => {
  try {
    const { categoryId, categorySlug, subCategorySlug, featured, search } = req.query;
    const { pageSize, after, merchantId, q } = pageQuery.parse(req.query);
    if (after && !pageSize) throw errors.validation('A page size is required with a cursor.');

    // Approval controls listing visibility. Store registration is reviewed separately;
    // inactive merchants remain hidden.
    const conditions = [
      eq(products.status, 'published'),
      eq(merchants.status, 'active'),
    ];
    if (categoryId && typeof categoryId === 'string') {
      conditions.push(eq(products.categoryId, categoryId));
    } else if (categorySlug && typeof categorySlug === 'string' && categorySlug !== 'all') {
      conditions.push(or(eq(categories.slug, categorySlug), eq(parentCategory.slug, categorySlug))!);
    }
    if (typeof subCategorySlug === 'string' && subCategorySlug) {
      conditions.push(isNotNull(categories.parentId), eq(categories.slug, subCategorySlug));
    }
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
    if (after) {
      conditions.push(gt(products.id, after));
    }
    if (featured === 'true') {
      conditions.push(eq(products.isFeatured, true));
    }
    if (search && typeof search === 'string' && search.trim()) {
      conditions.push(ilike(products.title, `%${search.trim()}%`));
    }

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
        currency: products.currency,
        isFeatured: products.isFeatured,
        merchantId: products.merchantId,
        merchantName: merchants.businessName,
        merchantSlug: merchants.slug,
        merchantVacationMode: merchants.vacationMode,
        categoryName: sql<string | null>`coalesce(${parentCategory.name}, ${categories.name})`,
        categorySlug: sql<string | null>`coalesce(${parentCategory.slug}, ${categories.slug})`,
        subCategorySlug: sql<string | null>`case when ${categories.parentId} is not null then ${categories.slug} end`,
      })
      .from(products)
      .innerJoin(merchants, eq(products.merchantId, merchants.id))
      .leftJoin(categories, eq(products.categoryId, categories.id))
      .leftJoin(parentCategory, eq(categories.parentId, parentCategory.id))
      .where(and(...conditions))
      .orderBy(products.id);
    // Preserve the array contract for existing consumers. Paged callers get a continuation cursor.
    const rows = await (pageSize ? listing.limit(pageSize + 1) : listing);
    const productList = pageSize ? rows.slice(0, pageSize) : rows;
    const nextCursor = pageSize && rows.length > pageSize ? productList[pageSize - 1].id : null;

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

    const items = productList.map((product) => ({
      ...product,
      variants: variants.filter((variant) => variant.productId === product.id),
      media: media.filter((item) => item.productId === product.id),
    }));
    res.json({ success: true, data: pageSize ? { items, nextCursor } : items });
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

    res.json({
      success: true,
      data: {
        ...product,
        variants,
        media,
      }
    });
  } catch (err) {
    sendError(res, err);
  }
});
