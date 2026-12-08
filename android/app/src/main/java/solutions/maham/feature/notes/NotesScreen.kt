package solutions.maham.feature.notes

import androidx.annotation.DrawableRes
import androidx.annotation.StringRes
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.ExperimentalLayoutApi
import androidx.compose.foundation.layout.FlowRow
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.consumeWindowInsets
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.widthIn
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.foundation.text.input.TextFieldLineLimits
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.PrimaryScrollableTabRow
import androidx.compose.material3.Tab
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.semantics.heading
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.KeyboardCapitalization
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import java.time.ZoneId
import java.time.format.DateTimeFormatter
import solutions.maham.R
import solutions.maham.core.model.AccountType
import solutions.maham.core.model.Note
import solutions.maham.core.note.NOTE_FILE_RULES
import solutions.maham.core.note.NoteRules
import solutions.maham.core.time.dayAt
import solutions.maham.designsystem.component.AccessDeniedState
import solutions.maham.designsystem.component.AddButtonBar
import solutions.maham.designsystem.component.AttachmentItem
import solutions.maham.designsystem.component.AttachmentTiles
import solutions.maham.designsystem.component.AttachmentViewer
import solutions.maham.designsystem.component.ButtonRow
import solutions.maham.designsystem.component.ButtonRowArrangement
import solutions.maham.designsystem.component.CardIcon
import solutions.maham.designsystem.component.ConfirmationDialog
import solutions.maham.designsystem.component.EmptyState
import solutions.maham.designsystem.component.MahamBottomSheet
import solutions.maham.designsystem.component.MahamCard
import solutions.maham.designsystem.component.MahamScreen
import solutions.maham.designsystem.component.MahamTextField
import solutions.maham.designsystem.component.PaginatedList
import solutions.maham.designsystem.component.PrimaryButton
import solutions.maham.designsystem.component.SearchField
import solutions.maham.designsystem.component.SecondaryButton
import solutions.maham.designsystem.component.TabLabel
import solutions.maham.designsystem.component.clearAction
import solutions.maham.designsystem.message.AppMessenger
import solutions.maham.designsystem.text.currentLocale
import solutions.maham.designsystem.theme.Sizes
import solutions.maham.designsystem.theme.Spacing
import solutions.maham.feature.complaints.RecordFilesField
import solutions.maham.feature.complaints.rememberRecordFilePicker

/** "Notes". */
@Composable
fun NotesScreen(viewModel: NotesViewModel, messenger: AppMessenger, onBack: () -> Unit) {
    val state by viewModel.state.collectAsStateWithLifecycle()
    var shownFile by remember { mutableStateOf<AttachmentItem?>(null) }
    MahamScreen(
        title = stringResource(R.string.notes),
        onBack = onBack,
        bottomBar = {
            if (state.rules.canView && state.canAdd) {
                AddButtonBar(text = stringResource(R.string.add_company_note_label), onClick = viewModel::add)
            }
        },
    ) { padding ->
        if (!state.rules.canView) {
            AccessDeniedState(onGoBack = onBack, modifier = Modifier.padding(padding))
            return@MahamScreen
        }
        Column(modifier = Modifier.fillMaxSize().padding(padding).consumeWindowInsets(padding)) {
            if (state.tabs.size > 1) {
                PrimaryScrollableTabRow(
                    selectedTabIndex = state.tabs.indexOf(state.tab).coerceAtLeast(0),
                    containerColor = MaterialTheme.colorScheme.background,
                    edgePadding = Spacing.normal,
                ) {
                    state.tabs.forEachIndexed { index, tab ->
                        Tab(selected = tab == state.tab, onClick = { viewModel.selectTab(index) }, text = { TabLabel(stringResource(tab.tabLabel)) })
                    }
                }
            }
            SearchField(state = viewModel.search, modifier = Modifier.padding(horizontal = Spacing.normal).padding(top = Spacing.small))
            PaginatedList(
                list = state.list,
                onRefresh = viewModel::refresh,
                onLoadMore = viewModel::loadMore,
                onRetry = viewModel::retry,
                modifier = Modifier.fillMaxSize(),
                key = { note -> note.id ?: note.hashCode() },
                // Room under the last card for the add button.
                contentPadding = PaddingValues(start = Spacing.normal, top = Spacing.normal, end = Spacing.normal, bottom = 88.dp),
                itemSpacing = Spacing.normal,
                onClearFilters = viewModel.search.clearAction(),
                empty = {
                    EmptyState(
                        title = stringResource(R.string.no_notes_found),
                        message = stringResource(R.string.no_complaint_list_found_desc).takeUnless { state.rules.invitesToAdd(state.tab) },
                        icon = painterResource(R.drawable.ic_note),
                    )
                },
            ) { note ->
                Box(modifier = Modifier.fillMaxWidth(), contentAlignment = Alignment.TopCenter) {
                    NoteCard(
                        note = note,
                        tab = state.tab,
                        rules = state.rules,
                        zone = state.zone,
                        fileUrl = viewModel::fileUrl,
                        onOpenFile = { shownFile = it },
                        onEdit = { viewModel.edit(note) },
                        onDelete = { viewModel.askToDelete(note) },
                        modifier = Modifier.widthIn(max = Sizes.contentMaxWidth),
                    )
                }
            }
        }
    }

    state.sheet?.let { sheet -> NoteSheetView(sheet, viewModel, messenger, onOpenFile = { shownFile = it }) }
    state.deleting?.let { note ->
        ConfirmationDialog(
            title = stringResource(R.string.delete_note_title),
            message = "${stringResource(R.string.delete_note_confirm_label)}\n\"${note.title.orEmpty()}\"",
            confirmLabel = stringResource(R.string.delete),
            onConfirm = viewModel::confirmDelete,
            onDismiss = viewModel::dismissDelete,
            destructive = true,
            confirmLoading = state.isDeleting,
        )
    }
    shownFile?.let { file -> AttachmentViewer(item = file, onDismiss = { shownFile = null }, onUnavailable = viewModel::fileUnavailable) }
}

