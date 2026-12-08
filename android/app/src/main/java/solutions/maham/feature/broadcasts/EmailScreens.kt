package solutions.maham.feature.broadcasts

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
import androidx.compose.foundation.selection.selectableGroup
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.CompositionLocalProvider
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.key
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberUpdatedState
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.LocalLayoutDirection
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.semantics.heading
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.KeyboardCapitalization
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.LayoutDirection
import androidx.compose.ui.unit.dp
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import java.time.ZoneId
import java.time.format.DateTimeFormatter
import java.util.Locale
import solutions.maham.R
import solutions.maham.core.broadcast.BroadcastRules
import solutions.maham.core.broadcast.BroadcastTarget
import solutions.maham.core.broadcast.SentEmail
import solutions.maham.core.broadcast.SentEmailFilter
import solutions.maham.core.settings.AppLanguage
import solutions.maham.designsystem.component.AccessDeniedState
import solutions.maham.designsystem.component.AddButtonBar
import solutions.maham.designsystem.component.AttachmentItem
import solutions.maham.designsystem.component.AttachmentTiles
import solutions.maham.designsystem.component.AttachmentViewer
import solutions.maham.designsystem.component.ButtonRow
import solutions.maham.designsystem.component.ChoiceRow
import solutions.maham.designsystem.component.DayPickerDialog
import solutions.maham.designsystem.component.EmptyState
import solutions.maham.designsystem.component.FilterButton
import solutions.maham.designsystem.component.FilterButtons
import solutions.maham.designsystem.component.FilterDateRow
import solutions.maham.designsystem.component.FilterHeading
import solutions.maham.designsystem.component.MahamBottomSheet
import solutions.maham.designsystem.component.MahamCard
import solutions.maham.designsystem.component.MahamScreen
import solutions.maham.designsystem.component.MahamTextField
import solutions.maham.designsystem.component.PaginatedList
import solutions.maham.designsystem.component.RichTextEditor
import solutions.maham.designsystem.component.RichTextView
import solutions.maham.designsystem.component.SearchField
import solutions.maham.designsystem.component.SecondaryButton
import solutions.maham.designsystem.message.AppMessenger
import solutions.maham.designsystem.message.reportFileUnavailable
import solutions.maham.designsystem.text.currentLocale
import solutions.maham.designsystem.theme.Sizes
import solutions.maham.designsystem.theme.Spacing
import solutions.maham.feature.complaints.FormSubmitBar
import solutions.maham.feature.complaints.RecordFileSourceSheet
import solutions.maham.feature.complaints.RecordFilesField
import solutions.maham.feature.complaints.rememberRecordFilePicker

/** "Send Email" under Settings: the emails sent so far. */
@Composable
internal fun EmailListScreen(viewModel: EmailListViewModel, onBack: () -> Unit, onOpenForm: () -> Unit) {
    val state by viewModel.state.collectAsStateWithLifecycle()
    val openForm by rememberUpdatedState(onOpenForm)
    var shownFile by remember { mutableStateOf<AttachmentItem?>(null) }
    LaunchedEffect(viewModel) {
        viewModel.events.collect { event ->
            when (event) {
                EmailListEvent.OpenForm -> openForm()
            }
        }
    }
    MahamScreen(
        title = stringResource(R.string.send_email),
        onBack = onBack,
        bottomBar = {
            if (state.canView && state.canSend) AddButtonBar(text = stringResource(R.string.send_email), onClick = viewModel::add)
        },
    ) { padding ->
        val area = Modifier.fillMaxSize().padding(padding).consumeWindowInsets(padding)
        if (!state.canView) {
            AccessDeniedState(onGoBack = onBack, modifier = area)
            return@MahamScreen
        }
        val locale = currentLocale
        Column(modifier = area) {
            Row(
                modifier = Modifier.fillMaxWidth().padding(horizontal = Spacing.normal).padding(top = Spacing.small),
                horizontalArrangement = Arrangement.spacedBy(Spacing.betweenButtons),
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
                key = { email -> email.id ?: email.hashCode() },
                contentPadding = PaddingValues(Spacing.normal),
                itemSpacing = Spacing.normal,
                onClearFilters = (viewModel::clearFilterAndSearch).takeIf { state.filter.isApplied || viewModel.search.text.isNotEmpty() },
                empty = {
                    EmptyState(
                        title = stringResource(R.string.no_send_emails_found),
                        message = stringResource(R.string.no_send_emails_found_desc),
                        icon = painterResource(R.drawable.ic_email),
                    )
                },
            ) { email ->
                Box(modifier = Modifier.fillMaxWidth(), contentAlignment = Alignment.TopCenter) {
                    EmailCard(
                        email = email,
                        number = state.list.items.indexOfFirst { it.id == email.id } + 1,
                        language = AppLanguage.fromCode(locale.language) ?: AppLanguage.ENGLISH,
                        sentAt = sentAtText(email.createdAt, state.zone, locale),
                        onView = { viewModel.showDetails(email) },
                        modifier = Modifier.widthIn(max = Sizes.contentMaxWidth),
                    )
                }
            }
        }
    }
    state.filterSheet?.let { EmailFilterSheetView(it, viewModel) }
    state.shown?.let { email ->
        EmailDetailsSheet(
            email = email,
            zone = state.zone,
            locale = currentLocale,
            fileUrl = viewModel::fileUrl,
            onOpenFile = { shownFile = it },
            onDismiss = viewModel::dismissDetails,
        )
    }
    shownFile?.let { file -> AttachmentViewer(item = file, onDismiss = { shownFile = null }, onUnavailable = viewModel::fileUnavailable) }
}

