BEGIN;

ALTER TABLE stock_movements
    DROP CONSTRAINT IF EXISTS stock_movements_movement_type_check;

DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM pg_constraint
        WHERE conname = 'stock_movements_type_valid'
          AND conrelid = 'stock_movements'::regclass
    ) THEN
        ALTER TABLE stock_movements ADD CONSTRAINT stock_movements_type_valid
            CHECK (movement_type IN ('receipt', 'issue', 'adjustment', 'transfer'));
    END IF;
END $$;

ALTER TABLE stock_movements ADD COLUMN IF NOT EXISTS transfer_id UUID;

CREATE INDEX IF NOT EXISTS stock_movements_transfer_id
    ON stock_movements (transfer_id) WHERE transfer_id IS NOT NULL;

COMMIT;
