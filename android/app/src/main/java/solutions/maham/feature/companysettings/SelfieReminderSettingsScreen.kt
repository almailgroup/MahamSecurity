package solutions.maham.feature.companysettings

import androidx.annotation.StringRes
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.foundation.text.input.TextFieldState
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.rememberUpdatedState
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.KeyboardType
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import solutions.maham.R
import solutions.maham.core.companysettings.NumberError
import solutions.maham.core.companysettings.SelfieReminderField
import solutions.maham.designsystem.component.ButtonSize
import solutions.maham.designsystem.component.ConfirmationDialog
import solutions.maham.designsystem.component.DigitsOnly
import solutions.maham.designsystem.component.EmptyState
import solutions.maham.designsystem.component.MahamBottomSheet
import solutions.maham.designsystem.component.MahamCard
import solutions.maham.designsystem.component.MahamTextField
import solutions.maham.designsystem.component.OptionPage
import solutions.maham.designsystem.component.PickerField
import solutions.maham.designsystem.component.SecondaryButton
import solutions.maham.designsystem.component.SwitchRow
import solutions.maham.designsystem.theme.Spacing
import solutions.maham.feature.complaints.FormSubmitBar

@get:StringRes
private val SelfieReminderField.title: Int
    get() = when (this) {
        SelfieReminderField.REMINDER_COUNT -> R.string.reminder_count
        SelfieReminderField.ACTION_TIMEOUT -> R.string.selfie_action_timeout_minutes
        SelfieReminderField.WARNING_UPLOAD -> R.string.selfie_warning_upload_minutes
        SelfieReminderField.RESEND_COOLDOWN -> R.string.selfie_resend_cooldown_minutes
    }

@get:StringRes
private val SelfieReminderField.note: Int
    get() = when (this) {
        SelfieReminderField.REMINDER_COUNT -> R.string.reminder_count_desc
        SelfieReminderField.ACTION_TIMEOUT -> R.string.selfie_action_timeout_desc
        SelfieReminderField.WARNING_UPLOAD -> R.string.selfie_warning_upload_desc
        SelfieReminderField.RESEND_COOLDOWN -> R.string.selfie_resend_cooldown_desc
    }

