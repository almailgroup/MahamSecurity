package solutions.maham.feature.employees

import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.consumeWindowInsets
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.widthIn
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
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
import androidx.compose.ui.text.input.KeyboardCapitalization
import androidx.compose.ui.text.style.TextDirection
import androidx.compose.ui.unit.dp
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import solutions.maham.R
import solutions.maham.core.employee.EmployeeAddressKind
import solutions.maham.core.employee.EmployeeChoice
import solutions.maham.core.employee.EmployeeFormField
import solutions.maham.core.employee.EmployeePrerequisite
import solutions.maham.core.employee.EmployeeRules
import solutions.maham.designsystem.component.AccessDeniedState
import solutions.maham.designsystem.component.AttachmentItem
import solutions.maham.designsystem.component.AttachmentViewer
import solutions.maham.designsystem.component.ErrorState
import solutions.maham.designsystem.component.ExpandableListRow
import solutions.maham.designsystem.component.LoadingState
import solutions.maham.designsystem.component.MahamCard
import solutions.maham.designsystem.component.MahamScreen
import solutions.maham.designsystem.component.MahamTextField
import solutions.maham.designsystem.component.OptionPage
import solutions.maham.designsystem.component.PickerField
import solutions.maham.designsystem.component.RefreshBox
import solutions.maham.designsystem.component.SwitchRow
import solutions.maham.designsystem.message.AppMessenger
import solutions.maham.designsystem.message.reportFileUnavailable
import solutions.maham.designsystem.text.asString
import solutions.maham.designsystem.theme.Sizes
import solutions.maham.designsystem.theme.Spacing
import solutions.maham.feature.complaints.FormSubmitBar
import solutions.maham.feature.complaints.rememberRecordFilePicker
import solutions.maham.feature.editprofile.SectionTitle
import solutions.maham.feature.editprofile.rememberGalleryPicker
import solutions.maham.platform.FilePicker

/** "Add Employee" and "Edit Employee". */
@Composable
internal fun EmployeeFormScreen(viewModel: EmployeeFormViewModel, messenger: AppMessenger, onBack: () -> Unit, onSaved: () -> Unit) {
    val state by viewModel.state.collectAsStateWithLifecycle()
    val saved by rememberUpdatedState(onSaved)
    LaunchedEffect(viewModel) {
        viewModel.events.collect { event ->
            when (event) {
                EmployeeFormEvent.Saved -> saved()
            }
        }
    }
    var shownFile by remember { mutableStateOf<AttachmentItem?>(null) }
    val filePicker = rememberRecordFilePicker(messenger, viewModel::onFilesPicked)
    val gallery = rememberGalleryPicker(onPicked = viewModel::onPhotoPicked, onUnavailable = messenger::reportFileUnavailable)
    MahamScreen(
        title = stringResource(if (state.isEditing) R.string.edit_employee else R.string.add_employee),
        onBack = onBack,
        bottomBar = {
            if (state.canUse && state.isLoaded) {
                FormSubmitBar(
                    text = stringResource(if (state.isEditing) R.string.update else R.string.create),
                    enabled = state.canSave,
                    loading = state.isSaving,
                    onClick = viewModel::save,
                    leadingIcon = painterResource(R.drawable.ic_tick),
                    onIncomplete = (viewModel::showAllErrors).takeIf { state.canAskForMissing },
                )
            }
        },
    ) { padding ->
        val area = Modifier.fillMaxSize().padding(padding).consumeWindowInsets(padding)
        val error = state.loadError
        when {
            !state.canUse -> AccessDeniedState(onGoBack = onBack, modifier = area)
            state.isLoaded -> RefreshBox(isRefreshing = state.isRefreshing, onRefresh = viewModel::refresh, modifier = area) {
                Box(modifier = Modifier.fillMaxSize().verticalScroll(rememberScrollState()), contentAlignment = Alignment.TopCenter) {
                    Column(
                        modifier = Modifier.widthIn(max = Sizes.contentMaxWidth).fillMaxWidth().padding(Spacing.normal),
                        verticalArrangement = Arrangement.spacedBy(Spacing.medium),
                    ) {
                        PersonPhotoHeader(state, onChange = gallery)
                        if (state.prerequisites.isNotEmpty()) {
                            PrerequisiteBanner(
                                items = state.prerequisites.map { stringResource(it.labelRes) },
                                intro = stringResource(if (state.isEditing) R.string.guard_prerequisite_banner_intro_edit else R.string.guard_prerequisite_banner_intro),
                                footer = stringResource(if (state.isEditing) R.string.guard_prerequisite_banner_footer_edit else R.string.guard_prerequisite_banner_footer),
                            )
                        }
                        // What the server needs first; the rest folded under "Optional".
                        AccountFields(state, viewModel)
                        PersonAddressFields(EmployeeAddressKind.PERMANENT, state, viewModel)
                        WorkFields(state, viewModel)
                        PersonIdentityFields(state, viewModel)
                        OptionalFields(state, viewModel, onOpenFile = { shownFile = it })
                    }
                }
            }
            error != null && !state.loading -> ErrorState(error = error, onRetry = viewModel::load, modifier = area)
            else -> LoadingState(modifier = area)
        }
    }
    state.sheet?.let { sheet -> FormSheet(sheet, state, viewModel, filePicker) }
    state.datePicker?.let { field -> PersonDatePicker(field, state, viewModel) }
    state.policyChange?.let { PolicyChangeSheet(it, state.isConfirmingPolicy, viewModel) }
    shownFile?.let { file ->
        AttachmentViewer(item = file, onDismiss = { shownFile = null }, onUnavailable = messenger::reportFileUnavailable)
    }
}

