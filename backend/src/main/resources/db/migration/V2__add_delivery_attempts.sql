ALTER TABLE orders
    ADD COLUMN delivery_attempts INTEGER NOT NULL DEFAULT 0 CHECK (delivery_attempts >= 0);

UPDATE orders o
SET delivery_attempts = COALESCE(
    (SELECT COUNT(*) FROM order_status_history h WHERE h.order_id = o.id AND h.to_status = 'FAILED'),
    0
);
