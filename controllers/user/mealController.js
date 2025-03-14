// const Credit = require("../models/Credit");
// const MealPlan = require("../models/MealPlan");
const Tenant = require("../../models/superAdmin/Tenants");
const GuestUser = require("../../models/superAdmin/GuestUsers");
const mealPlanSchema = require("../../models/stateSpecific/MealPlan");
const mealCreditSchema = require("../../models/stateSpecific/Credit");
const { connectToStateDB } = require("../../config/database");
const jwt = require("jsonwebtoken");

const mongoose = require('mongoose');



// const purchaseMealPlan = async (req, res) => {
//     try {
//       const { tenantId,mealPlanId } = req.body;
//       const guestUserId = req.user.id;
//       const stateName = req.header("stateName");
  
//       if (!tenantId || !guestUserId || !stateName) {
//         console.log("tenantId",tenantId);
//         console.log("guestUserId",guestUserId);
//         console.log("stateName",stateName);
//         return res.status(400).json({ success: false, message: "Missing required parameters" });
//       }
  
//       // Step 1: Get Guest User from Super Admin DB
//       const guestUser = await GuestUser.findById(guestUserId);
//       if (!guestUser) {
//         return res.status(404).json({ success: false, message: "Guest user not found" });
//       }
  
//       const { email, password, role, name, address, contact, mealPreferences, fcmToken } = guestUser;
  
//       // Step 2: Handle Past User (If tenantId is not null, means user has past)
//       if (guestUser.tenantId) {
//         console.log("Handling Past History of User!")
//         const oldTenant = await Tenant.findOne({ _id: guestUser.tenantId });
//         if (oldTenant) {
//           const oldStateName = oldTenant.stateName;
//           const oldDBConnection = req.getDBConnection(oldStateName, guestUser.tenantId);
  
//           const OldUser = oldDBConnection.model("User", UserSchema);
//           await OldUser.deleteOne({ email });
//         }
//       }
  
//       // Step 3: Create New User in the Current State DB
//       const UserSchema = require("../../models/stateSpecific/User");
//       const User = req.dbConnection.model("User", UserSchema);
//     //   const stateDBConnection = req.getDBConnection(stateName, tenantId);
//     //   const User = stateDBConnection.model("User", UserSchema);
  
//       const newUser = new User({
//         tenantId,
//         state: stateName,
//         email,
//         password,
//         role,
//         name,
//         address,
//         contact,
//         mealPreferences,
//         fcmToken
//       });
  
//       await newUser.save();
  
//       // Step 4: Update GuestUser in Super Admin DB with new state & tenantId
//       guestUser.tenantId = tenantId;
//       guestUser.state = stateName;
//       await guestUser.save();
  
//        // Step 5: Initialize Credit Model with Meal Plan Details
//         const CreditSchema = require("../../models/stateSpecific/Credit");
//         const MealPlanSchema = require("../../models/stateSpecific/MealPlan");
//         const MealPlan = req.dbConnection.model("MealPlan", MealPlanSchema);
//         const Credit = req.dbConnection.model("Credit", CreditSchema);


//        // Fetch the new meal plan details
//        const newMealPlan = await MealPlan.findById(mealPlanId);
//        if (!newMealPlan) {
//            return res.status(404).json({ success: false, message: "Meal Plan not found." });
//        }

//        const expiryDate = new Date();
//        expiryDate.setDate(expiryDate.getDate() + newMealPlan.validity); // Setting meal plan expiry

//        const newCredit = new Credit({
//            tenantId:tenantId,
//            user: newUser._id,
//            mealPlan: mealPlanId,
//            availableCredits: newMealPlan.credits, // Reset available credits to plan credits
//            usedCredits: 0, // Reset used credits to zero
//            mealPlanValidity: newMealPlan.validity,
//            mealPlanExpiryDate: expiryDate,
//        });

//        await newCredit.save();

//        return res.status(201).json({ success: true, message: "Meal plan purchased successfully", user: newUser });
//     } catch (error) {
//       console.error("Error purchasing meal plan:", error);
//       return res.status(500).json({ success: false, message: "Server error while purchasing meal plan" });
//     }
//   };

