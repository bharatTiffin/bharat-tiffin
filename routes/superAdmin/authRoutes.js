// Authentication API (Super Admin)
const express = require('express');
const { registerSuperAdmin, loginSuperAdmin } = require('../../controllers/superAdmin/adminAuthController');

const router = express.Router();

router.post('/register', registerSuperAdmin);
router.post('/login', loginSuperAdmin);

module.exports = router;
