const express = require("express")
const router = express.Router()
const {
    getMealDeliveryHistory, getTiffinDeductionHistory, updateDeliveryStatus,closeTiffinModal,getDeliverUserData,notifyCustomerTiffin,getDeliveryDetails,getNotCollectedDeliveriesByUserId,updateDeliveryCollectionStatus,clearTiffinModal
} = require("../../controllers/user/mealController")

const { auth,isDeliveryBoy,isCustomer } = require("../../middlewares/auth")
const {tenantMiddleware}= require("../../middlewares/tenantMiddleware")

router.get("/getDeliverUserData", auth,isDeliveryBoy,tenantMiddleware,getDeliverUserData)
router.post("/notifyCustomerTiffin", auth,tenantMiddleware,notifyCustomerTiffin)
router.post("/updateDeliveryStatus", auth,tenantMiddleware,updateDeliveryStatus)
router.post("/closeTiffinModal", auth,tenantMiddleware,closeTiffinModal)
router.post("/getDeliveryDetails", auth,isCustomer,tenantMiddleware,getDeliveryDetails)
router.get("/getNotCollectedDeliveriesByUserId", auth,isDeliveryBoy,tenantMiddleware,getNotCollectedDeliveriesByUserId)
router.post("/collectionStatus", auth,tenantMiddleware,updateDeliveryCollectionStatus)
router.post("/collectionStatus", auth,tenantMiddleware,updateDeliveryCollectionStatus)

router.get('/delivery/history',tenantMiddleware,auth,getMealDeliveryHistory);
router.get('/deduction-history', tenantMiddleware, auth, getTiffinDeductionHistory);

router.put("/clear-tiffin-modal", auth,tenantMiddleware, clearTiffinModal);





module.exports = router;
