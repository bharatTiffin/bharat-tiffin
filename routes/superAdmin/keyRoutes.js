// Authentication API (Super Admin)
const express = require('express');
const { razorpaykeyId } = require('../../controllers/superAdmin/keyController');

const router = express.Router();

router.get('/get-razorpay-key', razorpaykeyId);

module.exports = router;
