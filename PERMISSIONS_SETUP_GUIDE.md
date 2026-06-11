# Change Password Permissions Setup Guide

## Overview
This guide explains how to add change password permissions for SUPERVISOR and SUB_ADMIN roles.

## Understanding Permission Types

The system has two permission types:
- **Type 1 (ADMIN)**: Permissions for ADMIN and SUB_ADMIN roles
- **Type 2 (COMPANY)**: Permissions for COMPANY and SUPERVISOR roles

## Permissions to Add

### For SUPERVISOR Roles (Type 2)
**File**: `permissions_to_add.json`

These permissions will appear when a COMPANY user creates or edits a SUPERVISOR role:

1. **company_changes_password** - Change Company Password
2. **guard_changes_password** - Change Employee Password  
3. **site_changes_password** - Change Site Password
4. **supervisor_changes_password** - Change Supervisor Password

### For SUB_ADMIN Roles (Type 1)
**File**: `permissions_subadmin_type.json`

These permissions will appear when an ADMIN user creates or edits a SUB_ADMIN role:

1. **company_changes_password** - Change Company Password
2. **guard_changes_password** - Change Employee Password
3. **site_changes_password** - Change Site Password
4. **supervisor_changes_password** - Change Supervisor Password
5. **subadmin_changes_password** - Change Sub Admin Password

## Database Structure

Each permission document has this structure:

```json
{
  "permissionName": "company_changes_password",
  "en": {
    "showName": "Change Company Password",
    "moduleName": "Company Management"
  },
  "ar": {
    "showName": "تغيير كلمة مرور الشركة",
    "moduleName": "إدارة الشركة"
  },
  "hi": {
    "showName": "कंपनी पासवर्ड बदलें",
    "moduleName": "कंपनी प्रबंधन"
  },
  "ur": {
    "showName": "کمپنی پاس ورڈ تبدیل کریں",
    "moduleName": "کمپنی مینجمنٹ"
  },
  "type": 2,
  "status": 1,
  "isDeleted": 0
}
```

## How to Add Permissions to Database

### Option 1: Using MongoDB Compass or Studio 3T
1. Open your MongoDB client
2. Connect to your database
3. Navigate to the `permissions` collection
4. Import the JSON files:
   - Import `permissions_to_add.json` for SUPERVISOR permissions
   - Import `permissions_subadmin_type.json` for SUB_ADMIN permissions

### Option 2: Using MongoDB Shell
```javascript
// Connect to your database
use your_database_name

// Insert SUPERVISOR permissions (Type 2)
db.permissions.insertMany([
  // Copy content from permissions_to_add.json
])

// Insert SUB_ADMIN permissions (Type 1)
db.permissions.insertMany([
  // Copy content from permissions_subadmin_type.json
])
```

### Option 3: Using Node.js Script
Create a script file `insert-permissions.js`:

```javascript
const mongoose = require('mongoose');
const fs = require('fs');

// Connect to MongoDB
mongoose.connect('your_mongodb_connection_string');

// Read permission files
const supervisorPermissions = JSON.parse(fs.readFileSync('./permissions_to_add.json', 'utf8'));
const subadminPermissions = JSON.parse(fs.readFileSync('./permissions_subadmin_type.json', 'utf8'));

// Get Permission model
const Permission = mongoose.model('Permission', yourPermissionSchema);

// Insert permissions
async function insertPermissions() {
  try {
    await Permission.insertMany(supervisorPermissions);
    console.log('Supervisor permissions inserted');
    
    await Permission.insertMany(subadminPermissions);
    console.log('Sub-admin permissions inserted');
    
    process.exit(0);
  } catch (error) {
    console.error('Error inserting permissions:', error);
    process.exit(1);
  }
}

insertPermissions();
```

## After Adding Permissions

