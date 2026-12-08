package solutions.maham.feature.companysettings

import androidx.annotation.StringRes
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.ColumnScope
import androidx.compose.foundation.layout.consumeWindowInsets
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.widthIn
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberUpdatedState
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.semantics.heading
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.KeyboardType
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import solutions.maham.R
import solutions.maham.core.companysettings.CommonSettingField
import solutions.maham.core.companysettings.CompanySettingsRules
import solutions.maham.core.companysettings.NumberError
import solutions.maham.core.companysettings.NumberRule
import solutions.maham.core.policy.PolicyTextError
import solutions.maham.core.validation.RequiredTextError
import solutions.maham.designsystem.component.AccessDeniedState
import solutions.maham.designsystem.component.AttachmentItem
import solutions.maham.designsystem.component.AttachmentViewer
import solutions.maham.designsystem.component.ConfirmationDialog
import solutions.maham.designsystem.component.DigitsOnly
import solutions.maham.designsystem.component.ErrorState
import solutions.maham.designsystem.component.FileField
import solutions.maham.designsystem.component.LoadingState
import solutions.maham.designsystem.component.MahamBottomSheet
import solutions.maham.designsystem.component.MahamScreen
import solutions.maham.designsystem.component.MahamTextField
import solutions.maham.designsystem.component.PrimaryButton
import solutions.maham.designsystem.component.SecondaryButton
import solutions.maham.designsystem.component.StackedButtons
import solutions.maham.designsystem.component.SwitchRow
import solutions.maham.designsystem.component.errorAnchor
import solutions.maham.designsystem.message.AppMessenger
import solutions.maham.designsystem.theme.Sizes
import solutions.maham.designsystem.theme.Spacing
import solutions.maham.feature.complaints.FormSubmitBar
import solutions.maham.feature.complaints.rememberRecordFilePicker
import solutions.maham.feature.employees.LockedField
import solutions.maham.feature.employees.PlaceFields
import solutions.maham.feature.employees.PlaceOptionPage

/**
 * The frame of a settings screen: access denied without the view key, the shared error view
 * with a retry when the first load failed, a spinner while it loads, and the form in a centred
 * column once it is read.
 */
@Composable
internal fun SettingsScaffold(
    @StringRes title: Int,
    canView: Boolean,
    isLoaded: Boolean,
    loadError: Throwable?,
    onRetry: () -> Unit,
    onBack: () -> Unit,
    bottomBar: @Composable () -> Unit,
    content: @Composable ColumnScope.() -> Unit,
) {
    MahamScreen(title = stringResource(title), onBack = onBack, bottomBar = { if (canView && isLoaded) bottomBar() }) { padding ->
        val area = Modifier.fillMaxSize().padding(padding).consumeWindowInsets(padding)
        when {
            !canView -> AccessDeniedState(onGoBack = onBack, modifier = area)
            loadError != null && !isLoaded -> ErrorState(error = loadError, modifier = area, onRetry = onRetry)
            !isLoaded -> LoadingState(modifier = area)
            else -> Box(modifier = area.verticalScroll(rememberScrollState()), contentAlignment = Alignment.TopCenter) {
                Column(
                    modifier = Modifier.widthIn(max = Sizes.contentMaxWidth).fillMaxWidth().padding(Spacing.normal),
                    verticalArrangement = Arrangement.spacedBy(Spacing.medium),
                    content = content,
                )
            }
        }
    }
}

/** The message of a refused number, as the Flutter forms word it. */
@Composable
internal fun numberMessage(error: NumberError, rule: NumberRule): String = when (error) {
    NumberError.REQUIRED -> stringResource(R.string.error_extra_input_required)
    NumberError.BELOW_MINIMUM ->
        stringResource(if (rule.countsMinutes) R.string.minimum_minutes_required else R.string.minimum_value_required, (rule.minimum ?: 0).toString())
    NumberError.ABOVE_MAXIMUM ->
        stringResource(if (rule.countsMinutes) R.string.maximum_minutes_allowed else R.string.maximum_value_allowed, (rule.maximum ?: 0).toString())
}

