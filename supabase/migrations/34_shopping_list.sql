-- Create shopping_list table
CREATE TABLE IF NOT EXISTS public.shopping_list (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    item_id UUID REFERENCES public.inventory(id) ON DELETE CASCADE,
    quantity_requested NUMERIC NOT NULL,
    unit TEXT,
    status TEXT CHECK (status IN ('pending', 'ordered', 'received')) DEFAULT 'pending',
    urgency TEXT CHECK (urgency IN ('normal', 'critical')) DEFAULT 'normal',
    notes TEXT,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    created_by UUID REFERENCES auth.users(id)
);

-- RLS Policies
ALTER TABLE public.shopping_list ENABLE ROW LEVEL SECURITY;

-- Allow authenticated users to view all
CREATE POLICY "Allow view all shopping list" ON public.shopping_list
    FOR SELECT USING (auth.role() = 'authenticated');

-- Allow authenticated users to insert
CREATE POLICY "Allow insert shopping list" ON public.shopping_list
    FOR INSERT WITH CHECK (auth.role() = 'authenticated');

-- Allow authenticated users to update
CREATE POLICY "Allow update shopping list" ON public.shopping_list
    FOR UPDATE USING (auth.role() = 'authenticated');

-- Allow authenticated users to delete
CREATE POLICY "Allow delete shopping list" ON public.shopping_list
    FOR DELETE USING (auth.role() = 'authenticated');

-- Enable Realtime
ALTER PUBLICATION supabase_realtime ADD TABLE public.shopping_list;
