package solutions.maham.feature.selfie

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
import androidx.compose.foundation.layout.widthIn
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.selection.toggleable
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.Checkbox
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.PrimaryScrollableTabRow
import androidx.compose.material3.Tab
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.semantics.heading
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import java.time.ZoneId
import java.time.format.DateTimeFormatter
import java.util.Locale
import solutions.maham.R
import solutions.maham.core.model.SelfieRequest
import solutions.maham.core.selfie.SelfieListType
import solutions.maham.core.selfie.SelfieReminderRights
import solutions.maham.core.selfie.SelfieReviewAction
import solutions.maham.core.selfie.SelfieReviewDecision
import solutions.maham.core.selfie.SelfieSendTarget
import solutions.maham.core.selfie.dayFinalOwnership
import solutions.maham.core.selfie.penaltyAmount
import solutions.maham.core.selfie.sender
import solutions.maham.core.selfie.shownDeadline
import solutions.maham.core.selfie.state
import solutions.maham.core.selfie.steps
import solutions.maham.designsystem.component.AccessDeniedState
import solutions.maham.designsystem.component.DayPickerDialog
import solutions.maham.designsystem.component.DetailRow
import solutions.maham.designsystem.component.EmptyState
import solutions.maham.designsystem.component.ExportMenuButton
import solutions.maham.designsystem.component.FilterButton
import solutions.maham.designsystem.component.FilterButtons
import solutions.maham.designsystem.component.FilterDateRow
import solutions.maham.designsystem.component.FilterHeading
import solutions.maham.designsystem.component.FlowButtons
import solutions.maham.designsystem.component.MahamBottomSheet
import solutions.maham.designsystem.component.MahamCard
import solutions.maham.designsystem.component.MahamScreen
import solutions.maham.designsystem.component.MahamTextButton
import solutions.maham.designsystem.component.OptionPage
import solutions.maham.designsystem.component.PaginatedList
import solutions.maham.designsystem.component.PickerField
import solutions.maham.designsystem.component.PrimaryButton
import solutions.maham.designsystem.component.SearchField
import solutions.maham.designsystem.component.SecondaryButton
import solutions.maham.designsystem.text.currentLocale
import solutions.maham.designsystem.theme.Sizes
import solutions.maham.designsystem.theme.Spacing

