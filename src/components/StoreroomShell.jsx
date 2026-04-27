import React from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { Storeroom } from './Storeroom';
import { StoreroomDetail } from './StoreroomDetail';
import { DetailDrawer } from './ui/DetailDrawer';

export const StoreroomShell = () => {
    const { locationId } = useParams();
    const navigate = useNavigate();

    const handleClose = () => navigate('/storeroom');

    return (
        <>
            <Storeroom />
            <DetailDrawer
                isOpen={Boolean(locationId)}
                onClose={handleClose}
                mode="overlay"
                size="xl"
                showHeader={false}
                testId="location-detail-drawer"
            >
                {locationId && (
                    <StoreroomDetail variant="drawer" onClose={handleClose} />
                )}
            </DetailDrawer>
        </>
    );
};