@Composable
private fun EmailCard(email: SentEmail, number: Int, language: AppLanguage, sentAt: String, onView: () -> Unit, modifier: Modifier = Modifier) {
    val target = email.target ?: BroadcastTarget.COMPANY
    val muted = MaterialTheme.colorScheme.onSurfaceVariant
    MahamCard(modifier = modifier.fillMaxWidth(), onClick = onView) {
        Column(verticalArrangement = Arrangement.spacedBy(Spacing.small)) {
            Row(horizontalArrangement = Arrangement.spacedBy(Spacing.small), verticalAlignment = Alignment.Top) {
                CardTag(text = "#$number", emphasised = false)
                Text(
                    text = email.subject(language.code).ifEmpty { "-" },
                    modifier = Modifier.weight(1f),
                    style = MaterialTheme.typography.titleMedium,
                    fontWeight = FontWeight.SemiBold,
                )
                CardTag(text = stringResource(target.labelRes), emphasised = true)
            }
            Text(
                text = email.preview(language.code).ifEmpty { "-" },
                style = MaterialTheme.typography.bodyLarge,
                maxLines = 2,
                overflow = TextOverflow.Ellipsis,
            )
            if (email.attachments.isNotEmpty()) {
                Row(horizontalArrangement = Arrangement.spacedBy(Spacing.xSmall), verticalAlignment = Alignment.CenterVertically) {
                    Icon(painterResource(R.drawable.ic_attach), contentDescription = null, modifier = Modifier.size(18.dp), tint = muted)
                    Text(
                        text = stringResource(R.string.attachments, email.attachments.size.toString()),
                        style = MaterialTheme.typography.bodyMedium,
                        color = muted,
                    )
                }
            }
            Text(text = "${stringResource(R.string.sent_at)}: $sentAt", style = MaterialTheme.typography.bodyMedium, color = muted)
            HorizontalDivider(color = MaterialTheme.colorScheme.outlineVariant)
            ButtonRow {
                SecondaryButton(text = stringResource(R.string.view_details), onClick = onView, leadingIcon = painterResource(R.drawable.ic_eye))
            }
        }
    }
}

