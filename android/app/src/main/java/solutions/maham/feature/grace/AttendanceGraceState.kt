package solutions.maham.feature.grace

import androidx.annotation.StringRes
import solutions.maham.R
import solutions.maham.core.grace.AttendanceGraceRules
import solutions.maham.core.grace.CompanyGraceBaseline
import solutions.maham.core.grace.GraceConfig
import solutions.maham.core.grace.GraceGroup
import solutions.maham.core.grace.GraceOption
import solutions.maham.core.grace.GracePreview
import solutions.maham.core.grace.GraceScope
import solutions.maham.core.grace.GraceSection
import solutions.maham.core.grace.GraceWorkforce
import solutions.maham.core.paging.PagedList
import solutions.maham.core.paging.PagingPhase
import solutions.maham.designsystem.text.UiText
import solutions.maham.designsystem.text.uiText

/** A site with its own rule, if it has one. */
data class SiteGraceRow(val id: String, val name: String, val email: String? = null, val grace: GraceConfig? = null)

/**
 * An employee or a site supervisor with their own rule, if they have one.
 *
 * @property number the badge or supervisor number.
 */
data class PersonGraceRow(
    val id: String,
    val name: String,
    val email: String? = null,
    val number: String? = null,
    val grace: GraceConfig? = null,
)

/**
 * What the minutes form is opened for: the company default, a new override whose target is
 * chosen on the form, or the rule of a given site, group or person.
 *
 * @property target the site, group or person the rule is for; null when it is chosen on the form.
 * @property configId the rule being changed; null when a new one is created.
 */
data class GraceMinutesRequest(
    val scope: GraceScope,
    val target: GraceOption? = null,
    val configId: String? = null,
    val lateMinutes: Int,
    val earlyMinutes: Int,
) {
    /** The target is chosen on the form: a new site, group or person override. */
    val asksTarget: Boolean
        get() = scope != GraceScope.COMPANY && target == null
}

/** The main action of a part of the screen, pinned to its bottom. */
enum class GraceMainAction { SET_DEFAULT, EDIT_DEFAULT, ADD_SITE_OVERRIDE, CREATE_GROUP, ADD_PERSON_OVERRIDE }

/** An action on a card. */
enum class GraceCardAction {
    /** A rule for a site or person that has none. */
    OVERRIDE,

    /** Change the site's or person's rule. */
    EDIT,

    /** Delete the site's or person's rule. */
    REMOVE,
    MEMBERS,
    SET_GROUP_GRACE,
    EDIT_GROUP_GRACE,

    /** Delete the group's rule. */
    RESET_GROUP_GRACE,
    EDIT_GROUP,
    DELETE_GROUP,
    ;

    /** Drawn in the error colour, apart from the others, and asked about first. */
    val isDestructive: Boolean
        get() = this == REMOVE || this == RESET_GROUP_GRACE || this == DELETE_GROUP
}

/** The question asked before a rule or a group is deleted. */
sealed interface GraceQuestion {
    /** A site's, person's or group's own rule; they then inherit. */
    data class RemoveRule(val name: String, val configId: String) : GraceQuestion

    data class DeleteGroup(val group: GraceGroup) : GraceQuestion
}

/** A form the screen shows in a sheet. */
sealed interface GraceSheet {
    val isBusy: Boolean

    class Minutes(val form: GraceMinutesForm) : GraceSheet {
        override val isBusy: Boolean
            get() = form.state.value.isSaving
    }

    class Group(val form: GraceGroupForm) : GraceSheet {
        override val isBusy: Boolean
            get() = form.state.value.isSaving
    }

    class Members(val form: GraceMembersForm) : GraceSheet {
        override val isBusy: Boolean
            get() = form.state.value.isSaving
    }
}

/**
 * The policy preview: the person it is for, chosen from everyone of the workforce, and the rule
 * they get today.
 *
 * @property showsMissing "Calculate" was tapped before a person was chosen.
 */
data class GracePreviewState(
    val options: List<GraceOption> = emptyList(),
    val optionsLoading: Boolean = false,
    val optionsError: Throwable? = null,
    val person: GraceOption? = null,
    val result: GracePreview? = null,
    val isResolving: Boolean = false,
    val showsMissing: Boolean = false,
) {
    val canCalculate: Boolean
        get() = person != null && !isResolving

    val personMissing: Boolean
        get() = showsMissing && person == null
}

