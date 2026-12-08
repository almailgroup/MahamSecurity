package solutions.maham.feature.grace

import androidx.annotation.DrawableRes
import androidx.annotation.StringRes
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.consumeWindowInsets
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.LazyListScope
import androidx.compose.foundation.lazy.LazyListState
import androidx.compose.foundation.lazy.LazyRow
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.lazy.rememberLazyListState
import androidx.compose.foundation.selection.selectableGroup
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.derivedStateOf
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberUpdatedState
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.heading
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.unit.dp
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import solutions.maham.R
import solutions.maham.core.grace.GraceGroup
import solutions.maham.core.grace.GracePreview
import solutions.maham.core.grace.GraceSection
import solutions.maham.core.grace.GraceWorkforce
import solutions.maham.core.paging.PagedList
import solutions.maham.core.paging.PagingPhase
import solutions.maham.designsystem.component.AccessDeniedState
import solutions.maham.designsystem.component.BottomActionBar
import solutions.maham.designsystem.component.ButtonRow
import solutions.maham.designsystem.component.ButtonSize
import solutions.maham.designsystem.component.ChoiceChip
import solutions.maham.designsystem.component.ConfirmationDialog
import solutions.maham.designsystem.component.EmptyState
import solutions.maham.designsystem.component.ErrorState
import solutions.maham.designsystem.component.KeyActionButton
import solutions.maham.designsystem.component.MahamBottomSheet
import solutions.maham.designsystem.component.MahamCard
import solutions.maham.designsystem.component.MahamScreen
import solutions.maham.designsystem.component.NoMatchesState
import solutions.maham.designsystem.component.OptionPage
import solutions.maham.designsystem.component.PickerField
import solutions.maham.designsystem.component.RefreshBox
import solutions.maham.designsystem.component.SearchField
import solutions.maham.designsystem.component.SecondaryButton
import solutions.maham.designsystem.component.SegmentedChoice
import solutions.maham.designsystem.component.StatusChip
import solutions.maham.designsystem.component.StatusTone
import solutions.maham.designsystem.component.clearAction
import solutions.maham.designsystem.text.asString
import solutions.maham.designsystem.text.toErrorText
import solutions.maham.designsystem.text.toMessage
import solutions.maham.designsystem.theme.Spacing
import solutions.maham.feature.complaints.LoadingField

/** "Attendance Grace Settings" under Settings. */
@Composable
internal fun AttendanceGraceScreen(viewModel: AttendanceGraceViewModel, onBack: () -> Unit) {
    val state by viewModel.state.collectAsStateWithLifecycle()
    MahamScreen(
        title = stringResource(R.string.attendance_grace_settings),
        onBack = onBack,
        bottomBar = {
            val action = state.mainAction
            when {
                !state.canView -> Unit
                action != null -> BottomActionBar {
                    KeyActionButton(
                        text = stringResource(action.titleRes(state.isSiteSupervisors)),
                        icon = painterResource(action.iconRes),
                        onClick = viewModel::mainAction,
                        enabled = state.canUpdate && !state.isWorking,
                    )
                }
                // The preview changes nothing, so a reader may calculate it too.
                state.section == GraceSection.PREVIEW -> BottomActionBar {
                    KeyActionButton(
                        text = stringResource(if (state.preview.isResolving) R.string.grace_resolving else R.string.grace_calculate),
                        icon = painterResource(R.drawable.ic_eye),
                        onClick = viewModel::calculatePreview,
                        enabled = state.preview.canCalculate,
                        loading = state.preview.isResolving,
                        onIncomplete = viewModel::showPreviewMissing,
                    )
                }
            }
        },
    ) { padding ->
        val area = Modifier.fillMaxSize().padding(padding).consumeWindowInsets(padding)
        if (!state.canView) {
            AccessDeniedState(onGoBack = onBack, modifier = area)
            return@MahamScreen
        }
        Column(modifier = area) {
            SectionBar(state, viewModel::select)
            when (state.section) {
                GraceSection.COMPANY -> CompanySection(state, viewModel)
                GraceSection.SITES -> SitesSection(state, viewModel)
                GraceSection.GROUPS -> GroupsSection(state, viewModel)
                GraceSection.PEOPLE -> PeopleSection(state, viewModel)
                GraceSection.PREVIEW -> PreviewSection(state, viewModel)
            }
        }
    }
    when (val sheet = state.sheet) {
        is GraceSheet.Minutes -> GraceMinutesSheet(sheet.form, onDismiss = viewModel::dismissSheet)
        is GraceSheet.Group -> GraceGroupSheet(sheet.form, onDismiss = viewModel::dismissSheet)
        is GraceSheet.Members -> GraceMembersSheet(sheet.form, onDismiss = viewModel::dismissSheet)
        null -> Unit
    }
    state.question?.let { question -> QuestionDialog(question, state.isWorking, viewModel) }
}

