const mongoose = require('mongoose');
const express = require("express");
const multer = require("multer");
const cloudinary = require("cloudinary").v2;
const asyncHandler = require("express-async-handler");
const TenantSchema = require("../../models/superAdmin/Tenants"); // no .js needed in CommonJS
const fs = require("fs");
const dotenv = require("dotenv");
// const redisClient = require("../../config/redisClient")


dotenv.config();

cloudinary.config({
  cloud_name: process.env.APP_CLOUDINARY_CLOUD_NAME,
  api_key: process.env.APP_CLOUDINARY_API_KEY,
  api_secret: process.env.APP_CLOUDINARY_SECRET_KEY,
});

// const uploadMultiple = asyncHandler(async (req, res, next) => {
//   try {
//         const images = req.files;
//         const imageurls = [];
        
//         for (const image of images) {
//           const result = await cloudinary.uploader.upload(image.path, {
//             resource_type: "auto",
//           });
//           imageurls.push(result.secure_url);
//         }
        
//         // Find tenant by ID in state DB
//         const tenant = await TenantSchema.model("Tenant", require("../../models/superAdmin/Tenants"))
//           .findOne({ tenantId: req.user.tenantId });
        
//         console.log("tenant: ",tenant);
//         if (!tenant) {
//           return res.status(404).json({ success: false, message: "Tenant not found" });
//         }
        
//         // Push new image URLs to the array
//         tenant.imageUrl.push(...imageurls);
//         await tenant.save();
        
//         res.status(200).json({
//           success: true,
//           message: "Images uploaded and saved successfully",
//           images: imageurls
//         });
//   } catch (error) {
//     console.error("Error during Cloudinary upload:", error);
//     res
//       .status(500)
//       .send(`Internal error at: uploadMultiple.js - ${error.message}`);
//   }
// });


const uploadMultiple = asyncHandler(async (req, res, next) => {
  try {
    const stateName = req.header("stateName");
    console.log("Now removing the cache for this state!");
    // const cacheKey2 = `tenants:${stateName}`; // Unique cache key for Redis
    // if(cacheKey2){
        // await redisClient.del(cacheKey2);
        // console.log(`Deleted cache for tenant: ${stateName}`);
    // }

    const images = req.files;
    const imageInfos = [];

    for (const image of images) {
      const result = await cloudinary.uploader.upload(image.path, {
        resource_type: "auto",
      });

      imageInfos.push({
        url: result.secure_url,
        public_id: result.public_id
      });
    }

    const tenant = await TenantSchema.model("Tenant", require("../../models/superAdmin/Tenants"))
      .findOne({ tenantId: req.user.tenantId });

    if (!tenant) {
      return res.status(404).json({ success: false, message: "Tenant not found" });
    }

    tenant.imageUrl.push(...imageInfos);
    await tenant.save();

    res.status(200).json({
      success: true,
      message: "Images uploaded and saved successfully",
      images: imageInfos
    });
  } catch (error) {
    console.error("Error during Cloudinary upload:", error);
    res.status(500).send(`Internal error at: uploadMultiple.js - ${error.message}`);
  }
});

const deleteImage = asyncHandler(async (req, res) => {
  const stateName = req.header("stateName");
  console.log("Now removing the cache for this state!");
  // const cacheKey2 = `tenants:${stateName}`; // Unique cache key for Redis
  // if(cacheKey2){
  //     await redisClient.del(cacheKey2);
  //     console.log(`Deleted cache for tenant: ${stateName}`);
  // }

  const { public_id } = req.body;
  console.log("Delting image of public_id: ",public_id);

  if (!public_id) {
    return res.status(400).json({ success: false, message: "public_id is required" });
  }

  try {
    // Delete image from Cloudinary
    await cloudinary.uploader.destroy(public_id);

    // Remove from tenant DB
    const tenant = await TenantSchema.model("Tenant", require("../../models/superAdmin/Tenants"))
      .findOne({ tenantId: req.user.tenantId });

    if (!tenant) {
      return res.status(404).json({ success: false, message: "Tenant not found" });
    }

    tenant.imageUrl = tenant.imageUrl.filter(img => img.public_id !== public_id);
    await tenant.save();

    res.status(200).json({
      success: true,
      message: "Image deleted successfully",
      public_id
    });
  } catch (error) {
    console.error("Error deleting image:", error);
    res.status(500).send(`Internal error at: deleteImage.js - ${error.message}`);
  }
});




const getAllImages = asyncHandler(async (req, res) => {
  try {

    console.log("Hii")
    console.log("req: ",req.user);

    // Find tenant by tenantId from authenticated user
    const tenant = await TenantSchema.model("Tenant", require("../../models/superAdmin/Tenants"))
      .findOne({ tenantId: req.user.tenantId });

    if (!tenant) {
      return res.status(404).json({ success: false, message: "Tenant not found" });
    }

    res.status(200).json({
      success: true,
      images: tenant.imageUrl || [],
    });
  } catch (error) {
    console.error("Error fetching tenant images:", error);
    res.status(500).send(`Internal error at: getAllImages.js - ${error.message}`);
  }
});



module.exports = { uploadMultiple, getAllImages,deleteImage };
