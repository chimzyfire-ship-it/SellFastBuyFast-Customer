-- Move clearly identified tea press listings from the broad furniture category
-- into Kitchen > Drinkware. Keep product-specific pricing aligned with the move.
DO $$
DECLARE
  drinkware_id uuid;
  men_sneakers_id uuid;
BEGIN
  SELECT drinkware.id INTO drinkware_id
  FROM public.categories drinkware
  JOIN public.categories kitchen ON kitchen.id = drinkware.parent_id
  WHERE drinkware.slug = 'drinkware' AND kitchen.slug = 'kitchen' AND kitchen.parent_id IS NULL
  LIMIT 1;

  IF drinkware_id IS NULL THEN
    RAISE EXCEPTION 'Expected Kitchen > Drinkware category before classifying tea press listings';
  END IF;

  SELECT subcategory.id INTO men_sneakers_id
  FROM public.categories subcategory
  JOIN public.categories fashion ON fashion.id = subcategory.parent_id
  WHERE subcategory.slug = 'men-sneakers' AND fashion.slug = 'fashion' AND fashion.parent_id IS NULL
  LIMIT 1;

  IF men_sneakers_id IS NULL THEN
    RAISE EXCEPTION 'Expected Fashion > Men Sneakers & Shoes category before classifying tagged footwear';
  END IF;

  WITH moved_products AS (
    UPDATE public.products product
    SET category_id = drinkware_id
    FROM public.categories source
    WHERE product.category_id = source.id
      AND source.slug = 'dining-furniture'
      AND product.title ~* 'glass[[:space:]-]+tea[[:space:]-]+press'
    RETURNING product.id, product.category_id
  )
  UPDATE public.listing_pricing_rules rule
  SET category_id = moved_products.category_id
  FROM moved_products
  WHERE rule.product_id = moved_products.id
    AND rule.category_id IS DISTINCT FROM moved_products.category_id;

  WITH moved_products AS (
    UPDATE public.products product
    SET category_id = men_sneakers_id
    FROM public.categories source
    WHERE product.category_id = source.id
      AND source.slug = 'fashion'
      AND product.title ~* '(sneaker|shoe|footwear)'
      AND product.tags @> ARRAY['mens footwear']::text[]
    RETURNING product.id, product.category_id
  )
  UPDATE public.listing_pricing_rules rule
  SET category_id = moved_products.category_id
  FROM moved_products
  WHERE rule.product_id = moved_products.id
    AND rule.category_id IS DISTINCT FROM moved_products.category_id;
END;
$$;