/** "View Email": who it went to, when, its subject and text in each language, and its files. */
@Composable
private fun EmailDetailsSheet(
    email: SentEmail,
    zone: ZoneId,
    locale: Locale,
    fileUrl: (String?) -> String?,
    onOpenFile: (AttachmentItem) -> Unit,
    onDismiss: () -> Unit,
) {
    val target = email.target ?: BroadcastTarget.COMPANY
    var language by remember(email.id) { mutableStateOf(BroadcastRules.EMAIL_DETAIL_LANGUAGES.first()) }
    MahamBottomSheet(onDismiss = onDismiss, title = stringResource(R.string.view_email)) {
        Column(modifier = Modifier.padding(horizontal = Spacing.normal), verticalArrangement = Arrangement.spacedBy(Spacing.medium)) {
            LabeledValue(stringResource(R.string.visible_to), stringResource(target.labelRes))
            groupNames(email.selectedTargets)?.let { LabeledValue(stringResource(groupTitleRes(target)), it) }
            val count = stringResource(R.string.recipients_count, (email.recipientCount ?: 0).toString())
            val names = recipientNames(email.recipients)
            LabeledValue(stringResource(R.string.recipients), if (names.isEmpty()) count else "$count: $names")
            LabeledValue(stringResource(R.string.sent_at), sentAtText(email.createdAt, zone, locale))
            HorizontalDivider(color = MaterialTheme.colorScheme.outlineVariant)
            Text(
                text = stringResource(R.string.content_by_language),
                modifier = Modifier.semantics { heading() },
                style = MaterialTheme.typography.titleMedium,
                fontWeight = FontWeight.SemiBold,
            )
            LanguageTabs(BroadcastRules.EMAIL_DETAIL_LANGUAGES, language, onSelect = { language = it }, marksRequired = false)
            LabeledValue(stringResource(R.string.subject), email.subject(language.code).ifEmpty { "-" }, rightToLeft = language.isRightToLeft)
            Column(verticalArrangement = Arrangement.spacedBy(Spacing.xSmall)) {
                Text(stringResource(R.string.description), style = MaterialTheme.typography.bodyMedium, color = MaterialTheme.colorScheme.onSurfaceVariant)
                CompositionLocalProvider(LocalLayoutDirection provides if (language.isRightToLeft) LayoutDirection.Rtl else LayoutDirection.Ltr) {
                    val html = email.description(language.code)
                    if (email.preview(language.code).isEmpty()) {
                        Text("-", modifier = Modifier.fillMaxWidth(), style = MaterialTheme.typography.bodyLarge)
                    } else {
                        RichTextView(html = html, modifier = Modifier.fillMaxWidth(), style = MaterialTheme.typography.bodyLarge)
                    }
                }
            }
            val files = email.storedAttachments.mapNotNull { file ->
                fileUrl(file.storedPath)?.let { AttachmentItem.of(it, file.displayName) }
            }
            if (files.isNotEmpty()) {
                Column(verticalArrangement = Arrangement.spacedBy(Spacing.small)) {
                    Text(
                        text = stringResource(R.string.attachments, files.size.toString()),
                        style = MaterialTheme.typography.bodyMedium,
                        color = MaterialTheme.colorScheme.onSurfaceVariant,
                    )
                    AttachmentTiles(items = files, onOpen = onOpenFile)
                }
            }
        }
    }
}

private enum class EmailDateField { FROM, TO }

/** The filter: "Visible To", or all, and a range of days. */
@Composable
private fun EmailFilterSheetView(sheet: EmailFilterSheet, viewModel: EmailListViewModel) {
    var pickingDate by rememberSaveable { mutableStateOf<EmailDateField?>(null) }
    val draft = sheet.draft
    val dayFormat = DateTimeFormatter.ofPattern("dd-MM-yyyy", currentLocale)
    MahamBottomSheet(onDismiss = viewModel::dismissFilter, scrollsContent = false) {
        Column(
            modifier = Modifier.verticalScroll(rememberScrollState()).padding(horizontal = Spacing.normal),
            verticalArrangement = Arrangement.spacedBy(Spacing.medium),
        ) {
            FilterHeading(subtitle = stringResource(R.string.send_email))
            Column {
                Text(
                    text = stringResource(R.string.visible_to),
                    modifier = Modifier.semantics { heading() },
                    style = MaterialTheme.typography.titleMedium,
                    fontWeight = FontWeight.SemiBold,
                )
                Column(modifier = Modifier.selectableGroup()) {
                    SentEmailFilter.TARGETS.forEach { target ->
                        ChoiceRow(
                            label = stringResource(target?.labelRes ?: R.string.all),
                            selected = target == draft.target,
                            onClick = { viewModel.chooseTarget(target) },
                        )
                    }
                }
            }
            FilterDateRow(
                from = draft.fromDate?.format(dayFormat),
                to = draft.toDate?.format(dayFormat),
                onPickFrom = { pickingDate = EmailDateField.FROM },
                onPickTo = { pickingDate = EmailDateField.TO },
                onClearFrom = { viewModel.chooseFromDate(null) },
                onClearTo = { viewModel.chooseToDate(null) },
            )
            FilterButtons(canClear = sheet.canClear, onClear = viewModel::clearFilter, onApply = viewModel::applyFilter)
        }
    }
    when (pickingDate) {
        EmailDateField.FROM -> DayPickerDialog(
            selected = draft.fromDate,
            earliest = sheet.earliestDay,
            latest = draft.toDate ?: sheet.latestDay,
            onPick = {
                viewModel.chooseFromDate(it)
                pickingDate = null
            },
            onDismiss = { pickingDate = null },
            initial = minOf(sheet.latestDay, draft.toDate ?: sheet.latestDay),
        )
        EmailDateField.TO -> DayPickerDialog(
            selected = draft.toDate,
            earliest = draft.fromDate ?: sheet.earliestDay,
            latest = sheet.latestDay,
            onPick = {
                viewModel.chooseToDate(it)
                pickingDate = null
            },
            onDismiss = { pickingDate = null },
            initial = sheet.latestDay,
        )
        null -> Unit
    }
}

