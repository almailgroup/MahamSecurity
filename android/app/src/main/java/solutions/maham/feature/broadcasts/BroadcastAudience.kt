package solutions.maham.feature.broadcasts

import androidx.annotation.StringRes
import kotlin.coroutines.cancellation.CancellationException
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.flow.update
import kotlinx.coroutines.launch
import solutions.maham.R
import solutions.maham.core.broadcast.BroadcastChoice
import solutions.maham.core.broadcast.BroadcastOption
import solutions.maham.core.broadcast.BroadcastPick
import solutions.maham.core.broadcast.BroadcastRecipients
import solutions.maham.core.broadcast.BroadcastTarget
import solutions.maham.core.model.RoleTemplate
import solutions.maham.core.repository.BroadcastRepository
import solutions.maham.designsystem.message.AppMessenger

/** Which form an audience belongs to: the two Flutter forms label and load people differently. */
enum class BroadcastKind { NOTIFICATION, EMAIL }

/**
 * Who a notification or an email goes to, as both forms choose it.
 *
 * @property choices the roles or people of [target].
 * @property pick the ticks of the open picker; null while it is closed.
 * @property isPickingTarget the "Visible To" sheet is open.
 */
data class AudienceState(
    val kind: BroadcastKind = BroadcastKind.NOTIFICATION,
    val target: BroadcastTarget = BroadcastTarget.COMPANY,
    val choices: List<BroadcastChoice> = emptyList(),
    val isLoading: Boolean = false,
    val selectedIds: List<String> = emptyList(),
    val isPickingTarget: Boolean = false,
    val pick: BroadcastPick? = null,
) {
    /** The chosen labels, in the list's order, for the field. */
    val summary: String?
        get() = choices.filter { it.id in selectedIds }.joinToString(", ") { it.label }.takeIf { it.isNotEmpty() }
}

/**
 * The audience part of the send forms (Flutter `SendNotificationFormCubit` and
 * `SendEmailFormCubit`). Each audience's choices load the first time it is picked, and again
 * when that load came back empty or failed. Sites and supervisors share one chosen list, which
 * empties when the audience changes, as in the Flutter forms. The notification form offers
 * active employees and shows sites and employees by email; the email form offers every
 * employee and shows everyone by name.
 */
class BroadcastAudience(
    private val scope: CoroutineScope,
    private val repository: BroadcastRepository,
    private val messenger: AppMessenger,
    private val kind: BroadcastKind,
) {
    private val roles = MutableStateFlow<List<RoleTemplate>>(emptyList())
    private val loaded = MutableStateFlow<Map<BroadcastTarget, List<BroadcastChoice>>>(emptyMap())
    private val loading = MutableStateFlow<Set<BroadcastTarget>>(emptySet())
    private val selected = MutableStateFlow<Map<Slot, List<String>>>(emptyMap())
    private val target = MutableStateFlow(BroadcastTarget.COMPANY)
    private val picking = MutableStateFlow(false)
    private val pick = MutableStateFlow<BroadcastPick?>(null)

    private val current = MutableStateFlow(AudienceState(kind = kind))

    val state: StateFlow<AudienceState> = current.asStateFlow()

    private fun publish() {
        val chosenTarget = target.value
        current.value = AudienceState(
            kind = kind,
            target = chosenTarget,
            choices = loaded.value[chosenTarget].orEmpty(),
            isLoading = chosenTarget in loading.value,
            selectedIds = selected.value[slotOf(chosenTarget)].orEmpty(),
            isPickingTarget = picking.value,
            pick = currentPick(),
        )
    }

    /** Loads the roles of the first audience. */
    fun start() = load(target.value)

    private val personLabel: (BroadcastOption) -> BroadcastChoice? =
        if (kind == BroadcastKind.NOTIFICATION) BroadcastChoice::emailFirst else BroadcastChoice::nameOnly

    private fun load(forTarget: BroadcastTarget) {
        if (loaded.value[forTarget].orEmpty().isNotEmpty() || forTarget in loading.value) return
        loading.update { it + forTarget }
        publish()
        scope.launch {
            try {
                val choices = when (forTarget) {
                    BroadcastTarget.COMPANY -> repository.roles().also { roles.value = it }.mapNotNull { role ->
                        role.id?.let { BroadcastChoice(it, role.name.orEmpty()) }
                    }
                    BroadcastTarget.SITE_MANAGEMENT -> repository.sites().mapNotNull(personLabel)
                    BroadcastTarget.SITE_SUPERVISOR -> repository.supervisors().mapNotNull(BroadcastChoice::nameOnly)
                    BroadcastTarget.EMPLOYEE -> repository.employees(activeOnly = kind == BroadcastKind.NOTIFICATION).mapNotNull(personLabel)
                }
                loaded.update { it + (forTarget to choices) }
            } catch (cancelled: CancellationException) {
                throw cancelled
            } catch (failure: Exception) {
                messenger.showError(failure)
            } finally {
                loading.update { it - forTarget }
                publish()
            }
        }
    }

    fun openTargets() {
        picking.value = true
        publish()
    }

    fun chooseTarget(choice: BroadcastTarget) {
        picking.value = false
        if (choice != target.value) {
            target.value = choice
            selected.update { it - Slot.SITES }
            load(choice)
        }
        publish()
    }

    /** Opens the picker of the chosen audience; an audience whose load failed is asked again. */
    fun openPicker() {
        val state = current.value
        load(state.target)
        pick.value = BroadcastPick(state.choices.map { it.id }, state.selectedIds)
        publish()
    }

    /** The picker shows the choices as they arrive. */
    private fun currentPick(): BroadcastPick? {
        val open = pick.value ?: return null
        val ids = loaded.value[target.value].orEmpty().map { it.id }
        return if (open.allIds == ids) open else open.copy(allIds = ids, chosen = open.chosen.filter { it in ids })
    }

    fun togglePick(id: String) {
        pick.value = currentPick()?.toggle(id)
        publish()
    }

    fun togglePickAll() {
        pick.value = currentPick()?.toggleAll()
        publish()
    }

    fun applyPick() {
        val chosen = currentPick() ?: return
        selected.update { it + (slotOf(target.value) to chosen.chosen) }
        pick.value = null
        publish()
    }

    fun dismiss() {
        picking.value = false
        pick.value = null
        publish()
    }

    /** Who to send to; roles go by their code, else their id. */
    fun recipients(): BroadcastRecipients {
        val chosenTarget = target.value
        val ids = selected.value[slotOf(chosenTarget)].orEmpty()
        return when (chosenTarget) {
            BroadcastTarget.COMPANY -> BroadcastRecipients(
                chosenTarget,
                roleCodes = roles.value.filter { it.id in ids }.mapNotNull { role -> role.roleCode?.takeIf { it.isNotBlank() } ?: role.id },
            )
            BroadcastTarget.SITE_MANAGEMENT, BroadcastTarget.SITE_SUPERVISOR -> BroadcastRecipients(chosenTarget, siteIds = ids)
            BroadcastTarget.EMPLOYEE -> BroadcastRecipients(chosenTarget, employeeIds = ids)
        }
    }

    private enum class Slot { ROLES, SITES, EMPLOYEES }

    private fun slotOf(target: BroadcastTarget): Slot = when (target) {
        BroadcastTarget.COMPANY -> Slot.ROLES
        BroadcastTarget.SITE_MANAGEMENT, BroadcastTarget.SITE_SUPERVISOR -> Slot.SITES
        BroadcastTarget.EMPLOYEE -> Slot.EMPLOYEES
    }
}

