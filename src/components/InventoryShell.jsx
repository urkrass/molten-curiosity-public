import React from 'react';
import { useParams } from 'react-router-dom';
import { useInventoryView } from '../context/InventoryViewContext';
import { InventoryList } from './InventoryList';
import { InventoryWorkbench } from './InventoryWorkbench';
import { ItemDetailView } from './ItemDetailView';

export const InventoryShell = () => {
    const { itemId } = useParams();
    const { isWorkbench } = useInventoryView();

    if (isWorkbench) {
        return <InventoryWorkbench />;
    }

    if (itemId) {
        return <ItemDetailView />;
    }

    return <InventoryList />;
};
