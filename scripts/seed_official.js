import pg from 'pg';
import dotenv from 'dotenv';
import { fileURLToPath } from 'url';
import { dirname, join } from 'path';

const { Client } = pg;

// Load environment variables (optional, mostly for side effects if needed)
const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);
dotenv.config({ path: join(__dirname, '../.env') });

// Official Supabase Local Dev Connection
const CONNECTION_STRING = 'postgresql://postgres:postgres@127.0.0.1:54322/postgres';

const client = new Client({
    connectionString: CONNECTION_STRING,
});

async function seedOfficialData() {
    console.log('🌟 Starting Official Data Seed (Targeting Supabase Docker)...');

    try {
        await client.connect();

        // 1. Clean existing data
        console.log('🧹 Cleaning existing data (Inventory, Logs, Waste)...');

        // Clear transactional history first
        await client.query('DELETE FROM activity_logs;');
        await client.query('DELETE FROM waste_entries;');
        await client.query('DELETE FROM waste_logs;');
        await client.query('DELETE FROM waste_manifests;');

        // Clear core data
        await client.query('DELETE FROM lots;');
        await client.query('DELETE FROM inventory;');
        await client.query('DELETE FROM waste_containers;');
        await client.query('DELETE FROM locations;');

        // 2. Create Locations
        console.log('🌱 Creating locations...');
        const locations = [
            { name: 'Flammables Cabinet', storage_type: 'cabinet', constraints: { allowed_hazards: ['flammable'] } },
            { name: 'Acids Cabinet', storage_type: 'cabinet', constraints: { allowed_hazards: ['corrosive'] } },
            { name: 'General Shelf A', storage_type: 'shelf', constraints: { allowed_hazards: ['general'] } },
            { name: 'Cold Storage', storage_type: 'fridge', constraints: { allowed_hazards: ['general'] } }
        ];

        // Insert and retrieve IDs
        const createdLocations = [];
        for (const loc of locations) {
            const res = await client.query(`
            INSERT INTO locations (name, storage_type, constraints)
            VALUES ($1, $2, $3)
            RETURNING id, name;
        `, [loc.name, loc.storage_type, loc.constraints]);
            createdLocations.push(res.rows[0]);
        }
        const locMap = createdLocations.reduce((acc, loc) => {
            acc[loc.name] = loc.id;
            return acc;
        }, {});

        // 3. Create Items
        console.log('🧪 Creating inventory items...');
        const items = [
            // Conflict Scenario: Nitric + Acetic
            {
                name: 'Nitric Acid, 70%',
                quantity: 2.5,
                unit: 'L',
                location_id: locMap['Acids Cabinet'],
                category: 'Reagent',
                hazard_groups: ['Acids', 'Oxidizers', 'Corrosives'],
                expiry_date: new Date(Date.now() + 1000 * 60 * 60 * 24 * 365).toISOString(),
                notes: 'Strong oxidizer. Keep away from organics.'
            },
            {
                name: 'Acetic Acid, Glacial',
                quantity: 500,
                unit: 'ml',
                location_id: locMap['Acids Cabinet'],
                category: 'Reagent',
                hazard_groups: ['Acids', 'Flammables', 'Corrosives'],
                expiry_date: new Date(Date.now() + 1000 * 60 * 60 * 24 * 180).toISOString(),
                notes: 'Organic acid. Incompatible with Nitric Acid.'
            },
            // Expiry Scenario
            {
                name: 'Diethyl Ether',
                quantity: 100,
                unit: 'ml',
                location_id: locMap['Flammables Cabinet'],
                category: 'Reagent',
                hazard_groups: ['Flammables', 'Peroxide Formers'],
                expiry_date: new Date(Date.now() - 1000 * 60 * 60 * 24 * 30).toISOString(), // Expired
                notes: 'Check for peroxides before use.'
            },
            // Low Stock
            {
                name: 'Ethanol, Absolute',
                quantity: 50,
                unit: 'ml',
                location_id: locMap['Flammables Cabinet'],
                category: 'Reagent',
                hazard_groups: ['Flammables'],
                expiry_date: new Date(Date.now() + 1000 * 60 * 60 * 24 * 700).toISOString(),
                notes: 'Running low.'
            },
            // General
            {
                name: 'Sodium Chloride',
                quantity: 500,
                unit: 'g',
                location_id: locMap['General Shelf A'],
                category: 'Reagent',
                hazard_groups: [],
                expiry_date: null,
                notes: 'Common salt.'
            },
            {
                name: 'Sulfuric Acid',
                quantity: 1,
                unit: 'L',
                location_id: locMap['Acids Cabinet'],
                category: 'Reagent',
                hazard_groups: ['Acids', 'Corrosives'],
                expiry_date: new Date(Date.now() + 31536000000).toISOString(),
                notes: 'Handle with care'
            }
        ];

        for (const item of items) {
            await client.query(`
            INSERT INTO inventory (
                name, quantity, unit, location_id, category, 
                hazard_groups, expiry_date, notes, status
            ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, 'active')
        `, [
                item.name,
                item.quantity,
                item.unit,
                item.location_id,
                item.category,
                item.hazard_groups,
                item.expiry_date,
                item.notes
            ]);
            console.log(` -> Inserted ${item.name}`);
        }

        console.log('✅ Official Data Seed Complete.');
    } catch (err) {
        console.error('❌ Expected error:', err);
    } finally {
        await client.end();
    }
}

seedOfficialData().catch(console.error);