### 1. Verify Permissions in Database
Check that all permissions are inserted correctly:
```javascript
db.permissions.find({ 
  permissionName: { 
    $in: [
      "company_changes_password",
      "guard_changes_password", 
      "site_changes_password",
      "supervisor_changes_password",
      "subadmin_changes_password"
    ]
  }
})
```

### 2. Assign Permissions to Roles

#### For COMPANY Users (Assigning to SUPERVISOR roles):
1. Login as COMPANY user
2. Go to: Roles & Permission → Supervisor List → Add Role (or Edit existing role)
3. You should now see these permissions under their respective modules:
   - **Company Management**: Change Company Password
   - **Employee Management**: Change Employee Password
   - **Site Management**: Change Site Password
   - **Supervisor Management**: Change Supervisor Password
4. Check the permissions you want to grant
5. Save the role

#### For ADMIN Users (Assigning to SUB_ADMIN roles):
1. Login as ADMIN user
2. Go to: Roles & Permission → Role List → Add Role (or Edit existing role)
3. You should now see these permissions under their respective modules:
   - **Company Management**: Change Company Password
   - **Employee Management**: Change Employee Password
   - **Site Management**: Change Site Password
   - **Supervisor Management**: Change Supervisor Password
   - **Sub Admin Management**: Change Sub Admin Password
4. Check the permissions you want to grant
5. Save the role

### 3. Test the Implementation

#### Test as SUPERVISOR:
1. Login as a SUPERVISOR user who has been assigned the change password permissions
2. Navigate to the list pages (Company, Guard, Site, Supervisor)
3. Verify that the change password button (key icon) appears for each user type you have permission for
4. Click the change password button
5. Verify 2FA code and change the password
6. Confirm the password was changed successfully

#### Test as SUB_ADMIN:
1. Login as a SUB_ADMIN user who has been assigned the change password permissions
2. Navigate to the list pages (Company, Guard, Site, Supervisor, Sub-Admin)
3. Verify that the change password button appears for each user type you have permission for
4. On the Sub-Admin list, verify you CANNOT see the change password button for your own account
5. Test changing passwords for other users
6. Confirm the password changes work correctly

## Troubleshooting

### Permissions not appearing in role management
- Verify permissions are inserted in database with correct `type` value
- Check that `status` is 1 (active) and `isDeleted` is 0
- Clear browser cache and refresh the page
- Restart the backend server

### Change password button not appearing
- Verify the role has the permission assigned
- Check that the user is assigned to a role with the permission
- Verify the frontend code includes the permission check
- Check browser console for any errors

### Permission denied when trying to change password
- Verify the backend permission validation logic
- Check that the user's role has the correct permission
- Verify 2FA is enabled for the user trying to change passwords
- Check backend logs for specific error messages

## Permission Matrix

| User Type | Can Change Password For | Permission Required |
|-----------|------------------------|---------------------|
| ADMIN | All users | None (full access) |
| COMPANY | Company users, Guards, Sites, Supervisors | None (full access) |
| SITES | Assigned Guards only | None (full access) |
| SUPERVISOR | Company, Guards, Sites, Supervisors | `company_changes_password`, `guard_changes_password`, `site_changes_password`, `supervisor_changes_password` |
| SUB_ADMIN | Company, Guards, Sites, Supervisors, Other Sub-Admins | `company_changes_password`, `guard_changes_password`, `site_changes_password`, `supervisor_changes_password`, `subadmin_changes_password` |

## Security Notes

1. **2FA Required**: All users must have Google 2FA enabled to change passwords
2. **2FA Verification**: Users must verify their 2FA code before changing any password
3. **Self-Protection**: SUB_ADMIN users cannot change their own password
4. **Company Scope**: Users can only change passwords within their company scope
5. **Active Users Only**: Can only change passwords for active users

## Support

If you encounter any issues:
1. Check the backend logs for error messages
2. Verify database permissions are correctly inserted
3. Ensure backend server has been restarted after code changes
4. Clear browser cache and try again
5. Check that all translation keys are present in translation files
