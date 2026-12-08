package solutions.maham.core.companysettings

import solutions.maham.core.model.AccountType
import solutions.maham.core.model.Permission
import solutions.maham.core.session.AccessRule
import solutions.maham.core.task.AttachmentRules

/**
 * Who may open and change the company's settings screens. The keys are the Flutter app's and
 * the server's (`companyRouter.ts`, `settingRouter.ts`): opening needs the view key, saving the
 * view key as well as the update key.
 */
object CompanySettingsRules {

    private val COMPANY_SIDE = setOf(AccountType.COMPANY, AccountType.COMPANY_ROLE)

    val COMPANY_VIEW = AccessRule(COMPANY_SIDE, listOf(Permission.COMPANY_SETTING_VIEW))
    val COMPANY_UPDATE = AccessRule(COMPANY_SIDE, listOf(Permission.COMPANY_SETTING_VIEW, Permission.COMPANY_SETTING_UPDATE))
    val COMMON_VIEW = AccessRule(COMPANY_SIDE, listOf(Permission.COMMON_SETTING_VIEW))
    val COMMON_UPDATE = AccessRule(COMPANY_SIDE, listOf(Permission.COMMON_SETTING_VIEW, Permission.COMMON_SETTING_UPDATE))
    val SELFIE_VIEW = AccessRule(COMPANY_SIDE, listOf(Permission.SELFIE_REMINDER_SETTING_VIEW))
    val SELFIE_UPDATE =
        AccessRule(COMPANY_SIDE, listOf(Permission.SELFIE_REMINDER_SETTING_VIEW, Permission.SELFIE_REMINDER_SETTING_UPDATE))

    /** Where a new logo is stored (Flutter `folderType`). */
    const val LOGO_FOLDER = "logo"

    /** The logo is a single SVG file. */
    val LOGO_FILE_RULES = AttachmentRules(setOf("svg"), maxSizeMb = 30, maxCount = 1)
}

/** What a number field's rule found wrong. */
enum class NumberError { REQUIRED, BELOW_MINIMUM, ABOVE_MAXIMUM }

/**
 * Flutter `ExtraInput` with `minNumericValue` and `maxNumericValue`, as the settings forms use it
 * for minutes and counts. Text that is not a whole number fails the minimum.
 *
 * @property countsMinutes whether the limits are minutes, which picks the message's wording.
 */
data class NumberRule(val minimum: Int? = null, val maximum: Int? = null, val countsMinutes: Boolean = true) {

    fun check(value: String): NumberError? {
        if (value.isEmpty()) return NumberError.REQUIRED
        val number = value.trim().toIntOrNull()
        return when {
            minimum != null && (number ?: Int.MIN_VALUE) < minimum -> NumberError.BELOW_MINIMUM
            maximum != null && number != null && number > maximum -> NumberError.ABOVE_MAXIMUM
            else -> null
        }
    }

    companion object {
        /** The whole number a field holds; zero otherwise, as the Flutter forms send `int.tryParse(value) ?? 0`. */
        fun number(value: String): Int = value.trim().toIntOrNull() ?: 0
    }
}

/**
 * One minute field of "Common Setting", in the Flutter form's order. [key] is the request's and
 * the record's member. The two check-in and check-out fields the Flutter form hides are not here;
 * they go back as they were read.
 *
 * @property startsWith the form's value when the record has none: two days for the escalation thresholds, else zero.
 */
enum class CommonSettingField(val key: String, val rule: NumberRule, private val startsWith: Int = 0) {
    EARLY_CHECK_IN("earlyCheckInTime", NumberRule(minimum = 5)),
    PROFILE_UPDATE_THRESHOLD("profileUpdateThreshold", NumberRule(minimum = 30)),
    ACCOUNT_DELETE_THRESHOLD("accountDeleteThreshold", NumberRule(minimum = 30, maximum = 10080), startsWith = 2880),
    LEAVE_ESCALATION_THRESHOLD("leaveEscalationThreshold", NumberRule(minimum = 30, maximum = 10080), startsWith = 2880),
    ATTENDANCE_APPROVAL_ESCALATION_THRESHOLD("attendanceApprovalEscalationThreshold", NumberRule(minimum = 30, maximum = 10080), startsWith = 2880),
    SUPPORT_TICKET_REMINDER("supportTicketReminderInterval", NumberRule(minimum = 5)),
    SUPPORT_TICKET_ESCALATION("supportTicketEscalationInterval", NumberRule(minimum = 5)),
    COMPLAINT_REMINDER("complaintReminderMinutes", NumberRule(minimum = 5)),
    COMPLAINT_ESCALATION("complaintEscalationMinutes", NumberRule(minimum = 5)),
    PENDING_LEAVE_REMINDER("leavePendingReminderIntervalMinutes", NumberRule(minimum = 5)),
    INCIDENT_REMINDER("incidentReminderMinutes", NumberRule(minimum = 15)),
    INCIDENT_ESCALATION("incidentAutoUnassignMinutes", NumberRule(minimum = 60)),
    GUARD_ONE_TIME_TASK_REMINDER("guardOneTimeTaskReminderMinutes", NumberRule(minimum = 30)),
    GUARD_DAILY_TASK_REMINDER("guardDailyTaskReminderMinutes", NumberRule(minimum = 30)),
    GUARD_WEEKLY_TASK_REMINDER("guardWeeklyTaskReminderMinutes", NumberRule(minimum = 30)),
    SITE_ONE_TIME_TASK_REMINDER("siteOneTimeTaskReminderMinutes", NumberRule(minimum = 30)),
    SITE_DAILY_TASK_REMINDER("siteDailyTaskReminderMinutes", NumberRule(minimum = 30)),
    SITE_WEEKLY_TASK_REMINDER("siteWeeklyTaskReminderMinutes", NumberRule(minimum = 30)),
    ;

