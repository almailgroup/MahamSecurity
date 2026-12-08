package solutions.maham.feature.grace

import androidx.compose.foundation.text.input.TextFieldState
import androidx.compose.runtime.snapshotFlow
import kotlin.coroutines.cancellation.CancellationException
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Job
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.SharingStarted
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.combine
import kotlinx.coroutines.flow.drop
import kotlinx.coroutines.flow.map
import kotlinx.coroutines.flow.stateIn
import kotlinx.coroutines.flow.update
import kotlinx.coroutines.launch
import solutions.maham.R
import solutions.maham.core.grace.AttendanceGraceRules
import solutions.maham.core.grace.GraceGroup
import solutions.maham.core.grace.GraceGroupAssignment
import solutions.maham.core.grace.GraceGroupDetail
import solutions.maham.core.grace.GraceOption
import solutions.maham.core.grace.GraceOptionPage
import solutions.maham.core.grace.GraceScope
import solutions.maham.core.grace.GraceTextError
import solutions.maham.core.grace.GraceWorkforce
import solutions.maham.designsystem.component.onSearchSettled
import solutions.maham.designsystem.message.AppMessenger
import solutions.maham.designsystem.message.MessageKind
import solutions.maham.designsystem.text.uiText

/** What the forms of the grace screen ask of the screen behind them. */
internal interface GraceFormHost {
    val canUpdate: Boolean
    val messenger: AppMessenger

    /** One page of the sites, groups or people of the workforce a picker offers. */
    suspend fun options(scope: GraceScope, page: Int, search: String): GraceOptionPage

    /** Every choice a picker offers, page after page up to the Flutter picker's limit. */
    suspend fun allOptions(scope: GraceScope): List<GraceOption>

    /** Creates or changes a rule; true once saved, the message shown and the form closed. */
    suspend fun saveGrace(scope: GraceScope, targetId: String?, configId: String?, late: Int, early: Int): Boolean

    /** Creates or renames a group of the shown workforce; true once saved and the form closed. */
    suspend fun saveGroup(id: String?, name: String, description: String): Boolean

    /** A group's members and who is in which group; null after a failure, which has been shown. */
    suspend fun loadMembers(group: GraceGroup): Pair<GraceGroupDetail, List<GraceGroupAssignment>>?

    /** Replaces a group's members; true once saved and the form closed. */
    suspend fun saveMembers(group: GraceGroup, personIds: List<String>): Boolean

    fun closeSheet()
}

/**
 * @property target the site, group or person chosen on the form, or the one it was opened for.
 * @property choosingTarget the list of targets is shown in place of the fields.
 * @property lateError the late minutes are not a whole number from 0 to 240, shown once the
 *   field was changed or saving was tried; [earlyError] the same for the early minutes.
 * @property targetMissing a new override has no site, group or person yet, shown once saving was tried.
 * @property isComplete the target is chosen and both minutes pass, so "Save" can send.
 */
data class GraceMinutesFormState(
    val target: GraceOption? = null,
    val targets: List<GraceOption> = emptyList(),
    val targetsLoading: Boolean = false,
    val targetsError: Throwable? = null,
    val choosingTarget: Boolean = false,
    val lateError: Boolean = false,
    val earlyError: Boolean = false,
    val targetMissing: Boolean = false,
    val isComplete: Boolean = false,
    val isSaving: Boolean = false,
    val canSave: Boolean = false,
)

/**
 * The grace minutes form (Flutter `_GraceMinutesSheet`): the late check-in and early check-out
 * minutes of the company default or of one site, group or person. A new override chooses its
 * site, group or person on the form from every one the workforce has.
 */
