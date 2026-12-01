package solutions.maham.feature.settings

import androidx.annotation.DrawableRes
import androidx.annotation.StringRes
import solutions.maham.R
import solutions.maham.core.menu.SettingsMenuItem
import solutions.maham.core.menu.SettingsSection
import solutions.maham.navigation.AttendanceGraceSettingsRoute
import solutions.maham.navigation.CommonSettingRoute
import solutions.maham.navigation.CompanySettingsRoute
import solutions.maham.navigation.FeedbackRoute
import solutions.maham.navigation.HolidaySettingRoute
import solutions.maham.navigation.ManagePoliciesRoute
import solutions.maham.navigation.MyLeavePolicyRoute
import solutions.maham.navigation.MyPolicyRoute
import solutions.maham.navigation.SelfieReminderSettingsRoute
import solutions.maham.navigation.SendEmailsRoute
import solutions.maham.navigation.SendNotificationsRoute
import solutions.maham.navigation.SupportTicketsRoute

@get:StringRes
internal val SettingsSection.titleRes: Int
    get() = when (this) {
        SettingsSection.PRIVACY_SECURITY -> R.string.privacy_security
        SettingsSection.APP_SETTINGS -> R.string.app_settings
        SettingsSection.HELP_LEGAL -> R.string.help_legal
    }

@get:StringRes
internal val SettingsMenuItem.labelRes: Int
    get() = when (this) {
        SettingsMenuItem.TWO_FACTOR -> R.string.two_factor_authentication
        SettingsMenuItem.COMMON_SETTING -> R.string.common_setting
        SettingsMenuItem.ATTENDANCE_GRACE_SETTINGS -> R.string.attendance_grace_settings
        SettingsMenuItem.COMPANY_SETTINGS -> R.string.company_settings
        SettingsMenuItem.SELFIE_REMINDER_SETTINGS -> R.string.selfie_reminder_settings
        SettingsMenuItem.HOLIDAY_SETTING -> R.string.holiday_setting
        SettingsMenuItem.SEND_NOTIFICATION -> R.string.send_notification
        SettingsMenuItem.SEND_EMAIL -> R.string.send_email
        SettingsMenuItem.POLICY -> R.string.policy
        SettingsMenuItem.CREATE_POLICY -> R.string.create_policy
        SettingsMenuItem.MY_POLICY -> R.string.my_policy
        SettingsMenuItem.LEAVE_POLICY -> R.string.leave_policy
        SettingsMenuItem.LANGUAGE -> R.string.language
        SettingsMenuItem.CHANGE_PASSWORD -> R.string.change_password
        SettingsMenuItem.CHANGE_THEME -> R.string.change_theme
        SettingsMenuItem.SUPPORT -> R.string.support
        SettingsMenuItem.GIVE_FEEDBACK -> R.string.give_feedback
        SettingsMenuItem.LEGAL -> R.string.legal
    }

/** The icon of a top-level line, as the Flutter menu assigns them. */
@get:DrawableRes
internal val SettingsMenuItem.iconRes: Int?
    get() = when (this) {
        SettingsMenuItem.TWO_FACTOR, SettingsMenuItem.CREATE_POLICY -> null
        SettingsMenuItem.COMMON_SETTING -> R.drawable.ic_setting
        SettingsMenuItem.ATTENDANCE_GRACE_SETTINGS, SettingsMenuItem.HOLIDAY_SETTING -> R.drawable.ic_calendar
        SettingsMenuItem.COMPANY_SETTINGS -> R.drawable.ic_multi_person
        SettingsMenuItem.SELFIE_REMINDER_SETTINGS -> R.drawable.ic_camera
        SettingsMenuItem.SEND_NOTIFICATION -> R.drawable.ic_notification
        SettingsMenuItem.SEND_EMAIL -> R.drawable.ic_email
        SettingsMenuItem.POLICY -> R.drawable.ic_privacy_policy
        SettingsMenuItem.MY_POLICY, SettingsMenuItem.GIVE_FEEDBACK -> R.drawable.ic_note
        SettingsMenuItem.LEAVE_POLICY -> R.drawable.ic_leave
        SettingsMenuItem.LANGUAGE -> R.drawable.ic_language
        SettingsMenuItem.CHANGE_PASSWORD -> R.drawable.ic_security
        SettingsMenuItem.CHANGE_THEME -> R.drawable.ic_theme
        SettingsMenuItem.SUPPORT -> R.drawable.ic_support
        SettingsMenuItem.LEGAL -> R.drawable.ic_legal
    }

/**
 * The screen a line opens; null for the lines the settings screen handles in place (the
 * two-factor switch, the theme sheet, the policy group).
 */
internal val SettingsMenuItem.route: Any?
    get() = when (this) {
        SettingsMenuItem.TWO_FACTOR, SettingsMenuItem.CHANGE_THEME, SettingsMenuItem.POLICY -> null
        SettingsMenuItem.COMMON_SETTING -> CommonSettingRoute
        SettingsMenuItem.ATTENDANCE_GRACE_SETTINGS -> AttendanceGraceSettingsRoute
        SettingsMenuItem.COMPANY_SETTINGS -> CompanySettingsRoute
        SettingsMenuItem.SELFIE_REMINDER_SETTINGS -> SelfieReminderSettingsRoute
        SettingsMenuItem.HOLIDAY_SETTING -> HolidaySettingRoute
        SettingsMenuItem.SEND_NOTIFICATION -> SendNotificationsRoute
        SettingsMenuItem.SEND_EMAIL -> SendEmailsRoute
        SettingsMenuItem.CREATE_POLICY -> ManagePoliciesRoute
        SettingsMenuItem.MY_POLICY -> MyPolicyRoute
        SettingsMenuItem.LEAVE_POLICY -> MyLeavePolicyRoute
        SettingsMenuItem.LANGUAGE -> LanguageRoute
        SettingsMenuItem.CHANGE_PASSWORD -> ChangePasswordRoute
        SettingsMenuItem.SUPPORT -> SupportTicketsRoute
        SettingsMenuItem.GIVE_FEEDBACK -> FeedbackRoute
        SettingsMenuItem.LEGAL -> LegalRoute
    }
