package solutions.maham.core.asset

import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.flow.update
import solutions.maham.core.model.ACTIVE_STATUS
import solutions.maham.core.model.AccountType
import solutions.maham.core.model.Asset
import solutions.maham.core.model.AssetCategory
import solutions.maham.core.model.INACTIVE_STATUS
import solutions.maham.core.model.Permission
import solutions.maham.core.model.SiteOption
import solutions.maham.core.model.User
import solutions.maham.core.session.Access
import solutions.maham.core.session.SessionEndListener

/** Where an asset is (`status`). */
enum class AssetStatus(val value: Int) {
    AVAILABLE(1),
    WITH_SITE(3),
    WITH_EMPLOYEE(4);

    companion object {
        fun of(value: Int?): AssetStatus? = entries.firstOrNull { it.value == value }
    }
}

enum class AssetCondition(val value: Int) {
    GOOD(1),
    FAIR(2),
    DAMAGED(3),
    LOST(4);

    companion object {
        fun of(value: Int?): AssetCondition? = entries.firstOrNull { it.value == value }
    }
}

/** The step an asset was given out with. */
enum class AssetAssignmentLevel(val value: Int) {
    COMPANY_TO_SITE(1),
    SITE_TO_EMPLOYEE(2);

    companion object {
        fun of(value: Int?): AssetAssignmentLevel? = entries.firstOrNull { it.value == value }
    }
}

/** The state of an assignment batch. Only an active or partly returned one can be returned. */
enum class AssetBatchStatus(val value: Int) {
    PENDING_HANDOVER(1),
    ACTIVE(2),
    PARTIALLY_RETURNED(3),
    RETURNED(4),
    CANCELLED(5);

    val isReturnable: Boolean
        get() = this == ACTIVE || this == PARTIALLY_RETURNED

    companion object {
        fun of(value: Int?): AssetBatchStatus? = entries.firstOrNull { it.value == value }
    }
}

/** `isActive` of an asset or a category that is on, and of one that is off. */
const val ASSET_ACTIVE = ACTIVE_STATUS
const val ASSET_INACTIVE = INACTIVE_STATUS

val Asset.isActiveAsset: Boolean
    get() = isActive == ASSET_ACTIVE

val Asset.isAvailable: Boolean
    get() = status == AssetStatus.AVAILABLE.value

val Asset.isWithSite: Boolean
    get() = status == AssetStatus.WITH_SITE.value

val Asset.isWithEmployee: Boolean
    get() = status == AssetStatus.WITH_EMPLOYEE.value

val AssetCategory.isActiveCategory: Boolean
    get() = isActive == ASSET_ACTIVE

/** "SN-12 Radio": the serial number and the name, as the asset pickers list an asset. */
val Asset.pickerLabel: String
    get() = "${serialNumber?.trim()?.ifEmpty { null } ?: "—"} ${name?.trim()?.ifEmpty { null } ?: "—"}".trim()

/**
 * Whether the asset can be returned now. The guard's list says so itself; otherwise an asset
 * with a site goes back from its company-to-site step (or from its site when no step is known),
 * and an asset with an employee from its site-to-employee step.
 */
val Asset.canReturn: Boolean
    get() {
        serverCanReturn?.let { return it }
        val assignment = activeAssignment
        val returnable = assignment != null && !assignment.batchId.isNullOrEmpty() &&
            (AssetBatchStatus.of(assignment.batchStatus)?.isReturnable ?: true)
        val level = assignment?.level
        return when {
            isWithSite -> if (returnable) level == AssetAssignmentLevel.COMPANY_TO_SITE.value else siteId != null
            isWithEmployee -> returnable && level == AssetAssignmentLevel.SITE_TO_EMPLOYEE.value
            else -> false
        }
    }

/**
 * Whether the asset can be moved to another person: the company moves one held by a site
 * supervisor or an employee, a site supervisor and a guard one held by an employee.
 */
fun Asset.showsReassign(siteActor: Boolean, companyActor: Boolean): Boolean = when {
    !isActiveAsset -> false
    siteActor -> isWithEmployee
    companyActor -> isWithSite || isWithEmployee
    else -> isWithEmployee
}

/** Who holds an asset, as the list names it. */
sealed interface AssetHolder {
    data class Named(val name: String) : AssetHolder

    /** Nobody: it is in the company pool. */
    data object CompanyPool : AssetHolder
}

/** The employee, else the site supervisor, else the site, else the company pool. */
val Asset.holder: AssetHolder
    get() = listOf(currentGuardName, currentSupervisorName, currentSiteName)
        .firstNotNullOfOrNull { it?.trim()?.takeIf(String::isNotEmpty) }
        ?.let { AssetHolder.Named(it) }
        ?: AssetHolder.CompanyPool

/** What can be done with one asset, in the order the Flutter card lists the buttons. */
enum class AssetAction { VIEW_DETAILS, HISTORY, EDIT, ASSIGN, RETURN, REASSIGN, TOGGLE, DELETE }

/**
 * What the signed-in account may do with assets. Only a company role is checked against
 * permission keys.
 *
 * @property canView a company role needs `asset_list`; a guard always sees their own.
 * @property canOpen the details: everybody but a guard; a company role needs `asset_view`.
 * @property canAdd and [canUpdate], [canDelete]: the company and its roles with the key.
 * @property canAssign assign, and return from the company's or the site's side: everybody but a
 *   guard; a company role needs `asset_assign`.
 * @property canReassign move to another person: a site supervisor, a guard, the company, and a
 *   company role with `asset_assign`.
 * @property canViewHistory the company, and a company role with `asset_view`.
 * @property canEmployeeReturn a guard the company allows to return assets.
 */
