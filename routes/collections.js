// routes/collections_direct.js
require('dotenv').config();
const express = require('express');
const router = express.Router();
const axios = require('axios');
const { v4: uuidv4 } = require('uuid');
const QRCode = require('qrcode');

const SUB_KEY = process.env.COLLECTIONS_PRIMARY_KEY;
const USER_ID = process.env.MTN_USER_ID;
const API_KEY = process.env.MTN_API_KEY;
const BASE = 'https://sandbox.momodeveloper.mtn.com';
const TARGET_ENV = 'sandbox';

if (!SUB_KEY || !USER_ID || !API_KEY) {
    console.error('Missing required env vars. Check .env (COLLECTIONS_PRIMARY_KEY, MTN_USER_ID, MTN_API_KEY).');
}

// Get token with Basic auth
async function getToken() {
    const url = `${BASE}/collection/token/`;
    const headers = { 'Ocp-Apim-Subscription-Key': SUB_KEY };
    const auth = { username: USER_ID, password: API_KEY };

    const res = await axios.post(url, null, { headers, auth });
    // token field may be access_token or accessToken depending on response shape
    if (res.data && (res.data.access_token || res.data.accessToken)) {
        return res.data.access_token || res.data.accessToken;
    }
    // fallback: entire body if string
    if (typeof res.data === 'string') return res.data;
    throw new Error('Token not found in response');
}

// Perform Request-to-Pay
async function requestToPay(token, txId, payload) {
    const url = `${BASE}/collection/v1_0/requesttopay`;
    const headers = {
        'X-Reference-Id': txId,
        'X-Target-Environment': TARGET_ENV,
        'Ocp-Apim-Subscription-Key': SUB_KEY,
        'Authorization': `Bearer ${token}`,
        'Content-Type': 'application/json'
    };
    return await axios.post(url, payload, { headers });
}

// Query status
async function getRequestToPay(txId, token) {
    const url = `${BASE}/collection/v1_0/requesttopay/${txId}`;
    const headers = {
        'Ocp-Apim-Subscription-Key': SUB_KEY,
        'Authorization': `Bearer ${token}`
    };
    const res = await axios.get(url, { headers });
    return res.data;
}

/**
 * POST /create-payment
 * body: { phoneNumber, amount, currency, externalId, payerMessage, payeeNote }
 * Response: { ok:true, txId, statusCode, qrDataUrl }
 */
router.post('/create-payment', async (req, res) => {
    try {
        const { phoneNumber, amount, currency = 'EUR', externalId, payerMessage = '', payeeNote = '' } = req.body;
        if (!phoneNumber || !amount) return res.status(400).json({ ok: false, error: 'phoneNumber and amount required' });

        const amountStr = Number(amount).toFixed(2);
        const txId = uuidv4();

        const token = await getToken();
        if (!token) return res.status(500).json({ ok: false, error: 'Failed to get token' });

        const payload = {
            amount: amountStr,
            currency,
            externalId: externalId || `ext-${Date.now()}`,
            payer: {
                partyIdType: 'MSISDN',
                partyId: phoneNumber
            },
            payerMessage,
            payeeNote
        };

        const response = await requestToPay(token, txId, payload);

        // Build QR payload — keep it simple: JSON with txId + amount + externalId
        // The QR is just for your UI to scan and see the reference (you could encode a deep link if needed)
        const qrPayload = {
            txId,
            amount: amountStr,
            currency,
            externalId: payload.externalId,
            payer: payload.payer.partyId
        };
        const qrData = JSON.stringify(qrPayload);
        const qrDataUrl = await QRCode.toDataURL(qrData);

        res.status(200).json({
            ok: true,
            txId,
            statusCode: response.status,
            note: 'MTN accepted the request (202 means accepted). Watch for callback to your PROVIDER_CALLBACK_HOST.',
            qrDataUrl
        });
    } catch (err) {
        console.error('Direct RequestToPay error:', err.response ? err.response.data : err.message || err);
        const payload = err.response ? err.response.data : { message: err.message || String(err) };
        res.status(500).json({ ok: false, error: payload });
    }
});

/**
 * GET /status/:transactionId
 * returns the MTN requesttopay status
 */
router.get('/status/:transactionId', async (req, res) => {
    try {
        const txId = req.params.transactionId;
        const token = await getToken();
        if (!token) return res.status(500).json({ ok: false, error: 'Failed to obtain token' });

        const status = await getRequestToPay(txId, token);
        res.json({ ok: true, status });
    } catch (err) {
        console.error('getRequestToPay error:', err.response ? err.response.data : err.message || err);
        res.status(500).json({ ok: false, error: err.response ? err.response.data : err.message });
    }
});

// Callback endpoint for MTN to POST to
router.post('/callback', (req, res) => {
    console.log('MTN callback received at /api/collections/callback:', JSON.stringify(req.body, null, 2));
    // TODO: persist callback to DB; ensure idempotency
    res.status(200).send('OK');
});

module.exports = router;