/** "Selfie Request": the four tabs of requests, with review, revoke, send, filter and export. */
@Composable
internal fun SelfieRequestsScreen(viewModel: SelfieRequestsViewModel, onBack: () -> Unit, onOpenDetails: (requestId: String) -> Unit) {
    val state by viewModel.state.collectAsStateWithLifecycle()
    val review by viewModel.review.dialog.collectAsStateWithLifecycle()
    val revoke by viewModel.revoke.dialog.collectAsStateWithLifecycle()
    val send by viewModel.send.sheet.collectAsStateWithLifecycle()
    LaunchedEffect(viewModel) {
        viewModel.events.collect { event ->
            when (event) {
                is SelfieRequestsEvent.OpenDetails -> onOpenDetails(event.requestId)
            }
        }
    }
    val rights = state.rights
    MahamScreen(
        title = stringResource(R.string.missed_selfie_actions),
        onBack = onBack,
        actions = {
            if (rights.canView && rights.canSend) {
                IconButton(onClick = viewModel::openSend) {
                    Icon(painterResource(R.drawable.ic_camera), contentDescription = stringResource(R.string.selfie_reminder_send))
                }
            }
            if (rights.canView && state.list.items.isNotEmpty()) ExportMenuButton(state.isExporting, viewModel::export)
        },
    ) { padding ->
        val area = Modifier.fillMaxSize().padding(padding).consumeWindowInsets(padding)
        if (!rights.canView) {
            AccessDeniedState(onGoBack = onBack, modifier = area)
            return@MahamScreen
        }
        Column(modifier = area) {
            PrimaryScrollableTabRow(selectedTabIndex = state.listType.ordinal, containerColor = MaterialTheme.colorScheme.surface, edgePadding = Spacing.normal) {
                SelfieListType.entries.forEach { type ->
                    Tab(selected = state.listType == type, onClick = { viewModel.selectListType(type) }, text = { Text(type.label()) })
                }
            }
            Row(
                modifier = Modifier.fillMaxWidth().padding(horizontal = Spacing.normal).padding(top = Spacing.small),
                verticalAlignment = Alignment.CenterVertically,
            ) {
                SearchField(state = viewModel.search, modifier = Modifier.weight(1f))
                FilterButton(isApplied = state.filter.isApplied, onClick = viewModel::openFilter)
            }
            PaginatedList(
                list = state.list,
                onRefresh = viewModel::refresh,
                onLoadMore = viewModel::loadMore,
                onRetry = viewModel::retry,
                modifier = Modifier.fillMaxSize(),
                key = { row -> row.id ?: row.hashCode() },
                contentPadding = PaddingValues(Spacing.normal),
                itemSpacing = Spacing.normal,
                empty = {
                    EmptyState(
                        title = stringResource(R.string.no_record_found),
                        message = stringResource(R.string.no_missed_selfie_actions_available),
                        icon = painterResource(R.drawable.ic_camera),
                    )
                },
            ) { row ->
                CenteredContent {
                    SelfieRequestCard(
                        row = row,
                        listType = state.listType,
                        rights = rights,
                        zone = state.zone,
                        imageUrl = viewModel::imageUrl,
                        onOpen = { viewModel.open(row) }.takeIf { state.listType != SelfieListType.SENT },
                        onApprove = { viewModel.approve(row) },
                        onReject = { viewModel.reject(row) },
                        onRevoke = { viewModel.askToRevoke(row) },
                        modifier = Modifier.widthIn(max = Sizes.contentMaxWidth),
                    )
                }
            }
        }
    }

    state.filterSheet?.let { SelfieFilterSheetView(it, viewModel) }
    review?.let { SelfieReviewSheet(it, viewModel.review, imageUrl = viewModel.imageUrl(it.row.selfieImageUrl)) }
    revoke?.let { SelfieRevokeDialogView(it, viewModel.revoke) }
    send?.let { SelfieSendSheetView(it, viewModel.send) }
}

@Composable
private fun SelfieListType.label(): String = stringResource(
    when (this) {
        SelfieListType.SENT -> R.string.selfie_reminder_tab_sent
        SelfieListType.RESPONDED -> R.string.selfie_reminder_tab_responded
        SelfieListType.MISSED -> R.string.selfie_reminder_tab_missed
        SelfieListType.RESOLVED -> R.string.selfie_reminder_tab_resolved
    },
)

/**
 * One request. Every tab shows the guard, the state, the site, the shift, who sent it, the
 * reasons, when it was sent and its deadline; "On time" the selfie; "Missed" and "Resolved" the
 * two steps; "Resolved" the decision; and the actions the viewer may take.
 */
