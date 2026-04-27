import pg from 'pg';
const { Client } = pg;

const client = new Client({
    connectionString: 'postgresql://labapp:labapp@localhost:5432/labapp',
});

async function testConnection() {
    try {
        await client.connect();
        console.log('✅ Connected to Postgres successfully!');
        const res = await client.query('SELECT NOW()');
        console.log('Time:', res.rows[0].now);
        await client.end();
    } catch (err) {
        console.error('❌ Connection failed:', err);
        process.exit(1);
    }
}

testConnection();
