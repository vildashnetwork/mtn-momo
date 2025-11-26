// debug-mtn.js
const mtn = require('mtn-momo');
console.log('mtn-momo export keys:', Object.keys(mtn));
console.log('mtn-momo full export (shallow):', mtn && typeof mtn === 'object' ? Object.entries(mtn).slice(0, 10) : mtn);
