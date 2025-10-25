const Tenant = require("../../models/superAdmin/Tenants");
const asyncHandler = require("express-async-handler");
const { connectToStateDB } = require("../../config/database")
// const GuestUserSchema = require("../../models/superAdmin/GuestUsers");
const GuestUserModel = require("../../models/superAdmin/GuestUsers");
const mongoose = require("mongoose");

// 📌 Guest view count increment
const guestView = asyncHandler(async (req, res) => {
  const { tenantId } = req.params;

  await Tenant.updateOne(
    { tenantId: tenantId },
    { $inc: { "views.publicViews": 1 } }
  );
  res.status(200).json({ success: true, message: "Public view recorded" });
});

const userView = asyncHandler(async (req, res) => {
  const { tenantId } = req.params;
  const userId = req.user.guestUserId;
  console.log("userId: ", userId);
  console.log("tenantId: ", tenantId);

  let tenant = await Tenant.findOne({ tenantId }).lean();

  // If tenant doesn't exist, create it with initial views structure
  if (!tenant) {
    tenant = await Tenant.create({
      tenantId,
      views: { publicViews: 0, userViews: [], calls: [] },
    });
  }

  // Ensure views and userViews arrays exist
  if (!tenant.views) {
    tenant.views = { publicViews: 0, userViews: [], calls: [] };
  }
  if (!tenant.views.userViews) {
    tenant.views.userViews = [];
  }

  // Check if userId already exists in userViews
  const userViewExists = tenant.views.userViews.some(
    (view) => view.userId?.toString() === userId.toString()
  );

  if (userViewExists) {
    // Update createdAt if userId exists
    await Tenant.updateOne(
      { tenantId, "views.userViews.userId": userId },
      { $set: { "views.userViews.$.createdAt": new Date() } }
    );
  } else {
    // Otherwise, push a new entry
    await Tenant.updateOne(
      { tenantId },
      { $push: { "views.userViews": { userId, createdAt: new Date() } } }
    );
  }

  console.log("successfully view recorded");
  res.status(200).json({ success: true, message: "User view recorded" });
});

const userCall = asyncHandler(async (req, res) => {
  const { tenantId } = req.params;
  const userId = req.user.guestUserId;
  console.log("userId: ", userId);
  console.log("tenantId: ", tenantId);

  let tenant = await Tenant.findOne({ tenantId }).lean();

  if (!tenant) {
    tenant = await Tenant.create({
      tenantId,
      views: { publicViews: 0, userViews: [], calls: [] },
    });
  }

  // Ensure views and calls exist
  if (!tenant.views) {
    tenant.views = { publicViews: 0, userViews: [], calls: [] };
  }
  if (!tenant.views.calls) {
    tenant.views.calls = [];
  }

  const userCallExists = tenant.views.calls.some(
    (call) => call.userId?.toString() === userId.toString()
  );

  if (userCallExists) {
    await Tenant.updateOne(
      { tenantId, "views.calls.userId": userId },
      { $set: { "views.calls.$.createdAt": new Date() } }
    );
  } else {
    await Tenant.updateOne(
      { tenantId },
      {
        $push: { "views.calls": { userId, createdAt: new Date() } },
      }
    );
  }
  console.log("phoneNumber: tenant.contact: ",tenant.contact)
  console.log("successfuly call recorded")
  res.status(200).json({ success: true, message: "User call recorded", phoneNumber: tenant.contact });
});



// // 📌 Utility function to get date ranges
// const getDateRange = (filter) => {
//   const now = new Date();
//   let start, end;

//   switch (filter) {
//     case "today":
//       start = new Date(now.setHours(0, 0, 0, 0));
//       end = new Date();
//       break;
//     case "yesterday":
//       start = new Date(now.setDate(now.getDate() - 1));
//       start.setHours(0, 0, 0, 0);
//       end = new Date(start);
//       end.setHours(23, 59, 59, 999);
//       break;
//     case "week":
//       const day = now.getDay();
//       start = new Date(now.setDate(now.getDate() - day));
//       start.setHours(0, 0, 0, 0);
//       end = new Date();
//       break;
//     case "month":
//       start = new Date(now.getFullYear(), now.getMonth(), 1);
//       end = new Date();
//       break;
//     default:
//       start = null;
//       end = null;
//   }

//   return { start, end };
// };


// const getAnalytics = asyncHandler(async (req, res) => {
//   const { tenantId } = req.params;
//   const { filter, stateName } = req.query;

//   console.log("tenantId: ",tenantId);
//   console.log("filter: ",filter);
//   console.log("stateName: ",stateName);
//   const User = GuestUserModel;
//   const stateConnection = await connectToStateDB(stateName || "Chandigarh");

