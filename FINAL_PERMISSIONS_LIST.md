# Final Permissions List - Change Password Feature

## ✅ Already Added (Type 1 - For SUB_ADMIN Roles)

These 5 permissions are already in your database:

1. `company_changes_password`
2. `guard_changes_password`
3. `site_changes_password`
4. `supervisor_changes_password`
5. `subadmin_changes_password`

---

## 🆕 New Permissions to Add (Type 2 - For SUPERVISOR Roles)

Add these 4 permissions with **UNIQUE** names:

### 1. Supervisor - Change Company Password
```json
{"permissionName": "supervisor_company_changes_password","showName_en": "Change Company Password","showName_ar": "تغيير كلمة مرور الشركة","showName_hi": "कंपनी पासवर्ड बदलें","showName_ur": "کمپنی پاس ورڈ تبدیل کریں","moduleName_en": "Company Management","moduleName_ar": "إدارة الشركة","moduleName_hi": "कंपनी प्रबंधन","moduleName_ur": "کمپنی مینجمنٹ","type": 2,"status": 1,"isDeleted": 0}
```

### 2. Supervisor - Change Employee Password
```json
{"permissionName": "supervisor_guard_changes_password","showName_en": "Change Employee Password","showName_ar": "تغيير كلمة مرور الموظف","showName_hi": "कर्मचारी पासवर्ड बदलें","showName_ur": "ملازم پاس ورڈ تبدیل کریں","moduleName_en": "Employee Management","moduleName_ar": "إدارة الموظفين","moduleName_hi": "कर्मचारी प्रबंधन","moduleName_ur": "ملازم مینجمنٹ","type": 2,"status": 1,"isDeleted": 0}
```

### 3. Supervisor - Change Site Password
```json
{"permissionName": "supervisor_site_changes_password","showName_en": "Change Site Password","showName_ar": "تغيير كلمة مرور الموقع","showName_hi": "साइट पासवर्ड बदलें","showName_ur": "سائٹ پاس ورڈ تبدیل کریں","moduleName_en": "Site Management","moduleName_ar": "إدارة الموقع","moduleName_hi": "साइट प्रबंधन","moduleName_ur": "سائٹ مینجمنٹ","type": 2,"status": 1,"isDeleted": 0}
```

### 4. Supervisor - Change Supervisor Password
```json
{"permissionName": "supervisor_supervisor_changes_password","showName_en": "Change Supervisor Password","showName_ar": "تغيير كلمة مرور المشرف","showName_hi": "पर्यवेक्षक पासवर्ड बदलें","showName_ur": "نگران پاس ورڈ تبدیل کریں","moduleName_en": "Supervisor Management","moduleName_ar": "إدارة المشرفين","moduleName_hi": "पर्यवेक्षक प्रबंधन","moduleName_ur": "نگران مینجمنٹ","type": 2,"status": 1,"isDeleted": 0}
```

---

## 📝 Permission Name Mapping

| User Type | Target User | Permission Name |
|-----------|-------------|-----------------|
| **SUB_ADMIN** | Company | `company_changes_password` |
| **SUB_ADMIN** | Guard/Employee | `guard_changes_password` |
| **SUB_ADMIN** | Site | `site_changes_password` |
| **SUB_ADMIN** | Supervisor | `supervisor_changes_password` |
| **SUB_ADMIN** | Sub-Admin | `subadmin_changes_password` |
| **SUPERVISOR** | Company | `supervisor_company_changes_password` |
| **SUPERVISOR** | Guard/Employee | `supervisor_guard_changes_password` |
| **SUPERVISOR** | Site | `supervisor_site_changes_password` |
| **SUPERVISOR** | Supervisor | `supervisor_supervisor_changes_password` |

---

## ✅ Code Updated

All frontend and backend code has been updated to use the new permission names:

### Frontend Files Updated:
- ✅ `GuardList.tsx` - Uses `supervisor_guard_changes_password`
- ✅ `SitesList.tsx` - Uses `supervisor_site_changes_password`
- ✅ `SuperVisorList.tsx` - Uses `supervisor_supervisor_changes_password`

### Backend Files Updated:
- ✅ `authController.ts` - Permission validation logic updated with new names

---

## 🚀 Next Steps

1. **Add the 4 new permissions** (above) to your database
2. **Restart backend server** to apply changes
3. **Login as COMPANY** user
4. **Go to Roles & Permission → Supervisor List → Add/Edit Role**
5. **You'll see the new permissions** - check the ones you want to grant
6. **Save and test** by logging in as that supervisor

---

## 🔍 Testing

After adding permissions and assigning to a supervisor role:

1. Login as SUPERVISOR with permissions
2. Navigate to list pages (Company, Guard, Site, Supervisor)
3. Verify change password button (key icon) appears
4. Click button, verify 2FA, change password
5. Confirm password change works

---

## ⚠️ Important Notes

- **ADMIN** users don't need any permissions (full access)
- **COMPANY** users don't need any permissions (full access to their company)
- **SUPERVISOR** users need the `supervisor_*` permissions
- **SUPERVISOR** users **CANNOT** change their own password (self-protection)
- **SUB_ADMIN** users need the regular permissions (without `supervisor_` prefix)
- **SUB_ADMIN** users **CANNOT** change their own password (self-protection)
- All users must have **Google 2FA enabled** to change passwords
