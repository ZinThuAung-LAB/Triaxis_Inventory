
CREATE TABLE categories (
    id INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    name VARCHAR(100) NOT NULL,
    description TEXT,
    CONSTRAINT categories_name_unique UNIQUE (name)
);

CREATE TABLE admins (
    id INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    username VARCHAR(100) NOT NULL UNIQUE,
    password_hash VARCHAR(255) NOT NULL
);

CREATE TABLE items (
    id INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    name VARCHAR(150) NOT NULL,
    brand VARCHAR(100),
    model VARCHAR(100),
    description TEXT,
    price NUMERIC(10, 2) NOT NULL CONSTRAINT items_price_nonnegative CHECK (price >= 0),
    quantity INTEGER NOT NULL CONSTRAINT items_quantity_nonnegative CHECK (quantity >= 0),
    image_url VARCHAR(500), 
    category_id INTEGER NOT NULL,
    CONSTRAINT fk_items_category
        FOREIGN KEY (category_id)
        REFERENCES categories(id)
        ON DELETE RESTRICT
);
