package solutions.maham.feature.support

import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.consumeWindowInsets
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.widthIn
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.text.SpanStyle
import androidx.compose.ui.text.buildAnnotatedString
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.text.withStyle
import androidx.compose.ui.unit.dp
import androidx.lifecycle.Lifecycle
import androidx.lifecycle.compose.LifecycleEventEffect
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import solutions.maham.R
import solutions.maham.core.model.SupportTicket
import solutions.maham.core.model.SupportTicketReviewStatus
import solutions.maham.core.model.SupportTicketStatus
import solutions.maham.core.support.SupportAssigneeLabel
import solutions.maham.core.support.SupportHistoryAction
import solutions.maham.core.support.SupportListArgs
import solutions.maham.designsystem.component.AccessDeniedState
import solutions.maham.designsystem.component.AddButtonBar
import solutions.maham.designsystem.component.AppliedFilterBar
import solutions.maham.designsystem.component.ButtonRow
import solutions.maham.designsystem.component.ButtonSize
import solutions.maham.designsystem.component.EmptyState
import solutions.maham.designsystem.component.ExportMenuButton
import solutions.maham.designsystem.component.FilterButton
import solutions.maham.designsystem.component.FilterButtons
import solutions.maham.designsystem.component.FilterHeading
import solutions.maham.designsystem.component.ListRow
import solutions.maham.designsystem.component.MahamBottomSheet
import solutions.maham.designsystem.component.MahamCard
import solutions.maham.designsystem.component.MahamScreen
import solutions.maham.designsystem.component.MahamTextButton
import solutions.maham.designsystem.component.OptionPage
import solutions.maham.designsystem.component.PaginatedList
import solutions.maham.designsystem.component.PickerField
import solutions.maham.designsystem.component.PrimaryButton
import solutions.maham.designsystem.component.SearchField
import solutions.maham.designsystem.component.SectionHeader
import solutions.maham.designsystem.component.StatusChip
import solutions.maham.designsystem.theme.Sizes
import solutions.maham.designsystem.theme.Spacing

/** "Support" of the company, its roles and a site supervisor: the ticket lists with their waiting counts. */
@Composable
internal fun SupportMenuScreen(viewModel: SupportMenuViewModel, onOpenList: (SupportListArgs) -> Unit, onBack: () -> Unit) {
    val state by viewModel.state.collectAsStateWithLifecycle()
    // The badges are read again each time the menu shows, also on the way back from a list.
    LifecycleEventEffect(Lifecycle.Event.ON_RESUME) { viewModel.refresh() }
    MahamScreen(title = stringResource(R.string.support), onBack = onBack) { padding ->
        val area = Modifier.fillMaxSize().padding(padding).consumeWindowInsets(padding)
        Box(modifier = area.verticalScroll(rememberScrollState()), contentAlignment = Alignment.TopCenter) {
            Column(modifier = Modifier.widthIn(max = Sizes.contentMaxWidth).fillMaxWidth().padding(vertical = Spacing.normal)) {
                SectionHeader(title = stringResource(R.string.support))
                MahamCard(modifier = Modifier.fillMaxWidth().padding(horizontal = Spacing.normal), contentPadding = PaddingValues(0.dp)) {
                    state.lines.forEach { line ->
                        ListRow(title = stringResource(line.kind.labelRes()), badgeCount = line.badge, onClick = { onOpenList(line.opens) })
                    }
                }
            }
        }
    }
}

/** What a ticket list leads to. */
internal class SupportListLinks(
    val onOpenForm: () -> Unit,
    val onOpenConversation: (ticket: SupportTicket, canSend: Boolean, canClose: Boolean) -> Unit,
    val onOpenAssign: (ticketId: String) -> Unit,
)

