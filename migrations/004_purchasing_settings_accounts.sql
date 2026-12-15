BEGIN;

ALTER TABLE admins
    ADD COLUMN IF NOT EXISTS must_change_password BOOLEAN NOT NULL DEFAULT FALSE;

CREATE TABLE IF NOT EXISTS suppliers (
    id INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    name VARCHAR(150) NOT NULL UNIQUE,
    contact_name VARCHAR(100),
    email VARCHAR(254),
    phone VARCHAR(50),
    notes TEXT,
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS purchase_orders (
    id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    order_number VARCHAR(32) NOT NULL UNIQUE,
    supplier_id INTEGER NOT NULL REFERENCES suppliers(id) ON DELETE RESTRICT,
    created_by_admin_id INTEGER REFERENCES admins(id) ON DELETE SET NULL,
    status VARCHAR(20) NOT NULL DEFAULT 'draft'
        CHECK (status IN ('draft', 'ordered', 'partially_received', 'received', 'cancelled')),
    currency VARCHAR(3) NOT NULL,
    notes VARCHAR(1000),
    ordered_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS purchase_order_lines (
    id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    purchase_order_id BIGINT NOT NULL REFERENCES purchase_orders(id) ON DELETE CASCADE,
    item_id INTEGER NOT NULL REFERENCES items(id) ON DELETE RESTRICT,
    ordered_quantity NUMERIC(12, 3) NOT NULL CHECK (ordered_quantity > 0),
    received_quantity NUMERIC(12, 3) NOT NULL DEFAULT 0
        CHECK (received_quantity >= 0 AND received_quantity <= ordered_quantity),
    unit_cost NUMERIC(10, 2) NOT NULL CHECK (unit_cost >= 0),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE (purchase_order_id, item_id)
);

ALTER TABLE stock_movements
    ADD COLUMN IF NOT EXISTS purchase_order_id BIGINT
        REFERENCES purchase_orders(id) ON DELETE RESTRICT,
    ADD COLUMN IF NOT EXISTS purchase_order_line_id BIGINT
        REFERENCES purchase_order_lines(id) ON DELETE RESTRICT;

CREATE INDEX IF NOT EXISTS purchase_orders_status_created
    ON purchase_orders (status, created_at DESC);
CREATE INDEX IF NOT EXISTS purchase_order_lines_order
    ON purchase_order_lines (purchase_order_id);

CREATE TABLE IF NOT EXISTS app_settings (
    setting_key VARCHAR(64) PRIMARY KEY,
    setting_value VARCHAR(100) NOT NULL,
    updated_by_admin_id INTEGER REFERENCES admins(id) ON DELETE SET NULL,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

INSERT INTO app_settings (setting_key, setting_value)
VALUES ('currency', 'USD'), ('default_reorder_point', '10')
ON CONFLICT (setting_key) DO NOTHING;

COMMIT;
