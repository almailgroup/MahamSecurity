/**
 * Script to update permission module names
 * 
 * Changes:
 * 1. "Change Employee Password" - from "Employee Management" to "Guard Type"
 * 2. "Change Site Password" - from "Site Management" to "Site"
 * 3. "Change Supervisor Password" - from "Supervisor Management" to "Supervisor"
 */

import mongoose from "mongoose";
import { Permission } from "../models/permissionModel";
import dotenv from "dotenv";

// Load environment variables
dotenv.config();

const updatePermissionModuleNames = async () => {
  try {
    // Connect to MongoDB
    const mongoUri = process.env.DATABASE_URL || process.env.MONGO_URI || "";
    if (!mongoUri) {
      throw new Error("DATABASE_URL or MONGO_URI is not defined in environment variables");
    }

    await mongoose.connect(mongoUri);
    console.log("✅ Connected to MongoDB");

    // Update "Change Employee Password" permissions
    const guardPasswordUpdate = await Permission.updateMany(
      {
        permissionName: { $in: ["guard_changes_password", "supervisor_guard_changes_password"] },
        isDeleted: 0,
      },
      {
        $set: {
          "en.moduleName": "Guard Type",
          "ar.moduleName": "نوع الموظف",
          "hi.moduleName": "कर्मचारी प्रकार",
          "ur.moduleName": "ملازم کی قسم",
        },
      }
    );
    console.log(`✅ Updated ${guardPasswordUpdate.modifiedCount} "Change Employee Password" permissions`);

    // Update "Change Site Password" permissions
    const sitePasswordUpdate = await Permission.updateMany(
      {
        permissionName: { $in: ["site_changes_password", "supervisor_site_changes_password"] },
        isDeleted: 0,
      },
      {
        $set: {
          "en.moduleName": "Site",
          "ar.moduleName": "الموقع",
          "hi.moduleName": "साइट",
          "ur.moduleName": "سائٹ",
        },
      }
    );
    console.log(`✅ Updated ${sitePasswordUpdate.modifiedCount} "Change Site Password" permissions`);

    // Update "Change Supervisor Password" permissions
    const supervisorPasswordUpdate = await Permission.updateMany(
      {
        permissionName: { $in: ["supervisor_changes_password", "supervisor_supervisor_changes_password"] },
        isDeleted: 0,
      },
      {
        $set: {
          "en.moduleName": "Supervisor",
          "ar.moduleName": "المشرف",
          "hi.moduleName": "पर्यवेक्षक",
          "ur.moduleName": "نگران",
        },
      }
    );
    console.log(`✅ Updated ${supervisorPasswordUpdate.modifiedCount} "Change Supervisor Password" permissions`);

    console.log("\n✅ All permission module names updated successfully!");
    
    // Verify the changes
    console.log("\n📋 Verifying changes...");
    const updatedPermissions = await Permission.find({
      permissionName: {
        $in: [
          "guard_changes_password",
          "supervisor_guard_changes_password",
          "site_changes_password",
          "supervisor_site_changes_password",
          "supervisor_changes_password",
          "supervisor_supervisor_changes_password",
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
    console.error("❌ Error updating permission module names:", error);
    await mongoose.disconnect();
    process.exit(1);
  }
};

// Run the script
updatePermissionModuleNames();
