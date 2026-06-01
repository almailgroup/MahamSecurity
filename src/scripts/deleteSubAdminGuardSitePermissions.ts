/**
 * Script to delete guard_changes_password and site_changes_password permissions
 * These permissions are no longer valid as SUB_ADMIN cannot reset GUARD or SITES passwords
 * 
 * Run this script with: npm run cleanup:permissions
 */

import { config } from "dotenv";
import mongoose from "mongoose";
import { Permission } from "../models/permissionModel";
import { Role } from "../models/roleModel";

// Load environment variables FIRST
config();

// Now import ENV after dotenv is configured
import { ENV } from "../utils/config/envConfig";

async function deleteSubAdminGuardSitePermissions() {
  try {
    // Check if DATABASE_URL is configured
    if (!ENV.DATABASE_URL) {
      console.error("❌ Error: DATABASE_URL is not configured in .env file");
      process.exit(1);
    }

    // Connect to MongoDB
    console.log("🔄 Connecting to MongoDB...");
    await mongoose.connect(ENV.DATABASE_URL);
    console.log("✅ Connected to MongoDB");

    // Find the permissions to delete
    const permissionsToDelete = await Permission.find({
      permissionName: { $in: ["guard_changes_password", "site_changes_password", "supervisor_changes_password"] },
      isDeleted: 0,
    });

    if (permissionsToDelete.length === 0) {
      console.log("ℹ️  No permissions found to delete");
      await mongoose.disconnect();
      return;
    }

    console.log(`\n📋 Found ${permissionsToDelete.length} permissions to delete:`);
    permissionsToDelete.forEach((perm) => {
      console.log(`   - ${perm.permissionName} (ID: ${perm._id})`);
    });

    const permissionIds = permissionsToDelete.map((p) => p._id);

    // Step 1: Remove these permissions from all roles
    console.log("\n🔄 Removing permissions from roles...");
    const roleUpdateResult = await Role.updateMany(
      { permissionIds: { $in: permissionIds } },
      { $pull: { permissionIds: { $in: permissionIds } } }
    );
    console.log(`   ✅ Updated ${roleUpdateResult.modifiedCount} roles`);

    // Step 2: Soft delete the permissions (set isDeleted = 1)
    console.log("\n🗑️  Soft deleting permissions...");
    const permissionDeleteResult = await Permission.updateMany(
      { _id: { $in: permissionIds } },
      { $set: { isDeleted: 1 } }
    );
    console.log(`   ✅ Soft deleted ${permissionDeleteResult.modifiedCount} permissions`);

    // Step 3: Verify the changes
    console.log("\n🔍 Verifying changes...");
    const remainingPermissions = await Permission.find({
      permissionName: { $in: ["guard_changes_password", "site_changes_password", "supervisor_changes_password"] },
      isDeleted: 0,
    });

    if (remainingPermissions.length === 0) {
      console.log("   ✅ All permissions successfully deleted");
    } else {
      console.log(`   ⚠️  Warning: ${remainingPermissions.length} permissions still active`);
    }

    // Step 4: Show summary of remaining SUB_ADMIN password permissions
    console.log("\n📊 Remaining SUB_ADMIN password change permissions:");
    const remainingSubAdminPerms = await Permission.find({
      permissionName: {
        $in: [
          "company_changes_password",
          "subadmin_changes_password",
        ],
      },
      isDeleted: 0,
    });
    remainingSubAdminPerms.forEach((perm) => {
      console.log(`   ✓ ${perm.permissionName}`);
    });

    console.log("\n✅ Script completed successfully!");
    console.log("\n📝 Summary:");
    console.log(`   - Permissions deleted: ${permissionDeleteResult.modifiedCount}`);
    console.log(`   - Roles updated: ${roleUpdateResult.modifiedCount}`);
    console.log(`   - SUB_ADMIN can now only reset: COMPANY, SUB_ADMIN passwords`);

    await mongoose.disconnect();
    console.log("\n✅ Disconnected from MongoDB");
  } catch (error) {
    console.error("❌ Error:", error);
    await mongoose.disconnect();
    process.exit(1);
  }
}

// Run the script
deleteSubAdminGuardSitePermissions();
