# Quick Start Guide - Change Password Permissions

## What Was Done

✅ Added change password buttons to all user list pages (Company, Guard, Site, Supervisor, Sub-Admin)
✅ Implemented permission-based access control
✅ ADMIN users can change all passwords without permissions
✅ SUPERVISOR and SUB_ADMIN users need specific permissions
✅ Created permission documents for database insertion

## What You Need to Do

### Step 1: Add Permissions to Database

You have **2 JSON files** with permissions:

1. **`permissions_to_add.json`** (Type 2 - For SUPERVISOR roles)
   - 4 permissions for COMPANY/SUPERVISOR users
   - These will appear when COMPANY creates SUPERVISOR roles

2. **`permissions_subadmin_type.json`** (Type 1 - For SUB_ADMIN roles)
   - 5 permissions for ADMIN/SUB_ADMIN users
   - These will appear when ADMIN creates SUB_ADMIN roles

**Insert both files into your `permissions` collection in MongoDB**

### Step 2: Assign Permissions to Roles

#### As COMPANY User (for SUPERVISOR):
1. Login as COMPANY
2. Go to: **Roles & Permission → Supervisor List → Add Role**
3. You'll see new permissions:
   - ✅ Change Company Password
   - ✅ Change Employee Password
   - ✅ Change Site Password
   - ✅ Change Supervisor Password
4. Check the ones you want to grant
5. Click Submit

#### As ADMIN User (for SUB_ADMIN):
1. Login as ADMIN
2. Go to: **Roles & Permission → Role List → Add Role**
3. You'll see new permissions:
   - ✅ Change Company Password
   - ✅ Change Employee Password
   - ✅ Change Site Password
   - ✅ Change Supervisor Password
   - ✅ Change Sub Admin Password
4. Check the ones you want to grant
5. Click Submit

### Step 3: Test It

1. Login as SUPERVISOR with permissions
2. Go to any list page (Company, Guard, Site, Supervisor)
3. You should see a **key icon** button for change password
4. Click it, verify 2FA, and change the password

## Important Notes

- **ADMIN** users don't need permissions - they can change all passwords
- **COMPANY** users don't need permissions - they can change their company users' passwords
- **SUPERVISOR** users need permissions assigned to their role
- **SUB_ADMIN** users need permissions assigned to their role
- All users must have **Google 2FA enabled** to change passwords
- SUB_ADMIN cannot change their own password

## Files Created

1. `permissions_to_add.json` - SUPERVISOR permissions (Type 2)
2. `permissions_subadmin_type.json` - SUB_ADMIN permissions (Type 1)
3. `PERMISSIONS_SETUP_GUIDE.md` - Detailed setup guide
4. `CHANGE_PASSWORD_IMPLEMENTATION_SUMMARY.md` - Technical documentation

## Need Help?

Check `PERMISSIONS_SETUP_GUIDE.md` for:
- Detailed database insertion methods
- Troubleshooting steps
- Permission matrix
- Security notes
