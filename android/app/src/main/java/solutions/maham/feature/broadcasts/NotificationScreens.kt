package solutions.maham.feature.broadcasts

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
import androidx.compose.foundation.layout.widthIn
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.foundation.text.input.TextFieldLineLimits
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.HorizontalDivider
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
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.LocalLayoutDirection
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.KeyboardCapitalization
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.LayoutDirection
import androidx.compose.ui.unit.dp
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import java.time.ZoneId
import java.util.Locale
import solutions.maham.R
import solutions.maham.core.broadcast.BroadcastRules
import solutions.maham.core.broadcast.BroadcastTarget
import solutions.maham.core.broadcast.SentNotification
import solutions.maham.core.settings.AppLanguage
import solutions.maham.designsystem.component.AccessDeniedState
import solutions.maham.designsystem.component.AddButtonBar
import solutions.maham.designsystem.component.ButtonRow
import solutions.maham.designsystem.component.ConfirmationDialog
import solutions.maham.designsystem.component.EmptyState
import solutions.maham.designsystem.component.MahamBottomSheet
import solutions.maham.designsystem.component.MahamCard
import solutions.maham.designsystem.component.MahamScreen
import solutions.maham.designsystem.component.MahamTextField
import solutions.maham.designsystem.component.PaginatedList
import solutions.maham.designsystem.component.SearchField
import solutions.maham.designsystem.component.SecondaryButton
import solutions.maham.designsystem.component.clearAction
import solutions.maham.designsystem.text.currentLocale
import solutions.maham.designsystem.theme.Sizes
import solutions.maham.designsystem.theme.Spacing
import solutions.maham.feature.complaints.FormSubmitBar

/** "Send Notification" under Settings: the notifications sent so far. */
@Composable
internal fun NotificationListScreen(viewModel: NotificationListViewModel, onBack: () -> Unit, onOpenForm: () -> Unit) {
    val state by viewModel.state.collectAsStateWithLifecycle()
    val openForm by rememberUpdatedState(onOpenForm)
    LaunchedEffect(viewModel) {
        viewModel.events.collect { event ->
            when (event) {
                NotificationListEvent.OpenForm -> openForm()
            }
        }
    }
    MahamScreen(
        title = stringResource(R.string.send_notification),
        onBack = onBack,
        bottomBar = {
            if (state.canView && state.canSend) AddButtonBar(text = stringResource(R.string.send_notification), onClick = viewModel::add)
        },
    ) { padding ->
        val area = Modifier.fillMaxSize().padding(padding).consumeWindowInsets(padding)
        if (!state.canView) {
            AccessDeniedState(onGoBack = onBack, modifier = area)
            return@MahamScreen
        }
        val locale = currentLocale
        Column(modifier = area) {
            SearchField(state = viewModel.search, modifier = Modifier.padding(horizontal = Spacing.normal).padding(top = Spacing.small))
            PaginatedList(
                list = state.list,
                onRefresh = viewModel::refresh,
                onLoadMore = viewModel::loadMore,
                onRetry = viewModel::retry,
                modifier = Modifier.fillMaxSize(),
                key = { notification -> notification.id ?: notification.hashCode() },
                contentPadding = PaddingValues(Spacing.normal),
                itemSpacing = Spacing.normal,
                onClearFilters = viewModel.search.clearAction(),
                empty = {
                    EmptyState(
                        title = stringResource(R.string.no_send_notifications_found),
                        message = stringResource(R.string.no_send_notifications_found_desc),
                        icon = painterResource(R.drawable.ic_bell),
                    )
                },
            ) { notification ->
                Box(modifier = Modifier.fillMaxWidth(), contentAlignment = Alignment.TopCenter) {
                    NotificationCard(
                        notification = notification,
                        number = state.list.items.indexOfFirst { it.id == notification.id } + 1,
                        language = AppLanguage.fromCode(locale.language) ?: AppLanguage.ENGLISH,
                        sentAt = sentAtText(notification.createdAt, state.zone, locale),
                        canResend = state.canSend,
                        busy = state.busyId == notification.id,
                        onView = { viewModel.showDetails(notification) },
                        onResend = { viewModel.askResend(notification) },
                        modifier = Modifier.widthIn(max = Sizes.contentMaxWidth),
                    )
                }
            }
        }
    }
    state.shown?.let { NotificationDetailsSheet(it, state.zone, currentLocale, onDismiss = viewModel::dismissDetails) }
    state.resendQuestion?.let {
        ConfirmationDialog(
            title = stringResource(R.string.resend_notification_confirmation_title),
            message = stringResource(R.string.resend_notification_confirmation_desc),
            confirmLabel = stringResource(R.string.okay),
            onConfirm = viewModel::confirmResend,
            onDismiss = viewModel::dismissResend,
            confirmLoading = state.busyId != null,
        )
    }
}

/** A small rounded label, such as the number of a card or its audience. */
@Composable
internal fun CardTag(text: String, emphasised: Boolean) {
    val colors = MaterialTheme.colorScheme
    val shape = MaterialTheme.shapes.extraSmall
    Text(
        text = text,
        modifier = Modifier
            .background(if (emphasised) colors.primaryContainer else colors.surfaceVariant, shape)
            .then(if (emphasised) Modifier.border(1.dp, colors.primary, shape) else Modifier)
            .padding(horizontal = Spacing.small, vertical = Spacing.xSmall),
        style = MaterialTheme.typography.bodyMedium,
        color = if (emphasised) colors.onPrimaryContainer else colors.onSurfaceVariant,
        fontWeight = if (emphasised) FontWeight.Medium else FontWeight.Normal,
    )
}