/**
 * @property canView a company role needs `grace_setting_view` to open the screen.
 * @property canUpdate every change also needs `grace_setting_update`; without it the buttons that
 *   change something are shown disabled.
 * @property baseline the company default once read; [baselineError] when it could not be read.
 * @property isRefreshingCompany a pull on the company part is reading the default again.
 * @property groupSearchApplied the group list was last loaded for a search.
 * @property isWorking a rule or a group is being deleted.
 */
data class AttendanceGraceUiState(
    val canView: Boolean = false,
    val canUpdate: Boolean = false,
    val workforce: GraceWorkforce = GraceWorkforce.EMPLOYEES,
    val section: GraceSection = GraceSection.COMPANY,
    val baseline: CompanyGraceBaseline? = null,
    val baselineError: Throwable? = null,
    val isRefreshingCompany: Boolean = false,
    val sites: PagedList<SiteGraceRow> = PagedList(),
    val groups: PagedList<GraceGroup> = PagedList(),
    val people: PagedList<PersonGraceRow> = PagedList(),
    val groupSearchApplied: Boolean = false,
    val isWorking: Boolean = false,
    val preview: GracePreviewState = GracePreviewState(),
    val sheet: GraceSheet? = null,
    val question: GraceQuestion? = null,
) {
    val isSiteSupervisors: Boolean
        get() = workforce == GraceWorkforce.SITE_SUPERVISORS

    /** Without a saved company rule the Flutter model shows 15 minutes each. */
    val companyLateMinutes: Int
        get() = baseline?.lateCheckInTime ?: CompanyGraceBaseline.FALLBACK_MINUTES

    val companyEarlyMinutes: Int
        get() = baseline?.earlyCheckOutTime ?: CompanyGraceBaseline.FALLBACK_MINUTES

    val usesFallback: Boolean
        get() = AttendanceGraceRules.usesFallback(baseline)

    /** The button at the bottom of the visible part; shown disabled without [canUpdate]. */
    val mainAction: GraceMainAction?
        get() = when (section) {
            GraceSection.COMPANY -> baseline?.let { if (it.configId == null) GraceMainAction.SET_DEFAULT else GraceMainAction.EDIT_DEFAULT }
            GraceSection.SITES -> GraceMainAction.ADD_SITE_OVERRIDE
            GraceSection.GROUPS -> GraceMainAction.CREATE_GROUP
            GraceSection.PEOPLE -> GraceMainAction.ADD_PERSON_OVERRIDE
            GraceSection.PREVIEW -> null
        }

    /** Whether the visible list is reading its first page again on a pull. */
    val isRefreshing: Boolean
        get() = when (section) {
            GraceSection.COMPANY -> isRefreshingCompany
            GraceSection.SITES -> sites.phase == PagingPhase.REFRESHING
            GraceSection.GROUPS -> groups.phase == PagingPhase.REFRESHING
            GraceSection.PEOPLE -> people.phase == PagingPhase.REFRESHING
            GraceSection.PREVIEW -> preview.optionsLoading && preview.options.isNotEmpty()
        }

    /** The minutes form a main action opens; null for "Create group", which opens the group form. */
    fun request(action: GraceMainAction): GraceMinutesRequest? = when (action) {
        GraceMainAction.SET_DEFAULT, GraceMainAction.EDIT_DEFAULT ->
            GraceMinutesRequest(GraceScope.COMPANY, configId = baseline?.configId, lateMinutes = companyLateMinutes, earlyMinutes = companyEarlyMinutes)
        GraceMainAction.ADD_SITE_OVERRIDE ->
            GraceMinutesRequest(GraceScope.SITE, lateMinutes = companyLateMinutes, earlyMinutes = companyEarlyMinutes)
        GraceMainAction.ADD_PERSON_OVERRIDE ->
            GraceMinutesRequest(GraceScope.PERSON, lateMinutes = companyLateMinutes, earlyMinutes = companyEarlyMinutes)
        GraceMainAction.CREATE_GROUP -> null
    }

    /** A site's own rule, or a new override from the company minutes. */
    fun request(site: SiteGraceRow): GraceMinutesRequest = GraceMinutesRequest(
        scope = GraceScope.SITE,
        target = GraceOption(site.id, site.name),
        configId = site.grace?.id,
        lateMinutes = site.grace?.lateCheckInTime ?: companyLateMinutes,
        earlyMinutes = site.grace?.earlyCheckOutTime ?: companyEarlyMinutes,
    )

    fun request(person: PersonGraceRow): GraceMinutesRequest = GraceMinutesRequest(
        scope = GraceScope.PERSON,
        target = GraceOption(person.id, person.name),
        configId = person.grace?.id,
        lateMinutes = person.grace?.lateCheckInTime ?: companyLateMinutes,
        earlyMinutes = person.grace?.earlyCheckOutTime ?: companyEarlyMinutes,
    )

    fun request(group: GraceGroup): GraceMinutesRequest = GraceMinutesRequest(
        scope = GraceScope.GROUP,
        target = GraceOption(group.id, group.name),
        configId = group.graceConfig?.id,
        lateMinutes = group.graceConfig?.lateCheckInTime ?: companyLateMinutes,
        earlyMinutes = group.graceConfig?.earlyCheckOutTime ?: companyEarlyMinutes,
    )

    companion object {
        /** A site or a person: a new override, or a change to their own rule and its removal. */
        fun overrideActions(rule: GraceConfig?): List<GraceCardAction> =
            if (rule == null) listOf(GraceCardAction.OVERRIDE) else listOf(GraceCardAction.EDIT, GraceCardAction.REMOVE)

        fun groupActions(group: GraceGroup): List<GraceCardAction> = buildList {
            add(GraceCardAction.MEMBERS)
            add(if (group.graceConfig == null) GraceCardAction.SET_GROUP_GRACE else GraceCardAction.EDIT_GROUP_GRACE)
            if (group.graceConfig != null) add(GraceCardAction.RESET_GROUP_GRACE)
            add(GraceCardAction.EDIT_GROUP)
            add(GraceCardAction.DELETE_GROUP)
        }
    }
}