// const purchaseMealPlan = async (req, res) => {
//   try {
//     const { tenantId,mealPlanId } = req.body;
//     const guestUserId = req.user.id;
//     const stateName = req.header("stateName");

//     if (!tenantId || !guestUserId || !stateName) {
//       console.log("tenantId",tenantId);
//       console.log("guestUserId",guestUserId);
//       console.log("stateName",stateName);
//       return res.status(400).json({ success: false, message: "Missing required parameters" });
//     }

//     // Step 1: Get Guest User from Super Admin DB
//     const guestUser = await GuestUser.findById(guestUserId);
//     if (!guestUser) {
//       return res.status(404).json({ success: false, message: "Guest user not found" });
//     }

//     const { email, password, role, name, address, contact, mealPreferences, fcmToken } = guestUser;

//     // Step 2: Handle Past User (If tenantId is not null, means user has past)
//     if (guestUser.tenantId) {
//       console.log("Handling Past History of User!");
//       const oldTenant = await Tenant.findById(guestUser.tenantId);

//       if (oldTenant) {
//         const oldStateName = oldTenant.stateName;
//         let oldDBConnection = req.dbConnection;

//         // If the state has changed, establish a new database connection
//         if (oldStateName !== stateName) {
//           oldDBConnection = await connectToStateDB(oldStateName);
//         }

//         // Access the User and Credit models in the previous state
//         const UserSchema = require("../../models/stateSpecific/User");
//         const CreditSchema = require("../../models/stateSpecific/Credit");
//         const OldUserModel = oldDBConnection.model("User", UserSchema);
//         const OldCreditModel = oldDBConnection.model("Credit", CreditSchema);

//         // Find and delete the old user
//         // const oldUser = await OldUserModel.findOne({ email });
//         const oldUser = await OldUserModel.findOne({ email, tenantId: guestUser.tenantId });

//         if (oldUser) {
//           const oldUserId = oldUser._id;
//           await OldUserModel.deleteOne({ _id: oldUserId });

//           // Delete the user's credits as well
//           await OldCreditModel.deleteOne({ user: oldUserId });
//         }
//       }
//     }

//     // Step 3: Create New User in the Current State DB
//     const UserSchema = require("../../models/stateSpecific/User");
//     const User = req.dbConnection.model("User", UserSchema);
//   //   const stateDBConnection = req.getDBConnection(stateName, tenantId);
//   //   const User = stateDBConnection.model("User", UserSchema);

//     const newUser = new User({
//       tenantId,
//       state: stateName,
//       email,
//       password,
//       role,
//       name,
//       address,
//       contact,
//       mealPreferences,
//       fcmToken
//     });

//     await newUser.save();

//     // Step 4: Update GuestUser in Super Admin DB with new state & tenantId
//     guestUser.tenantId = tenantId;
//     guestUser.state = stateName;
//     await guestUser.save();

//      // Step 5: Initialize Credit Model with Meal Plan Details
//       const CreditSchema = require("../../models/stateSpecific/Credit");
      // const MealPlanSchema = require("../../models/stateSpecific/MealPlan");
      // const MealPlan = req.dbConnection.model("MealPlan", MealPlanSchema);
//       const Credit = req.dbConnection.model("Credit", CreditSchema);


//      // Fetch the new meal plan details
//      const newMealPlan = await MealPlan.findById(mealPlanId);
//      if (!newMealPlan) {
//          return res.status(404).json({ success: false, message: "Meal Plan not found." });
//      }

//      const expiryDate = new Date();
//      expiryDate.setDate(expiryDate.getDate() + newMealPlan.validity); // Setting meal plan expiry

//      const newCredit = new Credit({
//          tenantId:tenantId,
//          user: newUser._id,
//          mealPlan: mealPlanId,
//          availableCredits: newMealPlan.credits, // Reset available credits to plan credits
//          usedCredits: 0, // Reset used credits to zero
//          mealPlanValidity: newMealPlan.validity,
//          mealPlanExpiryDate: expiryDate,
//      });

