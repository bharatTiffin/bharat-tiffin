const express = require("express");
const {verifyAdmin} = require("../../middlewares/adminAuth")
const {tenantMiddleware} = require("../../middlewares/tenantMiddleware")
const {updateCustomerValidity,getRepeatedCustomers,renewCustomerPlan,getAllCustomers,updateCustomerCreditAndPayment,updateCustomerCompanionCount,getTotalCustomersCount } = require("../../controllers/admin/customerController")
const router = express.Router();

router.get("/getAllCustomers",verifyAdmin,tenantMiddleware,getAllCustomers)
router.get("/getTotalCustomersCount",verifyAdmin,tenantMiddleware,getTotalCustomersCount)
router.put("/updateCustomerCreditAndPayment", verifyAdmin, tenantMiddleware, updateCustomerCreditAndPayment);
router.put("/updateCustomerCompanionCount", verifyAdmin, tenantMiddleware, updateCustomerCompanionCount);
router.post("/renewCustomer",verifyAdmin,tenantMiddleware,renewCustomerPlan)
router.post('/get-repeated-customers',verifyAdmin, tenantMiddleware, getRepeatedCustomers);
router.put("/updateCustomerValidity", verifyAdmin, tenantMiddleware, updateCustomerValidity); 
module.exports = router;