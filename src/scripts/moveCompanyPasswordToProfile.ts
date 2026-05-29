/**
 * Script to move "Change Company Password" from "Company" module to "Company Profile" module
 */

import mongoose from "mongoose";
import { Permission } from "../models/permissionModel";
import dotenv from "dotenv";

// Load environment variables
dotenv.config();

const moveCompanyPasswordToProfile = async () => {
  try {
    // Connect to MongoDB
    const mongoUri = process.env.DATABASE_URL || process.env.MONGO_URI || "";
    if (!mongoUri) {
      throw new Error("DATABASE_URL or MONGO_URI is not defined in environment variables");
    }

    await mongoose.connect(mongoUri);
    console.log("✅ Connected to MongoDB");

    // Update "Change Company Password" permissions from "Company" to "Company Profile"
    const companyPasswordUpdate = await Permission.updateMany(
      {
        permissionName: { $in: ["company_changes_password", "supervisor_company_changes_password"] },
        isDeleted: 0,
      },
      {
        $set: {
          "en.moduleName": "Company Profile",
          "ar.moduleName": "ملف الشركة",
          "hi.moduleName": "कंपनी प्रोफ़ाइल",
          "ur.moduleName": "کمپنی پروفائل",
        },
      }
    );
    console.log(`✅ Updated ${companyPasswordUpdate.modifiedCount} "Change Company Password" permissions`);

    console.log("\n✅ Module name updated from 'Company' to 'Company Profile' successfully!");
    
    // Verify the changes
    console.log("\n📋 Verifying changes...");
    const updatedPermissions = await Permission.find({
      permissionName: {
        $in: [
          "company_changes_password",
          "supervisor_company_changes_password",
        ],
      },
      isDeleted: 0,
    }).select("permissionName en.showName en.moduleName");

    updatedPermissions.forEach((perm: any) => {
      console.log(`  - ${perm.permissionName}: "${perm.en.showName}" → Module: "${perm.en.moduleName}"`);
    });

    await mongoose.disconnect();
    console.log("\n✅ Disconnected from MongoDB");
    process.exit(0);
  } catch (error) {
    console.error("❌ Error updating permission module name:", error);
    await mongoose.disconnect();
    process.exit(1);
  }
};

// Run the script
moveCompanyPasswordToProfile();