@Composable
private fun SelfieRequestCard(
    row: SelfieRequest,
    listType: SelfieListType,
    rights: SelfieReminderRights,
    zone: ZoneId,
    imageUrl: (String?) -> String?,
    onOpen: (() -> Unit)?,
    onApprove: () -> Unit,
    onReject: () -> Unit,
    onRevoke: () -> Unit,
    modifier: Modifier = Modifier,
) {
    val locale = currentLocale
    val showsSteps = listType == SelfieListType.MISSED || listType == SelfieListType.RESOLVED
    val canReview = rights.canReview(row, listType)
    val canRevoke = listType == SelfieListType.RESOLVED && rights.canRevoke(row)
    MahamCard(modifier = modifier.fillMaxWidth(), onClick = onOpen) {
        Column(verticalArrangement = Arrangement.spacedBy(Spacing.small)) {
            Row(horizontalArrangement = Arrangement.spacedBy(Spacing.small), verticalAlignment = Alignment.Top) {
                Text(
                    text = row.guard?.name?.trim()?.ifEmpty { null } ?: stringResource(R.string.unknown_guard),
                    modifier = Modifier.weight(1f).semantics { heading() },
                    style = MaterialTheme.typography.titleMedium,
                    fontWeight = FontWeight.SemiBold,
                )
                SelfieStatusChip(row.state)
            }
            row.site?.name?.trim()?.ifEmpty { null }?.let { DetailRow(stringResource(R.string.site_name), it) }
            row.shiftText()?.let { DetailRow(stringResource(R.string.shift), it) }
            DetailRow(stringResource(R.string.sent_by), row.sender.label())
            row.guardReason?.trim()?.ifEmpty { null }?.let { LabelledLine(stringResource(R.string.selfie_reminder_guard_reason), it) }
            row.siteReviewNotes?.trim()?.ifEmpty { null }?.let { LabelledLine(stringResource(R.string.selfie_reminder_site_review_reason), it) }
            if (listType == SelfieListType.RESPONDED) imageUrl(row.selfieImageUrl)?.let { SelfieThumbnail(it) }
            HorizontalDivider(color = MaterialTheme.colorScheme.outlineVariant)
            Row(horizontalArrangement = Arrangement.spacedBy(Spacing.small)) {
                Column(modifier = Modifier.weight(1f)) {
                    Text(stringResource(R.string.sent_at), style = MaterialTheme.typography.bodySmall)
                    Text(row.sentAt.selfieDateTime(zone, locale), style = MaterialTheme.typography.bodyMedium)
                }
                Column(modifier = Modifier.weight(1f), horizontalAlignment = Alignment.End) {
                    Text(stringResource(R.string.deadline), style = MaterialTheme.typography.bodySmall)
                    Text(row.shownDeadline.selfieDateTime(zone, locale), style = MaterialTheme.typography.bodyMedium, color = MaterialTheme.colorScheme.error)
                }
            }
            if (showsSteps) Steps(row)
            if (listType == SelfieListType.RESOLVED) Decision(row, zone, locale)
            if (canRevoke || canReview) {
                HorizontalDivider(color = MaterialTheme.colorScheme.outlineVariant)
                FlowButtons {
                    if (canRevoke) {
                        MahamTextButton(text = stringResource(R.string.approval_revoke_current_final).uppercase(locale), onClick = onRevoke, destructive = true)
                    }
                    if (canReview) {
                        MahamTextButton(text = stringResource(R.string.reject), onClick = onReject, destructive = true)
                        MahamTextButton(text = stringResource(R.string.approve), onClick = onApprove)
                    }
                }
            }
        }
    }
}

/** The site supervisor's step and the company's, with what the site supervisor recommended. */
@Composable
private fun Steps(row: SelfieRequest) {
    val steps = row.steps
    Column(verticalArrangement = Arrangement.spacedBy(Spacing.xSmall)) {
        StepLine(stringResource(R.string.site_supervisor_approval), steps.site)
        if (steps.escalatedToCompany) Text(stringResource(R.string.selfie_reminder_escalated_to_company), style = MaterialTheme.typography.labelSmall)
        if (steps.showsSiteRecommendation) Text(stringResource(R.string.selfie_reminder_site_recommendation), style = MaterialTheme.typography.labelSmall)
        StepLine(stringResource(R.string.company_approval), steps.company)
    }
}

/** The decision of a resolved request. */
@Composable
private fun Decision(row: SelfieRequest, zone: ZoneId, locale: Locale) {
    Column(verticalArrangement = Arrangement.spacedBy(Spacing.xSmall)) {
        DetailRow(stringResource(R.string.selfie_reminder_decision), decisionLabel(row.reviewDecision))
        DetailRow(
            stringResource(R.string.selfie_reminder_review_action),
            if (row.reviewDecision == SelfieReviewDecision.REJECTED.value) SelfieReviewAction.of(row.reviewAction).label() else "-",
        )
        row.dayFinalOwnership?.Badge()
        DetailRow(stringResource(R.string.selfie_reminder_penalty_amount), row.penaltyAmount?.let { String.format(Locale.ROOT, "%.2f", it) } ?: "-")
        DetailRow(stringResource(R.string.selfie_reminder_company_review_reason), row.reviewNotes?.trim()?.ifEmpty { null } ?: "-")
        DetailRow(stringResource(R.string.selfie_reminder_reviewed_at), row.reviewedAt.selfieDateTime(zone, locale))
    }
}

private enum class SelfieFilterPage { FORM, SITE }

private enum class SelfieDateField { FROM, TO }

