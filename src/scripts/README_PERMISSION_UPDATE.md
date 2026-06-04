# Permission Module Name Update

## Overview
This script updates the module names for password change permissions to reorganize them under their respective entity headings.

## Changes Made

### 1. Frontend Changes (RoleAdd.tsx & RoleEdit.tsx)
- **Hidden "Change Company Password"** checkbox for Company and Supervisor users
- The permission is filtered out from the UI when these user types are logged in

### 2. Database Changes (Module Name Updates)

| Permission | Old Module Name | New Module Name |
|------------|----------------|-----------------|
| Change Employee Password | Employee Management | Guard Type |
| Change Site Password | Site Management | Site |
| Change Supervisor Password | Supervisor Management | Supervisor |

### 3. Affected Permissions
The following permissions are updated:
- `guard_changes_password`
- `supervisor_guard_changes_password`
- `site_changes_password`
- `supervisor_site_changes_password`
- `supervisor_changes_password`
- `supervisor_supervisor_changes_password`

## How to Run the Migration

### Prerequisites
- Ensure MongoDB is running
- Backend `.env` file is properly configured with `MONGO_URI`

### Steps

1. **Navigate to the backend directory:**
   ```bash
   cd d:\project\Security-Saas\security-saas-backend
   ```

2. **Run the migration script:**
   ```bash
   npx ts-node src/scripts/updatePermissionModuleNames.ts
   ```

   Or if you have tsx installed:
   ```bash
   npx tsx src/scripts/updatePermissionModuleNames.ts
   ```

3. **Verify the output:**
   The script will:
   - Connect to MongoDB
   - Update the module names for all affected permissions
   - Display the number of updated records
   - Show a verification list of all updated permissions
   - Disconnect from MongoDB

### Expected Output
```
✅ Connected to MongoDB
✅ Updated X "Change Employee Password" permissions
✅ Updated X "Change Site Password" permissions
✅ Updated X "Change Supervisor Password" permissions

✅ All permission module names updated successfully!

📋 Verifying changes...
  - guard_changes_password: "Change Employee Password" → Module: "Guard Type"
  - site_changes_password: "Change Site Password" → Module: "Site"
  - supervisor_changes_password: "Change Supervisor Password" → Module: "Supervisor"
  ...

✅ Disconnected from MongoDB
```

## Testing After Migration

1. **Login as Company user**
2. **Navigate to:** Roles & Permission → Role List → Add/Edit Role
3. **Verify:**
   - "Change Company Password" checkbox is NOT visible
   - "Change Employee Password" appears under "Guard Type" heading
   - "Change Site Password" appears under "Site" heading
   - "Change Supervisor Password" appears under "Supervisor" heading

4. **Login as Supervisor user**
5. **Repeat verification steps above**

## Rollback (If Needed)

If you need to revert the changes, you can manually update the permissions back to their original module names:

```javascript
// Rollback script (run in MongoDB shell or create a new script)
db.permissions.updateMany(
  { permissionName: { $in: ["guard_changes_password", "supervisor_guard_changes_password"] } },
  { $set: { 
    "en.moduleName": "Employee Management",
    "ar.moduleName": "إدارة الموظفين",
    "hi.moduleName": "कर्मचारी प्रबंधन",
    "ur.moduleName": "ملازم مینجمنٹ"
  }}
);

db.permissions.updateMany(
  { permissionName: { $in: ["site_changes_password", "supervisor_site_changes_password"] } },
  { $set: { 
    "en.moduleName": "Site Management",
    "ar.moduleName": "إدارة الموقع",
    "hi.moduleName": "साइट प्रबंधन",
    "ur.moduleName": "سائٹ مینجمنٹ"
  }}
);

db.permissions.updateMany(
  { permissionName: { $in: ["supervisor_changes_password", "supervisor_supervisor_changes_password"] } },
  { $set: { 
    "en.moduleName": "Supervisor Management",
    "ar.moduleName": "إدارة المشرفين",
    "hi.moduleName": "पर्यवेक्षक प्रबंधन",
    "ur.moduleName": "نگران مینجمنٹ"
  }}
);
```

## Notes

- The frontend changes are already applied and will take effect immediately after deployment
- The database migration needs to be run once on each environment (dev, staging, production)
- No data is deleted; only module names are updated
- The changes are backward compatible with existing role assignments
