BEGIN;

ALTER TABLE admins
    ADD COLUMN IF NOT EXISTS role VARCHAR(20) NOT NULL DEFAULT 'owner';
ALTER TABLE admins
    ADD COLUMN IF NOT EXISTS is_active BOOLEAN NOT NULL DEFAULT TRUE;
ALTER TABLE admins
    ADD COLUMN IF NOT EXISTS created_at TIMESTAMPTZ NOT NULL DEFAULT NOW();

DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM pg_constraint
        WHERE conname = 'admins_role_valid'
          AND conrelid = 'admins'::regclass
    ) THEN
        ALTER TABLE admins ADD CONSTRAINT admins_role_valid
            CHECK (role IN ('owner', 'manager', 'staff'));
    END IF;
END $$;

ALTER TABLE items ADD COLUMN IF NOT EXISTS sku VARCHAR(64);
ALTER TABLE items ADD COLUMN IF NOT EXISTS unit VARCHAR(24) NOT NULL DEFAULT 'each';
ALTER TABLE items ADD COLUMN IF NOT EXISTS reorder_point NUMERIC(12, 3) NOT NULL DEFAULT 10;
ALTER TABLE items ADD COLUMN IF NOT EXISTS is_active BOOLEAN NOT NULL DEFAULT TRUE;
ALTER TABLE items ALTER COLUMN quantity TYPE NUMERIC(12, 3)
    USING quantity::NUMERIC(12, 3);
ALTER TABLE items ALTER COLUMN reorder_point TYPE NUMERIC(12, 3)
    USING reorder_point::NUMERIC(12, 3);

UPDATE items SET sku = 'SKU-' || LPAD(id::text, 6, '0') WHERE sku IS NULL;
ALTER TABLE items ALTER COLUMN sku SET NOT NULL;

DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM pg_constraint
        WHERE conname = 'items_sku_unique'
          AND conrelid = 'items'::regclass
    ) THEN
        ALTER TABLE items ADD CONSTRAINT items_sku_unique UNIQUE (sku);
    END IF;

    IF NOT EXISTS (
        SELECT 1 FROM pg_constraint
        WHERE conname = 'items_reorder_point_nonnegative'
          AND conrelid = 'items'::regclass
    ) THEN
        ALTER TABLE items ADD CONSTRAINT items_reorder_point_nonnegative
            CHECK (reorder_point >= 0);
    END IF;
END $$;

CREATE TABLE IF NOT EXISTS locations (
    id INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    name VARCHAR(100) NOT NULL UNIQUE,
    description VARCHAR(300),
    is_default BOOLEAN NOT NULL DEFAULT FALSE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

INSERT INTO locations (name, description, is_default)
VALUES ('Main Warehouse', 'Primary inventory location',
        NOT EXISTS (SELECT 1 FROM locations WHERE is_default = TRUE))
ON CONFLICT (name) DO NOTHING;

UPDATE locations
SET is_default = TRUE
WHERE name = 'Main Warehouse'
  AND NOT EXISTS (SELECT 1 FROM locations WHERE is_default = TRUE);

CREATE UNIQUE INDEX IF NOT EXISTS locations_one_default ON locations (is_default)
    WHERE is_default = TRUE;

CREATE TABLE IF NOT EXISTS inventory_balances (
    item_id INTEGER NOT NULL REFERENCES items(id) ON DELETE CASCADE,
    location_id INTEGER NOT NULL REFERENCES locations(id) ON DELETE RESTRICT,
    quantity NUMERIC(12, 3) NOT NULL CHECK (quantity >= 0),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    PRIMARY KEY (item_id, location_id)
);

CREATE TABLE IF NOT EXISTS stock_movements (
    id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    item_id INTEGER NOT NULL REFERENCES items(id) ON DELETE RESTRICT,
    location_id INTEGER NOT NULL REFERENCES locations(id) ON DELETE RESTRICT,
    admin_id INTEGER REFERENCES admins(id) ON DELETE SET NULL,
    movement_type VARCHAR(20) NOT NULL
        CHECK (movement_type IN ('receipt', 'issue', 'adjustment')),
    quantity_delta NUMERIC(12, 3) NOT NULL CHECK (quantity_delta <> 0),
    note VARCHAR(500) NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE inventory_balances ALTER COLUMN quantity TYPE NUMERIC(12, 3)
    USING quantity::NUMERIC(12, 3);
ALTER TABLE stock_movements ALTER COLUMN quantity_delta TYPE NUMERIC(12, 3)
    USING quantity_delta::NUMERIC(12, 3);

CREATE INDEX IF NOT EXISTS stock_movements_item_created
    ON stock_movements (item_id, created_at DESC);

INSERT INTO inventory_balances (item_id, location_id, quantity)
SELECT items.id, locations.id, items.quantity
FROM items CROSS JOIN locations
WHERE locations.is_default
ON CONFLICT (item_id, location_id) DO NOTHING;

INSERT INTO stock_movements
    (item_id, location_id, movement_type, quantity_delta, note)
SELECT items.id, locations.id, 'receipt', items.quantity,
       'Opening balance migrated from the previous inventory record'
FROM items CROSS JOIN locations
WHERE locations.is_default AND items.quantity > 0
  AND NOT EXISTS (
      SELECT 1 FROM stock_movements movements
      WHERE movements.item_id = items.id
        AND movements.location_id = locations.id
        AND movements.note = 'Opening balance migrated from the previous inventory record'
  );

COMMIT;
