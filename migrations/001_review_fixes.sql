BEGIN;

CREATE TABLE IF NOT EXISTS admins (
    id INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    username VARCHAR(100) NOT NULL UNIQUE,
    password_hash VARCHAR(255) NOT NULL
);

DO $$
BEGIN
    IF EXISTS (
        SELECT 1
        FROM categories
        GROUP BY name
        HAVING COUNT(*) > 1
    ) THEN
        RAISE EXCEPTION 'Cannot add category name uniqueness: duplicate category names exist. Resolve duplicates and rerun this migration.';
    END IF;

    IF NOT EXISTS (
        SELECT 1 FROM pg_constraint
        WHERE conname = 'categories_name_unique'
          AND conrelid = 'categories'::regclass
    ) THEN
        ALTER TABLE categories
            ADD CONSTRAINT categories_name_unique UNIQUE (name);
    END IF;

    IF NOT EXISTS (
        SELECT 1 FROM pg_constraint
        WHERE conname = 'items_price_nonnegative'
          AND conrelid = 'items'::regclass
    ) THEN
        ALTER TABLE items
            ADD CONSTRAINT items_price_nonnegative CHECK (price >= 0);
    END IF;

    IF NOT EXISTS (
        SELECT 1 FROM pg_constraint
        WHERE conname = 'items_quantity_nonnegative'
          AND conrelid = 'items'::regclass
    ) THEN
        ALTER TABLE items
            ADD CONSTRAINT items_quantity_nonnegative CHECK (quantity >= 0);
    END IF;
END $$;

COMMIT;