class GraceMinutesForm internal constructor(
    val request: GraceMinutesRequest,
    val workforce: GraceWorkforce,
    private val host: GraceFormHost,
    private val scope: CoroutineScope,
) {
    /** Digits only, as the Flutter field takes them. */
    val late = TextFieldState(request.lateMinutes.toString())
    val early = TextFieldState(request.earlyMinutes.toString())

    private val local = MutableStateFlow(Local(target = request.target))

    val state: StateFlow<GraceMinutesFormState> =
        combine(local, snapshotFlow { late.text.toString() to early.text.toString() }) { local, _ -> describe(local) }
            .stateIn(scope, SharingStarted.Eagerly, describe(local.value))

    private var targetsJob: Job? = null

    init {
        scope.launch { snapshotFlow { late.text.toString() }.drop(1).collect { local.update { it.copy(lateEdited = true) } } }
        scope.launch { snapshotFlow { early.text.toString() }.drop(1).collect { local.update { it.copy(earlyEdited = true) } } }
    }

    /** Reads the targets a new override can be for; called once the form is on screen. */
    internal fun start() {
        if (request.asksTarget && local.value.targets.isEmpty() && !local.value.targetsLoading) loadTargets()
    }

    private fun describe(local: Local): GraceMinutesFormState {
        val showsErrors = local.triedSaving
        val lateValid = AttendanceGraceRules.minutes(late.text.toString()) != null
        val earlyValid = AttendanceGraceRules.minutes(early.text.toString()) != null
        val hasTarget = !request.asksTarget || local.target != null
        return GraceMinutesFormState(
            target = local.target,
            targets = local.targets,
            targetsLoading = local.targetsLoading,
            targetsError = local.targetsError,
            choosingTarget = local.choosingTarget,
            lateError = (local.lateEdited || showsErrors) && !lateValid,
            earlyError = (local.earlyEdited || showsErrors) && !earlyValid,
            targetMissing = showsErrors && !hasTarget,
            isComplete = hasTarget && lateValid && earlyValid,
            isSaving = local.isSaving,
            canSave = host.canUpdate && !local.isSaving,
        )
    }

    fun loadTargets() {
        if (!request.asksTarget) return
        targetsJob?.cancel()
        local.update { it.copy(targetsLoading = true, targetsError = null) }
        targetsJob = scope.launch {
            try {
                val targets = host.allOptions(request.scope)
                local.update { it.copy(targets = targets, targetsLoading = false) }
            } catch (cancelled: CancellationException) {
                throw cancelled
            } catch (failure: Exception) {
                local.update { it.copy(targetsLoading = false, targetsError = failure) }
            }
        }
    }

    fun openTargets() {
        if (request.asksTarget && !local.value.isSaving) local.update { it.copy(choosingTarget = true) }
    }

    fun closeTargets() = local.update { it.copy(choosingTarget = false) }

    fun chooseTarget(option: GraceOption) {
        if (!request.asksTarget || local.value.targets.none { it.id == option.id }) return
        local.update { it.copy(target = option, choosingTarget = false) }
    }

    /** A tap on "Save" while the form is unfinished: the target and the minutes say what they need. */
    fun showAllErrors() = local.update { it.copy(triedSaving = true) }

    /** Checks the target first, then the minutes, as the Flutter form does; then saves the rule. */
    fun save() {
        if (!state.value.canSave) return
        val now = local.value
        if (request.asksTarget && now.target == null) {
            host.messenger.show(uiText(R.string.grace_target_required), MessageKind.ERROR)
            return
        }
        local.update { it.copy(triedSaving = true) }
        val lateMinutes = AttendanceGraceRules.minutes(late.text.toString()) ?: return
        val earlyMinutes = AttendanceGraceRules.minutes(early.text.toString()) ?: return
        local.update { it.copy(isSaving = true) }
        scope.launch {
            try {
                host.saveGrace(request.scope, now.target?.id, request.configId, lateMinutes, earlyMinutes)
            } finally {
                local.update { it.copy(isSaving = false) }
            }
        }
    }

    private data class Local(
        val target: GraceOption? = null,
        val targets: List<GraceOption> = emptyList(),
        val targetsLoading: Boolean = false,
        val targetsError: Throwable? = null,
        val choosingTarget: Boolean = false,
        val lateEdited: Boolean = false,
        val earlyEdited: Boolean = false,
        val triedSaving: Boolean = false,
        val isSaving: Boolean = false,
    )
}

/**
 * @property nameError shown once the name was changed or saving was tried.
 * @property descriptionError shown as soon as the description is too long.
 * @property isComplete both texts pass, so "Save" can send.
 */
data class GraceGroupFormState(
    val nameError: GraceTextError? = null,
    val descriptionError: GraceTextError? = null,
    val isComplete: Boolean = false,
    val isSaving: Boolean = false,
    val canSave: Boolean = false,
)

/**
 * Creating or renaming a group (Flutter `_GroupFormSheet`): a name, which is required, and a
 * description, both sent trimmed and within the server's limits.
 *
 * @property group the group being changed; null for a new one.
 */