/** A section heading inside a settings form. */
@Composable
internal fun SettingsHeading(text: String, note: String? = null) {
    Column(verticalArrangement = Arrangement.spacedBy(Spacing.xSmall)) {
        Text(text = text, modifier = Modifier.semantics { heading() }, style = MaterialTheme.typography.titleMedium, fontWeight = FontWeight.SemiBold)
        note?.let { Text(it, style = MaterialTheme.typography.bodyMedium, color = MaterialTheme.colorScheme.onSurfaceVariant) }
    }
}

// Company Settings

@Composable
internal fun CompanySettingsScreen(viewModel: CompanySettingsViewModel, messenger: AppMessenger, onBack: () -> Unit, onSaved: () -> Unit) {
    val state by viewModel.state.collectAsStateWithLifecycle()
    val saved by rememberUpdatedState(onSaved)
    var shownFile by remember { mutableStateOf<AttachmentItem?>(null) }
    val picker = rememberRecordFilePicker(messenger, viewModel::onLogoPicked)
    LaunchedEffect(viewModel) {
        viewModel.events.collect { event ->
            when (event) {
                CompanySettingsEvent.Saved -> saved()
            }
        }
    }
    SettingsScaffold(
        title = R.string.company_settings,
        canView = state.canView,
        isLoaded = state.isLoaded,
        loadError = state.loadError,
        onRetry = viewModel::load,
        onBack = onBack,
        bottomBar = {
            if (state.canUpdate) {
                FormSubmitBar(
                    text = stringResource(R.string.update),
                    enabled = state.canSave,
                    loading = state.isSaving,
                    onClick = viewModel::save,
                    onIncomplete = viewModel::showAllErrors,
                )
            }
        },
    ) {
        val readOnly = !state.canUpdate
        MahamTextField(
            state = viewModel.name,
            label = stringResource(R.string.company_name),
            placeholder = stringResource(R.string.please_enter_company_name),
            error = state.errors[CompanyField.NAME]?.let { companyMessage(it) },
            readOnly = readOnly,
        )
        MahamTextField(
            state = viewModel.addressLine,
            label = stringResource(R.string.address_label),
            placeholder = stringResource(R.string.please_enter_address),
            error = state.errors[CompanyField.ADDRESS]?.let { companyMessage(it) },
            readOnly = readOnly,
        )
        PlaceFields(
            address = state.address,
            countryRequired = false,
            locked = readOnly,
            missing = state.missingPlace,
            onOpen = viewModel::openPlace,
            onExplain = viewModel::explainPlace,
        )
        MahamTextField(
            state = viewModel.zipCode,
            label = stringResource(R.string.zip_code),
            placeholder = stringResource(R.string.please_enter_zipcode),
            error = state.errors[CompanyField.ZIP_CODE]?.let { companyMessage(it) },
            readOnly = readOnly,
        )
        // The time zone is the one the company was set up with; the form shows it but cannot change it.
        LockedField(label = stringResource(R.string.timezone), value = state.timezone.ifEmpty { null })
        state.errors[CompanyField.TIMEZONE]?.let { error ->
            Text(
                companyMessage(error),
                style = MaterialTheme.typography.bodyMedium,
                color = MaterialTheme.colorScheme.error,
                modifier = errorAnchor(true),
            )
        }
        val logo = state.newLogo?.let { AttachmentItem(location = it.path, name = it.name) }
            ?: state.storedLogo?.let { AttachmentItem.of(it) }
        FileField(
            label = stringResource(R.string.company_logo),
            items = listOfNotNull(logo),
            onOpen = { shownFile = it },
            onRemove = if (readOnly) null else ({ if (state.newLogo != null) viewModel.removeNewLogo() else viewModel.removeStoredLogo() }),
            onAdd = if (readOnly) null else ({ picker.pickFiles(CompanySettingsRules.LOGO_FILE_RULES.mimeTypes) }),
            canAdd = !readOnly && !state.hasLogo,
        )
    }
    state.place?.let { level ->
        MahamBottomSheet(onDismiss = viewModel::dismissPlace, scrollsContent = false) {
            PlaceOptionPage(
                level = level,
                address = state.address,
                countries = state.countries,
                onCountry = viewModel::chooseCountry,
                onState = viewModel::chooseState,
                onCity = viewModel::chooseCity,
                onBack = viewModel::dismissPlace,
            )
        }
    }
    shownFile?.let { file -> AttachmentViewer(item = file, onDismiss = { shownFile = null }, onUnavailable = viewModel::fileUnavailable) }
}