@get:StringRes
private val AccountType.tabLabel: Int
    get() = when (this) {
        AccountType.SUB_ADMIN -> R.string.sub_admin
        AccountType.COMPANY -> R.string.company_label
        AccountType.SITE_MANAGEMENT -> R.string.sites_management
        AccountType.SITE_SUPERVISOR -> R.string.site_supervisor
        else -> R.string.employee
    }

/** The icon of who wrote a note, as the Flutter card tells them apart. */
@DrawableRes
private fun creatorIcon(type: Int?): Int = when (type) {
    AccountType.COMPANY.value -> R.drawable.ic_site
    AccountType.COMPANY_ROLE.value -> R.drawable.ic_multi_person
    AccountType.ADMIN.value, AccountType.SUB_ADMIN.value -> R.drawable.ic_security
    else -> R.drawable.ic_profile
}

/**
 * A note in the list: its title, its day, who wrote it, its site or employee where that adds
 * something, its description and its files; the writer's own note can be changed and deleted.
 */
@OptIn(ExperimentalLayoutApi::class)
@Composable
private fun NoteCard(
    note: Note,
    tab: AccountType,
    rules: NoteRules,
    zone: ZoneId,
    fileUrl: (String?) -> String?,
    onOpenFile: (AttachmentItem) -> Unit,
    onEdit: () -> Unit,
    onDelete: () -> Unit,
    modifier: Modifier = Modifier,
) {
    val canChange = rules.canChange(note)
    val files = note.documents.mapNotNull { file -> fileUrl(file.fileUrl)?.let { AttachmentItem.of(it, file.name) } }
    MahamCard(modifier = modifier.fillMaxWidth()) {
        Column(verticalArrangement = Arrangement.spacedBy(Spacing.small)) {
            Row(horizontalArrangement = Arrangement.spacedBy(Spacing.medium)) {
                CardIcon(R.drawable.ic_note)
                Column(modifier = Modifier.weight(1f), verticalArrangement = Arrangement.spacedBy(Spacing.xSmall)) {
                    Text(
                        text = note.title?.takeIf { it.isNotEmpty() } ?: "—",
                        modifier = Modifier.semantics { heading() },
                        style = MaterialTheme.typography.titleSmall.copy(fontWeight = FontWeight.Bold),
                        maxLines = 2,
                        overflow = TextOverflow.Ellipsis,
                    )
                    FlowRow(horizontalArrangement = Arrangement.spacedBy(6.dp), verticalArrangement = Arrangement.spacedBy(Spacing.xSmall)) {
                        // The day the note is about, on the company's calendar.
                        note.shownDate?.dayAt(zone)?.let { day ->
                            Badge(R.drawable.ic_calendar, day.format(DateTimeFormatter.ofPattern("dd MMM yyyy", currentLocale)))
                        }
                        note.creatorName?.takeIf { it.isNotEmpty() }?.let { Badge(creatorIcon(note.creatorType), it) }
                        if (rules.showsSite(note, tab)) Badge(R.drawable.ic_site, note.siteName.orEmpty())
                        if (rules.showsEmployee(note, tab)) Badge(R.drawable.ic_profile, note.employeeName.orEmpty())
                    }
                }
            }
            note.description?.takeIf { it.isNotEmpty() }?.let { description ->
                HorizontalDivider(color = MaterialTheme.colorScheme.outlineVariant)
                Text(description, style = MaterialTheme.typography.bodyMedium, maxLines = 3, overflow = TextOverflow.Ellipsis)
            }
            if (files.isNotEmpty()) {
                HorizontalDivider(color = MaterialTheme.colorScheme.outlineVariant)
                Text(
                    text = stringResource(R.string.attachment_count, files.size.toString()),
                    style = MaterialTheme.typography.labelMedium,
                    color = MaterialTheme.colorScheme.onSurfaceVariant,
                )
                AttachmentTiles(items = files, onOpen = onOpenFile)
            }
            if (canChange) {
                HorizontalDivider(color = MaterialTheme.colorScheme.outlineVariant)
                // Each action with its word; delete apart from edit, in the error colour.
                ButtonRow(arrangement = ButtonRowArrangement.APART) {
                    SecondaryButton(
                        text = stringResource(R.string.delete),
                        onClick = onDelete,
                        destructive = true,
                        leadingIcon = painterResource(R.drawable.ic_delete),
                    )
                    SecondaryButton(text = stringResource(R.string.edit), onClick = onEdit, leadingIcon = painterResource(R.drawable.ic_edit))
                }
            }
        }
    }
}

