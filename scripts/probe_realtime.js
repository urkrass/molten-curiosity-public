
const urls = [
    'http://127.0.0.1:54321/realtime/v1/websocket', // Should return 426 or 400 if alive
    'http://localhost:54321/realtime/v1/websocket',
];

async function probe() {
    for (const url of urls) {
        try {
            const res = await fetch(url);
            console.log(`${url} => ${res.status} ${res.statusText}`);
        } catch (e) {
            console.log(`${url} => ERROR: ${e.message}`);
        }
    }
}

probe();
