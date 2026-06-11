# Change Password Implementation Summary

## Overview
Implemented permission-based change password functionality for all user types (Company, Employee/Guard, Site, Supervisor, Sub-Admin) with role-based access control.

## Changes Made

### Frontend Changes

#### 1. Company List (`company-form.tsx`)
- **Change**: Added change password button for ADMIN and SUB_ADMIN users
- **Permission**: SUB_ADMIN requires `company_changes_password` permission
- **Access**: ADMIN has full access without permission check
- **Button Variant**: `lightWarning`

#### 2. Employee/Guard List (`GuardList.tsx`)
- **Change**: Added change password button for ADMIN, COMPANY, SITES, SUPERVISOR, and SUB_ADMIN users
- **Permissions**:
  - SUB_ADMIN requires `guard_changes_password` permission
  - SUPERVISOR requires `company_changes_password` permission
  - ADMIN, COMPANY, SITES have full access without permission check
- **Button Variant**: `lightWarning`

#### 3. Site List (`SitesList.tsx`)
- **Change**: Added change password button for ADMIN, COMPANY, SUPERVISOR, and SUB_ADMIN users
- **Permissions**:
  - SUB_ADMIN requires `site_changes_password` permission
  - SUPERVISOR requires `company_changes_password` permission
  - ADMIN and COMPANY have full access without permission check
- **Button Variant**: `lightWarning`

#### 4. Supervisor List (`SuperVisorList.tsx`)
- **Change**: Added change password button for ADMIN, COMPANY, SUPERVISOR, and SUB_ADMIN users
- **Permissions**:
  - SUB_ADMIN requires `supervisor_changes_password` permission
  - SUPERVISOR requires `company_changes_password` permission
  - ADMIN and COMPANY have full access without permission check
- **Button Variant**: `lightWarning`
- **Additional**: Updated edit and delete buttons to include ADMIN and SUB_ADMIN access

#### 5. Sub-Admin List (`SubAdminList.tsx`)
- **Change**: Added change password button for ADMIN and SUB_ADMIN users
- **Permission**: SUB_ADMIN requires `subadmin_changes_password` permission
- **Special Rule**: SUB_ADMIN cannot change their own password (excluded via `row.original._id !== adminData._id`)
- **Access**: ADMIN has full access without permission check
- **Button Variant**: `lightWarning`

### Backend Changes

#### 1. Auth Routes (`authRoutes.ts`)
- **Change**: Removed middleware permission check from `/reset-user-password` route
- **Reason**: Permission validation is now handled in the controller for more granular control

#### 2. Auth Controller (`authController.ts`)
- **Function**: `resetUserPassword`
- **Permission Logic**:
  - **ADMIN**: No permission check required (full access to all user types)
  - **COMPANY**: No permission check required (full access to their company users)
  - **SITES**: No permission check required (can change guard passwords if assigned)
  - **SUB_ADMIN**: Requires specific permissions based on target user type:
    - `company_changes_password` for Company users
    - `guard_changes_password` for Guard/Employee users
    - `site_changes_password` for Site users
    - `supervisor_changes_password` for Supervisor users
    - `subadmin_changes_password` for Sub-Admin users
  - **SUPERVISOR**: Requires `company_changes_password` permission
- **2FA Requirement**: All users must have Google 2FA enabled (`google2faStatus === 1`)
- **Validation**: Uses `validatePasswordResetAuthorization` helper for authorization checks

### Translation Keys Added

Added `change_password` key to all 5 language files:
- English (`en/translation.json`)
- Hindi (`hi/translation.json`)
- Arabic (`ar/translation.json`)
- Urdu (`ur/translation.json`)
- German (`de/translation.json`)

**Location**: `subadmin` section in each translation file
**Value**: "Change Password" (localized in each language)

### Database Permissions

Created 5 new permissions (see `permissions_to_add.json`):

1. **company_changes_password**
   - Show Name: "Change Company Password"
   - Module: "Company Management"
   - Type: 1 (ADMIN permission for SUB_ADMIN roles)

2. **guard_changes_password**
   - Show Name: "Change Employee Password"
   - Module: "Employee Management"
   - Type: 1 (ADMIN permission for SUB_ADMIN roles)

