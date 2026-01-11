const express = require("express")
const router = express.Router()
const {
    getSelfDeliveries,getDeliveryUsers,getTiffinSystemCustomers,assignDelivery,getAllDeliveries,deleteDelivery,refundCredits,adminReportMissedTiffins
} = require("../../controllers/admin/deliveryController")

const { tenantMiddleware } = require("../../middlewares/tenantMiddleware")
const {verifyAdmin} = require("../../middlewares/adminAuth")
const {auth,isDeliveryBoy} = require("../../middlewares/auth")

// get all deliviires users
router.get("/getDeliveryUsers",verifyAdmin,tenantMiddleware, getDeliveryUsers)
router.get("/getTiffinUserCustomer",verifyAdmin,tenantMiddleware,getTiffinSystemCustomers)

router.post("/assignDeliveries",verifyAdmin,tenantMiddleware,assignDelivery)
router.get("/getAllDeliveries",verifyAdmin,tenantMiddleware,getAllDeliveries)
router.delete("/deleteDelivery/delete/:deliveryId/:customerId/:id",verifyAdmin,tenantMiddleware,deleteDelivery)
router.get("/adminReportMissedTiffins",verifyAdmin,tenantMiddleware,adminReportMissedTiffins)
router.post("/refundCredits",verifyAdmin,tenantMiddleware,refundCredits)

router.get("/getSelfDeliveries",verifyAdmin,tenantMiddleware,getSelfDeliveries)


module.exports = router