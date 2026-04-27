import { useTranslation } from 'react-i18next';
import { DetailDrawer } from '../ui/DetailDrawer';
import { ReceivingPanel } from './ReceivingPanel';

export const ReceivingDrawer = ({ isOpen, onClose, initialItemId }) => {
    const { t } = useTranslation();

    return (
        <DetailDrawer
            isOpen={isOpen}
            onClose={onClose}
            title={t('inventory.detail.receive_stock', { defaultValue: 'Open receiving bay' })}
            subtitle={t('inventory.detail.receive_subtitle', { defaultValue: 'Run a shipment through manifest, hazard scan, label forge, and dispatch without changing the compliance flow.' })}
            size="full"
            testId="receive-drawer"
        >
            <ReceivingPanel initialItemId={initialItemId} />
        </DetailDrawer>
    );
};