/** Sending an email. */
@Composable
internal fun EmailFormScreen(viewModel: EmailFormViewModel, messenger: AppMessenger, onBack: () -> Unit, onSent: () -> Unit) {
    val state by viewModel.state.collectAsStateWithLifecycle()
    val sent by rememberUpdatedState(onSent)
    var shownFile by remember { mutableStateOf<AttachmentItem?>(null) }
    val picker = rememberRecordFilePicker(messenger, viewModel::onFilesPicked)
    LaunchedEffect(viewModel) {
        viewModel.events.collect { event ->
            when (event) {
                EmailFormEvent.Sent -> sent()
            }
        }
    }
    MahamScreen(
        title = stringResource(R.string.send_email),
        onBack = onBack,
        bottomBar = {
            if (state.canUse) {
                FormSubmitBar(
                    text = stringResource(R.string.send),
                    enabled = state.canSend,
                    loading = state.isSending,
                    onClick = viewModel::send,
                    leadingIcon = painterResource(R.drawable.ic_send),
                    onIncomplete = viewModel::showAllErrors,
                )
            }
        },
    ) { padding ->
        val area = Modifier.fillMaxSize().padding(padding).consumeWindowInsets(padding)
        if (!state.canUse) {
            AccessDeniedState(onGoBack = onBack, modifier = area)
            return@MahamScreen
        }
        Box(modifier = area.verticalScroll(rememberScrollState()), contentAlignment = Alignment.TopCenter) {
            Column(
                modifier = Modifier.widthIn(max = Sizes.contentMaxWidth).fillMaxWidth().padding(Spacing.normal),
                verticalArrangement = Arrangement.spacedBy(Spacing.medium),
            ) {
                AudienceFields(
                    state.audience,
                    onOpenTargets = viewModel::openTargets,
                    onOpenPicker = viewModel::openPicker,
                    missing = state.recipientsMissing,
                )
                ContentByLanguageHeading()
                LanguageTabs(AppLanguage.entries, state.language, viewModel::selectLanguage, marksRequired = true, hasError = state::hasError)
                key(state.language) {
                    val language = state.language
                    CompositionLocalProvider(LocalLayoutDirection provides if (language.isRightToLeft) LayoutDirection.Rtl else LayoutDirection.Ltr) {
                        Column(verticalArrangement = Arrangement.spacedBy(Spacing.medium)) {
                            MahamTextField(
                                state = viewModel.subjects.getValue(language),
                                label = stringResource(R.string.subject),
                                placeholder = stringResource(R.string.enter_title_param, language.nativeName),
                                error = state.subjectErrors[language]?.let { languageTextMessage(it, R.string.subject_min_length_error) },
                                maxLength = BroadcastRules.EMAIL_SUBJECT.maxLength,
                                keyboardOptions = KeyboardOptions(capitalization = KeyboardCapitalization.Sentences),
                            )
                            Text(text = stringResource(R.string.description), style = MaterialTheme.typography.titleSmall)
                            RichTextEditor(
                                state = viewModel.descriptions.getValue(language),
                                placeholder = stringResource(R.string.enter_description_param, language.nativeName),
                                rightToLeft = language.isRightToLeft,
                                error = state.descriptionErrors[language]?.let { languageTextMessage(it, R.string.description_min_length_error) },
                            )
                        }
                    }
                }
                RecordFilesField(
                    label = stringResource(R.string.attachments, state.files.size.toString()),
                    stored = emptyList(),
                    picked = state.files,
                    fileUrl = { null },
                    canAdd = state.canAddFiles,
                    onAdd = viewModel::addFiles,
                    onOpen = { shownFile = it },
                    onRemoveStored = {},
                    onRemovePicked = viewModel::removeFile,
                )
            }
        }
    }
    AudienceSheets(
        audience = state.audience,
        onChooseTarget = viewModel::chooseTarget,
        onToggle = viewModel::togglePick,
        onToggleAll = viewModel::togglePickAll,
        onApply = viewModel::applyPick,
        onDismiss = viewModel::dismissPicker,
    )
    if (state.choosingFileSource) RecordFileSourceSheet(picker, BroadcastRules.EMAIL_FILE_RULES, onDismiss = viewModel::closeFileSource)
    shownFile?.let { file -> AttachmentViewer(item = file, onDismiss = { shownFile = null }, onUnavailable = { messenger.reportFileUnavailable() }) }
}
