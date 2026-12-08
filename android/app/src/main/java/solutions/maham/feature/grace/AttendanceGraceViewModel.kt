package solutions.maham.feature.grace

import androidx.compose.foundation.text.input.TextFieldState
import androidx.compose.foundation.text.input.clearText
import androidx.lifecycle.ViewModel
import androidx.lifecycle.viewModelScope
import dagger.hilt.android.lifecycle.HiltViewModel
import javax.inject.Inject
import kotlin.coroutines.cancellation.CancellationException
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.ExperimentalCoroutinesApi
import kotlinx.coroutines.Job
import kotlinx.coroutines.SupervisorJob
import kotlinx.coroutines.async
import kotlinx.coroutines.cancel
import kotlinx.coroutines.coroutineScope
import kotlinx.coroutines.flow.Flow
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.SharingStarted
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.combine
import kotlinx.coroutines.flow.distinctUntilChanged
import kotlinx.coroutines.flow.flatMapLatest
import kotlinx.coroutines.flow.map
import kotlinx.coroutines.flow.stateIn
import kotlinx.coroutines.flow.update
import kotlinx.coroutines.launch
import solutions.maham.R
import solutions.maham.core.employee.EmployeeQuery
import solutions.maham.core.grace.AttendanceGraceRules
import solutions.maham.core.grace.CompanyGraceBaseline
import solutions.maham.core.grace.GraceConfigDraft
import solutions.maham.core.grace.GraceGroup
import solutions.maham.core.grace.GraceGroupAssignment
import solutions.maham.core.grace.GraceGroupDetail
import solutions.maham.core.grace.GraceOption
import solutions.maham.core.grace.GraceOptionPage
import solutions.maham.core.grace.GraceScope
import solutions.maham.core.grace.GraceSection
import solutions.maham.core.grace.GraceWorkforce
import solutions.maham.core.paging.Page
import solutions.maham.core.paging.PagedList
import solutions.maham.core.paging.Pager
import solutions.maham.core.repository.AttendanceGraceRepository
import solutions.maham.core.repository.EmployeeRepository
import solutions.maham.core.repository.SiteRepository
import solutions.maham.core.repository.SiteSupervisorRepository
import solutions.maham.core.session.Access
import solutions.maham.core.session.SessionManager
import solutions.maham.core.session.SessionState
import solutions.maham.core.site.SiteQuery
import solutions.maham.core.sitesupervisor.SiteSupervisorQuery
import solutions.maham.designsystem.component.onSearchSettled
import solutions.maham.designsystem.message.AppMessenger
import solutions.maham.designsystem.text.uiText

/**
 * "Attendance Grace Settings" (Flutter `AttendanceGraceSettingsView`): the late check-in and
 * early check-out minutes of the company default, of sites, of groups and of single employees
 * or site supervisors, for one workforce at a time, and a preview of the rule one person gets.
 * Readers see every change disabled, and every change is refused here as well.
 */