/** A list of tickets, with "add" for their writers, the export, the search and the filter. */
@Composable
internal fun SupportTicketListScreen(viewModel: SupportTicketListViewModel, links: SupportListLinks, onBack: () -> Unit) {
    val state by viewModel.state.collectAsStateWithLifecycle()
    val spec = state.spec
    val formats = rememberSupportFormats(state.zone)

    LaunchedEffect(viewModel) {
        viewModel.events.collect { event ->
            when (event) {
                SupportListEvent.OpenForm -> links.onOpenForm()
                is SupportListEvent.OpenConversation -> links.onOpenConversation(event.ticket, event.canSend, event.canClose)
                is SupportListEvent.OpenAssign -> links.onOpenAssign(event.ticketId)
            }
        }
    }

    MahamScreen(
        title = spec.title.text(),
        onBack = onBack,
        actions = {
            if (state.canExport) ExportMenuButton(isExporting = state.isExporting, onExport = viewModel::export)
        },
        bottomBar = {
            if (spec.canCreate && !spec.accessDenied) {
                AddButtonBar(text = stringResource(R.string.create_new_ticket), onClick = viewModel::add)
            }
        },
    ) { padding ->
        val area = Modifier.fillMaxSize().padding(padding).consumeWindowInsets(padding)
        if (spec.accessDenied) {
            AccessDeniedState(onGoBack = onBack, modifier = area)
            return@MahamScreen
        }
        Column(modifier = area) {
            Row(
                modifier = Modifier.fillMaxWidth().padding(horizontal = Spacing.normal).padding(top = Spacing.small),
                horizontalArrangement = Arrangement.spacedBy(Spacing.betweenButtons),
                verticalAlignment = Alignment.CenterVertically,
            ) {
                SearchField(state = viewModel.search, modifier = Modifier.weight(1f))
                FilterButton(isApplied = state.filter.isApplied, onClick = viewModel::openFilter)
            }
            state.filter.status?.let { status ->
                AppliedFilterBar(
                    label = stringResource(status.labelRes),
                    onClear = viewModel::clearFilter,
                    modifier = Modifier.padding(horizontal = Spacing.normal).padding(top = Spacing.small),
                )
            }
            PaginatedList(
                list = state.list,
                onRefresh = viewModel::refresh,
                onLoadMore = viewModel::loadMore,
                onRetry = viewModel::retry,
                modifier = Modifier.fillMaxSize(),
                key = { it.ticketId ?: it.hashCode() },
                contentPadding = PaddingValues(start = Spacing.normal, end = Spacing.normal, top = Spacing.normal, bottom = 88.dp),
                itemSpacing = Spacing.normal,
                onClearFilters = (viewModel::clearFilterAndSearch).takeIf { state.filter.isApplied || viewModel.search.text.isNotEmpty() },
                empty = {
                    EmptyState(
                        title = stringResource(R.string.no_tickets_created_yet),
                        message = if (spec.canCreate) null else stringResource(R.string.when_someone_creates_a_new_support_ticket_it_will_appear),
                        icon = painterResource(R.drawable.ic_support),
                    )
                },
            ) { ticket ->
                Box(modifier = Modifier.fillMaxWidth(), contentAlignment = Alignment.TopCenter) {
                    SupportTicketCard(ticket, state, formats, viewModel, Modifier.widthIn(max = Sizes.contentMaxWidth))
                }
            }
        }
    }

    state.filterDraft?.let { SupportFilterSheet(it, state.spec.showsReviewStatus, state.filter.isApplied, viewModel) }
    state.history?.let { SupportHistorySheetView(it, formats, viewModel::dismissHistory) }
}