/** The parts of the screen as a row of chips that scrolls sideways. */
@Composable
private fun SectionBar(state: AttendanceGraceUiState, onSelect: (GraceSection) -> Unit) {
    val listState = rememberLazyListState()
    val selected = GraceSection.entries.indexOf(state.section)
    LaunchedEffect(selected) { listState.animateScrollToItem(selected) }
    LazyRow(
        state = listState,
        modifier = Modifier.fillMaxWidth().selectableGroup(),
        contentPadding = PaddingValues(horizontal = Spacing.normal, vertical = Spacing.small),
        horizontalArrangement = Arrangement.spacedBy(Spacing.betweenButtons),
    ) {
        items(GraceSection.entries, key = { it.name }) { section ->
            ChoiceChip(
                label = stringResource(section.titleRes(state.isSiteSupervisors)),
                selected = section == state.section,
                onClick = { onSelect(section) },
                role = Role.Tab,
            )
        }
    }
}

/** Above every part: whose rules are shown, and how the levels resolve. */
private fun LazyListScope.workforceHeader(state: AttendanceGraceUiState, onSelect: (GraceWorkforce) -> Unit) {
    item(key = "workforce") {
        Column(verticalArrangement = Arrangement.spacedBy(Spacing.small)) {
            Text(
                text = stringResource(R.string.applies_to),
                style = MaterialTheme.typography.labelLarge,
                color = MaterialTheme.colorScheme.onSurfaceVariant,
            )
            SegmentedChoice(
                options = GraceWorkforce.entries,
                selected = state.workforce,
                label = { stringResource(it.titleRes) },
                onSelect = onSelect,
            )
            StatusChip(label = stringResource(R.string.grace_cascade_badge), tone = StatusTone.INFO)
            Text(
                text = stringResource(if (state.isSiteSupervisors) R.string.grace_banner_site_supervisor else R.string.grace_banner),
                style = MaterialTheme.typography.bodyMedium,
                color = MaterialTheme.colorScheme.onSurfaceVariant,
            )
        }
    }
}

private fun LazyListScope.listHeader(@StringRes title: Int, @StringRes description: Int) {
    item(key = "list-header") {
        Column(verticalArrangement = Arrangement.spacedBy(Spacing.xSmall)) {
            Heading(stringResource(title))
            Text(
                text = stringResource(description),
                style = MaterialTheme.typography.bodyMedium,
                color = MaterialTheme.colorScheme.onSurfaceVariant,
            )
        }
    }
}

@Composable
private fun Heading(text: String) {
    Text(text = text, modifier = Modifier.semantics { heading() }, style = MaterialTheme.typography.titleMedium)
}

@Composable
private fun SectionColumn(
    isRefreshing: Boolean,
    onRefresh: () -> Unit,
    content: LazyListScope.() -> Unit,
) {
    RefreshBox(isRefreshing = isRefreshing, onRefresh = onRefresh, modifier = Modifier.fillMaxSize()) {
        LazyColumn(
            modifier = Modifier.fillMaxSize(),
            contentPadding = PaddingValues(Spacing.normal),
            verticalArrangement = Arrangement.spacedBy(Spacing.medium),
            content = content,
        )
    }
}