@OptIn(ExperimentalCoroutinesApi::class)
@HiltViewModel
class AttendanceGraceViewModel @Inject constructor(
    private val sessionManager: SessionManager,
    private val grace: AttendanceGraceRepository,
    private val sites: SiteRepository,
    private val employees: EmployeeRepository,
    private val supervisors: SiteSupervisorRepository,
    private val messenger: AppMessenger,
) : ViewModel() {

    val siteSearch = TextFieldState()
    val groupSearch = TextFieldState()
    val personSearch = TextFieldState()

    private val local = MutableStateFlow(Local())

    private val lists = MutableStateFlow(Lists(GraceWorkforce.EMPLOYEES))

    private val listStates: Flow<ListStates> = lists.flatMapLatest { lists ->
        combine(lists.sites.state, lists.groups.state, lists.people.state, ::ListStates)
    }

    val state: StateFlow<AttendanceGraceUiState> = combine(sessionManager.state, local, listStates, ::describe)
        .stateIn(viewModelScope, SharingStarted.Eagerly, describe(sessionManager.state.value, local.value, ListStates()))

    private val canView: Boolean
        get() = Access.of(sessionManager.state.value).allows(AttendanceGraceRules.VIEW)

    private val canUpdate: Boolean
        get() = Access.of(sessionManager.state.value).allows(AttendanceGraceRules.UPDATE)

    // Raised on each read of the company default and on a workforce switch, so that an older
    // answer, or one for the other workforce, is dropped.
    private var baselineGeneration = 0
    private var previewOptionsJob: Job? = null
    private var previewJob: Job? = null
    private var sheetScope: CoroutineScope? = null

    private val formHost = object : GraceFormHost {
        override val canUpdate: Boolean
            get() = this@AttendanceGraceViewModel.canUpdate
        override val messenger: AppMessenger
            get() = this@AttendanceGraceViewModel.messenger

        override suspend fun options(scope: GraceScope, page: Int, search: String) = this@AttendanceGraceViewModel.options(scope, page, search)

        override suspend fun allOptions(scope: GraceScope) = this@AttendanceGraceViewModel.allOptions(scope)

        override suspend fun saveGrace(scope: GraceScope, targetId: String?, configId: String?, late: Int, early: Int) =
            this@AttendanceGraceViewModel.saveGrace(scope, targetId, configId, late, early)

        override suspend fun saveGroup(id: String?, name: String, description: String) =
            this@AttendanceGraceViewModel.saveGroup(id, name, description)

        override suspend fun loadMembers(group: GraceGroup) = this@AttendanceGraceViewModel.loadMembers(group)

        override suspend fun saveMembers(group: GraceGroup, personIds: List<String>) = this@AttendanceGraceViewModel.saveMembers(group, personIds)

        override fun closeSheet() = this@AttendanceGraceViewModel.closeSheet()
    }

    init {
        viewModelScope.launch {
            sessionManager.state.map { Access.of(it).allows(AttendanceGraceRules.VIEW) }.distinctUntilChanged().collect { allowed ->
                if (allowed) loadVisibleSection()
            }
        }
        viewModelScope.launch { siteSearch.onSearchSettled { search(GraceSection.SITES, it) } }
        viewModelScope.launch { groupSearch.onSearchSettled { search(GraceSection.GROUPS, it) } }
        viewModelScope.launch { personSearch.onSearchSettled { search(GraceSection.PEOPLE, it) } }
    }

    private fun describe(session: SessionState, local: Local, lists: ListStates): AttendanceGraceUiState {
        val access = Access.of(session)
        return AttendanceGraceUiState(
            canView = access.allows(AttendanceGraceRules.VIEW),
            canUpdate = access.allows(AttendanceGraceRules.UPDATE),
            workforce = local.workforce,
            section = local.section,
            baseline = local.baseline,
            baselineError = local.baselineError,
            isRefreshingCompany = local.isRefreshingCompany,
            sites = lists.sites,
            groups = lists.groups,
            people = lists.people,
            groupSearchApplied = local.groupSearchApplied,
            isWorking = local.isWorking,
            preview = local.preview,
            sheet = local.sheet,
            question = local.question,
        )
    }

    // Loading

    fun select(section: GraceSection) {
        if (!canView || section == local.value.section) return
        local.update { it.copy(section = section) }
        loadVisibleSection()
    }

    /** Shows the other workforce: everything is read again for it, and the preview starts over. */
    fun selectWorkforce(workforce: GraceWorkforce) {
        if (!canView || workforce == local.value.workforce || local.value.sheet != null || local.value.isWorking) return
        baselineGeneration++
        previewOptionsJob?.cancel()
        previewJob?.cancel()
        local.update {
            it.copy(
                workforce = workforce,
                baseline = null,
                baselineError = null,
                isRefreshingCompany = false,
                groupSearchApplied = false,
                preview = GracePreviewState(),
                question = null,
            )
        }
        lists.value = Lists(workforce)
        // The new lists start without a search; clearing the fields then searches for nothing new.
        siteSearch.clearText()
        groupSearch.clearText()
        personSearch.clearText()
        loadVisibleSection()
    }

    /** Loads what the visible part needs, and the company default, unless that was done already. */
    private fun loadVisibleSection() {
        if (!canView) return
        val now = local.value
        if (now.baseline == null && now.baselineError == null && !now.isLoadingBaseline) viewModelScope.launch { loadBaseline() }
        val lists = lists.value
        val section = now.section
        if (!lists.requested.add(section)) return
        when (section) {
            GraceSection.COMPANY -> Unit
            GraceSection.SITES -> viewModelScope.launch { lists.sites.refresh() }
            GraceSection.GROUPS -> viewModelScope.launch { lists.groups.refresh() }
            GraceSection.PEOPLE -> viewModelScope.launch { lists.people.refresh() }
            GraceSection.PREVIEW -> loadPreviewOptions()
        }
    }

    /** Pull to refresh: the company default, quietly once it is shown, and the visible list or the preview's choices. */
    fun refresh() {
        if (!canView) return
        val lists = lists.value
        when (local.value.section) {
            GraceSection.COMPANY -> viewModelScope.launch {
                local.update { it.copy(isRefreshingCompany = it.baseline != null) }
                try {
                    loadBaseline(quietly = local.value.baseline != null, reportsQuietFailure = true)
                } finally {
                    local.update { it.copy(isRefreshingCompany = false) }
                }
            }
            GraceSection.SITES -> viewModelScope.launch { lists.sites.refresh() }
            GraceSection.GROUPS -> viewModelScope.launch { lists.groups.refresh() }
            GraceSection.PEOPLE -> viewModelScope.launch { lists.people.refresh() }
            GraceSection.PREVIEW -> loadPreviewOptions()
        }
        if (local.value.section != GraceSection.COMPANY) viewModelScope.launch { loadBaseline(quietly = local.value.baseline != null) }
    }

    /** "Retry" after the company default or the visible list failed to load. */
    fun retry() {
        if (!canView) return
        val lists = lists.value
        when (local.value.section) {
            GraceSection.COMPANY -> viewModelScope.launch { loadBaseline() }
            GraceSection.SITES -> viewModelScope.launch { lists.sites.retry() }
            GraceSection.GROUPS -> viewModelScope.launch { lists.groups.retry() }
            GraceSection.PEOPLE -> viewModelScope.launch { lists.people.retry() }
            GraceSection.PREVIEW -> loadPreviewOptions()
        }
    }

    fun loadMore() {
        val lists = lists.value
        when (local.value.section) {
            GraceSection.SITES -> viewModelScope.launch { lists.sites.loadMore() }
            GraceSection.GROUPS -> viewModelScope.launch { lists.groups.loadMore() }
            GraceSection.PEOPLE -> viewModelScope.launch { lists.people.loadMore() }
            GraceSection.COMPANY, GraceSection.PREVIEW -> Unit
        }
    }

    /**
     * Reads the company default. A quiet read keeps what is shown when it fails; only a pull on
     * the company part says that it failed.
     */
    private suspend fun loadBaseline(quietly: Boolean = false, reportsQuietFailure: Boolean = false) {
        val generation = ++baselineGeneration
        val workforce = local.value.workforce
        local.update { it.copy(isLoadingBaseline = true, baselineError = if (quietly) it.baselineError else null) }
        try {
            val answer = grace.baseline(workforce)
            if (generation != baselineGeneration) return
            local.update { it.copy(baseline = answer, baselineError = null, isLoadingBaseline = false) }
        } catch (cancelled: CancellationException) {
            throw cancelled
        } catch (failure: Exception) {
            if (generation != baselineGeneration) return
            local.update { it.copy(isLoadingBaseline = false, baselineError = if (quietly) it.baselineError else failure) }
            if (quietly && reportsQuietFailure) messenger.showError(failure)
        }
    }

    /** After a change: the company default quietly, then every list that was opened. */
    private suspend fun refreshLoaded() {
        val lists = lists.value
        loadBaseline(quietly = local.value.baseline != null)
        if (lists !== this.lists.value) return
        if (GraceSection.SITES in lists.requested) lists.sites.refresh()
        if (GraceSection.GROUPS in lists.requested) lists.groups.refresh()
        if (GraceSection.PEOPLE in lists.requested) lists.people.refresh()
    }

    // A search of a list of the workforce on screen; the text the list was last read for reads nothing.
    private suspend fun search(section: GraceSection, text: String) {
        if (!canView) return
        val lists = lists.value
        val query = text.trim()
        if (lists.searches[section].orEmpty() == query) return
        lists.searches[section] = query
        lists.requested.add(section)
        when (section) {
            GraceSection.SITES -> lists.sites.refresh()
            GraceSection.GROUPS -> {
                local.update { it.copy(groupSearchApplied = query.isNotEmpty()) }
                lists.groups.refresh()
            }
            GraceSection.PEOPLE -> lists.people.refresh()
            GraceSection.COMPANY, GraceSection.PREVIEW -> Unit
        }
    }

    // Main and card actions

    /** The button pinned to the bottom of the visible part. */
    fun mainAction() {
        val current = state.value
        if (!current.canUpdate) return
        val action = current.mainAction ?: return
        val request = current.request(action)
        if (request == null) openGroupForm(null) else openMinutes(request)
    }

    fun siteAction(site: SiteGraceRow, action: GraceCardAction) {
        if (!state.value.canUpdate) return
        when (action) {
            GraceCardAction.OVERRIDE, GraceCardAction.EDIT -> openMinutes(state.value.request(site))
            GraceCardAction.REMOVE -> site.grace?.let { askRemoval(site.name, it.id) }
            else -> Unit
        }
    }

    fun personAction(person: PersonGraceRow, action: GraceCardAction) {
        if (!state.value.canUpdate) return
        when (action) {
            GraceCardAction.OVERRIDE, GraceCardAction.EDIT -> openMinutes(state.value.request(person))
            GraceCardAction.REMOVE -> person.grace?.let { askRemoval(person.name, it.id) }
            else -> Unit
        }
    }

    fun groupAction(group: GraceGroup, action: GraceCardAction) {
        if (!state.value.canUpdate) return
        when (action) {
            GraceCardAction.MEMBERS -> openSheet { scope -> GraceSheet.Members(GraceMembersForm(group, local.value.workforce, formHost, scope)) }
            GraceCardAction.SET_GROUP_GRACE, GraceCardAction.EDIT_GROUP_GRACE -> openMinutes(state.value.request(group))
            GraceCardAction.RESET_GROUP_GRACE -> group.graceConfig?.let { askRemoval(group.name, it.id) }
            GraceCardAction.EDIT_GROUP -> openGroupForm(group)
            GraceCardAction.DELETE_GROUP -> askQuestion(GraceQuestion.DeleteGroup(group))
            GraceCardAction.OVERRIDE, GraceCardAction.EDIT, GraceCardAction.REMOVE -> Unit
        }
    }

    private fun openMinutes(request: GraceMinutesRequest) =
        openSheet { scope -> GraceSheet.Minutes(GraceMinutesForm(request, local.value.workforce, formHost, scope)) }

    private fun openGroupForm(group: GraceGroup?) =
        openSheet { scope -> GraceSheet.Group(GraceGroupForm(group, local.value.workforce, formHost, scope)) }

    // Each form works in a scope of its own, so that closing it stops what it was reading.
    private fun openSheet(create: (CoroutineScope) -> GraceSheet) {
        if (!canUpdate || local.value.sheet != null || local.value.isWorking) return
        val scope = CoroutineScope(viewModelScope.coroutineContext + SupervisorJob(viewModelScope.coroutineContext[Job]))
        sheetScope = scope
        val sheet = create(scope)
        local.update { it.copy(sheet = sheet) }
        // Only once the sheet is shown, so that a form that fails at once can close it.
        when (sheet) {
            is GraceSheet.Minutes -> sheet.form.start()
            is GraceSheet.Members -> sheet.form.start()
            is GraceSheet.Group -> Unit
        }
    }

    /** Closes the form, unless it is saving. */
    fun dismissSheet() {
        if (local.value.sheet?.isBusy == true) return
        closeSheet()
    }

    private fun closeSheet() {
        sheetScope?.cancel()
        sheetScope = null
        local.update { it.copy(sheet = null) }
    }

    // Changes

    private suspend fun saveGrace(scope: GraceScope, targetId: String?, configId: String?, late: Int, early: Int): Boolean {
        if (!canUpdate) return false
        return change {
            if (configId != null) {
                grace.updateConfig(configId, late, early)
                R.string.grace_grace_updated
            } else {
                val draft = GraceConfigDraft(scope, late, early, local.value.workforce, targetId.takeUnless { scope == GraceScope.COMPANY })
                grace.createConfig(draft)
                R.string.grace_grace_created
            }
        }
    }

    private suspend fun saveGroup(id: String?, name: String, description: String): Boolean {
        if (!canUpdate) return false
        return change {
            if (!id.isNullOrEmpty()) {
                grace.updateGroup(id, name, description)
                R.string.grace_group_updated
            } else {
                grace.createGroup(name, description, local.value.workforce)
                R.string.grace_group_created
            }
        }
    }

    private suspend fun loadMembers(group: GraceGroup): Pair<GraceGroupDetail, List<GraceGroupAssignment>>? = try {
        coroutineScope {
            val detail = async { grace.group(group.id) }
            val assignments = async { grace.assignments() }
            detail.await() to assignments.await()
        }
    } catch (cancelled: CancellationException) {
        throw cancelled
    } catch (failure: Exception) {
        messenger.showError(failure)
        null
    }

    private suspend fun saveMembers(group: GraceGroup, personIds: List<String>): Boolean {
        if (!canUpdate) return false
        return try {
            grace.updateMembers(group.id, personIds)
            finishChange()
            messenger.showSuccess(uiText(R.string.grace_members_saved, personIds.size.toString()))
            true
        } catch (cancelled: CancellationException) {
            throw cancelled
        } catch (failure: Exception) {
            messenger.showError(failure)
            false
        }
    }

    /** Runs a change from a form; on success the form closes, the message shows and the screen is read again. */
    private suspend fun change(request: suspend () -> Int): Boolean = try {
        val message = request()
        finishChange()
        messenger.showSuccess(uiText(message))
        true
    } catch (cancelled: CancellationException) {
        throw cancelled
    } catch (failure: Exception) {
        messenger.showError(failure)
        false
    }

    private fun finishChange() {
        closeSheet()
        viewModelScope.launch { refreshLoaded() }
    }

    private fun askRemoval(name: String, configId: String) {
        if (configId.isNotEmpty()) askQuestion(GraceQuestion.RemoveRule(name, configId))
    }

    private fun askQuestion(question: GraceQuestion) {
        if (canUpdate && !local.value.isWorking && local.value.sheet == null) local.update { it.copy(question = question) }
    }

    fun dismissQuestion() {
        if (!local.value.isWorking) local.update { it.copy(question = null) }
    }

    /** Deletes the rule or the group the question was about. */
    fun confirmQuestion() {
        val question = local.value.question ?: return
        if (!canUpdate || local.value.isWorking) return
        local.update { it.copy(isWorking = true) }
        viewModelScope.launch {
            try {
                val message = when (question) {
                    is GraceQuestion.RemoveRule -> {
                        grace.deleteConfig(question.configId)
                        R.string.grace_override_removed
                    }
                    is GraceQuestion.DeleteGroup -> {
                        grace.deleteGroup(question.group.id)
                        R.string.grace_group_deleted
                    }
                }
                local.update { it.copy(isWorking = false, question = null) }
                messenger.showSuccess(uiText(message))
                refreshLoaded()
            } catch (cancelled: CancellationException) {
                throw cancelled
            } catch (failure: Exception) {
                local.update { it.copy(isWorking = false, question = null) }
                messenger.showError(failure)
            }
        }
    }

    // Preview

    /** Reads everyone of the workforce the preview can be shown for. */
    private fun loadPreviewOptions() {
        if (!canView) return
        previewOptionsJob?.cancel()
        local.update { it.copy(preview = it.preview.copy(optionsLoading = true, optionsError = null)) }
        previewOptionsJob = viewModelScope.launch {
            try {
                val options = allOptions(GraceScope.PERSON)
                local.update { it.copy(preview = it.preview.copy(options = options, optionsLoading = false)) }
            } catch (cancelled: CancellationException) {
                throw cancelled
            } catch (failure: Exception) {
                local.update { it.copy(preview = it.preview.copy(optionsLoading = false, optionsError = failure)) }
            }
        }
    }

    fun choosePreviewPerson(option: GraceOption) {
        val preview = local.value.preview
        if (preview.isResolving || preview.options.none { it.id == option.id }) return
        local.update { it.copy(preview = it.preview.copy(person = option, result = null)) }
    }

    /** A tap on "Calculate" before a person was chosen: the picker says one is needed. */
    fun showPreviewMissing() = local.update { it.copy(preview = it.preview.copy(showsMissing = true)) }

    fun calculatePreview() {
        val preview = local.value.preview
        val person = preview.person ?: return
        if (!canView || !preview.canCalculate) return
        local.update { it.copy(preview = it.preview.copy(isResolving = true, result = null)) }
        previewJob = viewModelScope.launch {
            try {
                val answer = grace.preview(person.id)
                local.update { it.copy(preview = it.preview.copy(result = answer, isResolving = false)) }
            } catch (cancelled: CancellationException) {
                throw cancelled
            } catch (failure: Exception) {
                local.update { it.copy(preview = it.preview.copy(isResolving = false)) }
                messenger.showError(failure)
            }
        }
    }

    // Choices

    /** One page of the sites, groups or people of the workforce on screen. */
    private suspend fun options(scope: GraceScope, page: Int, search: String): GraceOptionPage {
        val limit = AttendanceGraceRules.PAGE_SIZE
        val query = search.trim().takeIf { it.isNotEmpty() }
        val workforce = local.value.workforce
        return when (scope) {
            GraceScope.SITE -> {
                val answer = sites.sites(page, limit, SiteQuery(search = query))
                val items = answer.items.mapNotNull { site ->
                    val id = site.id ?: return@mapNotNull null
                    GraceOption(id, site.name.filled() ?: site.email.filled() ?: id, site.email.filled())
                }
                GraceOptionPage(items, answer.items.size >= limit)
            }
            GraceScope.GROUP -> {
                val answer = grace.groups(page, limit, query, workforce)
                val items = answer.groups.map { GraceOption(it.id, it.name, it.description.filled()) }
                val total = answer.total
                GraceOptionPage(items, if (total != null && total > 0) page * limit < total else answer.groups.size >= limit)
            }
            GraceScope.PERSON, GraceScope.COMPANY -> {
                val people = people(page, limit, query, workforce)
                GraceOptionPage(people.items.map { GraceOption(it.id, it.name, AttendanceGraceRules.personSubtitle(it.number, it.email)) }, people.fullPage)
            }
        }
    }

    /** Every choice a picker offers, page after page up to the Flutter picker's limit. */
    private suspend fun allOptions(scope: GraceScope): List<GraceOption> {
        val collected = LinkedHashMap<String, GraceOption>()
        var page = 1
        var hasMore = true
        while (hasMore && page <= AttendanceGraceRules.PICKER_PAGE_LIMIT) {
            val answer = options(scope, page, "")
            answer.items.forEach { collected.putIfAbsent(it.id, it) }
            hasMore = answer.hasMore && answer.items.isNotEmpty()
            page++
        }
        return collected.values.toList()
    }

    /** A page of the employees or of the active site supervisors, with their numbers. */
    private suspend fun people(page: Int, limit: Int, search: String?, workforce: GraceWorkforce): PeoplePage = when (workforce) {
        GraceWorkforce.EMPLOYEES -> {
            val answer = employees.employees(page, limit, EmployeeQuery(search = search))
            val rows = answer.items.mapNotNull { employee ->
                val id = employee.id ?: return@mapNotNull null
                PersonGraceRow(id, employee.name.filled() ?: employee.email.filled().orEmpty(), employee.email, employee.details?.guardNumber)
            }
            PeoplePage(rows, answer.total, answer.items.size >= limit)
        }
        GraceWorkforce.SITE_SUPERVISORS -> {
            // The grace screen lists the supervisors even for a role that may not open their list.
            val query = SiteSupervisorQuery(search = search, isActive = 1, skipsPermissionCheck = true)
            val answer = supervisors.supervisors(page, limit, query)
            val rows = answer.items.mapNotNull { supervisor ->
                val id = supervisor.id ?: return@mapNotNull null
                PersonGraceRow(id, supervisor.name.filled() ?: supervisor.email.filled() ?: id, supervisor.email, supervisor.number)
            }
            PeoplePage(rows, answer.total, answer.items.size >= limit)
        }
    }

    private suspend fun siteRows(page: Int, size: Int, search: String, workforce: GraceWorkforce): Page<SiteGraceRow> {
        val answer = sites.sites(page, size, SiteQuery(search = search.takeIf { it.isNotEmpty() }))
        val found = answer.items.filter { !it.id.isNullOrEmpty() }
        if (found.isEmpty()) return Page(emptyList(), answer.total)
        val rules = AttendanceGraceRules.siteRules(grace.siteConfigs(found.mapNotNull { it.id }, workforce))
        val rows = found.map { site ->
            val id = site.id.orEmpty()
            SiteGraceRow(id, site.name.filled() ?: site.email.filled() ?: id, site.email, rules[id])
        }
        return Page(rows, answer.total)
    }

    private suspend fun personRows(page: Int, size: Int, search: String, workforce: GraceWorkforce): Page<PersonGraceRow> {
        val answer = people(page, size, search.takeIf { it.isNotEmpty() }, workforce)
        if (answer.items.isEmpty()) return Page(emptyList(), answer.total)
        val rules = AttendanceGraceRules.personRules(grace.personConfigs(answer.items.map { it.id }, workforce))
        return Page(answer.items.map { it.copy(grace = rules[it.id]) }, answer.total)
    }

    /**
     * The lists of one workforce. A switch of workforce replaces them, so that nothing read
     * for the other one can arrive in them.
     *
     * @property searches the search each list was last read for.
     * @property requested the parts opened so far, whose lists a change reads again.
     */
    private inner class Lists(val workforce: GraceWorkforce) {
        val searches = mutableMapOf<GraceSection, String>()
        val requested = mutableSetOf<GraceSection>()

        val sites = Pager(AttendanceGraceRules.PAGE_SIZE) { page, size -> siteRows(page, size, search(GraceSection.SITES), workforce) }
        val groups = Pager(AttendanceGraceRules.PAGE_SIZE) { page, size ->
            grace.groups(page, size, search(GraceSection.GROUPS), workforce).let { Page(it.groups, it.total) }
        }
        val people = Pager(AttendanceGraceRules.PAGE_SIZE) { page, size -> personRows(page, size, search(GraceSection.PEOPLE), workforce) }

        private fun search(section: GraceSection): String = searches[section].orEmpty()
    }

    private data class ListStates(
        val sites: PagedList<SiteGraceRow> = PagedList(),
        val groups: PagedList<GraceGroup> = PagedList(),
        val people: PagedList<PersonGraceRow> = PagedList(),
    )

    /** @property fullPage the server sent as many as were asked for, so there may be more. */
    private class PeoplePage(val items: List<PersonGraceRow>, val total: Int?, val fullPage: Boolean)

    private data class Local(
        val workforce: GraceWorkforce = GraceWorkforce.EMPLOYEES,
        val section: GraceSection = GraceSection.COMPANY,
        val baseline: CompanyGraceBaseline? = null,
        val baselineError: Throwable? = null,
        val isLoadingBaseline: Boolean = false,
        val isRefreshingCompany: Boolean = false,
        val groupSearchApplied: Boolean = false,
        val isWorking: Boolean = false,
        val preview: GracePreviewState = GracePreviewState(),
        val sheet: GraceSheet? = null,
        val question: GraceQuestion? = null,
    )
}
