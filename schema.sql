
CREATE TABLE categories (
    id INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    name VARCHAR(100) NOT NULL,
    description TEXT,
    CONSTRAINT categories_name_unique UNIQUE (name)
);

CREATE TABLE admins (
    id INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    username VARCHAR(100) NOT NULL UNIQUE,
    password_hash VARCHAR(255) NOT NULL,
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    must_change_password BOOLEAN NOT NULL DEFAULT FALSE,
    role VARCHAR(20) NOT NULL DEFAULT 'owner'
        CONSTRAINT admins_role_valid CHECK (role IN ('owner', 'manager', 'staff'))
);

CREATE TABLE items (
    id INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    sku VARCHAR(64) NOT NULL CONSTRAINT items_sku_unique UNIQUE,
    name VARCHAR(150) NOT NULL,
    brand VARCHAR(100),
    model VARCHAR(100),
    description TEXT,
    price NUMERIC(10, 2) NOT NULL CONSTRAINT items_price_nonnegative CHECK (price >= 0),
    quantity NUMERIC(12, 3) NOT NULL CONSTRAINT items_quantity_nonnegative CHECK (quantity >= 0),
    unit VARCHAR(24) NOT NULL DEFAULT 'each',
    reorder_point NUMERIC(12, 3) NOT NULL DEFAULT 10 CONSTRAINT items_reorder_point_nonnegative CHECK (reorder_point >= 0),
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    image_url VARCHAR(500), 
    category_id INTEGER NOT NULL,
    CONSTRAINT fk_items_category
        FOREIGN KEY (category_id)
        REFERENCES categories(id)
        ON DELETE RESTRICT
);

CREATE TABLE locations (
    id INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    name VARCHAR(100) NOT NULL UNIQUE,
    description VARCHAR(300),
    is_default BOOLEAN NOT NULL DEFAULT FALSE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE UNIQUE INDEX locations_one_default ON locations (is_default)
    WHERE is_default = TRUE;

INSERT INTO locations (name, description, is_default)
VALUES ('Main Warehouse', 'Primary inventory location', TRUE);

CREATE TABLE inventory_balances (
    item_id INTEGER NOT NULL REFERENCES items(id) ON DELETE CASCADE,
    location_id INTEGER NOT NULL REFERENCES locations(id) ON DELETE RESTRICT,
    quantity NUMERIC(12, 3) NOT NULL CHECK (quantity >= 0),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    PRIMARY KEY (item_id, location_id)
);

CREATE TABLE stock_movements (
    id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    item_id INTEGER NOT NULL REFERENCES items(id) ON DELETE RESTRICT,
    location_id INTEGER NOT NULL REFERENCES locations(id) ON DELETE RESTRICT,
    admin_id INTEGER REFERENCES admins(id) ON DELETE SET NULL,
    movement_type VARCHAR(20) NOT NULL CONSTRAINT stock_movements_type_valid
        CHECK (movement_type IN ('receipt', 'issue', 'adjustment', 'transfer')),
    quantity_delta NUMERIC(12, 3) NOT NULL CHECK (quantity_delta <> 0),
    transfer_id UUID,
    note VARCHAR(500) NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX stock_movements_item_created ON stock_movements (item_id, created_at DESC);
CREATE INDEX stock_movements_transfer_id ON stock_movements (transfer_id) WHERE transfer_id IS NOT NULL;

CREATE TABLE suppliers (
    id INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    name VARCHAR(150) NOT NULL UNIQUE,
    contact_name VARCHAR(100),
    email VARCHAR(254),
    phone VARCHAR(50),
    notes TEXT,
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE purchase_orders (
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

CREATE TABLE purchase_order_lines (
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

CREATE INDEX purchase_orders_status_created ON purchase_orders (status, created_at DESC);
CREATE INDEX purchase_order_lines_order ON purchase_order_lines (purchase_order_id);

ALTER TABLE stock_movements
    ADD COLUMN purchase_order_id BIGINT REFERENCES purchase_orders(id) ON DELETE RESTRICT,
    ADD COLUMN purchase_order_line_id BIGINT REFERENCES purchase_order_lines(id) ON DELETE RESTRICT;

CREATE TABLE app_settings (
    setting_key VARCHAR(64) PRIMARY KEY,
    setting_value VARCHAR(100) NOT NULL,
    updated_by_admin_id INTEGER REFERENCES admins(id) ON DELETE SET NULL,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

INSERT INTO app_settings (setting_key, setting_value)
VALUES ('currency', 'USD'), ('default_reorder_point', '10');

CREATE TABLE inventory_counts (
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

CREATE TABLE inventory_count_lines (
    id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    inventory_count_id BIGINT NOT NULL REFERENCES inventory_counts(id) ON DELETE CASCADE,
    item_id INTEGER NOT NULL REFERENCES items(id) ON DELETE RESTRICT,
    system_quantity NUMERIC(12, 3) NOT NULL CHECK (system_quantity >= 0),
    counted_quantity NUMERIC(12, 3) CHECK (counted_quantity >= 0),
    counted_by_admin_id INTEGER REFERENCES admins(id) ON DELETE SET NULL,
    counted_at TIMESTAMPTZ,
    UNIQUE (inventory_count_id, item_id)
);

CREATE UNIQUE INDEX inventory_counts_one_open_per_location
    ON inventory_counts(location_id) WHERE status = 'draft';
CREATE INDEX inventory_count_lines_count
    ON inventory_count_lines(inventory_count_id, item_id);

ALTER TABLE stock_movements
    ADD COLUMN inventory_count_id BIGINT REFERENCES inventory_counts(id) ON DELETE RESTRICT;
CREATE INDEX stock_movements_inventory_count
    ON stock_movements(inventory_count_id) WHERE inventory_count_id IS NOT NULL;
