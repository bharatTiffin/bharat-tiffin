const express = require("express")
const router = express.Router()
const {
    getDeliveryUsers,getTiffinSystemCustomers,assignDelivery,getAllDeliveries
} = require("../../controllers/admin/deliveryController")

const { tenantMiddleware } = require("../../middlewares/tenantMiddleware")
const {verifyAdmin} = require("../../middlewares/adminAuth")

// get all deliviires users
router.get("/getDeliveryUsers",verifyAdmin,tenantMiddleware, getDeliveryUsers)
router.get("/getTiffinUserCustomer",verifyAdmin,tenantMiddleware,getTiffinSystemCustomers)

router.post("/assignDeliveries",verifyAdmin,tenantMiddleware,assignDelivery)
router.get("/getAllDeliveries",verifyAdmin,tenantMiddleware,getAllDeliveries)

module.exports = router