    /** The stored value, or the form's starting value when there is none. */
    fun valueIn(settings: CommonSettings): Int = when (this) {
        EARLY_CHECK_IN -> settings.earlyCheckInTime
        PROFILE_UPDATE_THRESHOLD -> settings.profileUpdateThreshold
        ACCOUNT_DELETE_THRESHOLD -> settings.accountDeleteThreshold
        LEAVE_ESCALATION_THRESHOLD -> settings.leaveEscalationThreshold
        ATTENDANCE_APPROVAL_ESCALATION_THRESHOLD -> settings.attendanceApprovalEscalationThreshold
        SUPPORT_TICKET_REMINDER -> settings.supportTicketReminderInterval
        SUPPORT_TICKET_ESCALATION -> settings.supportTicketEscalationInterval
        COMPLAINT_REMINDER -> settings.complaintReminderMinutes
        COMPLAINT_ESCALATION -> settings.complaintEscalationMinutes
        PENDING_LEAVE_REMINDER -> settings.leavePendingReminderIntervalMinutes
        INCIDENT_REMINDER -> settings.incidentReminderMinutes
        INCIDENT_ESCALATION -> settings.incidentAutoUnassignMinutes
        GUARD_ONE_TIME_TASK_REMINDER -> settings.guardOneTimeTaskReminderMinutes
        GUARD_DAILY_TASK_REMINDER -> settings.guardDailyTaskReminderMinutes
        GUARD_WEEKLY_TASK_REMINDER -> settings.guardWeeklyTaskReminderMinutes
        SITE_ONE_TIME_TASK_REMINDER -> settings.siteOneTimeTaskReminderMinutes
        SITE_DAILY_TASK_REMINDER -> settings.siteDailyTaskReminderMinutes
        SITE_WEEKLY_TASK_REMINDER -> settings.siteWeeklyTaskReminderMinutes
    } ?: startsWith

    companion object {
        /**
         * What "Save" sends for [texts], the fields as typed. The two hidden fields and the days go
         * back as [loaded] holds them.
         */
        fun draft(loaded: CommonSettings, texts: Map<CommonSettingField, String>, applyTo: Int, assetReturn: Boolean, leavePolicyVisible: Boolean) =
            CommonSettingsDraft(
                minutes = mapOf("lateCheckInTime" to (loaded.lateCheckInTime ?: 0), "earlyCheckOutTime" to (loaded.earlyCheckOutTime ?: 0)) +
                    entries.associate { it.key to NumberRule.number(texts[it].orEmpty()) },
                days = loaded.days ?: 0,
                applyTo = applyTo,
                guardAssetReturnEnabled = assetReturn,
                guardLeavePolicyVisible = leavePolicyVisible,
            )
    }
}

/**
 * One number of the selfie reminder settings.
 *
 * @property fallback what an empty record starts with: 15 minutes to upload after the warning and 30 between resends, else zero.
 */
enum class SelfieReminderField(val fallback: Int) {
    REMINDER_COUNT(0),
    ACTION_TIMEOUT(0),
    WARNING_UPLOAD(15),
    RESEND_COOLDOWN(30),
    ;

    /** The Flutter bloc's limits. A site's count has no upper limit there, only the minimum. */
    fun rule(forSite: Boolean): NumberRule = when (this) {
        REMINDER_COUNT -> NumberRule(minimum = 1, maximum = if (forSite) null else 20, countsMinutes = false)
        ACTION_TIMEOUT, WARNING_UPLOAD -> NumberRule(minimum = 3, maximum = 120)
        RESEND_COOLDOWN -> NumberRule(minimum = 1, maximum = 1440)
    }

    fun numberIn(values: SelfieReminderValues): Int? = when (this) {
        REMINDER_COUNT -> values.reminderCount
        ACTION_TIMEOUT -> values.actionTimeoutMinutes
        WARNING_UPLOAD -> values.warningUploadMinutes
        RESEND_COOLDOWN -> values.resendCooldownMinutes
    }

    fun setIn(values: SelfieReminderValues, number: Int): SelfieReminderValues = when (this) {
        REMINDER_COUNT -> values.copy(reminderCount = number)
        ACTION_TIMEOUT -> values.copy(actionTimeoutMinutes = number)
        WARNING_UPLOAD -> values.copy(warningUploadMinutes = number)
        RESEND_COOLDOWN -> values.copy(resendCooldownMinutes = number)
    }

    /**
     * A site's number against its rule. The Flutter screen checks the number as read, zero for
     * text that is not one, and names only the limits.
     */
    fun siteError(values: SelfieReminderValues): NumberError? {
        val number = numberIn(values) ?: 0
        val rule = rule(forSite = true)
        return when {
            rule.minimum != null && number < rule.minimum -> NumberError.BELOW_MINIMUM
            rule.maximum != null && number > rule.maximum -> NumberError.ABOVE_MAXIMUM
            else -> null
        }
    }
}
