-- Atomic Move Function
CREATE OR REPLACE FUNCTION atomic_move_inventory(
    p_lot_id UUID,
    p_target_location_id UUID,
    p_reason TEXT,
    p_actor_user_id UUID DEFAULT NULL,
    p_user_name TEXT DEFAULT 'System'
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    v_lot RECORD;
    v_prev_location_id UUID;
    v_from_name TEXT;
    v_to_name TEXT;
BEGIN
    SELECT * INTO v_lot FROM lots WHERE id = p_lot_id FOR UPDATE;
    
    IF v_lot.id IS NULL THEN RAISE EXCEPTION 'Lot not found'; END IF;

    v_prev_location_id := v_lot.location_id;

    IF v_prev_location_id IS NOT DISTINCT FROM p_target_location_id THEN
        RETURN jsonb_build_object('success', true, 'message', 'No change suitable');
    END IF;

    UPDATE lots
    SET location_id = p_target_location_id
    WHERE id = p_lot_id;

    SELECT name INTO v_from_name FROM locations WHERE id = v_prev_location_id;
    SELECT name INTO v_to_name FROM locations WHERE id = p_target_location_id;

    INSERT INTO activity_logs (
        action, entity_type, entity_id,
        item_name, details, reason,
        actor_user_id, user_name,
        from_location_id, to_location_id
    ) VALUES (
        'Moved', 'lot', p_lot_id,
        (SELECT name FROM inventory WHERE id = v_lot.item_id),
        format('Moved from %s to %s', COALESCE(v_from_name, 'Unknown'), COALESCE(v_to_name, 'Unknown')),
        p_reason,
        p_actor_user_id, p_user_name,
        v_prev_location_id, p_target_location_id
    );

    RETURN jsonb_build_object(
        'success', true, 
        'lot_id', p_lot_id, 
        'new_location_id', p_target_location_id
    );
END;
$$;