@Composable
private fun SelfieFilterSheetView(sheet: SelfieFilterSheet, viewModel: SelfieRequestsViewModel) {
    var page by rememberSaveable { mutableStateOf(SelfieFilterPage.FORM) }
    var picking by rememberSaveable { mutableStateOf<SelfieDateField?>(null) }
    val format = DateTimeFormatter.ofPattern("dd MMM yyyy", currentLocale)
    val draft = sheet.draft
    val all = stringResource(R.string.all)
    MahamBottomSheet(onDismiss = viewModel::dismissFilter, scrollsContent = false) {
        when (page) {
            SelfieFilterPage.FORM -> Column(
                modifier = Modifier.verticalScroll(rememberScrollState()).padding(horizontal = Spacing.normal),
                verticalArrangement = Arrangement.spacedBy(Spacing.medium),
            ) {
                FilterHeading(subtitle = "${stringResource(R.string.missed_selfie_actions)} ${stringResource(R.string.filter)}")
                if (sheet.showsSites) {
                    PickerField(
                        label = stringResource(R.string.site),
                        value = draft.site?.label ?: all,
                        onClick = { if (sheet.sites != null) page = SelfieFilterPage.SITE },
                        onClear = null,
                    )
                }
                FilterDateRow(
                    from = draft.fromDate?.format(format),
                    to = draft.toDate?.format(format),
                    onPickFrom = { picking = SelfieDateField.FROM },
                    onPickTo = { picking = SelfieDateField.TO },
                    onClearFrom = { viewModel.chooseFromDate(null) },
                    onClearTo = { viewModel.chooseToDate(null) },
                )
                FilterButtons(canClear = sheet.canClear, onClear = viewModel::clearFilter, onApply = viewModel::applyFilter)
            }
            SelfieFilterPage.SITE -> OptionPage(
                title = stringResource(R.string.select_site),
                options = listOf(null) + sheet.sites.orEmpty(),
                label = { it?.label ?: all },
                isSelected = { it?.id == draft.site?.id },
                emptyText = stringResource(R.string.no_data_found),
                searchable = true,
                onPick = {
                    viewModel.chooseSite(it)
                    page = SelfieFilterPage.FORM
                },
                onBack = { page = SelfieFilterPage.FORM },
            )
        }
    }
    when (picking) {
        SelfieDateField.FROM -> DayPickerDialog(
            selected = draft.fromDate,
            earliest = sheet.earliestDay,
            latest = draft.toDate ?: sheet.today,
            onPick = {
                viewModel.chooseFromDate(it)
                picking = null
            },
            onDismiss = { picking = null },
        )
        SelfieDateField.TO -> DayPickerDialog(
            selected = draft.toDate,
            earliest = draft.fromDate ?: sheet.earliestDay,
            latest = sheet.today,
            onPick = {
                viewModel.chooseToDate(it)
                picking = null
            },
            onDismiss = { picking = null },
        )
        null -> Unit
    }
}

private enum class SendPage { FORM, TARGET, PICK }

@Composable
private fun SelfieSendTarget.label(): String = stringResource(
    when (this) {
        SelfieSendTarget.GUARD -> R.string.selfie_reminder_target_guard
        SelfieSendTarget.GUARD_GROUP -> R.string.selfie_reminder_target_guard_group
        SelfieSendTarget.SITE -> R.string.selfie_reminder_target_site
        SelfieSendTarget.SITES -> R.string.selfie_reminder_target_sites
    },
)