class GraceGroupForm internal constructor(
    val group: GraceGroup?,
    val workforce: GraceWorkforce,
    private val host: GraceFormHost,
    private val scope: CoroutineScope,
) {
    val name = TextFieldState(group?.name.orEmpty())
    val description = TextFieldState(group?.description.orEmpty())

    private val local = MutableStateFlow(Local())

    val state: StateFlow<GraceGroupFormState> =
        combine(local, snapshotFlow { name.text.toString() to description.text.toString() }) { local, _ -> describe(local) }
            .stateIn(scope, SharingStarted.Eagerly, describe(local.value))

    init {
        scope.launch { snapshotFlow { name.text.toString() }.drop(1).collect { local.update { it.copy(nameEdited = true) } } }
    }

    private fun describe(local: Local): GraceGroupFormState {
        val nameFailure = AttendanceGraceRules.nameError(name.text.toString())
        val descriptionFailure = AttendanceGraceRules.descriptionError(description.text.toString())
        return GraceGroupFormState(
            nameError = nameFailure.takeIf { local.nameEdited || local.triedSaving },
            descriptionError = descriptionFailure,
            isComplete = nameFailure == null && descriptionFailure == null,
            isSaving = local.isSaving,
            canSave = host.canUpdate && !local.isSaving,
        )
    }

    /** A tap on "Save" while the name is missing or a text is too long: their messages show. */
    fun showAllErrors() = local.update { it.copy(triedSaving = true) }

    fun save() {
        if (!state.value.canSave) return
        local.update { it.copy(triedSaving = true) }
        val nameText = name.text.toString()
        val descriptionText = description.text.toString()
        if (AttendanceGraceRules.nameError(nameText) != null || AttendanceGraceRules.descriptionError(descriptionText) != null) return
        local.update { it.copy(isSaving = true) }
        scope.launch {
            try {
                host.saveGroup(group?.id, nameText.trim(), descriptionText.trim())
            } finally {
                local.update { it.copy(isSaving = false) }
            }
        }
    }

    private data class Local(val nameEdited: Boolean = false, val triedSaving: Boolean = false, val isSaving: Boolean = false)
}

/**
 * One person on the member list.
 *
 * @property assignedTo the other group the person is in: shown, but they cannot be ticked.
 */
data class GraceMemberRow(
    val id: String,
    val name: String,
    val subtitle: String? = null,
    val isSelected: Boolean = false,
    val assignedTo: String? = null,
) {
    val isBlocked: Boolean
        get() = assignedTo != null
}

/**
 * @property isLoading the members and who is in which group are being read.
 * @property rows the members and the loaded people that match the search, those in another
 *   group last, each part by name.
 */
data class GraceMembersFormState(
    val isLoading: Boolean = true,
    val rows: List<GraceMemberRow> = emptyList(),
    val selectedCount: Int = 0,
    val isLoadingMore: Boolean = false,
    val canLoadMore: Boolean = false,
    val isSaving: Boolean = false,
    val canSave: Boolean = false,
)

/**
 * "Manage Members" of a group (Flutter `_GroupMembersSheet`): the group's members and the
 * workforce's people, page by page, to tick. A person can be in one group only, so those in
 * another group are listed last and cannot be ticked. Saving replaces the members.
 */