@Composable
private fun errorOf(state: EmployeeFormUiState, field: EmployeeFormField): String? = state.errors[field]?.message()?.asString()

private val EmployeePrerequisite.labelRes: Int
    get() = when (this) {
        EmployeePrerequisite.ADD_EMPLOYEE_TYPE -> R.string.guard_prerequisite_add_employee_type
        EmployeePrerequisite.ADD_LEAVE_POLICY -> R.string.guard_prerequisite_add_leave_policy
        EmployeePrerequisite.ADD_SITE -> R.string.guard_prerequisite_add_site
        EmployeePrerequisite.INACTIVE_SITE -> R.string.guard_prerequisite_inactive_site
    }

/** Name, how to reach the employee, password, type, gender and date of birth. */
@Composable
private fun AccountFields(state: EmployeeFormUiState, viewModel: EmployeeFormViewModel) {
    SectionTitle(R.string.personal_details)
    PersonContactFields(state, viewModel, namePlaceholder = stringResource(R.string.enter_first_name))
    PickerField(
        label = requiredLabel(stringResource(R.string.employee_type)),
        value = state.typeTitle,
        onClick = { viewModel.openSheet(EmployeeFormSheet.TypeList) },
        onClear = null,
        error = state.choiceError(EmployeeChoice.EMPLOYEE_TYPE),
        isOnlyOption = state.hasOnlyType,
    )
    PersonBodyFields(state, viewModel, locked = state.locksPersonalDetails)
}

/** Nationality, site, leave policy, employee number and join date. */
@Composable
private fun WorkFields(state: EmployeeFormUiState, viewModel: EmployeeFormViewModel) {
    val values = state.values
    val dayFormat = rememberFormDayFormat()
    val numberInput = remember { FilteredInput(EmployeeRules::employeeNumberInput) }
    SectionTitle(R.string.professional_details)
    PickerField(
        label = requiredLabel(stringResource(R.string.nationality_label)),
        value = state.nationalityTitle,
        onClick = { viewModel.openSheet(EmployeeFormSheet.NationalityList) },
        onClear = null,
        error = state.choiceError(EmployeeChoice.NATIONALITY),
    )
    if (state.showsSiteField) {
        PickerField(
            label = requiredLabel(stringResource(R.string.site)),
            value = state.siteTitle,
            onClick = { viewModel.openSheet(EmployeeFormSheet.SiteList) },
            onClear = null,
            error = state.choiceError(EmployeeChoice.SITE),
            isOnlyOption = state.hasOnlySite,
        )
    } else {
        // A change keeps the employee at their site.
        LockedField(requiredLabel(stringResource(R.string.site)), state.siteTitle)
    }
    LeavePolicyField(
        title = state.policyTitle,
        isChecking = state.isCheckingPolicy,
        onClick = { viewModel.openSheet(EmployeeFormSheet.PolicyList) },
        isOnlyOption = state.hasOnlyPolicy,
        error = state.choiceError(EmployeeChoice.LEAVE_POLICY),
    )
    MahamTextField(
        state = viewModel.input(EmployeeFormField.EMPLOYEE_NUMBER),
        label = requiredLabel(stringResource(R.string.employee_id_label), state.isEditing),
        placeholder = stringResource(R.string.enter_employee_id),
        error = errorOf(state, EmployeeFormField.EMPLOYEE_NUMBER),
        inputTransformation = numberInput,
        keyboardOptions = KeyboardOptions(capitalization = KeyboardCapitalization.Characters),
        textDirection = TextDirection.Ltr,
    )
    val joinLabel = requiredLabel(stringResource(R.string.join_date))
    if (state.locksPersonalDetails) {
        LockedField(joinLabel, values.joinDate?.format(dayFormat))
    } else {
        PickerField(
            label = joinLabel,
            value = values.joinDate?.format(dayFormat),
            onClick = { viewModel.openDatePicker(EmployeeDateField.JOIN) },
            onClear = null,
            iconRes = R.drawable.ic_calendar,
            error = state.choiceError(EmployeeChoice.JOIN_DATE),
        )
    }
}