/** "Send Reminder": to one or several checked-in employees, or to the employees of one or several sites. */
@Composable
private fun SelfieSendSheetView(sheet: SelfieSendSheet, form: SelfieSendForm) {
    var page by rememberSaveable { mutableStateOf(SendPage.FORM) }
    val options: List<Pair<String, String>> = if (sheet.picksEmployees) {
        sheet.guards.mapNotNull { guard -> guard.id?.let { it to guard.name.orEmpty() } }
    } else {
        sheet.sites.mapNotNull { site -> site.id?.let { it to (site.name ?: it) } }
    }
    val emptyText = stringResource(if (sheet.picksEmployees) R.string.selfie_reminder_no_checked_in_guards else R.string.no_record_found)
    MahamBottomSheet(onDismiss = form::dismiss, scrollsContent = false) {
        when (page) {
            SendPage.FORM -> Column(
                modifier = Modifier.verticalScroll(rememberScrollState()).padding(horizontal = Spacing.normal),
                verticalArrangement = Arrangement.spacedBy(Spacing.medium),
            ) {
                Text(stringResource(R.string.selfie_reminder_send), style = MaterialTheme.typography.titleLarge)
                PickerField(
                    label = stringResource(R.string.selfie_reminder_target_type),
                    value = sheet.target.label(),
                    onClick = { page = SendPage.TARGET },
                    onClear = null,
                )
                when {
                    sheet.loading -> Box(modifier = Modifier.fillMaxWidth().padding(Spacing.normal), contentAlignment = Alignment.Center) {
                        CircularProgressIndicator(modifier = Modifier.size(28.dp), strokeWidth = 2.dp)
                    }
                    sheet.target == SelfieSendTarget.GUARD || sheet.target == SelfieSendTarget.SITE -> PickerField(
                        label = stringResource(if (sheet.picksEmployees) R.string.selfie_reminder_select_guard else R.string.selfie_reminder_select_site),
                        value = options.firstOrNull { it.first == sheet.targetId }?.second
                            ?: emptyText.takeIf { sheet.picksEmployees && options.isEmpty() },
                        onClick = { page = SendPage.PICK },
                        onClear = null,
                    )
                    else -> MultiPick(
                        label = stringResource(if (sheet.picksEmployees) R.string.selfie_reminder_select_guards else R.string.selfie_reminder_select_sites),
                        options = options,
                        selected = if (sheet.picksEmployees) sheet.guardIds else sheet.siteIds,
                        emptyText = emptyText,
                        onToggle = form::toggle,
                    )
                }
                Row(horizontalArrangement = Arrangement.spacedBy(Spacing.small)) {
                    SecondaryButton(text = stringResource(R.string.cancel), onClick = form::dismiss, enabled = !sheet.isSending, modifier = Modifier.weight(1f))
                    PrimaryButton(text = stringResource(R.string.selfie_reminder_send), onClick = form::send, loading = sheet.isSending, modifier = Modifier.weight(1f))
                }
            }
            SendPage.TARGET -> {
                val labels = SelfieSendTarget.entries.associateWith { it.label() }
                OptionPage(
                    title = stringResource(R.string.selfie_reminder_target_type),
                    options = SelfieSendTarget.entries,
                    label = labels::getValue,
                    isSelected = { it == sheet.target },
                    emptyText = stringResource(R.string.no_data_found),
                    searchable = false,
                    onPick = {
                        form.chooseTarget(it)
                        page = SendPage.FORM
                    },
                    onBack = { page = SendPage.FORM },
                )
            }
            SendPage.PICK -> OptionPage(
                title = stringResource(if (sheet.picksEmployees) R.string.selfie_reminder_select_guard else R.string.selfie_reminder_select_site),
                options = options,
                label = { it.second },
                isSelected = { it.first == sheet.targetId },
                emptyText = emptyText,
                searchable = true,
                onPick = {
                    form.pick(it.first)
                    page = SendPage.FORM
                },
                onBack = { page = SendPage.FORM },
            )
        }
    }
}

/** The ticked employees or sites of a reminder to several. */
@Composable
private fun MultiPick(label: String, options: List<Pair<String, String>>, selected: Set<String>, emptyText: String, onToggle: (String) -> Unit) {
    Column(verticalArrangement = Arrangement.spacedBy(Spacing.xSmall)) {
        Text(label, style = MaterialTheme.typography.labelLarge)
        if (options.isEmpty()) {
            Text(emptyText, style = MaterialTheme.typography.bodyMedium, modifier = Modifier.padding(vertical = Spacing.small))
        } else {
            LazyColumn(modifier = Modifier.fillMaxWidth().heightIn(max = 260.dp)) {
                items(options, key = { it.first }) { (id, name) ->
                    Row(
                        modifier = Modifier
                            .fillMaxWidth()
                            .heightIn(min = Sizes.touchTarget)
                            .toggleable(value = id in selected, role = Role.Checkbox, onValueChange = { onToggle(id) }),
                        horizontalArrangement = Arrangement.spacedBy(Spacing.small),
                        verticalAlignment = Alignment.CenterVertically,
                    ) {
                        Checkbox(checked = id in selected, onCheckedChange = null)
                        Text(name, style = MaterialTheme.typography.bodyMedium)
                    }
                }
            }
        }
    }
}
