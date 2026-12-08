import assert from 'node:assert/strict';
import test from 'node:test';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { PGlite } from '@electric-sql/pglite';

const migration = readFileSync(
  resolve(process.cwd(), '../../supabase/migrations/20261208000002_reorganize_category_taxonomy.sql'),
  'utf8',
);
const teaPressMigration = readFileSync(
  resolve(process.cwd(), '../../supabase/migrations/20261208000003_classify_glass_tea_press.sql'),
  'utf8',
);

test('category reorganization preserves listings and moves taxonomy references safely', async () => {
  const pg = new PGlite();
  try {
    await pg.exec(`
      CREATE TABLE public.categories (
        id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
        name text NOT NULL,
        slug text UNIQUE NOT NULL,
        icon text,
        parent_id uuid REFERENCES public.categories(id),
        sort_order integer NOT NULL DEFAULT 0,
        is_active boolean NOT NULL DEFAULT TRUE
      );
      CREATE TABLE public.products (
        id uuid PRIMARY KEY,
        category_id uuid REFERENCES public.categories(id) ON DELETE SET NULL,
        title text NOT NULL,
        description text,
        brand text,
        tags text[] NOT NULL DEFAULT '{}'
      );
      CREATE TABLE public.delivery_package_categories (
        category_id uuid PRIMARY KEY REFERENCES public.categories(id) ON DELETE CASCADE,
        provider_category_id integer NOT NULL
      );
      CREATE TABLE public.listing_pricing_rules (
        id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
        category_id uuid REFERENCES public.categories(id),
        product_id uuid REFERENCES public.products(id),
        merchant_id uuid,
        effective_at timestamptz,
        commission_bps integer,
        delivery_vat_bps integer,
        commission_vat_bps integer,
        treatment text,
        goods_vat_bps integer
      );
      CREATE TABLE public.admin_campaigns (
        id uuid PRIMARY KEY,
        target_type text NOT NULL,
        target_id uuid NOT NULL
      );
      CREATE TABLE public.product_vat_rates (product_id uuid PRIMARY KEY);
      CREATE FUNCTION public.invalidate_legacy_product_vat() RETURNS trigger
      LANGUAGE plpgsql AS $$
      BEGIN
        DELETE FROM public.product_vat_rates WHERE product_id = NEW.id;
        RETURN NEW;
      END;
      $$;
      CREATE TRIGGER product_category_vat_changed AFTER UPDATE OF category_id ON public.products
      FOR EACH ROW WHEN (OLD.category_id IS DISTINCT FROM NEW.category_id)
      EXECUTE FUNCTION public.invalidate_legacy_product_vat();

      INSERT INTO public.categories(id,name,slug,parent_id,sort_order) VALUES
        ('10000000-0000-4000-8000-000000000001','Home & Office','home-office',NULL,1),
        ('10000000-0000-4000-8000-000000000002','Home & Living','home-living',NULL,2),
        ('10000000-0000-4000-8000-000000000004','Health & Beauty','health-beauty',NULL,4),
        ('10000000-0000-4000-8000-000000000005','Beauty','beauty',NULL,5),
        ('10000000-0000-4000-8000-000000000006','Home & Beauty','home-beauty',NULL,6),
        ('10000000-0000-4000-8000-000000000007','Phones & Tablets','phones-tablets',NULL,7),
        ('10000000-0000-4000-8000-000000000008','Fashion','fashion',NULL,8),
        ('10000000-0000-4000-8000-000000000009','Electronics','electronics',NULL,9),
        ('10000000-0000-4000-8000-000000000010','Computing','computing',NULL,10);
      INSERT INTO public.categories(id,name,slug,parent_id,sort_order) VALUES
        ('10000000-0000-4000-8000-000000000003','Home & Kitchen','home-kitchen','10000000-0000-4000-8000-000000000001',9),
        ('10000000-0000-4000-8000-000000000101','Large Appliances','appliances','10000000-0000-4000-8000-000000000001',1),
        ('10000000-0000-4000-8000-000000000102','Small Appliances','small-appliances','10000000-0000-4000-8000-000000000001',2),
        ('10000000-0000-4000-8000-000000000103','Cookware','cookware','10000000-0000-4000-8000-000000000001',3),
        ('10000000-0000-4000-8000-000000000104','Dining & Furniture','dining-furniture','10000000-0000-4000-8000-000000000001',8),
        ('10000000-0000-4000-8000-000000000105','Office Supplies & Stationery','office-supplies-stationery','10000000-0000-4000-8000-000000000001',13),
        ('10000000-0000-4000-8000-000000000106','Luxury Perfumes','luxury-perfumes','10000000-0000-4000-8000-000000000004',1),
        ('10000000-0000-4000-8000-000000000107','Oral Care','oral-care','10000000-0000-4000-8000-000000000006',1),
        ('10000000-0000-4000-8000-000000000108','Smartphones','smartphones','10000000-0000-4000-8000-000000000007',1),
        ('10000000-0000-4000-8000-000000000109','Headphones','headphones','10000000-0000-4000-8000-000000000009',2),
        ('10000000-0000-4000-8000-000000000110','Keyboards & Mice','keyboards-mice','10000000-0000-4000-8000-000000000010',3),
        ('10000000-0000-4000-8000-000000000111','Nail Care','nail-care','10000000-0000-4000-8000-000000000006',2),
        ('10000000-0000-4000-8000-000000000112','Men Sneakers & Shoes','men-sneakers','10000000-0000-4000-8000-000000000008',3);
      INSERT INTO public.delivery_package_categories(category_id,provider_category_id) VALUES
        ('10000000-0000-4000-8000-000000000001',7),
        ('10000000-0000-4000-8000-000000000002',7),
        ('10000000-0000-4000-8000-000000000003',9);
      INSERT INTO public.products(id,category_id,title) VALUES
        ('20000000-0000-4000-8000-000000000001','10000000-0000-4000-8000-000000000002','Home lamp'),
        ('20000000-0000-4000-8000-000000000002','10000000-0000-4000-8000-000000000003','Kitchen appliance'),
        ('20000000-0000-4000-8000-000000000003','10000000-0000-4000-8000-000000000006','Oud & Bergamot Eau de Parfum'),
        ('20000000-0000-4000-8000-000000000004','10000000-0000-4000-8000-000000000006','Oral Care Set'),
        ('20000000-0000-4000-8000-000000000005','10000000-0000-4000-8000-000000000006','Lipstick Set'),
        ('20000000-0000-4000-8000-000000000006','10000000-0000-4000-8000-000000000104','Insulated drink flask'),
        ('20000000-0000-4000-8000-000000000007','10000000-0000-4000-8000-000000000009','iPhone 15 Pro Max'),
        ('20000000-0000-4000-8000-000000000008','10000000-0000-4000-8000-000000000009','Earpiece'),
        ('20000000-0000-4000-8000-000000000009','10000000-0000-4000-8000-000000000009','Wireless Mouse'),
        ('20000000-0000-4000-8000-000000000010','10000000-0000-4000-8000-000000000007','Smart Watch Series 9'),
        ('20000000-0000-4000-8000-000000000011','10000000-0000-4000-8000-000000000008','Classic Leather Sneakers'),
        ('20000000-0000-4000-8000-000000000012','10000000-0000-4000-8000-000000000104','Glass tea press');
      INSERT INTO public.products(id,category_id,title,tags)
      VALUES ('20000000-0000-4000-8000-000000000013','10000000-0000-4000-8000-000000000008','Blue tennis sneakers',ARRAY['mens footwear','formal','genuine leather']);
      INSERT INTO public.product_vat_rates(product_id) VALUES
        ('20000000-0000-4000-8000-000000000006'),
        ('20000000-0000-4000-8000-000000000012'),
        ('20000000-0000-4000-8000-000000000013');
      INSERT INTO public.listing_pricing_rules(category_id) VALUES ('10000000-0000-4000-8000-000000000002');
      INSERT INTO public.listing_pricing_rules(category_id,product_id)
      VALUES
        ('10000000-0000-4000-8000-000000000009','20000000-0000-4000-8000-000000000007'),
        ('10000000-0000-4000-8000-000000000104','20000000-0000-4000-8000-000000000012'),
        ('10000000-0000-4000-8000-000000000008','20000000-0000-4000-8000-000000000013');
      INSERT INTO public.admin_campaigns(id,target_type,target_id)
      VALUES ('30000000-0000-4000-8000-000000000001','category','10000000-0000-4000-8000-000000000002');
    `);

    await pg.exec(migration);
    await pg.exec(teaPressMigration);

    const roots = (await pg.query<{ slug: string; name: string }>(
      `SELECT slug,name FROM public.categories WHERE parent_id IS NULL ORDER BY sort_order`,
    )).rows;
    const rootSlugs = roots.map((root) => root.slug);
    assert.ok(rootSlugs.includes('home'));
    assert.ok(rootSlugs.includes('kitchen'));
    assert.ok(rootSlugs.includes('office'));
    assert.ok(rootSlugs.includes('health'));
    assert.ok(rootSlugs.includes('beauty'));
    for (const obsoleteSlug of ['home-office', 'home-living', 'home-kitchen', 'home-beauty', 'health-beauty']) {
      assert.ok(!rootSlugs.includes(obsoleteSlug), `obsolete root ${obsoleteSlug} should be gone`);
    }
    assert.equal(roots.some((root) => root.name === 'Home & Beauty'), false);

    const categoryForProduct = async (productId: string) => {
      const result = await pg.query<{ slug: string }>(
        `SELECT category.slug FROM public.products product JOIN public.categories category ON category.id=product.category_id WHERE product.id=$1`,
        [productId],
      );
      return result.rows[0]?.slug;
    };
    assert.equal(await categoryForProduct('20000000-0000-4000-8000-000000000001'), 'home');
    assert.equal(await categoryForProduct('20000000-0000-4000-8000-000000000002'), 'kitchen');
    assert.equal(await categoryForProduct('20000000-0000-4000-8000-000000000003'), 'luxury-perfumes');
    assert.equal(await categoryForProduct('20000000-0000-4000-8000-000000000004'), 'oral-care');
    assert.equal(await categoryForProduct('20000000-0000-4000-8000-000000000005'), 'beauty');
    assert.equal(await categoryForProduct('20000000-0000-4000-8000-000000000006'), 'drinkware');
    assert.equal(await categoryForProduct('20000000-0000-4000-8000-000000000007'), 'smartphones');
    assert.equal(await categoryForProduct('20000000-0000-4000-8000-000000000008'), 'headphones');
    assert.equal(await categoryForProduct('20000000-0000-4000-8000-000000000009'), 'keyboards-mice');
    assert.equal(await categoryForProduct('20000000-0000-4000-8000-000000000010'), 'wearables');
    assert.equal(await categoryForProduct('20000000-0000-4000-8000-000000000011'), 'fashion');
    assert.equal(await categoryForProduct('20000000-0000-4000-8000-000000000012'), 'drinkware');
    assert.equal(await categoryForProduct('20000000-0000-4000-8000-000000000013'), 'men-sneakers');

    const parentBySlug = async (slug: string) => {
      const result = await pg.query<{ parent: string }>(
        `SELECT parent.slug AS parent FROM public.categories child JOIN public.categories parent ON parent.id=child.parent_id WHERE child.slug=$1`,
        [slug],
      );
      return result.rows[0]?.parent;
    };
    assert.equal(await parentBySlug('appliances'), 'home');
    assert.equal(await parentBySlug('cookware'), 'kitchen');
    assert.equal(await parentBySlug('office-supplies-stationery'), 'office');
    assert.equal(await parentBySlug('luxury-perfumes'), 'beauty');
    assert.equal(await parentBySlug('oral-care'), 'health');
    assert.equal(await parentBySlug('men-sneakers'), 'fashion');

    const categoryIds = (await pg.query<{ slug: string; id: string }>(
      `SELECT slug,id FROM public.categories WHERE slug IN ('home','kitchen','office')`,
    )).rows;
    const rootId = (slug: string) => categoryIds.find((category) => category.slug === slug)!.id;
    const mappings = (await pg.query<{ category_id: string; provider_category_id: number }>(
      `SELECT category_id,provider_category_id FROM public.delivery_package_categories`,
    )).rows;
    assert.ok(mappings.some((mapping) => mapping.category_id === rootId('home') && mapping.provider_category_id === 7));
    assert.ok(mappings.some((mapping) => mapping.category_id === rootId('kitchen') && mapping.provider_category_id === 9));
    assert.ok(mappings.some((mapping) => mapping.category_id === rootId('office') && mapping.provider_category_id === 7));

    const pricing = (await pg.query<{ category_id: string; product_id: string | null }>(
      `SELECT category_id,product_id FROM public.listing_pricing_rules ORDER BY id`,
    )).rows;
    assert.ok(pricing.some((rule) => rule.category_id === rootId('home') && rule.product_id === null));
    const smartphoneId = (await pg.query<{ id: string }>(`SELECT id FROM public.categories WHERE slug='smartphones'`)).rows[0].id;
    assert.ok(pricing.some((rule) => rule.product_id === '20000000-0000-4000-8000-000000000007' && rule.category_id === smartphoneId));
    const drinkwareId = (await pg.query<{ id: string }>(`SELECT id FROM public.categories WHERE slug='drinkware'`)).rows[0].id;
    assert.ok(pricing.some((rule) => rule.product_id === '20000000-0000-4000-8000-000000000012' && rule.category_id === drinkwareId));
    const menSneakersId = (await pg.query<{ id: string }>(`SELECT id FROM public.categories WHERE slug='men-sneakers'`)).rows[0].id;
    assert.ok(pricing.some((rule) => rule.product_id === '20000000-0000-4000-8000-000000000013' && rule.category_id === menSneakersId));
    assert.equal((await pg.query(`SELECT 1 FROM public.product_vat_rates WHERE product_id='20000000-0000-4000-8000-000000000006'`)).rows.length, 0);
    assert.equal((await pg.query(`SELECT 1 FROM public.product_vat_rates WHERE product_id='20000000-0000-4000-8000-000000000012'`)).rows.length, 0);
    assert.equal((await pg.query(`SELECT 1 FROM public.product_vat_rates WHERE product_id='20000000-0000-4000-8000-000000000013'`)).rows.length, 0);
    assert.equal((await pg.query(`SELECT 1 FROM public.admin_campaigns WHERE target_id=$1`, [rootId('home')])).rows.length, 1);
  } finally {
    await pg.close();
  }
});
