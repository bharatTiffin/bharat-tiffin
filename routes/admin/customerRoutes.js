const express = require("express");
const {verifyAdmin} = require("../../middlewares/adminAuth")
const {tenantMiddleware} = require("../../middlewares/tenantMiddleware")
const {getAllCustomers,updateCustomerCreditAndPayment } = require("../../controllers/admin/customerController")
const router = express.Router();

router.get("/getAllCustomers",verifyAdmin,tenantMiddleware,getAllCustomers)
router.put("/updateCustomerCreditAndPayment", verifyAdmin, tenantMiddleware, updateCustomerCreditAndPayment);

module.exports = router;