/**
 * What the server does not need, folded under "Optional": height and weight, the present
 * address, the driving licence, qualification, experience, days off, asset returns, notes and
 * files. It starts open on a change, and stays open while one of its fields says it is wrong.
 */
@Composable
private fun OptionalFields(state: EmployeeFormUiState, viewModel: EmployeeFormViewModel, onOpenFile: (AttachmentItem) -> Unit) {
    var opened by rememberSaveable { mutableStateOf(state.isEditing) }
    val expanded = opened || state.hasOptionalError
    MahamCard(modifier = Modifier.fillMaxWidth(), contentPadding = PaddingValues()) {
        ExpandableListRow(title = stringResource(R.string.optional), expanded = expanded, onToggle = { opened = !expanded }) {
            Column(modifier = Modifier.padding(Spacing.normal), verticalArrangement = Arrangement.spacedBy(Spacing.medium)) {
                PersonMeasureFields(state, viewModel, locked = state.locksPersonalDetails)
                PersonAddressFields(EmployeeAddressKind.PRESENT, state, viewModel)
                PersonLicenceFields(state, viewModel)
                PersonQualificationFields(state, viewModel)
                ExtraFields(state, viewModel, onOpenFile)
            }
        }
    }
}

/** Days off, asset returns, notes and files. */
@Composable
private fun ExtraFields(state: EmployeeFormUiState, viewModel: EmployeeFormViewModel, onOpenFile: (AttachmentItem) -> Unit) {
    WeekOffField(selected = state.values.weekOffDays, hint = stringResource(R.string.employee_week_off_hint), onToggle = viewModel::toggleWeekOff)
    SwitchRow(
        label = stringResource(R.string.can_return_assets),
        checked = state.values.assetReturnEnabled,
        onCheckedChange = viewModel::setAssetReturn,
        subtitle = stringResource(R.string.can_return_assets_note),
        contentPadding = PaddingValues(vertical = Spacing.xSmall),
    )
    PersonNotesField(state, viewModel)
    PersonFilesField(stringResource(R.string.employee_documents), state, viewModel, onOpenFile)
}

@Composable
private fun FormSheet(sheet: EmployeeFormSheet, state: EmployeeFormUiState, viewModel: EmployeeFormViewModel, filePicker: FilePicker) {
    if (PersonFormSheet(sheet, state, viewModel, filePicker)) return
    val noData = stringResource(R.string.no_data_found)
    when (sheet) {
        EmployeeFormSheet.TypeList -> OptionSheet(viewModel) {
            OptionPage(
                title = stringResource(R.string.employee_type_list),
                options = state.typeChoices,
                label = { it.displayTitle },
                isSelected = { it.id == state.values.employeeTypeId },
                emptyText = noData,
                searchable = true,
                onPick = viewModel::chooseType,
                onBack = viewModel::dismissSheet,
            )
        }
        EmployeeFormSheet.SiteList -> OptionSheet(viewModel) {
            OptionPage(
                title = stringResource(R.string.select_site),
                options = state.activeSites,
                label = { it.label },
                isSelected = { it.id == state.values.siteId },
                emptyText = stringResource(R.string.no_site_available),
                searchable = true,
                onPick = viewModel::chooseSite,
                onBack = viewModel::dismissSheet,
            )
        }
        EmployeeFormSheet.PolicyList -> OptionSheet(viewModel) {
            OptionPage(
                title = stringResource(R.string.leave_policy),
                options = state.policies,
                label = { it.policyName.orEmpty() },
                isSelected = { it.id == state.values.leavePolicyId },
                emptyText = noData,
                searchable = true,
                onPick = viewModel::chooseLeavePolicy,
                onBack = viewModel::dismissSheet,
            )
        }
        else -> Unit
    }
}

/** The leave policy picker, with a spinner while a change of policy is being checked. */
@Composable
internal fun LeavePolicyField(title: String?, isChecking: Boolean, onClick: () -> Unit, isOnlyOption: Boolean = false, error: String? = null) {
    Box {
        PickerField(
            label = requiredLabel(stringResource(R.string.leave_policy)),
            value = title,
            onClick = onClick,
            onClear = null,
            error = error,
            isOnlyOption = isOnlyOption,
        )
        if (isChecking) {
            CircularProgressIndicator(
                modifier = Modifier.align(Alignment.CenterEnd).padding(end = Spacing.normal).size(20.dp),
                strokeWidth = 2.dp,
            )
        }
    }
}