class GraceMembersForm internal constructor(
    val group: GraceGroup,
    val workforce: GraceWorkforce,
    private val host: GraceFormHost,
    private val scope: CoroutineScope,
) {
    val search = TextFieldState()

    private val local = MutableStateFlow(Local())

    val state: StateFlow<GraceMembersFormState> = local.map(::describe).stateIn(scope, SharingStarted.Eagerly, describe(local.value))

    private var peopleJob: Job? = null

    private var started = false

    /** Reads the members, then the people; called once the form is on screen. */
    internal fun start() {
        if (started) return
        started = true
        scope.launch { loadMembers() }
        scope.launch {
            search.onSearchSettled { text ->
                local.update { it.copy(appliedSearch = text.trim()) }
                // Until the members are read, the first page waits and then takes this search.
                if (!local.value.isLoading) loadPeople(reset = true)
            }
        }
    }

    private suspend fun loadMembers() {
        val answer = host.loadMembers(group)
        if (answer == null) {
            // The failure has been shown; the sheet has nothing to offer without the members.
            host.closeSheet()
            return
        }
        val (detail, assignments) = answer
        local.update { now ->
            now.copy(
                isLoading = false,
                selected = detail.members.map { it.id }.filter { it.isNotEmpty() }.toSet(),
                pinned = detail.members.filter { it.name.isNotBlank() }.map {
                    GraceOption(it.id, it.name, AttendanceGraceRules.personSubtitle(it.number, it.email))
                },
                assignments = assignments.associateBy { it.personId },
            )
        }
        loadPeople(reset = true)
    }

    private fun describe(local: Local): GraceMembersFormState {
        val needle = local.appliedSearch.lowercase()
        val merged = LinkedHashMap<String, GraceOption>()
        (local.pinned + local.loaded).forEach { option ->
            val haystack = "${option.name} ${option.subtitle.orEmpty()}".lowercase()
            if (needle.isEmpty() || haystack.contains(needle)) merged[option.id] = option
        }
        val rows = merged.values
            .sortedWith(compareBy<GraceOption>({ blockedBy(local, it.id) != null }, { it.name.lowercase() }))
            .map { option ->
                val blockedBy = blockedBy(local, option.id)
                GraceMemberRow(
                    id = option.id,
                    name = option.name,
                    subtitle = if (blockedBy == null) option.subtitle else null,
                    isSelected = option.id in local.selected,
                    assignedTo = blockedBy,
                )
            }
        return GraceMembersFormState(
            isLoading = local.isLoading,
            rows = rows,
            selectedCount = local.selected.size,
            isLoadingMore = local.isLoadingMore,
            canLoadMore = !local.isLoading && local.hasMore && !local.isLoadingMore,
            isSaving = local.isSaving,
            canSave = host.canUpdate && !local.isLoading && !local.isSaving,
        )
    }

    /** The name of the other group the person is in; null when free or in this one. */
    private fun blockedBy(local: Local, personId: String): String? {
        val assignment = local.assignments[personId] ?: return null
        return assignment.groupName.takeIf { assignment.groupId.isNotEmpty() && assignment.groupId != group.id }
    }

    fun loadMore() {
        if (state.value.canLoadMore) loadPeople(reset = false)
    }

    private fun loadPeople(reset: Boolean) {
        if (reset) peopleJob?.cancel() else if (local.value.isLoadingMore) return
        val now = local.value
        val page = if (reset) 1 else now.page + 1
        local.update { it.copy(isLoadingMore = true) }
        peopleJob = scope.launch {
            try {
                val answer = host.options(GraceScope.PERSON, page, now.appliedSearch)
                local.update { current ->
                    val loaded = if (reset) answer.items else (current.loaded + answer.items).distinctBy { it.id }
                    current.copy(loaded = loaded, page = page, hasMore = answer.hasMore, isLoadingMore = false)
                }
            } catch (cancelled: CancellationException) {
                throw cancelled
            } catch (failure: Exception) {
                local.update { it.copy(isLoadingMore = false) }
                host.messenger.showError(failure)
            }
        }
    }

    fun toggle(personId: String) {
        val now = local.value
        if (now.isSaving || now.isLoading || blockedBy(now, personId) != null) return
        local.update { it.copy(selected = if (personId in it.selected) it.selected - personId else it.selected + personId) }
    }

    fun save() {
        if (!state.value.canSave) return
        val ids = local.value.selected.sorted()
        local.update { it.copy(isSaving = true) }
        scope.launch {
            try {
                host.saveMembers(group, ids)
            } finally {
                local.update { it.copy(isSaving = false) }
            }
        }
    }

    /**
     * @property pinned the members as the group's details list them, so that they show before
     *   their page of people arrives.
     * @property appliedSearch the search the people were last loaded with; the rows are also
     *   filtered by it.
     */
    private data class Local(
        val isLoading: Boolean = true,
        val selected: Set<String> = emptySet(),
        val pinned: List<GraceOption> = emptyList(),
        val loaded: List<GraceOption> = emptyList(),
        val assignments: Map<String, GraceGroupAssignment> = emptyMap(),
        val appliedSearch: String = "",
        val page: Int = 0,
        val hasMore: Boolean = true,
        val isLoadingMore: Boolean = false,
        val isSaving: Boolean = false,
    )
}
