const express = require('express');
const app = express();
app.use(express.json());
app.use((req, res, next) => {
    const authHeader = req.headers.authorization;
    if (!authHeader) {
        return res.status(401).json({ error: 'Authentication header is missing' });
    }
    next();
});
const TEST_SERVER_URL = process.env.TEST_SERVER_URL || 'http://4.224.186.213/evaluation-service/logs';
const EVALUATION_API_BASE = process.env.EVALUATION_API_BASE || 'http://4.224.186.213/evaluation-service';

async function proxyGet(req, res, path) {
    const authHeader = req.headers.authorization;
    if (!authHeader) {
        return res.status(401).json({ error: 'Authentication header is missing' });
    }

    try {
        const response = await fetch(`${EVALUATION_API_BASE}${path}`, {
            method: 'GET',
            headers: {
                'Content-Type': 'application/json',
                Authorization: authHeader
            }
        });

        const body = await response.json();
        if (!response.ok) {
            return res.status(response.status).json(body);
        }

        return res.json(body);
    } catch (error) {
        return res.status(502).json({ error: error.message });
    }
}

app.get('/depots', (req, res) => proxyGet(req, res, '/depots'));
app.get('/vehicles', (req, res) => proxyGet(req, res, '/vehicles'));

app.listen(8080, () => {
    console.log('VMS server running on port 8080');
});