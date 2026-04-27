-- Atomic Consume Function
CREATE OR REPLACE FUNCTION atomic_consume_inventory(
    p_lot_id UUID,
    p_quantity NUMERIC,
    p_reason_code TEXT,
    p_notes TEXT DEFAULT NULL,
    p_session_label TEXT DEFAULT NULL,
    p_actor_user_id UUID DEFAULT NULL,
    p_user_name TEXT DEFAULT 'System',
    p_mark_empty BOOLEAN DEFAULT FALSE
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    v_lot RECORD;
    v_new_quantity NUMERIC;
    v_lifecycle_status TEXT;
    v_disposition TEXT;
    v_disposed_at TIMESTAMPTZ;
    v_log_id UUID;
BEGIN
    SELECT * INTO v_lot FROM lots WHERE id = p_lot_id FOR UPDATE;

    IF v_lot.id IS NULL THEN
        RAISE EXCEPTION 'Lot not found';
    END IF;

    IF v_lot.deleted_at IS NOT NULL THEN
        RAISE EXCEPTION 'Cannot consume a trashed lot';
    END IF;

    IF v_lot.lifecycle_status != 'active' THEN
        RAISE EXCEPTION 'Cannot consume a non-active lot (Status: %)', v_lot.lifecycle_status;
    END IF;

    IF p_quantity <= 0 THEN
        RAISE EXCEPTION 'Consumption quantity must be positive';
    END IF;

    v_new_quantity := v_lot.quantity - p_quantity;

    IF v_new_quantity < 0 THEN
         RAISE EXCEPTION 'Insufficient quantity. Available: %, Requested: %', v_lot.quantity, p_quantity;
    END IF;

    IF v_new_quantity = 0 AND p_mark_empty THEN
        v_lifecycle_status := 'disposed';
        v_disposition := 'consumed';
        v_disposed_at := NOW();
    ELSE
        v_lifecycle_status := v_lot.lifecycle_status;
        v_disposition := v_lot.disposition;
        v_disposed_at := v_lot.disposed_at;
    END IF;

    UPDATE lots
    SET
        quantity = v_new_quantity,
        lifecycle_status = v_lifecycle_status,
        disposition = v_disposition,
        disposed_at = v_disposed_at
    WHERE id = p_lot_id;

    INSERT INTO consumption_logs (
        item_id, lot_id, quantity, unit,
        reason_code, session_label, notes,
        actor_user_id, user_name
    ) VALUES (
        v_lot.item_id, v_lot.id, p_quantity, v_lot.unit,
        p_reason_code, p_session_label, p_notes,
        p_actor_user_id, p_user_name
    ) RETURNING id INTO v_log_id;

    INSERT INTO activity_logs (
        action, entity_type, entity_id,
        item_name, details, reason,
        actor_user_id, user_name
    ) VALUES (
        'Consumed', 'lot', p_lot_id,
        (SELECT name FROM inventory WHERE id = v_lot.item_id),
        format('Consumed %s %s (%s)', p_quantity, v_lot.unit, p_reason_code),
        COALESCE(p_notes, p_reason_code),
        p_actor_user_id, p_user_name
    );

    RETURN jsonb_build_object(
        'success', true,
        'lot_id', p_lot_id,
        'new_quantity', v_new_quantity,
        'consumption_log_id', v_log_id,
        'mark_empty', p_mark_empty,
        'disposed', (v_lifecycle_status = 'disposed')
    );
END;
$$;