// The company default

@Composable
private fun CompanySection(state: AttendanceGraceUiState, viewModel: AttendanceGraceViewModel) {
    SectionColumn(isRefreshing = state.isRefreshingCompany, onRefresh = viewModel::refresh) {
        workforceHeader(state, viewModel::selectWorkforce)
        val error = state.baselineError
        when {
            state.baseline != null -> item(key = "company") { CompanyCard(state) }
            error != null -> item(key = "error") {
                ErrorState(error = error, modifier = Modifier.fillParentMaxHeight(STATE_HEIGHT_FRACTION), onRetry = viewModel::retry)
            }
            else -> item(key = "loading") { LoadingRow() }
        }
    }
}

@Composable
private fun CompanyCard(state: AttendanceGraceUiState) {
    val supervisors = state.isSiteSupervisors
    MahamCard(modifier = Modifier.fillMaxWidth()) {
        Column(verticalArrangement = Arrangement.spacedBy(Spacing.medium)) {
            Heading(stringResource(if (supervisors) R.string.grace_company_title_site_supervisor else R.string.grace_company_title))
            val description = when {
                state.usesFallback -> R.string.grace_company_fallback_description
                supervisors -> R.string.grace_company_description_site_supervisor
                else -> R.string.grace_company_description
            }
            Text(stringResource(description), style = MaterialTheme.typography.bodyMedium, color = MaterialTheme.colorScheme.onSurfaceVariant)
            if (state.usesFallback) Note(stringResource(R.string.grace_fallback_note))
            MinutesBlock(R.string.grace_late_label, state.companyLateMinutes, R.string.grace_late_hint)
            MinutesBlock(R.string.grace_early_label, state.companyEarlyMinutes, R.string.grace_early_hint)
        }
    }
}