3. **site_changes_password**
   - Show Name: "Change Site Password"
   - Module: "Site Management"
   - Type: 1 (ADMIN permission for SUB_ADMIN roles)

4. **supervisor_changes_password**
   - Show Name: "Change Supervisor Password"
   - Module: "Supervisor Management"
   - Type: 1 (ADMIN permission for SUB_ADMIN roles)

5. **subadmin_changes_password**
   - Show Name: "Change Sub Admin Password"
   - Module: "Sub Admin Management"
   - Type: 1 (ADMIN permission for SUB_ADMIN roles)

**Note**: All permissions include translations for 5 languages (en, ar, hi, ur, de)

## User Access Matrix

| User Type | Company | Guard | Site | Supervisor | Sub-Admin |
|-----------|---------|-------|------|------------|-----------|
| ADMIN | ✅ No permission check | ✅ No permission check | ✅ No permission check | ✅ No permission check | ✅ No permission check |
| COMPANY | ✅ No permission check | ✅ No permission check | ✅ No permission check | ✅ No permission check | ❌ No access |
| SITES | ❌ No access | ✅ If assigned | ❌ No access | ❌ No access | ❌ No access |
| SUPERVISOR | ✅ With permission | ✅ With permission | ✅ With permission | ✅ With permission | ❌ No access |
| SUB_ADMIN | ✅ With permission | ✅ With permission | ✅ With permission | ✅ With permission | ✅ With permission (not own) |

## Security Features

1. **2FA Requirement**: All users must have Google 2FA enabled to change passwords
2. **2FA Verification**: Users must verify their 2FA code via `/google-2fa-verify` endpoint before changing passwords
3. **Permission-Based Access**: SUB_ADMIN and SUPERVISOR users require specific permissions
4. **Self-Protection**: SUB_ADMIN cannot change their own password
5. **Company Scope**: Users can only change passwords within their company scope
6. **Active User Check**: Target user must be active (`isActive === 1`)

## Testing Checklist

- [ ] ADMIN can change password for all user types without permission checks
- [ ] COMPANY can change password for their company users without permission checks
- [ ] SITES can change password for assigned guards only
- [ ] SUB_ADMIN with permissions can change passwords for respective user types
- [ ] SUB_ADMIN without permissions cannot see change password buttons
- [ ] SUB_ADMIN cannot change their own password
- [ ] SUPERVISOR with permissions can change passwords
- [ ] 2FA verification is required before password change
- [ ] Change password button appears on all list pages (Company, Guard, Site, Supervisor, Sub-Admin)
- [ ] Backend validates permissions correctly
- [ ] Translation keys work in all 5 languages

## Files Modified

### Frontend
1. `src/components/common/company/company-form.tsx`
2. `src/components/common/guard/GuardList.tsx`
3. `src/components/common/sites/SitesList.tsx`
4. `src/components/common/supervisor/SuperVisorList.tsx`
5. `src/components/common/subadmin/SubAdminList.tsx`
6. `src/i18n/locales/en/translation.json`
7. `src/i18n/locales/hi/translation.json`
8. `src/i18n/locales/ar/translation.json`
9. `src/i18n/locales/ur/translation.json`
10. `src/i18n/locales/de/translation.json`

### Backend
1. `src/routes/user/authRoutes.ts`
2. `src/controllers/user/authController.ts`

## Next Steps

1. **Database Setup**: Insert the 5 permissions from `permissions_to_add.json` into the database
2. **Role Assignment**: Assign permissions to appropriate roles in the role management interface
3. **Backend Restart**: Restart the backend server to apply route changes
4. **Frontend Refresh**: Clear browser cache and refresh the frontend
5. **Testing**: Test all scenarios in the testing checklist above

## Notes

- The existing `ChangePasswordModal` component is reused for all user types
- The existing `/reset-user-password` API endpoint is used
- All changes maintain backward compatibility with existing functionality
- ADMIN users (super admin) have unrestricted access to change any user's password
- Permission checks are only enforced for SUB_ADMIN and SUPERVISOR user types