/** One sentence of the preview's explanation; each argument is a name, or a word in place of a missing one. */
data class GraceSentence(@StringRes val id: Int, val args: List<UiText> = emptyList())

/** Where the rule of a preview comes from, which site was used and the person's group, in the Flutter wording. */
fun GracePreview.explanation(siteSupervisors: Boolean): List<GraceSentence> {
    val site = siteName.filled()?.let(::uiText) ?: uiText(R.string.unknown_site)
    val group = groupName.filled()?.let(::uiText) ?: uiText(R.string.grace_group)
    val source = when (sourceType) {
        GraceScope.PERSON.value -> GraceSentence(if (siteSupervisors) R.string.grace_explain_guard_site_supervisor else R.string.grace_explain_guard)
        GraceScope.GROUP.value -> GraceSentence(R.string.grace_explain_group, listOf(group, site))
        GraceScope.SITE.value -> GraceSentence(R.string.grace_explain_site, listOf(site))
        LEGACY_SOURCE -> GraceSentence(R.string.grace_explain_legacy)
        else -> GraceSentence(R.string.grace_explain_company)
    }
    val siteSource = when (this.siteSource) {
        "SCHEDULE" -> GraceSentence(R.string.grace_site_from_schedule, listOf(site))
        "PROFILE" -> GraceSentence(R.string.grace_site_from_profile, listOf(site))
        else -> GraceSentence(R.string.grace_site_from_none)
    }
    val groupLine = groupName.filled()?.let { GraceSentence(R.string.grace_group_used, listOf(uiText(it))) }
        ?: GraceSentence(if (siteSupervisors) R.string.grace_no_group_site_supervisor else R.string.grace_no_group)
    return listOf(source, siteSource, groupLine)
}

/** The source of a preview in words: the server's name for it, else its kind. */
val GracePreview.sourceLabel: String
    get() = sourceName.filled() ?: sourceType

private const val LEGACY_SOURCE = "LEGACY_SETTING"

/** The text without its outer spaces; null when nothing is left. */
internal fun String?.filled(): String? = this?.trim()?.takeIf { it.isNotEmpty() }
