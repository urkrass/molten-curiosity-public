ALTER TABLE public.lots
ADD COLUMN IF NOT EXISTS initial_quantity NUMERIC;

UPDATE public.lots
SET initial_quantity = quantity
WHERE initial_quantity IS NULL;

CREATE OR REPLACE FUNCTION public.atomic_receive_inventory(
    p_item_id UUID,
    p_quantity NUMERIC,
    p_unit TEXT,
    p_location_id UUID DEFAULT NULL,
    p_lot_number TEXT DEFAULT NULL,
    p_cost_per_unit NUMERIC DEFAULT NULL,
    p_expiry_date DATE DEFAULT NULL,
    p_notes TEXT DEFAULT NULL,
    p_actor_user_id UUID DEFAULT NULL,
    p_user_name TEXT DEFAULT 'System'
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    v_item RECORD;
    v_location RECORD;
    v_lot_id UUID;
BEGIN
    IF p_item_id IS NULL THEN
        RAISE EXCEPTION 'Item ID is required';
    END IF;

    IF p_quantity IS NULL OR p_quantity <= 0 THEN
        RAISE EXCEPTION 'Receive quantity must be positive';
    END IF;

    IF p_unit IS NULL OR btrim(p_unit) = '' THEN
        RAISE EXCEPTION 'Unit is required';
    END IF;

    SELECT id, name INTO v_item
    FROM public.inventory
    WHERE id = p_item_id
    FOR SHARE;

    IF v_item.id IS NULL THEN
        RAISE EXCEPTION 'Item not found';
    END IF;

    IF p_location_id IS NOT NULL THEN
        SELECT id INTO v_location
        FROM public.locations
        WHERE id = p_location_id
        FOR SHARE;

        IF v_location.id IS NULL THEN
            RAISE EXCEPTION 'Location not found';
        END IF;
    END IF;

    INSERT INTO public.lots (
        item_id,
        location_id,
        lot_number,
        quantity,
        initial_quantity,
        unit,
        status,
        received_at,
        expiry_at,
        lifecycle_status
    ) VALUES (
        p_item_id,
        p_location_id,
        NULLIF(btrim(p_lot_number), ''),
        p_quantity,
        p_quantity,
        btrim(p_unit),
        'active',
        NOW(),
        p_expiry_date,
        'active'
    )
    RETURNING id INTO v_lot_id;

    INSERT INTO public.activity_logs (
        action,
        entity_type,
        entity_id,
        details,
        actor_user_id,
        user_name
    ) VALUES (
        'Received',
        'lot',
        v_lot_id,
        format(
            'Received %s %s%s',
            p_quantity,
            btrim(p_unit),
            CASE
                WHEN p_notes IS NULL OR btrim(p_notes) = '' THEN ''
                ELSE format(' | Notes: %s', p_notes)
            END
        ),
        p_actor_user_id,
        p_user_name
    );

    RETURN jsonb_build_object(
        'success', true,
        'lot_id', v_lot_id,
        'item_id', p_item_id,
        'quantity', p_quantity,
        'unit', btrim(p_unit),
        'location_id', p_location_id,
        'lot_number', NULLIF(btrim(p_lot_number), ''),
        'expiry_date', p_expiry_date,
        'cost_per_unit', p_cost_per_unit,
        'message', 'Inventory received successfully'
    );
END;
$$;