//      await newCredit.save();

//      return res.status(201).json({ success: true, message: "Meal plan purchased successfully", user: newUser });
//   } catch (error) {
//     console.error("Error purchasing meal plan:", error);
//     return res.status(500).json({ success: false, message: "Server error while purchasing meal plan" });
//   }
// };


const purchaseMealPlan = async (req, res) => {
  try {
    const { tenantId, mealPlanId } = req.body;
    const guestUserId = req.user.id;
    const stateName = req.header("stateName");

    if (!tenantId || !guestUserId || !stateName) {
      return res.status(400).json({ success: false, message: "Missing required parameters" });
    }

    // Step 1: Get Guest User from Super Admin DB
    const guestUser = await GuestUser.findById(guestUserId);
    if (!guestUser) {
      return res.status(404).json({ success: false, message: "Guest user not found" });
    }

    const { email, password, role, name, address, contact, mealPreferences, fcmToken } = guestUser;

    // Step 2: Handle Past User (If tenantId is not null, means user has past)
    if (guestUser.tenantId) {
      console.log("Handling Past History of User!");
      // const oldTenant = await Tenant.findById(guestUser.tenantId);
      // const oldTenant = await Tenant.findById(new mongoose.Types.ObjectId(tenantId));
      const oldTenant = await Tenant.findOne({ tenantId: new mongoose.Types.ObjectId(guestUser.tenantId) });

      console.log("OldTenant: ",oldTenant);

      if (oldTenant) {
        const oldStateName = oldTenant.stateName;
        let oldDBConnection = req.dbConnection;
        console.log("oldTenant: ",oldTenant)

        // If the state has changed, establish a new database connection
        if (oldStateName !== stateName) {
          console.log("Different state")
          oldDBConnection = await connectToStateDB(oldStateName);
        }

        // Access the User and Credit models in the previous state
        const UserSchema = require("../../models/stateSpecific/User");
        const CreditSchema = require("../../models/stateSpecific/Credit");
        const OldUserModel = oldDBConnection.model("User", UserSchema);
        const OldCreditModel = oldDBConnection.model("Credit", CreditSchema);
        
        // Find the old user
        // const oldUser = await OldUserModel.findOne({ email, tenantId: guestUser.tenantId });
        console.log("Line272")
        const oldUser = await OldUserModel.findOne({ email });
        console.log("OldUser: ",oldUser);


        if (oldUser) {
          console.log("Hii i am old user!")
          // return res.status(200).json({ success: true, message: "Meal plan purchased successfully" });

          const oldUserId = oldUser._id;

          // Fetch the user's credit entry
          let oldCredit = await OldCreditModel.findOne({ user: oldUserId });

          // **CASE 1: Same State, Same Tenant → Just Update Credit**
          if (oldStateName === stateName && guestUser.tenantId.toString() === tenantId.toString()) {
            console.log("handling first case!");
            if (oldCredit) {
              console.log("Same state & same tenant → Updating credit model...");
              oldCredit.mealPlan = mealPlanId;
              oldCredit.availableCredits = await getMealPlanCredits(mealPlanId,oldDBConnection);
              oldCredit.usedCredits = 0;
              oldCredit.mealPlanValidity = await getMealPlanValidity(mealPlanId,oldDBConnection);
              oldCredit.mealPlanExpiryDate = calculateExpiryDate(oldCredit.mealPlanValidity);
              await oldCredit.save();
              return res.status(200).json({ success: true, message: "Meal plan updated successfully" });
            }
          }

          // **CASE 2: Same State, Different Tenant → Update Tenant IDs & Credit**
          if (oldStateName === stateName && guestUser.tenantId.toString() !== tenantId.toString()) {
            console.log("handling Second case!");
            console.log("Same state & different tenant → Updating tenant IDs...");
            oldUser.tenantId = tenantId;
            guestUser.tenantId = tenantId;
            await guestUser.save();
            await oldUser.save();

            if (oldCredit) {
              oldCredit.tenantId = tenantId;
              oldCredit.mealPlan = mealPlanId;
              oldCredit.availableCredits = await getMealPlanCredits(mealPlanId,oldDBConnection);
              oldCredit.usedCredits = 0;
              oldCredit.mealPlanValidity = await getMealPlanValidity(mealPlanId,oldDBConnection);
              oldCredit.mealPlanExpiryDate = calculateExpiryDate(oldCredit.mealPlanValidity);
              await oldCredit.save();
            } else {
              // Create new Credit entry
              console.log("Create new Credit entry")
              await createNewCreditEntry(tenantId, oldUserId, mealPlanId, req.dbConnection);
            }

            return res.status(200).json({ success: true, message: "User tenant updated & meal plan linked" });
          }

          // **CASE 3: Different State → Delete Old User & Create New One**
          console.log("Handling third case")
          console.log("Different state → Deleting old user & creating new one...");
          await OldUserModel.deleteOne({ _id: oldUserId });
          if (oldCredit) {
            await OldCreditModel.deleteOne({ user: oldUserId });
          }
        }
      }
    }

    // Step 3: Create New User in the Current State DB
    const UserSchema = require("../../models/stateSpecific/User");
    const User = req.dbConnection.model("User", UserSchema);

    const newUser = new User({
      tenantId,
      state: stateName,
      email,
      password,
      role,
      name,
      address,
      contact,
      mealPreferences,
      fcmToken
    });

    await newUser.save();

    // Step 4: Update GuestUser in Super Admin DB with new state & tenantId
    guestUser.tenantId = tenantId;
    guestUser.state = stateName;
    await guestUser.save();

    const guestToken = jwt.sign(
          { email, id: guestUser._id, role: guestUser.role, tenantId: guestUser.tenantId || null },
          process.env.JWT_SECRET,
          { expiresIn: "12h" }
        );

    // Step 5: Initialize Credit Model with Meal Plan Details
    await createNewCreditEntry(tenantId, newUser._id, mealPlanId, req.dbConnection);

    return res.status(201).json({ success: true,newToken:guestToken, message: "Meal plan purchased successfully", user: newUser });
  } catch (error) {
    console.error("Error purchasing meal plan:", error);
    return res.status(500).json({ success: false, message: "Server error while purchasing meal plan" });
  }
};

