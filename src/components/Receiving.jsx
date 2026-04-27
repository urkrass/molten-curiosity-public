import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { ReceivingPanel } from './receiving/ReceivingPanel';

export const Receiving = () => {
    const [searchParams, setSearchParams] = useSearchParams();
    const [initialItemId, setInitialItemId] = useState(null);

    useEffect(() => {
        const itemIdParam = searchParams.get('itemId');
        if (!itemIdParam) return;
        setInitialItemId(itemIdParam);
        const next = new URLSearchParams(searchParams);
        next.delete('itemId');
        setSearchParams(next, { replace: true });
    }, [searchParams, setSearchParams]);

    return (
        <div className="animate-fade-in mx-auto flex w-full max-w-[1660px] flex-col px-4 py-2 lg:px-6">
            <div className="w-full">
                <ReceivingPanel initialItemId={initialItemId} />
            </div>
        </div>
    );
};