/** The name of an audience in the "Visible To" menu and on a card. */
@get:StringRes
internal val BroadcastTarget.labelRes: Int
    get() = when (this) {
        BroadcastTarget.COMPANY -> R.string.company_label
        BroadcastTarget.SITE_MANAGEMENT -> R.string.sites_management
        BroadcastTarget.SITE_SUPERVISOR -> R.string.site_supervisor
        BroadcastTarget.EMPLOYEE -> R.string.employee
    }

/**
 * The field of the chosen audience's roles or people: its label, whether a star is added to it,
 * its hint and what an empty picker says.
 */
internal data class AudienceFieldTexts(@StringRes val label: Int, val addsStar: Boolean, @StringRes val prompt: Int, @StringRes val empty: Int)

internal val AudienceState.fieldTexts: AudienceFieldTexts
    get() = when (kind) {
        BroadcastKind.NOTIFICATION -> when (target) {
            // The Flutter form marks only roles and employees as required, though every audience needs a choice.
            BroadcastTarget.COMPANY -> AudienceFieldTexts(R.string.roles, true, R.string.select_roles, R.string.no_roles_available)
            BroadcastTarget.SITE_MANAGEMENT -> AudienceFieldTexts(R.string.sites_management, false, R.string.sites_management, R.string.no_site_available)
            BroadcastTarget.SITE_SUPERVISOR ->
                AudienceFieldTexts(R.string.site_supervisor, false, R.string.site_supervisor, R.string.no_site_supervisor_list_found)
            BroadcastTarget.EMPLOYEE ->
                AudienceFieldTexts(R.string.select_employees_required, false, R.string.select_employees, R.string.no_employee_available)
        }
        BroadcastKind.EMAIL -> when (target) {
            BroadcastTarget.COMPANY -> AudienceFieldTexts(R.string.roles, true, R.string.select_roles, R.string.no_roles_available)
            BroadcastTarget.SITE_MANAGEMENT -> AudienceFieldTexts(R.string.sites_management, true, R.string.sites_management, R.string.no_site_available)
            BroadcastTarget.SITE_SUPERVISOR ->
                AudienceFieldTexts(R.string.site_supervisor, true, R.string.site_supervisor, R.string.no_site_supervisor_list_found)
            BroadcastTarget.EMPLOYEE -> AudienceFieldTexts(R.string.select_employee, true, R.string.select_employee, R.string.no_employees_found)
        }
    }
