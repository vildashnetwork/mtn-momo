// momo.js
require('dotenv').config();
const axios = require('axios');
const { v4: uuidv4 } = require('uuid');

const SUB_KEY = "2b12024b6f514b17ac89811c96178007";

const CALLBACK_HOST = process.env.CALLBACK_HOST || 'https://https://localhost:300/';
const SANDBOX = (process.env.SANDBOX || 'true').toLowerCase() === 'true';

if (!SUB_KEY) {
    console.error('ERROR: MTN_SUB_KEY is missing in .env. Set Ocp-Apim-Subscription-Key there.');
    process.exit(1);
}

const BASE = SANDBOX
    ? 'https://sandbox.momodeveloper.mtn.com'
    : 'https://momodeveloper.mtn.com'; // adjust as needed for prod base

async function createApiUser(uuid) {
    const url = `${BASE}/v1_0/apiuser`;
    const headers = {
        'X-Reference-Id': uuid,
        'Ocp-Apim-Subscription-Key': SUB_KEY,
        'Content-Type': 'application/json'
    };
    const body = { providerCallbackHost: CALLBACK_HOST };

    const res = await axios.post(url, body, { headers });
    return res.status; // usually 201
}

async function generateApiKey(uuid) {
    const url = `${BASE}/v1_0/apiuser/${uuid}/apikey`;
    const headers = {
        'Ocp-Apim-Subscription-Key': SUB_KEY
    };

    const res = await axios.post(url, null, { headers });
    // response body looks like { "apiKey": "xxxxx" }
    return res.data && res.data.apiKey;
}

async function requestToken(uuid, apiKey) {
    // For Collections the token endpoint often differs; example for sandbox collections:
    // POST ${BASE}/collection/token/ with Basic Auth (uuid:apiKey) and Ocp-Apim-Subscription-Key header
    const tokenEndpoint = SANDBOX
        ? `${BASE}/collection/token/`
        : `${BASE}/collection/token/`; // adjust if prod token path differs
    const headers = {
        'Ocp-Apim-Subscription-Key': SUB_KEY
    };
    const auth = {
        username: uuid,
        password: apiKey
    };

    const res = await axios.post(tokenEndpoint, null, { headers, auth });
    return res.data && res.data.access_token ? res.data.access_token : res.data;
}

async function run() {
    try {
        const USER_ID = uuidv4();
        console.log('Using USER_ID (X-Reference-Id):', USER_ID);

        console.log('Creating API user...');
        const status = await createApiUser(USER_ID);
        console.log('Create API user response status:', status);

        console.log('Generating API key for user...');
        const API_KEY = await generateApiKey(USER_ID);
        if (!API_KEY) throw new Error('API_KEY not returned by MTN.');

        console.log('\n=== CREDENTIALS (store securely) ===');
        console.log('USER_ID:', USER_ID);
        console.log('API_KEY:', API_KEY);
        console.log('====================================\n');

        console.log('Requesting access token (Basic auth) ...');
        const token = await requestToken(USER_ID, API_KEY);
        console.log('Access token / token response:', token);

        // NOTE: For production you should persist USER_ID and API_KEY securely (vault, secrets manager, encrypted file)
        // and reuse the same USER_ID for subsequent calls (do not create duplicates).
    } catch (err) {
        if (err.response) {
            console.error('MTN API error:', err.response.status, err.response.data);
        } else {
            console.error('Error:', err.message || err);
        }
        process.exitCode = 1;
    }
}

run();
