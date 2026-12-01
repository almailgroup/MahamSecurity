package solutions.maham.designsystem.text

import androidx.annotation.StringRes
import solutions.maham.R
import solutions.maham.core.model.AccountType

/** The name of an account type as the app shows it; null for a type it does not know. */
@get:StringRes
val AccountType.labelRes: Int?
    get() = when (this) {
        AccountType.ADMIN -> R.string.admin
        AccountType.SUB_ADMIN -> R.string.sub_admin
        AccountType.COMPANY -> R.string.company_management
        AccountType.COMPANY_ROLE -> R.string.company_role
        AccountType.GUARD -> R.string.security_employee
        AccountType.SITE_MANAGEMENT -> R.string.sites_management
        AccountType.SITE_SUPERVISOR -> R.string.site_supervisor
        AccountType.UNKNOWN -> null
    }