@Composable
private fun NotificationCard(
    notification: SentNotification,
    number: Int,
    language: AppLanguage,
    sentAt: String,
    canResend: Boolean,
    busy: Boolean,
    onView: () -> Unit,
    onResend: () -> Unit,
    modifier: Modifier = Modifier,
) {
    val target = notification.target ?: BroadcastTarget.COMPANY
    MahamCard(modifier = modifier.fillMaxWidth(), onClick = onView) {
        Column(verticalArrangement = Arrangement.spacedBy(Spacing.small)) {
            Row(horizontalArrangement = Arrangement.spacedBy(Spacing.small), verticalAlignment = Alignment.Top) {
                CardTag(text = "#$number", emphasised = false)
                Text(
                    text = notification.title(language.code).ifEmpty { "-" },
                    modifier = Modifier.weight(1f),
                    style = MaterialTheme.typography.titleMedium,
                    fontWeight = FontWeight.SemiBold,
                )
                CardTag(text = stringResource(target.labelRes), emphasised = true)
            }
            Text(
                text = notification.description(language.code).ifEmpty { "-" },
                style = MaterialTheme.typography.bodyLarge,
                maxLines = 2,
                overflow = TextOverflow.Ellipsis,
            )
            Text(
                text = "${stringResource(R.string.sent_at)}: $sentAt",
                style = MaterialTheme.typography.bodyMedium,
                color = MaterialTheme.colorScheme.onSurfaceVariant,
            )
            HorizontalDivider(color = MaterialTheme.colorScheme.outlineVariant)
            ButtonRow {
                SecondaryButton(text = stringResource(R.string.view_details), onClick = onView, leadingIcon = painterResource(R.drawable.ic_eye))
                if (canResend) {
                    SecondaryButton(
                        text = stringResource(R.string.resend_notification),
                        onClick = onResend,
                        enabled = !busy,
                        loading = busy,
                        leadingIcon = painterResource(R.drawable.ic_send),
                    )
                }
            }
        }
    }
}

/** "View Notification": who it went to, when, and its title and text in each language. */
@Composable
private fun NotificationDetailsSheet(notification: SentNotification, zone: ZoneId, locale: Locale, onDismiss: () -> Unit) {
    val target = notification.target ?: BroadcastTarget.COMPANY
    var language by remember(notification.id) { mutableStateOf(BroadcastRules.NOTIFICATION_DETAIL_LANGUAGES.first()) }
    MahamBottomSheet(onDismiss = onDismiss, title = stringResource(R.string.view_notification)) {
        Column(modifier = Modifier.padding(horizontal = Spacing.normal), verticalArrangement = Arrangement.spacedBy(Spacing.medium)) {
            LabeledValue(stringResource(R.string.send_to), stringResource(target.labelRes))
            groupNames(notification.selectedTargets)?.let { LabeledValue(stringResource(groupTitleRes(target)), it) }
            val count = stringResource(R.string.recipients_count, (notification.recipientCount ?: 0).toString())
            val names = recipientNames(notification.recipients)
            LabeledValue(stringResource(R.string.recipients), if (names.isEmpty()) count else "$count: $names")
            LabeledValue(stringResource(R.string.sent_at), sentAtText(notification.createdAt, zone, locale))
            HorizontalDivider(color = MaterialTheme.colorScheme.outlineVariant)
            Text(stringResource(R.string.content_by_language), style = MaterialTheme.typography.titleMedium, fontWeight = FontWeight.SemiBold)
            LanguageTabs(BroadcastRules.NOTIFICATION_DETAIL_LANGUAGES, language, onSelect = { language = it }, marksRequired = false)
            LabeledValue(stringResource(R.string.title), notification.title(language.code).ifEmpty { "-" }, rightToLeft = language.isRightToLeft)
            LabeledValue(stringResource(R.string.description), notification.description(language.code).ifEmpty { "-" }, rightToLeft = language.isRightToLeft)
        }
    }
}

/** Sending a notification. */
@Composable
internal fun NotificationFormScreen(viewModel: NotificationFormViewModel, onBack: () -> Unit, onSent: () -> Unit) {
    val state by viewModel.state.collectAsStateWithLifecycle()
    val sent by rememberUpdatedState(onSent)
    LaunchedEffect(viewModel) {
        viewModel.events.collect { event ->
            when (event) {
                NotificationFormEvent.Sent -> sent()
            }
        }
    }
    MahamScreen(
        title = stringResource(R.string.send_notification),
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
                                state = viewModel.titles.getValue(language),
                                label = stringResource(R.string.title),
                                placeholder = stringResource(R.string.enter_title_param, language.nativeName),
                                error = state.titleErrors[language]?.let { languageTextMessage(it, R.string.title_min_length_error) },
                                maxLength = BroadcastRules.NOTIFICATION_TITLE.maxLength,
                                keyboardOptions = KeyboardOptions(capitalization = KeyboardCapitalization.Sentences),
                            )
                            MahamTextField(
                                state = viewModel.descriptions.getValue(language),
                                label = stringResource(R.string.description),
                                placeholder = stringResource(R.string.enter_description_param, language.nativeName),
                                error = state.descriptionErrors[language]?.let { languageTextMessage(it, R.string.description_min_length_error) },
                                maxLength = BroadcastRules.NOTIFICATION_DESCRIPTION.maxLength,
                                lineLimits = TextFieldLineLimits.MultiLine(minHeightInLines = 4),
                                keyboardOptions = KeyboardOptions(capitalization = KeyboardCapitalization.Sentences),
                            )
                        }
                    }
                }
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
}
