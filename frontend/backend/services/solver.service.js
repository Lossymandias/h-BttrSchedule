
const axios = require('axios');
const https = require('https');
const fs = require('fs');
const path = require('path');

const solverUrl = process.env.SOLVER_URL || 'https://127.0.0.1:8443';

const certPath = path.resolve(
    __dirname,
    '../../../backend/solver/certs/server.crt'
);

const httpsAgent = new https.Agent({
    ca: fs.readFileSync(certPath),
    rejectUnauthorized: true
});

const headers = {};

if (process.env.SOLVER_TOKEN) {
    headers.Authorization = `Bearer ${process.env.SOLVER_TOKEN}`;
}

const client = axios.create({
    baseURL: solverUrl,
    httpsAgent,
    headers,
    timeout: Number(process.env.SOLVER_TIMEOUT_MS || 600000)
});

const pollInterval = Number(
    process.env.SOLVER_POLL_INTERVAL_MS || 5000
);

const maxWait = Number(
    process.env.SOLVER_MAX_WAIT_MS || 1800000
);

const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));

async function solveSchedule(problem) {
    const startTime = Date.now();

    let response;

    try {
        response = await client.post('/solve', problem);
    } catch (error) {
        if (error.response?.status !== 504) {
            throw error;
        }

        response = error.response;
    }

    // Solver completed immediately.
    if (response.status === 200) {
        return response.data;
    }

    // Solver is still processing.
    if (response.status !== 504 || !response.data?.hash) {
        throw new Error('Unexpected response from solver');
    }

    const hash = response.data.hash;

    while (Date.now() - startTime < maxWait) {
        await sleep(pollInterval);

        try {
            const result = await client.get(
                `/result/${encodeURIComponent(hash)}`
            );

            if (result.status === 200) {
                return {
                    ...result.data,
                    hash
                };
            }
        } catch (error) {
            const status = error.response?.status;

            // These statuses indicate that the result is not ready yet.
            if (status === 404 || status === 202 || status === 204) {
                continue;
            }

            throw error;
        }
    }

    throw new Error('Solver timed out while waiting for the result');
}

module.exports = {
    solveSchedule
};
