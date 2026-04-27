import pg from 'pg';
const { Client } = pg;

const client = new Client({
    connectionString: 'postgresql://labapp:labapp@localhost:5432/labapp',
    ssl: false
});

async function verifyGoldenSeed() {
    try {
        await client.connect();
        console.log('🔍 Verifying Golden Demo Data in DB (Port 5432)...\n');

        // 1. Check Locations
        const locRes = await client.query('SELECT name, storage_type FROM locations ORDER BY name');
        console.log(`📍 Locations Found (${locRes.rowCount}):`);
        console.table(locRes.rows);

        // 2. Check Inventory (The scenarios)
        const invRes = await client.query(`
        SELECT 
            i.name, 
            i.quantity || ' ' || i.unit as amount, 
            l.name as location, 
            i.expiry_date
        FROM inventory i
        LEFT JOIN locations l ON i.location_id = l.id
        ORDER BY i.name
    `);

        console.log(`\n🧪 Inventory Items Found (${invRes.rowCount}):`);
        // Format dates for readability
        const formattedRows = invRes.rows.map(r => ({
            ...r,
            expiry_date: r.expiry_date ? new Date(r.expiry_date).toISOString().split('T')[0] : 'None'
        }));
        console.table(formattedRows);

        // 3. Check for specific scenarios
        console.log('\n✨ checking Scenarios:');

        const hasNitric = invRes.rows.some(r => r.name.includes('Nitric Acid'));
        console.log(`- Conflict Scenario (Nitric Acid): ${hasNitric ? '✅ Present' : '❌ Missing'}`);

        const hasExpired = invRes.rows.some(r => r.name === 'Diethyl Ether');
        console.log(`- Expiry Scenario (Diethyl Ether): ${hasExpired ? '✅ Present' : '❌ Missing'}`);

        const hasLowStock = invRes.rows.some(r => r.name === 'Ethanol, Absolute');
        console.log(`- Low Stock Scenario (Ethanol):    ${hasLowStock ? '✅ Present' : '❌ Missing'}`);

    } catch (err) {
        console.error('❌ Verification failed:', err);
    } finally {
        await client.end();
    }
}

verifyGoldenSeed();
