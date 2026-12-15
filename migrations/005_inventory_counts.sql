BEGIN;

CREATE TABLE IF NOT EXISTS inventory_counts (
    id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    count_number VARCHAR(32) NOT NULL UNIQUE,
    location_id INTEGER NOT NULL REFERENCES locations(id) ON DELETE RESTRICT,
    status VARCHAR(16) NOT NULL DEFAULT 'draft'
        CHECK (status IN ('draft', 'posted', 'cancelled')),
    notes VARCHAR(1000),
    started_by_admin_id INTEGER REFERENCES admins(id) ON DELETE SET NULL,
    posted_by_admin_id INTEGER REFERENCES admins(id) ON DELETE SET NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    posted_at TIMESTAMPTZ
);

CREATE TABLE IF NOT EXISTS inventory_count_lines (
    id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    inventory_count_id BIGINT NOT NULL REFERENCES inventory_counts(id) ON DELETE CASCADE,
    item_id INTEGER NOT NULL REFERENCES items(id) ON DELETE RESTRICT,
    system_quantity NUMERIC(12, 3) NOT NULL CHECK (system_quantity >= 0),
    counted_quantity NUMERIC(12, 3) CHECK (counted_quantity >= 0),
    counted_by_admin_id INTEGER REFERENCES admins(id) ON DELETE SET NULL,
    counted_at TIMESTAMPTZ,
    UNIQUE (inventory_count_id, item_id)
);

CREATE UNIQUE INDEX IF NOT EXISTS inventory_counts_one_open_per_location
    ON inventory_counts(location_id) WHERE status = 'draft';
CREATE INDEX IF NOT EXISTS inventory_count_lines_count
    ON inventory_count_lines(inventory_count_id, item_id);

ALTER TABLE stock_movements
    ADD COLUMN IF NOT EXISTS inventory_count_id BIGINT
        REFERENCES inventory_counts(id) ON DELETE RESTRICT;

CREATE INDEX IF NOT EXISTS stock_movements_inventory_count
    ON stock_movements(inventory_count_id) WHERE inventory_count_id IS NOT NULL;

COMMIT;