@Composable
private fun companyMessage(error: CompanyFieldError): String = when (error) {
    is CompanyFieldError.Name -> when (error.error) {
        RequiredTextError.REQUIRED -> stringResource(R.string.error_extra_input_required)
        RequiredTextError.TOO_SHORT -> stringResource(R.string.minimum2_character_required)
        RequiredTextError.NO_LETTER -> stringResource(R.string.please_enter_a_valid_input)
    }
    is CompanyFieldError.Text -> when (error.error) {
        PolicyTextError.REQUIRED -> stringResource(R.string.error_extra_input_required)
        PolicyTextError.TOO_SHORT -> stringResource(R.string.minimum_minlength_characters_required, "2")
        PolicyTextError.TOO_LONG -> stringResource(R.string.maximum_maxlength_characters_only_allowed, "500")
        PolicyTextError.NO_LETTER -> stringResource(R.string.please_enter_a_valid_input)
    }
}

// Common Setting

/** The label, the explanation under the field and the hint of a common setting, as the Flutter form words them. */
private data class CommonFieldTexts(@StringRes val title: Int, @StringRes val note: Int?, @StringRes val prompt: Int?)

private val CommonSettingField.texts: CommonFieldTexts
    get() = when (this) {
        CommonSettingField.EARLY_CHECK_IN -> CommonFieldTexts(R.string.early_check_in_allowance, R.string.early_check_in_allowance_desc, null)
        CommonSettingField.PROFILE_UPDATE_THRESHOLD -> CommonFieldTexts(R.string.profile_update_threshold, R.string.profile_update_desc, null)
        CommonSettingField.ACCOUNT_DELETE_THRESHOLD -> CommonFieldTexts(R.string.account_delete_threshold, R.string.account_delete_threshold_desc, null)
        CommonSettingField.LEAVE_ESCALATION_THRESHOLD -> CommonFieldTexts(R.string.leave_escalation_threshold, R.string.leave_escalation_threshold_desc, null)
        CommonSettingField.ATTENDANCE_APPROVAL_ESCALATION_THRESHOLD ->
            CommonFieldTexts(R.string.attendance_approval_escalation_threshold, R.string.attendance_approval_escalation_threshold_desc, null)
        CommonSettingField.SUPPORT_TICKET_REMINDER -> CommonFieldTexts(R.string.support_ticket_reminder, R.string.support_ticket_reminder_desc, null)
        CommonSettingField.SUPPORT_TICKET_ESCALATION -> CommonFieldTexts(R.string.support_ticket_escalation, R.string.support_ticket_escalated_desc, null)
        CommonSettingField.COMPLAINT_REMINDER ->
            CommonFieldTexts(R.string.complaint_reminder, R.string.complaint_reminder_desc, R.string.enter_complaint_reminder_time)
        CommonSettingField.COMPLAINT_ESCALATION ->
            CommonFieldTexts(R.string.complaint_escalation, R.string.complaint_escalation_desc, R.string.enter_complaint_escalation_time)
        CommonSettingField.PENDING_LEAVE_REMINDER ->
            CommonFieldTexts(R.string.pending_leave_reminder_interval, R.string.pending_leave_reminder_interval_desc, R.string.enter_pending_leave_reminder_time)
        CommonSettingField.INCIDENT_REMINDER ->
            CommonFieldTexts(R.string.incident_report_reminder, R.string.incident_report_reminder_desc, R.string.enter_incident_report_reminder_time)
        CommonSettingField.INCIDENT_ESCALATION ->
            CommonFieldTexts(R.string.incident_report_escalation, R.string.incident_report_escalation_desc, R.string.enter_incident_report_escalation_time)
        CommonSettingField.GUARD_ONE_TIME_TASK_REMINDER -> CommonFieldTexts(R.string.guard_one_time_task_reminder, null, R.string.enter_guard_one_time_task_reminder)
        CommonSettingField.GUARD_DAILY_TASK_REMINDER -> CommonFieldTexts(R.string.guard_daily_task_reminder, null, R.string.enter_guard_daily_task_reminder)
        CommonSettingField.GUARD_WEEKLY_TASK_REMINDER -> CommonFieldTexts(R.string.guard_weekly_task_reminder, null, R.string.enter_guard_weekly_task_reminder)
        CommonSettingField.SITE_ONE_TIME_TASK_REMINDER -> CommonFieldTexts(R.string.site_one_time_task_reminder, null, R.string.enter_site_one_time_task_reminder)
        CommonSettingField.SITE_DAILY_TASK_REMINDER -> CommonFieldTexts(R.string.site_daily_task_reminder, null, R.string.enter_site_daily_task_reminder)
        CommonSettingField.SITE_WEEKLY_TASK_REMINDER -> CommonFieldTexts(R.string.site_weekly_task_reminder, null, R.string.enter_site_weekly_task_reminder)
    }