/**
 * Fetches the number of credits from the meal plan.
 */
const getMealPlanCredits = async (mealPlanId,dbConnection) => {
  const MealPlanSchema = require("../../models/stateSpecific/MealPlan");
  const MealPlan = dbConnection.model("MealPlan", MealPlanSchema);
  const mealPlan = await MealPlan.findById(mealPlanId);
  return mealPlan ? mealPlan.credits : 0;
};

/**
 * Fetches the validity period from the meal plan.
 */
const getMealPlanValidity = async (mealPlanId,dbConnection) => {
  const MealPlanSchema = require("../../models/stateSpecific/MealPlan");
  const MealPlan = dbConnection.model("MealPlan", MealPlanSchema);
  const mealPlan = await MealPlan.findById(mealPlanId);
  return mealPlan ? mealPlan.validity : 0;
};

/**
 * Calculates the expiration date for a meal plan.
 */
const calculateExpiryDate = (validity) => {
  const expiryDate = new Date();
  expiryDate.setDate(expiryDate.getDate() + validity);
  return expiryDate;
};

/**
 * Creates a new credit entry.
 */
const createNewCreditEntry = async (tenantId, userId, mealPlanId, dbConnection) => {
  const CreditSchema = require("../../models/stateSpecific/Credit");
  const Credit = dbConnection.model("Credit", CreditSchema);
  const credits = await getMealPlanCredits(mealPlanId,dbConnection);
  const validity = await getMealPlanValidity(mealPlanId,dbConnection);
  const expiryDate = calculateExpiryDate(validity);

  const newCredit = new Credit({
    tenantId,
    user: userId,
    mealPlan: mealPlanId,
    availableCredits: credits,
    usedCredits: 0,
    mealPlanValidity: validity,
    mealPlanExpiryDate: expiryDate,
  });

  await newCredit.save();
};



module.exports = { purchaseMealPlan };
