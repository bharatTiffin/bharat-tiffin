const express = require("express");
const {verifyAdmin} = require("../../middlewares/adminAuth")
const {tenantMiddleware} = require("../../middlewares/tenantMiddleware")
const {renewCustomerPlan,getAllCustomers,updateCustomerCreditAndPayment } = require("../../controllers/admin/customerController")
const router = express.Router();

router.get("/getAllCustomers",verifyAdmin,tenantMiddleware,getAllCustomers)
router.put("/updateCustomerCreditAndPayment", verifyAdmin, tenantMiddleware, updateCustomerCreditAndPayment);

router.post("/renewCustomer",verifyAdmin,tenantMiddleware,renewCustomerPlan)

module.exports = router;