@Composable
private fun Badge(@DrawableRes iconRes: Int, label: String) {
    val colors = MaterialTheme.colorScheme
    Row(
        modifier = Modifier
            .background(colors.secondaryContainer, MaterialTheme.shapes.small)
            .padding(horizontal = Spacing.small, vertical = 2.dp),
        horizontalArrangement = Arrangement.spacedBy(Spacing.xSmall),
        verticalAlignment = Alignment.CenterVertically,
    ) {
        Icon(painterResource(iconRes), contentDescription = null, modifier = Modifier.size(12.dp), tint = colors.onSecondaryContainer)
        Text(label, style = MaterialTheme.typography.labelSmall, color = colors.onSecondaryContainer, maxLines = 1, overflow = TextOverflow.Ellipsis)
    }
}

/** "Add Note" and "Edit Note": a title and a description, both required, and up to five files. */
@Composable
private fun NoteSheetView(sheet: NoteSheet, viewModel: NotesViewModel, messenger: AppMessenger, onOpenFile: (AttachmentItem) -> Unit) {
    val picker = rememberRecordFilePicker(messenger, viewModel::onFilesPicked)
    val titleMissing = viewModel.title.text.isBlank()
    val descriptionMissing = viewModel.description.text.isBlank()
    MahamBottomSheet(
        onDismiss = viewModel::dismissSheet,
        title = stringResource(if (sheet.isEditing) R.string.edit_company_note_label else R.string.add_company_note_label),
    ) {
        Column(modifier = Modifier.padding(horizontal = Spacing.normal), verticalArrangement = Arrangement.spacedBy(Spacing.medium)) {
            MahamTextField(
                state = viewModel.title,
                label = "${stringResource(R.string.title)} *",
                placeholder = "${stringResource(R.string.please_enter_title).lowercase(currentLocale)}...",
                error = stringResource(R.string.please_enter_title).takeIf { sheet.showsErrors && titleMissing },
                enabled = !sheet.isSaving,
                keyboardOptions = KeyboardOptions(capitalization = KeyboardCapitalization.Sentences),
            )
            MahamTextField(
                state = viewModel.description,
                label = "${stringResource(R.string.description)} *",
                placeholder = "${stringResource(R.string.please_enter_description).lowercase(currentLocale)}...",
                error = stringResource(R.string.please_enter_description).takeIf { sheet.showsErrors && descriptionMissing },
                enabled = !sheet.isSaving,
                lineLimits = TextFieldLineLimits.MultiLine(minHeightInLines = 4, maxHeightInLines = 8),
                keyboardOptions = KeyboardOptions(capitalization = KeyboardCapitalization.Sentences),
            )
            RecordFilesField(
                label = stringResource(R.string.documents_attachments),
                stored = sheet.storedFiles,
                picked = sheet.newFiles,
                fileUrl = viewModel::fileUrl,
                canAdd = NOTE_FILE_RULES.hasRoom(sheet.fileCount) && !sheet.isSaving,
                // The Flutter sheet picks files only, not a new photo.
                onAdd = { if (viewModel.canPickFiles()) picker.pickFiles(NOTE_FILE_RULES.mimeTypes) },
                onOpen = onOpenFile,
                onRemoveStored = viewModel::removeStoredFile,
                onRemovePicked = viewModel::removeNewFile,
            )
            PrimaryButton(
                text = stringResource(if (sheet.isEditing) R.string.update_note_label else R.string.add_company_note_label),
                onClick = viewModel::save,
                modifier = Modifier.fillMaxWidth(),
                loading = sheet.isSaving,
            )
        }
    }
}
