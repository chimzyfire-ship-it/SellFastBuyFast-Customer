BEGIN;

ALTER TABLE public.products
    ADD COLUMN IF NOT EXISTS highlights TEXT[] NOT NULL DEFAULT '{}',
    ADD COLUMN IF NOT EXISTS specifications JSONB NOT NULL DEFAULT '{}'::jsonb;

-- Older Product Studio versions appended listing details to the free-text
-- description. Copy those seller-entered values into the structured columns
-- while keeping the original description intact for older app versions.
WITH legacy_sections AS (
    SELECT
        p.id,
        (regexp_match(
            p.description,
            E'(?s)\r?\n\r?\nKey Highlights:[[:space:]]*\r?\n(.*?)(\r?\n\r?\nProduct Specifications:|\r?\n\r?\nCare instructions:|$)'
        ))[1] AS highlights_text,
        (regexp_match(
            p.description,
            E'(?s)\r?\n\r?\nProduct Specifications:[[:space:]]*\r?\n(.*?)(\r?\n\r?\nCare instructions:|\r?\n\r?\nKey Highlights:|$)'
        ))[1] AS specifications_text,
        (regexp_match(
            p.description,
            E'(?s)\r?\n\r?\nCare instructions:[[:space:]]*\r?\n(.*?)(\r?\n\r?\nKey Highlights:|\r?\n\r?\nProduct Specifications:|$)'
        ))[1] AS care_text
    FROM public.products AS p
    WHERE p.description ~ E'\r?\n\r?\n(Care instructions|Key Highlights|Product Specifications):[[:space:]]*\r?\n'
), parsed_sections AS (
    SELECT
        legacy.id,
        ARRAY(
            SELECT btrim(regexp_replace(line.value, E'^[[:space:]]*[•*-][[:space:]]*', ''))
            FROM regexp_split_to_table(legacy.highlights_text, E'\r?\n') WITH ORDINALITY AS line(value, ordinal)
            WHERE btrim(regexp_replace(line.value, E'^[[:space:]]*[•*-][[:space:]]*', '')) <> ''
            ORDER BY line.ordinal
        ) AS highlights,
        (
            SELECT COALESCE(jsonb_object_agg(specification.label, specification.value), '{}'::jsonb)
            FROM (
                SELECT
                    matched.matches[1] AS label,
                    matched.matches[2] AS value
                FROM regexp_split_to_table(legacy.specifications_text, E'\r?\n') AS line(value)
                CROSS JOIN LATERAL (
                    SELECT regexp_match(
                        line.value,
                        E'^[[:space:]]*[•*-][[:space:]]*([^:]{1,80}):[[:space:]]*(.+?)[[:space:]]*$'
                    ) AS matches
                ) AS matched
                WHERE matched.matches IS NOT NULL
            ) AS specification
        ) || CASE
            WHEN NULLIF(btrim(legacy.care_text), '') IS NULL THEN '{}'::jsonb
            ELSE jsonb_build_object('Care instructions', btrim(legacy.care_text))
        END AS specifications
    FROM legacy_sections AS legacy
)
UPDATE public.products AS p
SET
    highlights = CASE
        WHEN cardinality(p.highlights) > 0 THEN p.highlights
        ELSE parsed.highlights
    END,
    specifications = parsed.specifications || p.specifications
FROM parsed_sections AS parsed
WHERE p.id = parsed.id;

ALTER TABLE public.products
    DROP CONSTRAINT IF EXISTS products_specifications_object_check,
    ADD CONSTRAINT products_specifications_object_check
        CHECK (jsonb_typeof(specifications) = 'object');

COMMIT;