@Composable
private fun MinutesBlock(@StringRes label: Int, minutes: Int, @StringRes hint: Int) {
    Column(verticalArrangement = Arrangement.spacedBy(Spacing.xSmall)) {
        Text(stringResource(label), style = MaterialTheme.typography.labelLarge, color = MaterialTheme.colorScheme.onSurfaceVariant)
        Text(minutesText(minutes), style = MaterialTheme.typography.headlineSmall)
        Text(stringResource(hint), style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
    }
}

@Composable
private fun Note(text: String) {
    Row(horizontalArrangement = Arrangement.spacedBy(Spacing.small)) {
        Icon(painterResource(R.drawable.ic_info), contentDescription = null, modifier = Modifier.size(20.dp), tint = MaterialTheme.colorScheme.primary)
        Text(text, style = MaterialTheme.typography.bodyMedium)
    }
}

/** `10 minutes`. */
@Composable
private fun minutesText(minutes: Int): String = "$minutes ${stringResource(R.string.grace_minutes_unit)}"

/** `Late Grace: 10 minutes`. */
@Composable
private fun minutesLine(@StringRes label: Int, minutes: Int): String = "${stringResource(label)}: ${minutesText(minutes)}"

/** `Late Grace: Inherited`. */
@Composable
private fun inheritedLine(@StringRes label: Int): String = "${stringResource(label)}: ${stringResource(R.string.grace_inherited)}"

// The lists

/**
 * A paged list under the part's header, which stays above the spinner, the error and the
 * empty view so that the search can still be changed.
 */
private fun <T> LazyListScope.pagedItems(
    list: PagedList<T>,
    key: (T) -> Any,
    onRetry: () -> Unit,
    empty: @Composable () -> Unit,
    row: @Composable (T) -> Unit,
) {
    val error = list.error
    when {
        list.items.isNotEmpty() -> {
            items(list.items, key = key) { row(it) }
            when {
                list.phase == PagingPhase.LOADING_MORE -> item(key = "footer") { LoadingRow() }
                error != null -> item(key = "footer") { LoadMoreFailedRow(error, onRetry) }
            }
        }
        error != null -> item(key = "error") {
            ErrorState(error = error, modifier = Modifier.fillParentMaxHeight(STATE_HEIGHT_FRACTION), onRetry = onRetry)
        }
        list.isEmpty -> item(key = "empty") { Box(modifier = Modifier.fillParentMaxHeight(STATE_HEIGHT_FRACTION)) { empty() } }
        else -> item(key = "loading") { LoadingRow() }
    }
}

/** The next page could not be read: the reason, and "Retry". */
@Composable
private fun LoadMoreFailedRow(error: Throwable, onRetry: () -> Unit) {
    val message = error.toMessage() ?: return
    Row(
        modifier = Modifier.fillMaxWidth(),
        horizontalArrangement = Arrangement.spacedBy(Spacing.medium),
        verticalAlignment = Alignment.CenterVertically,
    ) {
        Text(
            text = message.asString(),
            modifier = Modifier.weight(1f),
            style = MaterialTheme.typography.bodySmall,
            color = MaterialTheme.colorScheme.onSurfaceVariant,
        )
        SecondaryButton(text = stringResource(R.string.retry), onClick = onRetry)
    }
}

/** Asks for the next page once the end of the list comes into view. */
@Composable
private fun LoadMoreEffect(listState: LazyListState, list: PagedList<*>, onLoadMore: () -> Unit) {
    val loadMore by rememberUpdatedState(onLoadMore)
    val nearEnd by remember(listState) {
        derivedStateOf {
            val layout = listState.layoutInfo
            val lastVisible = layout.visibleItemsInfo.lastOrNull()?.index ?: return@derivedStateOf false
            lastVisible >= layout.totalItemsCount - 1 - LOAD_AHEAD
        }
    }
    LaunchedEffect(nearEnd, list.canLoadMore, list.items.size) {
        if (nearEnd && list.canLoadMore) loadMore()
    }
}

@Composable
private fun <T> ListSection(
    list: PagedList<T>,
    viewModel: AttendanceGraceViewModel,
    header: LazyListScope.() -> Unit,
    key: (T) -> Any,
    empty: @Composable () -> Unit,
    row: @Composable (T) -> Unit,
) {
    val listState = rememberLazyListState()
    RefreshBox(isRefreshing = list.phase == PagingPhase.REFRESHING, onRefresh = viewModel::refresh, modifier = Modifier.fillMaxSize()) {
        LazyColumn(
            modifier = Modifier.fillMaxSize(),
            state = listState,
            contentPadding = PaddingValues(Spacing.normal),
            verticalArrangement = Arrangement.spacedBy(Spacing.medium),
        ) {
            header()
            pagedItems(list, key, viewModel::retry, empty, row)
        }
    }
    LoadMoreEffect(listState, list, viewModel::loadMore)
}

@Composable
private fun SitesSection(state: AttendanceGraceUiState, viewModel: AttendanceGraceViewModel) {
    ListSection(
        list = state.sites,
        viewModel = viewModel,
        header = {
            workforceHeader(state, viewModel::selectWorkforce)
            listHeader(R.string.grace_sites_title, R.string.grace_sites_description)
            item(key = "search") { SearchField(viewModel.siteSearch, placeholder = stringResource(R.string.grace_search_sites)) }
        },
        key = { it.id },
        empty = {
            val clear = viewModel.siteSearch.clearAction()
            if (clear != null) {
                NoMatchesState(onClear = clear)
            } else {
                EmptyState(title = stringResource(R.string.grace_no_sites), icon = painterResource(R.drawable.ic_site))
            }
        },
    ) { site ->
        val rule = site.grace
        GraceCard(
            title = site.name,
            details = listOfNotNull(site.email.filled()),
            badge = stringResource(if (rule == null) R.string.grace_company_default else R.string.grace_override),
            highlighted = rule != null,
            lines = listOf(
                minutesLine(R.string.grace_late_grace, rule?.lateCheckInTime ?: state.companyLateMinutes),
                minutesLine(R.string.grace_early_checkout, rule?.earlyCheckOutTime ?: state.companyEarlyMinutes),
            ),
            actions = AttendanceGraceUiState.overrideActions(rule),
            enabled = state.canUpdate && !state.isWorking,
            onAction = { viewModel.siteAction(site, it) },
        )
    }
}

@Composable
private fun GroupsSection(state: AttendanceGraceUiState, viewModel: AttendanceGraceViewModel) {
    val supervisors = state.isSiteSupervisors
    ListSection(
        list = state.groups,
        viewModel = viewModel,
        header = {
            workforceHeader(state, viewModel::selectWorkforce)
            listHeader(
                if (supervisors) R.string.grace_groups_title_site_supervisor else R.string.grace_groups_title,
                if (supervisors) R.string.grace_groups_description_site_supervisor else R.string.grace_groups_description,
            )
            item(key = "search") { SearchField(viewModel.groupSearch, placeholder = stringResource(R.string.grace_search_groups)) }
        },
        key = { it.id },
        // "Create group" is the button at the foot of the screen, so the empty state does not repeat it.
        empty = {
            val clear = viewModel.groupSearch.clearAction()
            if (state.groupSearchApplied && clear != null) {
                NoMatchesState(onClear = clear)
            } else {
                EmptyState(
                    title = stringResource(if (supervisors) R.string.grace_no_groups_title_site_supervisor else R.string.grace_no_groups_title),
                    message = stringResource(if (supervisors) R.string.grace_no_groups_text_site_supervisor else R.string.grace_no_groups_text),
                    icon = painterResource(R.drawable.ic_multi_person),
                )
            }
        },
    ) { group -> GroupCard(group, state, viewModel) }
}

@Composable
private fun GroupCard(group: GraceGroup, state: AttendanceGraceUiState, viewModel: AttendanceGraceViewModel) {
    val rule = group.graceConfig
    GraceCard(
        title = group.name,
        details = listOfNotNull(group.description.filled()),
        badge = rule?.let { stringResource(R.string.grace_late_early, it.lateCheckInTime.toString(), it.earlyCheckOutTime.toString()) },
        highlighted = rule != null,
        lines = listOf("${stringResource(R.string.grace_members)}: ${group.memberCount}"),
        note = if (rule == null) stringResource(R.string.grace_inherits_parent) else null,
        actions = AttendanceGraceUiState.groupActions(group),
        enabled = state.canUpdate && !state.isWorking,
        onAction = { viewModel.groupAction(group, it) },
    )
}

@Composable
private fun PeopleSection(state: AttendanceGraceUiState, viewModel: AttendanceGraceViewModel) {
    val supervisors = state.isSiteSupervisors
    ListSection(
        list = state.people,
        viewModel = viewModel,
        header = {
            workforceHeader(state, viewModel::selectWorkforce)
            listHeader(
                if (supervisors) R.string.grace_guards_title_site_supervisor else R.string.grace_guards_title,
                if (supervisors) R.string.grace_guards_description_site_supervisor else R.string.grace_guards_description,
            )
            item(key = "search") {
                SearchField(
                    viewModel.personSearch,
                    placeholder = stringResource(if (supervisors) R.string.grace_search_guards_site_supervisor else R.string.grace_search_guards),
                )
            }
        },
        key = { it.id },
        empty = {
            val clear = viewModel.personSearch.clearAction()
            if (clear != null) {
                NoMatchesState(onClear = clear)
            } else {
                EmptyState(
                    title = stringResource(if (supervisors) R.string.grace_no_guards_site_supervisor else R.string.grace_no_guards),
                    icon = painterResource(R.drawable.ic_profile),
                )
            }
        },
    ) { person ->
        val rule = person.grace
        GraceCard(
            title = person.name,
            details = listOfNotNull(person.number.filled()?.let { "#$it" }, person.email.filled()),
            badge = stringResource(
                when {
                    rule == null -> R.string.grace_inherited
                    supervisors -> R.string.grace_guard_override_site_supervisor
                    else -> R.string.grace_guard_override
                },
            ),
            highlighted = rule != null,
            lines = if (rule != null) {
                listOf(minutesLine(R.string.grace_late_grace, rule.lateCheckInTime), minutesLine(R.string.grace_early_checkout, rule.earlyCheckOutTime))
            } else {
                listOf(inheritedLine(R.string.grace_late_grace), inheritedLine(R.string.grace_early_checkout))
            },
            actions = AttendanceGraceUiState.overrideActions(rule),
            enabled = state.canUpdate && !state.isWorking,
            onAction = { viewModel.personAction(person, it) },
        )
    }
}

/**
 * A site, group or person with its rule and its buttons. A destructive button stands apart from
 * the others, at the end.
 */
@Composable
private fun GraceCard(
    title: String,
    details: List<String>,
    badge: String?,
    highlighted: Boolean,
    lines: List<String>,
    actions: List<GraceCardAction>,
    enabled: Boolean,
    onAction: (GraceCardAction) -> Unit,
    note: String? = null,
) {
    MahamCard(modifier = Modifier.fillMaxWidth()) {
        Column(verticalArrangement = Arrangement.spacedBy(Spacing.small)) {
            Text(title, modifier = Modifier.semantics { heading() }, style = MaterialTheme.typography.titleMedium)
            details.forEach { Text(it, style = MaterialTheme.typography.bodyMedium, color = MaterialTheme.colorScheme.onSurfaceVariant) }
            if (badge != null) StatusChip(label = badge, tone = if (highlighted) StatusTone.INFO else StatusTone.NEUTRAL)
            lines.forEach { Text(it, style = MaterialTheme.typography.bodyLarge) }
            if (note != null) Text(note, style = MaterialTheme.typography.bodyMedium, color = MaterialTheme.colorScheme.onSurfaceVariant)
            val (destructive, others) = actions.partition { it.isDestructive }
            ButtonRow {
                others.forEach { action ->
                    SecondaryButton(
                        text = stringResource(action.titleRes),
                        onClick = { onAction(action) },
                        enabled = enabled,
                        leadingIcon = painterResource(action.iconRes),
                    )
                }
            }
            if (destructive.isNotEmpty()) {
                ButtonRow {
                    destructive.forEach { action ->
                        SecondaryButton(
                            text = stringResource(action.titleRes),
                            onClick = { onAction(action) },
                            enabled = enabled,
                            destructive = true,
                            leadingIcon = painterResource(action.iconRes),
                        )
                    }
                }
            }
        }
    }
}

// The policy preview

@Composable
private fun PreviewSection(state: AttendanceGraceUiState, viewModel: AttendanceGraceViewModel) {
    val preview = state.preview
    val supervisors = state.isSiteSupervisors
    var choosing by rememberSaveable { mutableStateOf(false) }
    val pickerTitle = stringResource(R.string.grace_select_target, stringResource(if (supervisors) R.string.site_supervisor else R.string.employee))
    SectionColumn(isRefreshing = state.isRefreshing, onRefresh = viewModel::refresh) {
        workforceHeader(state, viewModel::selectWorkforce)
        item(key = "preview") {
            MahamCard(modifier = Modifier.fillMaxWidth()) {
                Column(verticalArrangement = Arrangement.spacedBy(Spacing.medium)) {
                    Heading(stringResource(R.string.grace_preview_title))
                    Text(
                        text = stringResource(if (supervisors) R.string.grace_preview_description_site_supervisor else R.string.grace_preview_description),
                        style = MaterialTheme.typography.bodyMedium,
                        color = MaterialTheme.colorScheme.onSurfaceVariant,
                    )
                    val optionsError = preview.optionsError
                    when {
                        preview.optionsLoading && preview.options.isEmpty() -> LoadingField(pickerTitle)
                        optionsError != null && preview.options.isEmpty() -> Column(verticalArrangement = Arrangement.spacedBy(Spacing.small)) {
                            Text(
                                text = optionsError.toErrorText().message.asString(),
                                color = MaterialTheme.colorScheme.error,
                                style = MaterialTheme.typography.bodyMedium,
                            )
                            SecondaryButton(text = stringResource(R.string.try_again_button_label), onClick = viewModel::retry, modifier = Modifier.fillMaxWidth(), size = ButtonSize.COMPACT)
                        }
                        else -> PickerField(
                            label = pickerTitle,
                            value = preview.person?.name,
                            onClick = { choosing = true },
                            onClear = null,
                            error = stringResource(
                                if (supervisors) R.string.grace_select_guard_first_site_supervisor else R.string.grace_select_guard_first,
                            ).takeIf { preview.personMissing },
                        )
                    }
                    // Once "Calculate" asked for the person, the picker's message says the same in the error colour.
                    if (preview.person == null && !preview.personMissing) {
                        Text(
                            text = stringResource(if (supervisors) R.string.grace_select_guard_first_site_supervisor else R.string.grace_select_guard_first),
                            style = MaterialTheme.typography.bodyMedium,
                            color = MaterialTheme.colorScheme.onSurfaceVariant,
                        )
                    }
                }
            }
        }
        preview.result?.let { result -> item(key = "result") { PreviewResultCard(result, supervisors) } }
    }
    if (choosing) {
        MahamBottomSheet(onDismiss = { choosing = false }, scrollsContent = false) {
            OptionPage(
                title = pickerTitle,
                options = preview.options,
                label = { it.label },
                isSelected = { it.id == preview.person?.id },
                emptyText = stringResource(if (supervisors) R.string.no_data_found else R.string.grace_no_guards_found),
                searchable = true,
                onPick = { option ->
                    viewModel.choosePreviewPerson(option)
                    choosing = false
                },
                onBack = { choosing = false },
            )
        }
    }
}

@Composable
private fun PreviewResultCard(preview: GracePreview, supervisors: Boolean) {
    MahamCard(modifier = Modifier.fillMaxWidth()) {
        Column(verticalArrangement = Arrangement.spacedBy(Spacing.small)) {
            Heading(stringResource(R.string.grace_effective_policy))
            val badge = when {
                preview.inherited -> R.string.grace_inherited
                supervisors -> R.string.grace_guard_override_site_supervisor
                else -> R.string.grace_guard_override
            }
            StatusChip(label = stringResource(badge), tone = if (preview.inherited) StatusTone.NEUTRAL else StatusTone.INFO)
            Text(minutesLine(R.string.grace_late_grace, preview.lateCheckInTime), style = MaterialTheme.typography.bodyLarge)
            Text(minutesLine(R.string.grace_early_checkout, preview.earlyCheckOutTime), style = MaterialTheme.typography.bodyLarge)
            Text("${stringResource(R.string.grace_source)}: ${preview.sourceLabel}", style = MaterialTheme.typography.bodyLarge)
            preview.explanation(supervisors).forEach { sentence ->
                val args = sentence.args.map { it.asString() }
                Text(
                    text = stringResource(sentence.id, *args.toTypedArray()),
                    style = MaterialTheme.typography.bodyMedium,
                    color = MaterialTheme.colorScheme.onSurfaceVariant,
                )
            }
        }
    }
}

// Questions

@Composable
private fun QuestionDialog(question: GraceQuestion, isWorking: Boolean, viewModel: AttendanceGraceViewModel) {
    when (question) {
        is GraceQuestion.RemoveRule -> ConfirmationDialog(
            title = stringResource(R.string.grace_remove_override_title),
            confirmLabel = stringResource(R.string.grace_yes_remove),
            onConfirm = viewModel::confirmQuestion,
            onDismiss = viewModel::dismissQuestion,
            message = stringResource(R.string.grace_remove_override_body, question.name),
            destructive = true,
            confirmLoading = isWorking,
            dismissible = !isWorking,
        )
        is GraceQuestion.DeleteGroup -> ConfirmationDialog(
            title = stringResource(R.string.grace_delete_group_title, question.group.name),
            confirmLabel = stringResource(R.string.grace_yes_delete_group),
            onConfirm = viewModel::confirmQuestion,
            onDismiss = viewModel::dismissQuestion,
            message = stringResource(R.string.grace_delete_group_body),
            destructive = true,
            confirmLoading = isWorking,
            dismissible = !isWorking,
        )
    }
}

@Composable
internal fun LoadingRow() {
    val description = stringResource(R.string.loading)
    Box(modifier = Modifier.fillMaxWidth().heightIn(min = 96.dp).semantics { contentDescription = description }, contentAlignment = Alignment.Center) {
        CircularProgressIndicator(modifier = Modifier.size(32.dp))
    }
}

@StringRes
private fun GraceSection.titleRes(siteSupervisors: Boolean): Int = when (this) {
    GraceSection.COMPANY -> R.string.grace_tab_company
    GraceSection.SITES -> R.string.grace_tab_sites
    GraceSection.GROUPS -> R.string.grace_tab_groups
    GraceSection.PEOPLE -> if (siteSupervisors) R.string.site_supervisors else R.string.employees
    GraceSection.PREVIEW -> R.string.grace_tab_preview
}

@get:StringRes
private val GraceWorkforce.titleRes: Int
    get() = when (this) {
        GraceWorkforce.EMPLOYEES -> R.string.employees
        GraceWorkforce.SITE_SUPERVISORS -> R.string.site_supervisors
    }

@StringRes
private fun GraceMainAction.titleRes(siteSupervisors: Boolean): Int = when (this) {
    GraceMainAction.SET_DEFAULT -> R.string.grace_set_default
    GraceMainAction.EDIT_DEFAULT -> R.string.grace_edit_default
    GraceMainAction.ADD_SITE_OVERRIDE -> R.string.grace_add_site_override
    GraceMainAction.CREATE_GROUP -> if (siteSupervisors) R.string.grace_create_group_site_supervisor else R.string.grace_create_group
    GraceMainAction.ADD_PERSON_OVERRIDE -> if (siteSupervisors) R.string.grace_add_guard_override_site_supervisor else R.string.grace_add_guard_override
}

@get:DrawableRes
private val GraceMainAction.iconRes: Int
    get() = when (this) {
        GraceMainAction.SET_DEFAULT, GraceMainAction.EDIT_DEFAULT -> R.drawable.ic_edit
        GraceMainAction.CREATE_GROUP -> R.drawable.ic_group_add
        GraceMainAction.ADD_SITE_OVERRIDE, GraceMainAction.ADD_PERSON_OVERRIDE -> R.drawable.ic_add
    }

@get:StringRes
private val GraceCardAction.titleRes: Int
    get() = when (this) {
        GraceCardAction.OVERRIDE -> R.string.grace_override
        GraceCardAction.EDIT, GraceCardAction.EDIT_GROUP -> R.string.edit
        GraceCardAction.REMOVE -> R.string.grace_remove
        GraceCardAction.MEMBERS -> R.string.grace_members
        GraceCardAction.SET_GROUP_GRACE -> R.string.grace_set_grace
        GraceCardAction.EDIT_GROUP_GRACE -> R.string.grace_edit_grace
        GraceCardAction.RESET_GROUP_GRACE -> R.string.reset
        GraceCardAction.DELETE_GROUP -> R.string.delete
    }

@get:DrawableRes
private val GraceCardAction.iconRes: Int
    get() = when (this) {
        GraceCardAction.OVERRIDE -> R.drawable.ic_add
        GraceCardAction.EDIT, GraceCardAction.EDIT_GROUP -> R.drawable.ic_edit
        GraceCardAction.MEMBERS -> R.drawable.ic_multi_person
        GraceCardAction.SET_GROUP_GRACE, GraceCardAction.EDIT_GROUP_GRACE -> R.drawable.ic_clock
        GraceCardAction.REMOVE, GraceCardAction.RESET_GROUP_GRACE, GraceCardAction.DELETE_GROUP -> R.drawable.ic_delete
    }

private const val STATE_HEIGHT_FRACTION = 0.6f

// How many rows before the end the next page is asked for, as the shared paged list does.
private const val LOAD_AHEAD = 3
