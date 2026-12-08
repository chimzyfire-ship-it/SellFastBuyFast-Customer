-- Split the combined household and personal-care taxonomy into clear roots.
-- Existing category IDs are retained wherever a category is being renamed or
-- reparented, so active product listings and upload references remain valid.

CREATE OR REPLACE FUNCTION pg_temp.merge_catalog_category(p_source_id uuid, p_target_id uuid)
RETURNS void
LANGUAGE plpgsql
AS $$
DECLARE
  source_provider integer;
  target_provider integer;
BEGIN
  IF p_source_id IS NULL OR p_target_id IS NULL OR p_source_id = p_target_id THEN
    RETURN;
  END IF;

  SELECT provider_category_id INTO source_provider
  FROM public.delivery_package_categories WHERE category_id = p_source_id;
  SELECT provider_category_id INTO target_provider
  FROM public.delivery_package_categories WHERE category_id = p_target_id;
  IF source_provider IS NOT NULL AND target_provider IS NOT NULL AND source_provider <> target_provider THEN
    RAISE EXCEPTION 'Cannot merge category % into %: delivery provider mappings conflict (% vs %)',
      p_source_id, p_target_id, source_provider, target_provider;
  END IF;

  IF EXISTS (
    SELECT 1
    FROM public.listing_pricing_rules source_rule
    JOIN public.listing_pricing_rules target_rule
      ON source_rule.merchant_id IS NOT DISTINCT FROM target_rule.merchant_id
      AND source_rule.product_id IS NOT DISTINCT FROM target_rule.product_id
      AND source_rule.effective_at = target_rule.effective_at
    WHERE source_rule.category_id = p_source_id
      AND target_rule.category_id = p_target_id
      AND (source_rule.commission_bps IS DISTINCT FROM target_rule.commission_bps
        OR source_rule.delivery_vat_bps IS DISTINCT FROM target_rule.delivery_vat_bps
        OR source_rule.commission_vat_bps IS DISTINCT FROM target_rule.commission_vat_bps
        OR source_rule.treatment IS DISTINCT FROM target_rule.treatment
        OR source_rule.goods_vat_bps IS DISTINCT FROM target_rule.goods_vat_bps)
  ) THEN
    RAISE EXCEPTION 'Cannot merge category % into %: category pricing rules conflict at the same merchant/product/effective time',
      p_source_id, p_target_id;
  END IF;

  IF source_provider IS NOT NULL AND target_provider IS NULL THEN
    INSERT INTO public.delivery_package_categories(category_id, provider_category_id)
    VALUES (p_target_id, source_provider)
    ON CONFLICT (category_id) DO NOTHING;
  END IF;
  DELETE FROM public.delivery_package_categories WHERE category_id = p_source_id;

  UPDATE public.categories SET parent_id = p_target_id WHERE parent_id = p_source_id;
  UPDATE public.products SET category_id = p_target_id WHERE category_id = p_source_id;
  UPDATE public.listing_pricing_rules SET category_id = p_target_id WHERE category_id = p_source_id;
  UPDATE public.admin_campaigns
  SET target_id = p_target_id
  WHERE target_type = 'category' AND target_id = p_source_id;
  DELETE FROM public.categories WHERE id = p_source_id;
END;
$$;

DO $$
DECLARE
  home_id uuid;
  kitchen_id uuid;
  office_id uuid;
  health_id uuid;
  beauty_id uuid;
  source_id uuid;
  product_row record;
  unmatched_titles text;
