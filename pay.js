require('dotenv').config();
const express = require('express');
const bodyParser = require('body-parser');
const axios = require('axios');
const { v4: uuidv4 } = require('uuid');

const app = express();
const PORT = process.env.PORT || 3000;

app.use(bodyParser.json());
app.use(express.static('public'));

// MTN API config
const MTN_USER_ID = process.env.MTN_USER_ID;
const MTN_API_KEY = process.env.MTN_API_KEY;
const SUBSCRIPTION_KEY = process.env.COLLECTIONS_PRIMARY_KEY;
const CALLBACK_HOST = process.env.PROVIDER_CALLBACK_HOST;

const MTN_BASE_URL = "https://sandbox.momodeveloper.mtn.com/collection/v1_0"; // Change to production URL when live

// Get OAuth token
async function getAccessToken() {
    const auth = Buffer.from(`${MTN_USER_ID}:${MTN_API_KEY}`).toString('base64');
    const res = await axios.post(
        "https://sandbox.momodeveloper.mtn.com/collection/token/",
        null,
        {
            headers: {
                Authorization: `Basic ${auth}`,
                'Ocp-Apim-Subscription-Key': SUBSCRIPTION_KEY
            }
        }
    );
    return res.data.access_token;
}

// Initiate Payment
app.post('/api/collections/create-payment', async (req, res) => {
    const { phoneNumber, amount, currency = 'EUR', externalId, payerMessage, payeeNote } = req.body;
    const referenceId = uuidv4();

    try {
        const token = await getAccessToken();

        const response = await axios.post(
            `${MTN_BASE_URL}/requesttopay`,
            {
                amount,
                currency,
                externalId,
                payer: { partyIdType: "MSISDN", partyId: phoneNumber },
                payerMessage,
                payeeNote
            },
            {
                headers: {
                    Authorization: `Bearer ${token}`,
                    'X-Reference-Id': referenceId,
                    'X-Target-Environment': 'production', // Change to 'sandbox' for testing
                    'Ocp-Apim-Subscription-Key': SUBSCRIPTION_KEY,
                    'Content-Type': 'application/json'
                }
            }
        );

        res.json({ ok: true, txId: referenceId, statusCode: response.status, note: "Payment request sent." });
    } catch (err) {
        console.error(err.response?.data || err.message);
        res.status(500).json({ ok: false, error: err.response?.data || err.message });
    }
});

// Get Payment Status
app.get('/api/collections/status/:transactionId', async (req, res) => {
    const { transactionId } = req.params;

    try {
        const token = await getAccessToken();

        const response = await axios.get(
            `${MTN_BASE_URL}/requesttopay/${transactionId}`,
            {
                headers: {
                    Authorization: `Bearer ${token}`,
                    'X-Target-Environment': 'production',
                    'Ocp-Apim-Subscription-Key': SUBSCRIPTION_KEY
                }
            }
        );

        res.json({ ok: true, status: response.data });
    } catch (err) {
        console.error(err.response?.data || err.message);
        res.status(500).json({ ok: false, error: err.response?.data || err.message });
    }
});

// Get Account Balance LT65233158O9PO0006
app.get('/api/collections/balance', async (req, res) => {
    try {
        const token = await getAccessToken();

        const response = await axios.get(
            `${MTN_BASE_URL}/account/balance`,
            {
                headers: {
                    Authorization: `Bearer ${token}`,
                    'X-Target-Environment': 'production',
                    'Ocp-Apim-Subscription-Key': SUBSCRIPTION_KEY
                }
            }
        );

        res.json({ ok: true, balance: response.data });
    } catch (err) {
        console.error(err.response?.data || err.message);
        res.status(500).json({ ok: false, error: err.response?.data || err.message });
    }
});

// Callback endpoint for MTN to post updates
app.post('/api/collections/callback', (req, res) => {
    console.log('MTN Callback received:', req.body);
    res.sendStatus(200);
});

app.listen(PORT, () => {
    console.log(`Server running on http://localhost:${PORT}`);
});