//   const tenant = await Tenant.findById(tenantId).lean();
//   if (!tenant) {
//     return res.status(404).json({ success: false, message: "Tenant not found" });
//   }

//   const { start, end } = getDateRange(filter);

//   // 📌 Count guest public views
//   const publicViews = tenant.views.publicViews;

//   // 📌 Filter user views and calls
//   const userViews = start
//     ? tenant.views.userViews.filter(v => new Date(v.createdAt) >= start && new Date(v.createdAt) <= end)
//     : tenant.views.userViews;

//   const calls = start
//     ? tenant.views.calls.filter(c => new Date(c.createdAt) >= start && new Date(c.createdAt) <= end)
//     : tenant.views.calls;

//   // 📌 Fetch user details from correct state DB
//   const userViewIds = userViews.map(v => v.userId);
//   const callUserIds = calls.map(c => c.userId);

//   // const usersInViews = await User.find({ _id: { $in: userViewIds } }, "name email contact").lean();
//   // const usersInCalls = await User.find({ _id: { $in: callUserIds } }, "name email contact").lean();
//   const usersInViews = await User.find({ _id: { $in: userViewIds } }, "name email contact").lean();
// const usersInCalls = await User.find({ _id: { $in: callUserIds } }, "name email contact").lean();


//   // 📌 Attach user info back if needed
//   const userViewsDetailed = userViews.map(view => ({
//     ...view,
//     user: usersInViews.find(u => u._id.toString() === view.userId.toString())
//   }));

//   const callsDetailed = calls.map(call => ({
//     ...call,
//     user: usersInCalls.find(u => u._id.toString() === call.userId.toString())
//   }));

//   res.status(200).json({
//     success: true,
//     data: {
//       publicViews,
//       userViewsCount: userViews.length,
//       callsCount: calls.length,
//       userViews: userViewsDetailed,
//       calls: callsDetailed,
//     }
//   });
// });


// 📌 Utility function to get date ranges
const getDateRange = (filter) => {
  const now = new Date();
  let start, end;

  switch (filter) {
    case "today":
      start = new Date(now.setHours(0, 0, 0, 0));
      end = new Date();
      break;
    case "yesterday":
      start = new Date(now.setDate(now.getDate() - 1));
      start.setHours(0, 0, 0, 0);
      end = new Date(start);
      end.setHours(23, 59, 59, 999);
      break;
    case "week":
      const day = now.getDay();
      start = new Date(now.setDate(now.getDate() - day));
      start.setHours(0, 0, 0, 0);
      end = new Date();
      break;
    case "month":
      start = new Date(now.getFullYear(), now.getMonth(), 1);
      end = new Date();
      break;
    default:
      start = null;
      end = null;
  }

  return { start, end };
};

const getAnalytics = asyncHandler(async (req, res) => {
  const { tenantId } = req.params;
  const { filter } = req.query;

  console.log("tenantId: ", tenantId);
  console.log("filter: ", filter);

  const tenant = await Tenant.findById(tenantId).lean();
  if (!tenant) {
    return res.status(404).json({ success: false, message: "Tenant not found" });
  }

  const { start, end } = getDateRange(filter);

  // 📌 Get publicViews count
  const publicViews = tenant.views.publicViews;

  // 📌 Filter userViews and calls by date range
  const userViews = start
    ? tenant.views.userViews.filter(v => new Date(v.createdAt) >= start && new Date(v.createdAt) <= end)
    : tenant.views.userViews;

  const calls = start
    ? tenant.views.calls.filter(c => new Date(c.createdAt) >= start && new Date(c.createdAt) <= end)
    : tenant.views.calls;

  // 📌 Fetch corresponding GuestUsers by _id (not userId field — it's the Mongo ObjectId)
  const userViewIds = userViews.map(v => v.userId);
  const callUserIds = calls.map(c => c.userId);

  const usersInViews = await GuestUserModel.find({ _id: { $in: userViewIds } }, "name email contact").lean();
  const usersInCalls = await GuestUserModel.find({ _id: { $in: callUserIds } }, "name email contact").lean();

  // 📌 Attach user info back to each view and call
  const userViewsDetailed = userViews.map(view => ({
    ...view,
    user: usersInViews.find(u => u._id.toString() === view.userId.toString()) || null
  }));

  const callsDetailed = calls.map(call => ({
    ...call,
    user: usersInCalls.find(u => u._id.toString() === call.userId.toString()) || null
  }));

  // 📌 Send final response
  res.status(200).json({
    success: true,
    data: {
      publicViews,
      userViewsCount: userViews.length,
      callsCount: calls.length,
      userViews: userViewsDetailed,
      calls: callsDetailed,
    }
  });
});


module.exports = {
  guestView,
  userView,
  userCall,
  getAnalytics
};