@Composable
internal fun CommonSettingScreen(viewModel: CommonSettingViewModel, onBack: () -> Unit, onSaved: () -> Unit) {
    val state by viewModel.state.collectAsStateWithLifecycle()
    val saved by rememberUpdatedState(onSaved)
    LaunchedEffect(viewModel) {
        viewModel.events.collect { event ->
            when (event) {
                CommonSettingEvent.Saved -> saved()
            }
        }
    }
    SettingsScaffold(
        title = R.string.common_setting,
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
        CommonSettingField.entries.forEach { field ->
            val texts = field.texts
            MahamTextField(
                state = viewModel.fields.getValue(field),
                label = stringResource(texts.title),
                placeholder = texts.prompt?.let { stringResource(it) },
                // An error takes the place of the explanation while it shows.
                helper = texts.note?.let { stringResource(it) },
                error = state.errors[field]?.let { numberMessage(it, field.rule) },
                readOnly = !state.canUpdate,
                inputTransformation = DigitsOnly,
                keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Number),
            )
        }
        SwitchRow(
            label = stringResource(R.string.allow_employees_to_return_assets),
            subtitle = stringResource(R.string.allow_employees_to_return_assets_note),
            checked = state.assetReturn,
            onCheckedChange = viewModel::setAssetReturn,
            enabled = state.canUpdate,
        )
        SwitchRow(
            label = stringResource(R.string.show_leave_policy_to_employees),
            subtitle = stringResource(R.string.show_leave_policy_to_employees_note),
            checked = state.leavePolicyVisible,
            onCheckedChange = viewModel::setLeavePolicyVisible,
            enabled = state.canUpdate,
        )
    }
    if (state.askingAssetReturn) AssetReturnQuestion(viewModel)
}

/** Whom a changed asset return switch applies to: every employee, or new ones only. */
@Composable
private fun AssetReturnQuestion(viewModel: CommonSettingViewModel) {
    val message = listOf(
        stringResource(R.string.apply_employee_asset_return_desc),
        "${stringResource(R.string.all_employees)} — ${stringResource(R.string.all_employees_asset_return_desc)}",
        "${stringResource(R.string.new_employees_only)} — ${stringResource(R.string.new_employees_asset_return_desc)}",
    ).joinToString("\n\n")
    MahamBottomSheet(onDismiss = viewModel::dismissAssetReturn, title = stringResource(R.string.apply_employee_asset_return_title)) {
        Text(message, modifier = Modifier.padding(horizontal = Spacing.normal), style = MaterialTheme.typography.bodyLarge)
        StackedButtons(modifier = Modifier.fillMaxWidth().padding(Spacing.normal)) {
            PrimaryButton(
                text = stringResource(R.string.all_employees),
                onClick = { viewModel.answerAssetReturn(applyToAll = true) },
                modifier = Modifier.fillMaxWidth(),
            )
            SecondaryButton(
                text = stringResource(R.string.new_employees_only),
                onClick = { viewModel.answerAssetReturn(applyToAll = false) },
                modifier = Modifier.fillMaxWidth(),
            )
        }
    }
}