/** "Selfie Reminder Settings": the company's settings, then the sites that differ from them. */
@Composable
internal fun SelfieReminderSettingsScreen(viewModel: SelfieReminderSettingsViewModel, onBack: () -> Unit, onSaved: () -> Unit) {
    val state by viewModel.state.collectAsStateWithLifecycle()
    val saved by rememberUpdatedState(onSaved)
    LaunchedEffect(viewModel) {
        viewModel.events.collect { event ->
            when (event) {
                SelfieReminderSettingsEvent.Saved -> saved()
            }
        }
    }
    SettingsScaffold(
        title = R.string.selfie_reminder_settings,
        canView = state.canView,
        isLoaded = state.isLoaded,
        loadError = state.loadError,
        onRetry = viewModel::load,
        onBack = onBack,
        bottomBar = {
            if (state.canUpdate) {
                FormSubmitBar(
                    text = stringResource(R.string.save),
                    enabled = state.canSave,
                    loading = state.isSaving,
                    onClick = viewModel::save,
                    // A refused number shows its message as soon as it is typed, so a tap only
                    // buzzes and scrolls to the first one.
                    onIncomplete = {},
                )
            }
        },
    ) {
        MahamCard(modifier = Modifier.fillMaxWidth()) {
            Column(verticalArrangement = Arrangement.spacedBy(Spacing.medium)) {
                SettingsHeading(stringResource(R.string.company_default_settings))
                SwitchRow(
                    label = stringResource(R.string.enable_selfie_reminders),
                    subtitle = stringResource(R.string.enable_selfie_reminders_desc),
                    checked = state.isEnabled,
                    onCheckedChange = viewModel::setEnabled,
                    enabled = state.canUpdate,
                )
                if (state.isEnabled) {
                    SelfieReminderField.entries.forEach { field ->
                        NumberField(
                            field = field,
                            input = viewModel.companyFields.getValue(field),
                            error = state.companyErrors[field],
                            forSite = false,
                            readOnly = !state.canUpdate,
                        )
                    }
                }
            }
        }
        MahamCard(modifier = Modifier.fillMaxWidth()) {
            Column(verticalArrangement = Arrangement.spacedBy(Spacing.medium)) {
                SettingsHeading(stringResource(R.string.site_override_settings), stringResource(R.string.site_override_settings_desc))
                if (state.canUpdate) {
                    PickerField(label = stringResource(R.string.select_site), value = null, onClick = viewModel::openSitePicker, onClear = null)
                }
                if (state.sites.isEmpty()) {
                    EmptyState(
                        title = stringResource(R.string.no_site_overrides_configured),
                        message = stringResource(R.string.all_sites_use_company_default),
                        icon = painterResource(R.drawable.ic_site),
                    )
                }
                state.sites.forEach { site ->
                    SiteOverride(site = site, viewModel = viewModel, readOnly = !state.canUpdate)
                }
            }
        }
    }
    if (state.isPickingSite) {
        MahamBottomSheet(onDismiss = viewModel::dismissSitePicker, scrollsContent = false) {
            OptionPage(
                title = stringResource(R.string.select_site),
                options = state.availableSites,
                label = { it.name.orEmpty() },
                isSelected = { false },
                emptyText = stringResource(R.string.no_site_available),
                searchable = true,
                onPick = { site -> site.id?.let(viewModel::addSite) },
                onBack = viewModel::dismissSitePicker,
            )
        }
    }
    state.removing?.let {
        ConfirmationDialog(
            title = stringResource(R.string.delete_site_override),
            message = stringResource(R.string.confirm_delete_site_override),
            confirmLabel = stringResource(R.string.remove),
            dismissLabel = stringResource(R.string.cancel),
            onConfirm = viewModel::confirmRemove,
            onDismiss = viewModel::dismissRemove,
            destructive = true,
        )
    }
}

@Composable
private fun NumberField(field: SelfieReminderField, input: TextFieldState, error: NumberError?, forSite: Boolean, readOnly: Boolean) {
    MahamTextField(
        state = input,
        label = stringResource(field.title),
        // An error takes the place of the explanation while it shows.
        helper = stringResource(field.note),
        error = error?.let { numberMessage(it, field.rule(forSite)) },
        readOnly = readOnly,
        inputTransformation = DigitsOnly,
        keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Number),
    )
}

/** One site with settings of its own: its name, "Remove" apart in the error colour, its switch and numbers. */
@Composable
private fun SiteOverride(site: SelfieSiteRow, viewModel: SelfieReminderSettingsViewModel, readOnly: Boolean) {
    MahamCard(modifier = Modifier.fillMaxWidth()) {
        Column(verticalArrangement = Arrangement.spacedBy(Spacing.medium)) {
            Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(Spacing.small)) {
                Text(
                    text = site.siteName ?: stringResource(R.string.unknown_site),
                    modifier = Modifier.weight(1f),
                    style = MaterialTheme.typography.titleMedium,
                    fontWeight = FontWeight.Bold,
                )
            }
            SwitchRow(
                label = stringResource(R.string.enable_selfie_reminders),
                subtitle = stringResource(R.string.enable_selfie_reminders_desc),
                checked = site.isEnabled,
                onCheckedChange = { viewModel.setSiteEnabled(site.siteId, it) },
                enabled = !readOnly,
            )
            if (site.isEnabled) {
                SelfieReminderField.entries.forEach { field ->
                    viewModel.siteField(site.siteId, field)?.let { input ->
                        NumberField(field = field, input = input, error = site.errors[field], forSite = true, readOnly = readOnly)
                    }
                }
            }
            if (!readOnly) {
                SecondaryButton(
                    text = stringResource(R.string.remove),
                    onClick = { viewModel.askRemove(site.siteId) },
                    modifier = Modifier.fillMaxWidth().padding(top = Spacing.small),
                    destructive = true,
                    leadingIcon = painterResource(R.drawable.ic_delete),
                    size = ButtonSize.COMPACT,
                )
            }
        }
    }
}
