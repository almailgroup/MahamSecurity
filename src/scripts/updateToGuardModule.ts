/**
 * Script to update "Change Employee Password" module name from "Guard Type" to "Guard"
 */

import mongoose from "mongoose";
import { Permission } from "../models/permissionModel";
import dotenv from "dotenv";

// Load environment variables
dotenv.config();

const updateToGuardModule = async () => {
  try {
    // Connect to MongoDB
    const mongoUri = process.env.DATABASE_URL || process.env.MONGO_URI || "";
    if (!mongoUri) {
      throw new Error("DATABASE_URL or MONGO_URI is not defined in environment variables");
    }

    await mongoose.connect(mongoUri);
    console.log("✅ Connected to MongoDB");

    // Update "Change Employee Password" permissions from "Guard Type" to "Guard"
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

    console.log("\n✅ Module name updated from 'Guard Type' to 'Guard' successfully!");
    
    // Verify the changes
    console.log("\n📋 Verifying changes...");
    const updatedPermissions = await Permission.find({
      permissionName: {
        $in: [
          "guard_changes_password",
          "supervisor_guard_changes_password",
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
updateToGuardModule();
