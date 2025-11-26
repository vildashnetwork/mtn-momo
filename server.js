// server.js
require('dotenv').config();
const express = require('express');
const bodyParser = require('body-parser');
const collectionsRoutes = require('./routes/collections.js');

const app = express();
const PORT = process.env.PORT || 3000;

app.use(bodyParser.json());
app.use(bodyParser.urlencoded({ extended: true }));

// serve static UI
app.use(express.static('public'));

// API routes
app.use('/api/collections', collectionsRoutes);

// homepage serving public/index.html
app.get('/', (req, res) => {
    res.sendFile(__dirname + '/public/index.html');
});

app.listen(PORT, () => {
    console.log(`MTN MoMo Starter running at http://localhost:${PORT}`);
});