data class AssetRights(
    val accountType: AccountType? = null,
    val canView: Boolean = false,
    val canOpen: Boolean = false,
    val canAdd: Boolean = false,
    val canUpdate: Boolean = false,
    val canAssign: Boolean = false,
    val canDelete: Boolean = false,
    val canReassign: Boolean = false,
    val canViewHistory: Boolean = false,
    val canEmployeeReturn: Boolean = false,
) {
    val isGuard: Boolean
        get() = accountType == AccountType.GUARD

    val isSiteActor: Boolean
        get() = accountType == AccountType.SITE_SUPERVISOR

    val isCompanyActor: Boolean
        get() = accountType == AccountType.COMPANY || accountType == AccountType.COMPANY_ROLE

    /** A guard's list has no filter. */
    val canFilter: Boolean
        get() = !isGuard

    /** A site supervisor's list is limited to their sites already. */
    val filtersBySite: Boolean
        get() = !isSiteActor

    /** The state of an asset is not shown to a guard, nor to a site supervisor for an asset with them. */
    fun showsStatus(asset: Asset): Boolean = !isGuard && !(isSiteActor && asset.isWithSite)

    /** On and off is shown to everybody but a guard. */
    val showsActiveState: Boolean
        get() = !isGuard

    /** Only an available asset is switched on or off. */
    fun canToggle(asset: Asset): Boolean = canUpdate && asset.isAvailable

    private fun canAssignThis(asset: Asset): Boolean =
        canAssign && asset.isActiveAsset && (if (isSiteActor) asset.isWithSite else asset.isAvailable)

    /** The buttons under an asset of the list. */
    fun listActions(asset: Asset): List<AssetAction> = buildList {
        if (canOpen) add(AssetAction.VIEW_DETAILS)
        if (canViewHistory) add(AssetAction.HISTORY)
        if (canUpdate) add(AssetAction.EDIT)
        if (canAssignThis(asset)) add(AssetAction.ASSIGN)
        if ((canAssign || canEmployeeReturn) && asset.canReturn) add(AssetAction.RETURN)
        if (canReassign && asset.showsReassign(isSiteActor, isCompanyActor)) add(AssetAction.REASSIGN)
        if (canDelete && asset.isAvailable) add(AssetAction.DELETE)
    }

    /** The buttons at the foot of the details. */
    fun detailActions(asset: Asset): List<AssetAction> = buildList {
        if (canViewHistory) add(AssetAction.HISTORY)
        if (canUpdate) add(AssetAction.EDIT)
        if (canAssignThis(asset)) add(AssetAction.ASSIGN)
        if (canAssign && asset.canReturn) add(AssetAction.RETURN)
        if (canReassign && asset.showsReassign(isSiteActor, isCompanyActor)) add(AssetAction.REASSIGN)
        if (canToggle(asset)) add(AssetAction.TOGGLE)
        if (canDelete && asset.isAvailable) add(AssetAction.DELETE)
    }

    companion object {
        fun of(access: Access, user: User?): AssetRights {
            val type = access.accountType
            val guard = type == AccountType.GUARD
            val site = type == AccountType.SITE_SUPERVISOR
            val company = type == AccountType.COMPANY
            val role = type == AccountType.COMPANY_ROLE
            val manages = type != null && !guard && !site
            return AssetRights(
                accountType = type,
                canView = guard || access.allows(Permission.ASSET_LIST),
                canOpen = type != null && !guard && access.allows(Permission.ASSET_VIEW),
                canAdd = manages && access.allows(Permission.ASSET_ADD),
                canUpdate = manages && access.allows(Permission.ASSET_UPDATE),
                canAssign = type != null && !guard && access.allows(Permission.ASSET_ASSIGN),
                canDelete = manages && access.allows(Permission.ASSET_DELETE),
                canReassign = site || guard || company || (role && access.allows(Permission.ASSET_ASSIGN)),
                canViewHistory = company || (role && access.allows(Permission.ASSET_VIEW)),
                canEmployeeReturn = guard && user?.canReturnAssignedAssets == true,
            )
        }
    }
}

/** The filter of the asset list. A guard's list has none. */
data class AssetFilter(
    val status: AssetStatus? = null,
    val category: AssetCategory? = null,
    val condition: AssetCondition? = null,
    val site: SiteOption? = null,
) {
    val isApplied: Boolean
        get() = status != null || category != null || condition != null || site != null
}

/** Everything the asset list is asked for with. */
data class AssetListQuery(val search: String? = null, val filter: AssetFilter = AssetFilter())

/**
 * The assets the lists last showed, so that the details and the forms start from the same
 * record. A change made elsewhere is counted in [version], so that the list behind loads
 * again. Cleared when the session ends.
 */
class AssetRecords : SessionEndListener {

    @Volatile
    private var rows: List<Asset> = emptyList()

    private val changes = MutableStateFlow(0)

    val version: StateFlow<Int> = changes.asStateFlow()

    fun remember(asset: Asset) {
        val id = asset.id ?: return
        rows = listOf(asset) + rows.filterNot { it.id == id }.take(KEPT - 1)
    }

    fun asset(id: String): Asset? = rows.firstOrNull { it.id == id }

    fun markChanged() = changes.update { it + 1 }

    override suspend fun onSessionEnded() {
        rows = emptyList()
    }

    private companion object {
        const val KEPT = 20
    }
}
