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
const LOGGING_SERVICE_URL = process.env.LOGGING_SERVICE_URL || 'http://localhost:8080/logs';
const EVALUATION_API_BASE = process.env.EVALUATION_API_BASE || 'http://4.224.186.213/evaluation-service';

async function sendVmsLog(stack, level, packageName, message, authHeader) {
    if (!authHeader) {
        return;
    }

    try {
        await fetch(LOGGING_SERVICE_URL, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                Authorization: authHeader
            },
            body: JSON.stringify({
                stack,
                level,
                package: packageName,
                message
            })
        });
    } catch (error) {
        console.error('VMS logging failed:', error.message);
    }
}

async function proxyGet(req, res, path) {
    const authHeader = req.headers.authorization;
    if (!authHeader) {
        return res.status(401).json({ error: 'Authentication header is missing' });
    }

    await sendVmsLog('backend', 'info', 'route', `Requesting ${path} from evaluation API`, authHeader);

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
            await sendVmsLog('backend', 'error', 'route', `Evaluation API failed for ${path}: ${response.status}`, authHeader);
            return res.status(response.status).json(body);
        }

        await sendVmsLog('backend', 'info', 'route', `Evaluation API returned ${path} successfully`, authHeader);
        return res.json(body);
    } catch (error) {
        await sendVmsLog('backend', 'error', 'route', `Evaluation API request error for ${path}: ${error.message}`, authHeader);
        return res.status(502).json({ error: error.message });
    }
}

app.get('/depots', (req, res) => proxyGet(req, res, '/depots'));
app.get('/vehicles', (req, res) => proxyGet(req, res, '/vehicles'));

app.listen(8081, () => {
    console.log('VMS server running on port 8081');
});