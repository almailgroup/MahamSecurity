/**
 * Script to update ALL password change permissions to their respective entity modules
 * 
 * Changes:
 * 1. "Change Company Password" - from "Company Management" to "Company"
 * 2. "Change Employee Password" - from "Employee Management" to "Guard"
 * 3. "Change Site Password" - from "Site Management" to "Site"
 * 4. "Change Supervisor Password" - from "Supervisor Management" to "Supervisor"
 * 5. "Change Sub-Admin Password" - from "Sub-Admin Management" to "Sub-Admin" (if exists)
 */

import mongoose from "mongoose";
import { Permission } from "../models/permissionModel";
import dotenv from "dotenv";

// Load environment variables
dotenv.config();

const updateAllPasswordPermissions = async () => {
  try {
    // Connect to MongoDB
    const mongoUri = process.env.DATABASE_URL || process.env.MONGO_URI || "";
    if (!mongoUri) {
      throw new Error("DATABASE_URL or MONGO_URI is not defined in environment variables");
    }

    await mongoose.connect(mongoUri);
    console.log("✅ Connected to MongoDB");

    // 1. Update "Change Company Password" permissions
    const companyPasswordUpdate = await Permission.updateMany(
      {
        permissionName: { $in: ["company_changes_password", "supervisor_company_changes_password"] },
        isDeleted: 0,
      },
      {
        $set: {
          "en.moduleName": "Company",
          "ar.moduleName": "الشركة",
          "hi.moduleName": "कंपनी",
          "ur.moduleName": "کمپنی",
        },
      }
    );
    console.log(`✅ Updated ${companyPasswordUpdate.modifiedCount} "Change Company Password" permissions`);

    // 2. Update "Change Employee Password" permissions
    const guardPasswordUpdate = await Permission.updateMany(
      {
        permissionName: { $in: ["guard_changes_password", "supervisor_guard_changes_password"] },
        isDeleted: 0,
      },
      {
        $set: {
          "en.moduleName": "Guard",
          "ar.moduleName": "الحارس",
          "hi.moduleName": "गार्ड",
          "ur.moduleName": "گارڈ",
        },
      }
    );
    console.log(`✅ Updated ${guardPasswordUpdate.modifiedCount} "Change Employee Password" permissions`);

    // 3. Update "Change Site Password" permissions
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

    // 4. Update "Change Supervisor Password" permissions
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

    // 5. Update "Change Sub-Admin Password" permissions (if exists)
    const subadminPasswordUpdate = await Permission.updateMany(
      {
        permissionName: { $in: ["subadmin_changes_password"] },
        isDeleted: 0,
      },
      {
        $set: {
          "en.moduleName": "Sub-Admin",
          "ar.moduleName": "المسؤول الفرعي",
          "hi.moduleName": "उप-व्यवस्थापक",
          "ur.moduleName": "ذیلی منتظم",
        },
      }
    );
    console.log(`✅ Updated ${subadminPasswordUpdate.modifiedCount} "Change Sub-Admin Password" permissions`);

    console.log("\n✅ All password change permissions updated successfully!");
    
    // Verify the changes
    console.log("\n📋 Verifying changes...");
    const updatedPermissions = await Permission.find({
      permissionName: {
        $in: [
          "company_changes_password",
          "supervisor_company_changes_password",
          "guard_changes_password",
          "supervisor_guard_changes_password",
          "site_changes_password",
          "supervisor_site_changes_password",
          "supervisor_changes_password",
          "supervisor_supervisor_changes_password",
          "subadmin_changes_password",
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
updateAllPasswordPermissions();