BEGIN
  -- Home: reuse the old Home & Office record where possible.
  SELECT id INTO home_id FROM public.categories WHERE slug = 'home' LIMIT 1;
  IF home_id IS NULL THEN
    SELECT id INTO home_id FROM public.categories
    WHERE parent_id IS NULL AND (slug = 'home-office' OR lower(trim(name)) IN ('home & office', 'home and office'))
    ORDER BY CASE WHEN slug = 'home-office' THEN 0 ELSE 1 END LIMIT 1;
    IF home_id IS NOT NULL THEN
      UPDATE public.categories
      SET name = 'Home', slug = 'home', icon = 'home-outline', sort_order = 1, is_active = TRUE
      WHERE id = home_id;
    ELSE
      INSERT INTO public.categories(name, slug, icon, parent_id, sort_order, is_active)
      VALUES ('Home', 'home', 'home-outline', NULL, 1, TRUE)
      RETURNING id INTO home_id;
    END IF;
  END IF;
  UPDATE public.categories SET name = 'Home', icon = 'home-outline', parent_id = NULL,
    sort_order = 1, is_active = TRUE
  WHERE id = home_id;

  -- Kitchen may already exist under its old "Home & Kitchen" label. Promote
  -- that row to a root to preserve its ID and any products assigned to it.
  SELECT id INTO kitchen_id FROM public.categories WHERE slug = 'kitchen' LIMIT 1;
  IF kitchen_id IS NULL THEN
    SELECT id INTO kitchen_id FROM public.categories
    WHERE slug = 'home-kitchen' OR lower(trim(name)) IN ('home & kitchen', 'home and kitchen')
    ORDER BY CASE WHEN parent_id IS NULL THEN 0 ELSE 1 END LIMIT 1;
    IF kitchen_id IS NOT NULL THEN
      UPDATE public.categories
      SET name = 'Kitchen', slug = 'kitchen', icon = 'restaurant-outline', parent_id = NULL,
          sort_order = 2, is_active = TRUE
      WHERE id = kitchen_id;
    ELSE
      INSERT INTO public.categories(name, slug, icon, parent_id, sort_order, is_active)
      VALUES ('Kitchen', 'kitchen', 'restaurant-outline', NULL, 2, TRUE)
      RETURNING id INTO kitchen_id;
    END IF;
  END IF;
  UPDATE public.categories SET name = 'Kitchen', icon = 'restaurant-outline', parent_id = NULL,
    sort_order = 2, is_active = TRUE
  WHERE id = kitchen_id;

  INSERT INTO public.categories(name, slug, icon, parent_id, sort_order, is_active)
  VALUES ('Office', 'office', 'briefcase-outline', NULL, 3, TRUE)
  ON CONFLICT (slug) DO UPDATE SET name = EXCLUDED.name, icon = EXCLUDED.icon,
    parent_id = NULL, sort_order = EXCLUDED.sort_order, is_active = TRUE;
  SELECT id INTO office_id FROM public.categories WHERE slug = 'office' AND parent_id IS NULL LIMIT 1;

  -- Keep the existing Beauty root and split Health & Beauty into Health.
  SELECT id INTO beauty_id FROM public.categories WHERE slug = 'beauty' LIMIT 1;
  IF beauty_id IS NULL THEN
    INSERT INTO public.categories(name, slug, icon, parent_id, sort_order, is_active)
    VALUES ('Beauty', 'beauty', 'sparkles-outline', NULL, 7, TRUE)
    RETURNING id INTO beauty_id;
  ELSE
    UPDATE public.categories SET name = 'Beauty', icon = 'sparkles-outline', parent_id = NULL,
      sort_order = 7, is_active = TRUE WHERE id = beauty_id;
  END IF;

  SELECT id INTO health_id FROM public.categories WHERE slug = 'health' LIMIT 1;
  IF health_id IS NULL THEN
    SELECT id INTO health_id FROM public.categories
    WHERE slug = 'health-beauty' OR lower(trim(name)) IN ('health & beauty', 'health and beauty')
    ORDER BY CASE WHEN parent_id IS NULL THEN 0 ELSE 1 END LIMIT 1;
    IF health_id IS NOT NULL THEN
      UPDATE public.categories
      SET name = 'Health', slug = 'health', icon = 'medkit-outline', parent_id = NULL,
          sort_order = 6, is_active = TRUE
      WHERE id = health_id;
    ELSE
      INSERT INTO public.categories(name, slug, icon, parent_id, sort_order, is_active)
      VALUES ('Health', 'health', 'medkit-outline', NULL, 6, TRUE)
      RETURNING id INTO health_id;
    END IF;
  END IF;
  UPDATE public.categories SET name = 'Health', icon = 'medkit-outline', parent_id = NULL,
    sort_order = 6, is_active = TRUE
  WHERE id = health_id;

  -- Merge duplicate roots or obsolete aliases. Children are retained and then
  -- assigned to their new root below. Product category updates intentionally
  -- run through the existing VAT invalidation trigger for Operations review.
  FOR source_id IN
    SELECT id FROM public.categories
    WHERE id <> home_id AND (slug = 'home-office' OR lower(trim(name)) IN ('home & office', 'home and office'))
  LOOP
    PERFORM pg_temp.merge_catalog_category(source_id, home_id);
  END LOOP;
  FOR source_id IN
    SELECT id FROM public.categories
    WHERE id <> home_id AND (slug = 'home-living' OR lower(trim(name)) IN ('home & living', 'home and living'))
  LOOP
    PERFORM pg_temp.merge_catalog_category(source_id, home_id);
  END LOOP;
  FOR source_id IN
    SELECT id FROM public.categories
    WHERE id <> kitchen_id AND (slug = 'home-kitchen' OR lower(trim(name)) IN ('home & kitchen', 'home and kitchen'))
  LOOP
    PERFORM pg_temp.merge_catalog_category(source_id, kitchen_id);
  END LOOP;
  FOR source_id IN
    SELECT id FROM public.categories
    WHERE id <> health_id AND (slug = 'health-beauty' OR lower(trim(name)) IN ('health & beauty', 'health and beauty'))
  LOOP
    PERFORM pg_temp.merge_catalog_category(source_id, health_id);
  END LOOP;

  -- Route known children from the combined Home & Beauty category before
  -- deleting it. Unknown children/products stop the migration for review.
  FOR source_id IN
    SELECT id FROM public.categories
    WHERE id NOT IN (beauty_id, health_id)
      AND (slug = 'home-beauty' OR lower(trim(name)) IN ('home & beauty', 'home and beauty'))
  LOOP
    IF EXISTS (
      SELECT 1 FROM public.categories child
      WHERE child.parent_id = source_id
        AND child.slug NOT IN (
          'luxury-perfumes', 'serums-oils', 'sunscreen', 'face-cleansers-moisturisers',
          'makeup-tools', 'hair-care-styling', 'bath-body-care', 'mens-grooming', 'nail-care',
          'oral-care', 'vitamins-supplements', 'medical-supplies', 'first-aid',
          'body-mists', 'deodorants', 'face-cleansers'
        )
    ) THEN
      RAISE EXCEPTION 'Home & Beauty contains an unclassified subcategory; classify it before deleting the combined category';
    END IF;

    UPDATE public.categories SET parent_id = health_id
    WHERE parent_id = source_id AND slug IN ('oral-care', 'vitamins-supplements', 'medical-supplies', 'first-aid');
    UPDATE public.categories SET parent_id = beauty_id
    WHERE parent_id = source_id AND slug IN (
      'luxury-perfumes', 'serums-oils', 'sunscreen', 'face-cleansers-moisturisers',
      'makeup-tools', 'hair-care-styling', 'bath-body-care', 'mens-grooming', 'nail-care',
      'body-mists', 'deodorants', 'face-cleansers'
    );

    FOR product_row IN
      SELECT p.id, CASE
        WHEN lower(concat_ws(' ', p.title, p.description, p.brand, p.tags::text)) ~ '(oral care|tooth|dental)' THEN 'oral-care'
        WHEN lower(concat_ws(' ', p.title, p.description, p.brand, p.tags::text)) ~ '(vitamin|supplement|medical|first aid|health)' THEN 'health'
        WHEN lower(concat_ws(' ', p.title, p.description, p.brand, p.tags::text)) ~ '(perfume|parfum|fragrance|cologne)' THEN 'luxury-perfumes'
        WHEN lower(concat_ws(' ', p.title, p.description, p.brand, p.tags::text)) ~ '(serum|sunscreen|moisturi[sz]er|cleanser|skincare|makeup|cosmetic|hair care|shampoo|conditioner|deodorant|body mist|nail|beauty|lipstick|mascara)' THEN 'beauty'
        ELSE NULL
      END AS target_slug
      FROM public.products p WHERE p.category_id = source_id
    LOOP
      UPDATE public.products p
      SET category_id = destination.id
      FROM public.categories destination
      WHERE p.id = product_row.id
        AND p.category_id = source_id
        AND destination.slug = product_row.target_slug;
    END LOOP;

    SELECT string_agg(p.title, ', ' ORDER BY p.title) INTO unmatched_titles
    FROM public.products p WHERE p.category_id = source_id;
    IF unmatched_titles IS NOT NULL THEN
      RAISE EXCEPTION 'Home & Beauty has products needing manual classification: %', unmatched_titles;
    END IF;
    PERFORM pg_temp.merge_catalog_category(source_id, beauty_id);
  END LOOP;

  -- The root list exposes Health and Beauty independently, in a stable order.
  UPDATE public.categories SET sort_order = CASE slug
    WHEN 'home' THEN 1 WHEN 'kitchen' THEN 2 WHEN 'office' THEN 3
    WHEN 'phones-tablets' THEN 4 WHEN 'fashion' THEN 5 WHEN 'health' THEN 6
    WHEN 'beauty' THEN 7 WHEN 'electronics' THEN 8 WHEN 'computing' THEN 9
    WHEN 'grocery' THEN 10 WHEN 'garden-outdoors' THEN 11 WHEN 'automobile' THEN 12
    WHEN 'sporting-goods' THEN 13 WHEN 'gaming' THEN 14 WHEN 'baby-products' THEN 15
    ELSE sort_order END
  WHERE parent_id IS NULL;

  -- Reparent retained leaves without changing their IDs. Kitchen is a top-level
  -- category; it is no longer a Home subcategory.
  UPDATE public.categories child SET parent_id = parent.id
  FROM public.categories parent
  WHERE (child.slug IN ('appliances', 'bedding', 'home-decor', 'dining-furniture',
      'cleaning-laundry-supplies', 'bath-accessories', 'lighting', 'tools-home-improvement')
      AND parent.slug = 'home')
    OR (child.slug IN ('small-appliances', 'cookware', 'bakeware', 'cutlery', 'kitchen-storage-organization')
      AND parent.slug = 'kitchen')
    OR (child.slug = 'office-supplies-stationery' AND parent.slug = 'office')
    OR (child.slug IN ('luxury-perfumes', 'serums-oils', 'sunscreen', 'face-cleansers-moisturisers',
      'makeup-tools', 'hair-care-styling', 'bath-body-care', 'mens-grooming', 'nail-care', 'body-mists', 'deodorants', 'face-cleansers')
      AND parent.slug = 'beauty')
    OR (child.slug IN ('oral-care', 'vitamins-supplements', 'medical-supplies', 'first-aid')
      AND parent.slug = 'health');

  -- Additional categories support real catalog listings that were found under
  -- broad parent categories during the catalog audit.
  INSERT INTO public.categories(name, slug, icon, parent_id, sort_order, is_active)
  SELECT 'Drinkware', 'drinkware', 'cafe-outline', parent.id, 6, TRUE
  FROM public.categories parent WHERE parent.slug = 'kitchen' AND parent.parent_id IS NULL
  ON CONFLICT (slug) DO UPDATE SET name = EXCLUDED.name, icon = EXCLUDED.icon,
    parent_id = EXCLUDED.parent_id, sort_order = EXCLUDED.sort_order, is_active = TRUE;
  INSERT INTO public.categories(name, slug, icon, parent_id, sort_order, is_active)
  SELECT 'Wearables', 'wearables', 'watch-outline', parent.id, 10, TRUE
  FROM public.categories parent WHERE parent.slug = 'electronics' AND parent.parent_id IS NULL
  ON CONFLICT (slug) DO UPDATE SET name = EXCLUDED.name, icon = EXCLUDED.icon,
    parent_id = EXCLUDED.parent_id, sort_order = EXCLUDED.sort_order, is_active = TRUE;

  -- New household roots inherit the existing general household parcel class.
  -- Leaf-level mappings remain untouched and still take precedence at quote time.
  INSERT INTO public.delivery_package_categories(category_id, provider_category_id)
  SELECT new_root.id, home_mapping.provider_category_id
  FROM public.delivery_package_categories home_mapping
  JOIN public.categories new_root ON new_root.slug IN ('kitchen', 'office')
  WHERE home_mapping.category_id = home_id
  ON CONFLICT (category_id) DO NOTHING;

  -- Classify the clear misplacements found in published listings by product
  -- wording and current category. Ambiguous fashion footwear is left for review.
  UPDATE public.products p SET category_id = target.id
  FROM public.categories source, public.categories target
  WHERE p.category_id = source.id AND target.slug = 'smartphones'
    AND source.slug = 'electronics' AND p.title ~* '^iphone([[:space:]-]|$)';

  UPDATE public.products p SET category_id = target.id
  FROM public.categories source, public.categories target
  WHERE p.category_id = source.id AND target.slug = 'headphones'
    AND source.slug = 'electronics' AND p.title ~* '(earpiece|earbud|headphone)';

  UPDATE public.products p SET category_id = target.id
  FROM public.categories source, public.categories target
  WHERE p.category_id = source.id AND target.slug = 'keyboards-mice'
    AND source.slug = 'electronics' AND p.title ~* '\mmouse\M';

  UPDATE public.products p SET category_id = target.id
  FROM public.categories source, public.categories target
  WHERE p.category_id = source.id AND target.slug = 'wearables'
    AND source.slug IN ('electronics', 'phones-tablets', 'smartphones')
    AND p.title ~* '(smart[ -]?watch|wearable)';

  UPDATE public.products p SET category_id = target.id
  FROM public.categories source
  JOIN public.categories current_parent ON current_parent.id = source.parent_id
  JOIN public.categories target ON target.slug = 'drinkware'
  WHERE p.category_id = source.id
    AND source.slug = 'dining-furniture'
    AND current_parent.slug IN ('home', 'kitchen')
    AND p.title ~* '(mug|flask|drinkware|tumbler|travel cup|thermos|water bottle)';

  UPDATE public.products p SET category_id = target.id
  FROM public.categories source, public.categories target
  WHERE p.category_id = source.id AND target.slug = 'luxury-perfumes'
    AND source.slug IN ('beauty', 'health')
    AND p.title ~* '(perfume|parfum|fragrance|cologne)';

  UPDATE public.products p SET category_id = target.id
  FROM public.categories source, public.categories target
  WHERE p.category_id = source.id AND target.slug = 'handbags'
    AND source.slug = 'fashion' AND p.title ~* '(tote|handbag|clutch)';

  -- Beauty goods still assigned directly to the former Health & Beauty root
  -- are moved into their matching Beauty leaf where the product wording is clear.
  UPDATE public.products p SET category_id = target.id
  FROM public.categories source, public.categories target
  WHERE p.category_id = source.id AND source.slug = 'health'
    AND target.slug = CASE
      WHEN p.title ~* '(perfume|parfum|fragrance|cologne)' THEN 'luxury-perfumes'
      WHEN p.title ~* '(serum|face oil|skincare oil)' THEN 'serums-oils'
      WHEN p.title ~* '(sunscreen|sun screen|spf)' THEN 'sunscreen'
      WHEN p.title ~* '(cleanser|moisturi[sz]er|face wash)' THEN 'face-cleansers-moisturisers'
      WHEN p.title ~* '(makeup|cosmetic|lipstick|mascara)' THEN 'makeup-tools'
      WHEN p.title ~* '(shampoo|conditioner|hair care|haircare)' THEN 'hair-care-styling'
      WHEN p.title ~* '(body lotion|body wash|body mist|deodorant|bath)' THEN 'bath-body-care'
      WHEN p.title ~* '(nail polish|nail care)' THEN 'nail-care'
      ELSE 'beauty'
    END
    AND p.title ~* '(perfume|parfum|fragrance|cologne|serum|face oil|skincare oil|sunscreen|sun screen|spf|cleanser|moisturi[sz]er|face wash|makeup|cosmetic|lipstick|mascara|shampoo|conditioner|hair care|haircare|body lotion|body wash|body mist|deodorant|bath|nail polish|nail care|beauty)';

  -- Product specific pricing rules follow their products into the corrected
  -- category so vendor quote and order pricing continue to resolve the rule.
  UPDATE public.listing_pricing_rules rule
  SET category_id = product.category_id
  FROM public.products product
  WHERE rule.product_id = product.id AND rule.category_id IS DISTINCT FROM product.category_id;

  DROP FUNCTION pg_temp.merge_catalog_category(uuid, uuid);
END;
$$;