@Composable
private fun SupportTicketCard(ticket: SupportTicket, state: SupportListUiState, formats: SupportFormats, viewModel: SupportTicketListViewModel, modifier: Modifier) {
    val rights = state.rightsOf(ticket)
    val viewer = state.viewer
    val colors = MaterialTheme.colorScheme
    MahamCard(modifier = modifier.fillMaxWidth(), onClick = if (rights.canOpenChat) ({ viewModel.open(ticket) }) else null) {
        Column(verticalArrangement = Arrangement.spacedBy(Spacing.small)) {
            Text(
                ticket.subject.orEmpty().replaceFirstChar { it.uppercase() },
                style = MaterialTheme.typography.titleMedium,
                maxLines = 1,
                overflow = TextOverflow.Ellipsis,
            )
            Text(
                ticket.message.orEmpty().replaceFirstChar { it.uppercase() },
                style = MaterialTheme.typography.bodySmall,
                maxLines = 4,
                overflow = TextOverflow.Ellipsis,
            )
            ticket.createdAt?.let { Text(formats.cardDay(it), style = MaterialTheme.typography.labelSmall, color = colors.onSurfaceVariant) }
            if (viewer.seesTicketDetails) {
                LabelledValue(stringResource(R.string.ticket_no), ticket.ticketNo.orEmpty())
                if (ticket.userType in MANAGED_WRITERS) {
                    LabelledValue(stringResource(R.string.assigned_to_label), SupportAssigneeLabel.of(ticket).text())
                    val review = ticket.review
                    if (state.spec.showsReviewStatus && review != null) {
                        LabelledValue(stringResource(R.string.review_status), stringResource(review.labelRes).replaceFirstChar { it.uppercase() }, review.color)
                    }
                }
                val writerRole = writerRoleRes(ticket.userType)
                if (writerRole != null) {
                    LabelledValue(stringResource(R.string.created_by, stringResource(writerRole)), ticket.userData?.name.orEmpty())
                } else {
                    Text(stringResource(R.string.created_by, stringResource(R.string.you)), style = MaterialTheme.typography.bodySmall)
                }
            }
            ticket.statusValue?.let { StatusChip(label = stringResource(it.labelRes), tone = it.tone) }
            if (rights.canApprove) {
                PrimaryButton(
                    text = stringResource(R.string.approve_ticket),
                    onClick = { viewModel.approve(ticket) },
                    modifier = Modifier.fillMaxWidth().padding(top = Spacing.small),
                    leadingIcon = painterResource(R.drawable.ic_tick),
                    size = ButtonSize.KEY,
                )
            }
            if (rights.showsHistory || rights.canOpenChat) {
                // 12dp under the button above, with the column's own gap.
                Box(modifier = Modifier.padding(top = Spacing.xSmall)) {
                    ButtonRow {
                        if (rights.showsHistory) {
                            MahamTextButton(
                                text = stringResource(R.string.ticket_history),
                                onClick = { viewModel.showHistory(ticket) },
                                leadingIcon = painterResource(R.drawable.ic_history),
                            )
                        }
                        if (rights.canOpenChat) {
                            MahamTextButton(
                                text = stringResource(R.string.support_ticket_chat),
                                onClick = { viewModel.open(ticket) },
                                leadingIcon = painterResource(R.drawable.ic_chat),
                            )
                        }
                    }
                }
            }
        }
    }
}

private val MANAGED_WRITERS = setOf(5, 6, 8)

@Composable
private fun LabelledValue(label: String, value: String, valueColor: Color = MaterialTheme.colorScheme.onSurface) {
    val labelColor = MaterialTheme.colorScheme.onSurfaceVariant
    Text(
        buildAnnotatedString {
            withStyle(SpanStyle(color = labelColor)) { append("$label : ") }
            withStyle(SpanStyle(color = valueColor, fontWeight = FontWeight.Medium)) { append(value) }
        },
        style = MaterialTheme.typography.bodySmall,
    )
}

private enum class SupportFilterPage { FORM, REVIEW, STATUS }

