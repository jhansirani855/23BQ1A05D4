const express=require('express');
const app=express();
app.use(express.json());

app.use((req, res, next) => {
    const authHeader = req.headers.authorization;
    if (!authHeader) {
        return res.status(401).json({ error: 'Authentication header is missing' });
    }
    next();
});

const logs=[{
    logId:1,
    stack: "backend",
    level:"error",
    message:"Syntax error in line 23",
    timestamp:"2023-06-01T10:00:00Z"
},

{
    logId:2,
    stack: "frontend",
    level:"warning",
    package:"cache" ,
    message:"Potential null reference in component",
    timestamp:"2023-06-01T11:00:00Z"
}];

const TEST_SERVER_URL = process.env.TEST_SERVER_URL || 'http://4.224.186.213/evaluation-service/logs';
const allowedStacks = ['backend', 'frontend'];
const allowedLevels = ['error', 'warn', 'info', 'debug', 'fatal'];
const allowedPackages = ['cache', 'controller', 'cron_job', 'db', 'domain', 'handler', 'repository', 'route', 'service'];

function validateLog(log) {
    const stack = String(log.stack || '').trim();
    if (!allowedStacks.includes(stack) || stack !== stack.toLowerCase()) {
        return 'stack must be either backend or frontend in lowercase';
    }

    const level = String(log.level || '').trim();
    if (!allowedLevels.includes(level) || level !== level.toLowerCase()) {
        return 'level must be one of error, warn, info, debug, or fatal';
    }

    const packageName = String(log.package || '').trim();
    if (!allowedPackages.includes(packageName) || packageName !== packageName.toLowerCase()) {
        return 'package must be one of cache, controller, cron_job, db, domain, handler, repository, route, or service in lowercase';
    }

    if (!log.message || typeof log.message !== 'string') {
        return 'message must be a non-empty string';
    }

    return null;
}

function buildLogPayload(stack, level, packageName, message) {
    return {
        stack: String(stack || '').trim(),
        level: String(level || '').trim(),
        package: String(packageName || '').trim(),
        message: String(message || '').trim(),
        timestamp: new Date().toISOString()
    };
}

async function sendLogToTestServer(log, authHeader) {
    if (typeof fetch !== 'function') {
        throw new Error('Fetch API is not available in this Node version');
    }

    const headers = { 'Content-Type': 'application/json' };
    if (authHeader) {
        headers.Authorization = authHeader;
    }

    const response = await fetch(TEST_SERVER_URL, {
        method: 'POST',
        headers,
        body: JSON.stringify(log)
    });

    if (!response.ok) {
        const errorBody = await response.text();
        throw new Error(`Test server responded with ${response.status}: ${errorBody}`);
    }

    return response.json();
}

async function Log(stack, level, packageName, message, authHeader) {
    const payload = buildLogPayload(stack, level, packageName, message);
    const validationError = validateLog(payload);
    if (validationError) {
        throw new Error(validationError);
    }

    const testServerResult = await sendLogToTestServer(payload, authHeader);
    logs.push(payload);
    return { payload, testServerResult };
}

app.get('/logs',(req,res)=>{
    res.json(logs);
});
app.post('/logs', async (req,res)=>{
    const { stack, level, package: packageName, message } = req.body;
    const authHeader = req.headers.authorization;

    try {
        const saved = await Log(stack, level, packageName, message, authHeader);
        return res.status(200).json(saved.testServerResult);
    } catch (error) {
        const status = error.message.startsWith('Test server responded') ? 502 : 400;
        return res.status(status).json({ error: error.message });
    }
});
app.listen(8080,(req,res) =>{
    console.log("Server is running at port number: 8080")
})