@Composable
private fun SupportFilterSheet(draft: SupportFilter, showsReview: Boolean, applied: Boolean, viewModel: SupportTicketListViewModel) {
    var page by rememberSaveable { mutableStateOf(SupportFilterPage.FORM) }
    val all = stringResource(R.string.all)
    MahamBottomSheet(onDismiss = viewModel::dismissFilter, scrollsContent = false) {
        when (page) {
            SupportFilterPage.FORM -> Column(
                modifier = Modifier.verticalScroll(rememberScrollState()).padding(horizontal = Spacing.normal),
                verticalArrangement = Arrangement.spacedBy(Spacing.medium),
            ) {
                FilterHeading(subtitle = stringResource(R.string.support_ticket))
                if (showsReview) {
                    PickerField(
                        label = stringResource(R.string.review_status),
                        value = draft.reviewStatus?.let { stringResource(it.labelRes) } ?: all,
                        onClick = { page = SupportFilterPage.REVIEW },
                        onClear = if (draft.reviewStatus != null) ({ viewModel.chooseReviewStatus(null) }) else null,
                    )
                }
                PickerField(
                    label = stringResource(R.string.select_status),
                    value = draft.status?.let { stringResource(it.labelRes) } ?: all,
                    onClick = { page = SupportFilterPage.STATUS },
                    onClear = if (draft.status != null) ({ viewModel.chooseStatus(null) }) else null,
                )
                FilterButtons(canClear = applied, onClear = viewModel::clearFilter, onApply = viewModel::applyFilter)
            }
            SupportFilterPage.REVIEW -> {
                val labels = SupportTicketReviewStatus.entries.associateWith { stringResource(it.labelRes) }
                OptionPage(
                    title = stringResource(R.string.review_status),
                    options = listOf<SupportTicketReviewStatus?>(null) + SupportTicketReviewStatus.entries,
                    label = { it?.let(labels::getValue) ?: all },
                    isSelected = { it == draft.reviewStatus },
                    emptyText = stringResource(R.string.no_data_found),
                    searchable = false,
                    onPick = {
                        viewModel.chooseReviewStatus(it)
                        page = SupportFilterPage.FORM
                    },
                    onBack = { page = SupportFilterPage.FORM },
                )
            }
            SupportFilterPage.STATUS -> {
                val labels = SupportTicketStatus.entries.associateWith { stringResource(it.labelRes) }
                OptionPage(
                    title = stringResource(R.string.select_status),
                    options = listOf<SupportTicketStatus?>(null) + SupportTicketStatus.entries,
                    label = { it?.let(labels::getValue) ?: all },
                    isSelected = { it == draft.status },
                    emptyText = stringResource(R.string.no_data_found),
                    searchable = false,
                    onPick = {
                        viewModel.chooseStatus(it)
                        page = SupportFilterPage.FORM
                    },
                    onBack = { page = SupportFilterPage.FORM },
                )
            }
        }
    }
}

/** "Ticket History": the steps of a ticket, as a timeline. */
@Composable
private fun SupportHistorySheetView(sheet: SupportHistorySheet, formats: SupportFormats, onDismiss: () -> Unit) {
    MahamBottomSheet(onDismiss = onDismiss, title = stringResource(R.string.ticket_history)) {
        Text(
            sheet.ticket.subject.orEmpty(),
            modifier = Modifier.padding(horizontal = Spacing.normal),
            style = MaterialTheme.typography.bodySmall,
            color = MaterialTheme.colorScheme.onSurfaceVariant,
        )
        val entries = sheet.entries
        when {
            entries == null -> Box(modifier = Modifier.fillMaxWidth().padding(Spacing.large), contentAlignment = Alignment.Center) { CircularProgressIndicator() }
            entries.isEmpty() -> EmptyState(title = stringResource(R.string.no_history_found), modifier = Modifier.padding(vertical = Spacing.large))
            else -> Column(modifier = Modifier.padding(Spacing.normal), verticalArrangement = Arrangement.spacedBy(Spacing.medium)) {
                entries.forEach { entry ->
                    Row(horizontalArrangement = Arrangement.spacedBy(Spacing.small)) {
                        val dot = entry.color
                        Box(
                            modifier = Modifier
                                .padding(top = Spacing.xSmall)
                                .size(15.dp)
                                .background(dot.copy(alpha = 0.3f), CircleShape)
                                .border(2.dp, dot, CircleShape),
                        )
                        Column(modifier = Modifier.weight(1f), verticalArrangement = Arrangement.spacedBy(Spacing.xSmall)) {
                            Text(entry.title(), style = MaterialTheme.typography.titleSmall)
                            Text(entry.descriptionText(), style = MaterialTheme.typography.bodyMedium)
                            val notes = entry.notes?.takeIf { it.isNotEmpty() }
                            if (notes != null && SupportHistoryAction.of(entry.action) == SupportHistoryAction.ESCALATED) {
                                Surface(shape = MaterialTheme.shapes.small, color = MaterialTheme.colorScheme.surfaceContainerHighest) {
                                    Text(
                                        "${stringResource(R.string.history_note)} $notes",
                                        modifier = Modifier.fillMaxWidth().padding(Spacing.small),
                                        style = MaterialTheme.typography.bodySmall,
                                        color = MaterialTheme.colorScheme.onSurfaceVariant,
                                    )
                                }
                            }
                            Text(
                                "${entry.actionBy?.name ?: "System"}  |  ${entry.createdAt?.let(formats::historyTime) ?: "-"}",
                                style = MaterialTheme.typography.bodySmall,
                            )
                        }
                    }
                }
            }
        }
    }
}
