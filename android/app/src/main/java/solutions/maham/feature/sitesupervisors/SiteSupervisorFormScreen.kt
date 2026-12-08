package solutions.maham.feature.sitesupervisors

import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.consumeWindowInsets
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.widthIn
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.foundation.text.input.rememberTextFieldState
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.Icon
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.derivedStateOf
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberUpdatedState
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.LocalDensity
import androidx.compose.ui.platform.LocalWindowInfo
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.text.input.ImeAction
import androidx.compose.ui.text.input.KeyboardCapitalization
import androidx.compose.ui.text.style.TextDirection
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import java.util.Locale
import solutions.maham.R
import solutions.maham.core.employee.EmployeeAddressKind
import solutions.maham.core.employee.EmployeeChoice
import solutions.maham.core.employee.EmployeeFormField
import solutions.maham.core.employee.EmployeePrerequisite
import solutions.maham.core.employee.EmployeeRules
import solutions.maham.designsystem.component.AccessDeniedState
import solutions.maham.designsystem.component.AttachmentItem
import solutions.maham.designsystem.component.AttachmentViewer
import solutions.maham.designsystem.component.CheckboxRow
import solutions.maham.designsystem.component.EmptyState
import solutions.maham.designsystem.component.ErrorState
import solutions.maham.designsystem.component.LoadingState
import solutions.maham.designsystem.component.MahamBottomSheet
import solutions.maham.designsystem.component.MahamScreen
import solutions.maham.designsystem.component.MahamTextField
import solutions.maham.designsystem.component.OptionPage
import solutions.maham.designsystem.component.PickerField
import solutions.maham.designsystem.component.PrimaryButton
import solutions.maham.designsystem.component.RefreshBox
import solutions.maham.designsystem.message.AppMessenger
import solutions.maham.designsystem.message.reportFileUnavailable
import solutions.maham.designsystem.text.asString
import solutions.maham.designsystem.theme.Sizes
import solutions.maham.designsystem.theme.Spacing
import solutions.maham.feature.complaints.FormSubmitBar
import solutions.maham.feature.complaints.rememberRecordFilePicker
import solutions.maham.feature.editprofile.SectionTitle
import solutions.maham.feature.editprofile.rememberGalleryPicker
import solutions.maham.feature.employees.EmployeeDateField
import solutions.maham.feature.employees.EmployeeFormSheet
import solutions.maham.feature.employees.FilteredInput
import solutions.maham.feature.employees.LeavePolicyField
import solutions.maham.feature.employees.OptionSheet
import solutions.maham.feature.employees.PersonAddressFields
import solutions.maham.feature.employees.PersonBodyFields
import solutions.maham.feature.employees.PersonContactFields
import solutions.maham.feature.employees.PersonDatePicker
import solutions.maham.feature.employees.PersonFilesField
import solutions.maham.feature.employees.PersonFormSheet
import solutions.maham.feature.employees.PersonIdentityFields
import solutions.maham.feature.employees.PersonLicenceFields
import solutions.maham.feature.employees.PersonMeasureFields
import solutions.maham.feature.employees.PersonNotesField
import solutions.maham.feature.employees.PersonPhotoHeader
import solutions.maham.feature.employees.PersonQualificationFields
import solutions.maham.feature.employees.PolicyChangeSheet
import solutions.maham.feature.employees.PrerequisiteBanner
import solutions.maham.feature.employees.WeekOffField
import solutions.maham.feature.employees.choiceError
import solutions.maham.feature.employees.message
import solutions.maham.feature.employees.rememberFormDayFormat
import solutions.maham.feature.employees.requiredLabel
import solutions.maham.platform.FilePicker

/** The share of the window the site checklist fills, so the sheet keeps its height while it is searched. */
private const val SITE_LIST_HEIGHT_FRACTION = 0.5f

/** "Add Site Supervisor" and "Edit Site Supervisor". */
@Composable
internal fun SiteSupervisorFormScreen(viewModel: SiteSupervisorFormViewModel, messenger: AppMessenger, onBack: () -> Unit, onSaved: () -> Unit) {
    val state by viewModel.state.collectAsStateWithLifecycle()
    val saved by rememberUpdatedState(onSaved)
    LaunchedEffect(viewModel) {
        viewModel.events.collect { event ->
            when (event) {
                SiteSupervisorFormEvent.Saved -> saved()
            }
        }
    }
    var shownFile by remember { mutableStateOf<AttachmentItem?>(null) }
    val filePicker = rememberRecordFilePicker(messenger, viewModel::onFilesPicked)
    val gallery = rememberGalleryPicker(onPicked = viewModel::onPhotoPicked, onUnavailable = messenger::reportFileUnavailable)
    MahamScreen(
        title = stringResource(if (state.isEditing) R.string.edit_site_supervisor else R.string.add_site_supervisor),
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
                                intro = stringResource(
                                    if (state.isEditing) R.string.site_supervisor_prerequisite_banner_intro_edit else R.string.site_supervisor_prerequisite_banner_intro,
                                ),
                                footer = stringResource(
                                    if (state.isEditing) R.string.site_supervisor_prerequisite_banner_footer_edit else R.string.site_supervisor_prerequisite_banner_footer,
                                ),
                            )
                        }
                        SectionTitle(R.string.personal_details)
                        PersonContactFields(state, viewModel, namePlaceholder = stringResource(R.string.enter_full_name))
                        PersonBodyFields(state, viewModel, locked = false)
                        PersonMeasureFields(state, viewModel, locked = false)
                        PersonAddressFields(EmployeeAddressKind.PERMANENT, state, viewModel)
                        PersonAddressFields(EmployeeAddressKind.PRESENT, state, viewModel)
                        WorkFields(state, viewModel)
                        PersonIdentityFields(state, viewModel)
                        PersonLicenceFields(state, viewModel)
                        PersonQualificationFields(state, viewModel)
                        WeekOffField(
                            selected = state.person.weekOffDays,
                            hint = stringResource(R.string.site_supervisor_week_off_hint),
                            onToggle = viewModel::toggleWeekOff,
                        )
                        PersonNotesField(state, viewModel)
                        PersonFilesField(stringResource(R.string.site_supervisor_document), state, viewModel, onOpenFile = { shownFile = it })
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

private val EmployeePrerequisite.labelRes: Int
    get() = when (this) {
        EmployeePrerequisite.ADD_EMPLOYEE_TYPE -> R.string.guard_prerequisite_add_employee_type
        EmployeePrerequisite.ADD_LEAVE_POLICY -> R.string.guard_prerequisite_add_leave_policy
        EmployeePrerequisite.ADD_SITE -> R.string.guard_prerequisite_add_site
        EmployeePrerequisite.INACTIVE_SITE -> R.string.guard_prerequisite_inactive_site
    }

/** Nationality, sites, leave policy, the supervisor's ID and join date. */
@Composable
private fun WorkFields(state: SiteSupervisorFormUiState, viewModel: SiteSupervisorFormViewModel) {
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
    PickerField(
        label = requiredLabel(stringResource(R.string.site)),
        value = state.sitesTitle,
        onClick = { viewModel.openSheet(EmployeeFormSheet.SiteList) },
        onClear = null,
        error = state.choiceError(EmployeeChoice.SITE),
    )
    LeavePolicyField(
        title = state.policyTitle,
        isChecking = state.isCheckingPolicy,
        onClick = { viewModel.openSheet(EmployeeFormSheet.PolicyList) },
        error = state.choiceError(EmployeeChoice.LEAVE_POLICY),
    )
    // Optional, also on a change: the server makes one, or keeps the old.
    MahamTextField(
        state = viewModel.input(EmployeeFormField.EMPLOYEE_NUMBER),
        label = stringResource(R.string.site_supervisor_id),
        placeholder = stringResource(R.string.enter_site_supervisor_id),
        error = state.errors[EmployeeFormField.EMPLOYEE_NUMBER]?.message()?.asString(),
        inputTransformation = numberInput,
        keyboardOptions = KeyboardOptions(capitalization = KeyboardCapitalization.Characters),
        textDirection = TextDirection.Ltr,
    )
    PickerField(
        label = requiredLabel(stringResource(R.string.join_date)),
        value = state.person.joinDate?.format(dayFormat),
        onClick = { viewModel.openDatePicker(EmployeeDateField.JOIN) },
        onClear = null,
        iconRes = R.drawable.ic_calendar,
        error = state.choiceError(EmployeeChoice.JOIN_DATE),
    )
}

@Composable
private fun FormSheet(sheet: EmployeeFormSheet, state: SiteSupervisorFormUiState, viewModel: SiteSupervisorFormViewModel, filePicker: FilePicker) {
    if (PersonFormSheet(sheet, state, viewModel, filePicker)) return
    when (sheet) {
        EmployeeFormSheet.SiteList -> SiteChecklistSheet(state, viewModel)
        EmployeeFormSheet.PolicyList -> OptionSheet(viewModel) {
            OptionPage(
                title = stringResource(R.string.leave_policy),
                options = state.policies,
                label = { it.policyName.orEmpty() },
                isSelected = { it.id == state.person.leavePolicyId },
                emptyText = stringResource(R.string.no_data_found),
                searchable = true,
                onPick = viewModel::chooseLeavePolicy,
                onBack = viewModel::dismissSheet,
            )
        }
        else -> Unit
    }
}

/**
 * "Select sites": the active sites, any number ticked; each tick is kept at once. A switched-off
 * site the supervisor has is greyed out and marked "Inactive"; it can be cleared, not ticked again.
 */
@Composable
private fun SiteChecklistSheet(state: SiteSupervisorFormUiState, viewModel: SiteSupervisorFormViewModel) {
    val search = rememberTextFieldState()
    val sites = state.offeredSites
    val inactive = stringResource(R.string.inactive)
    val matches by remember(sites) {
        derivedStateOf {
            val wanted = search.text.toString().trim().lowercase(Locale.ROOT)
            if (wanted.isEmpty()) sites else sites.filter { it.label.lowercase(Locale.ROOT).contains(wanted) }
        }
    }
    val listHeight = with(LocalDensity.current) { (LocalWindowInfo.current.containerSize.height * SITE_LIST_HEIGHT_FRACTION).toDp() }
    MahamBottomSheet(onDismiss = viewModel::dismissSheet, title = stringResource(R.string.select_sites), scrollsContent = false) {
        MahamTextField(
            state = search,
            label = stringResource(R.string.search),
            modifier = Modifier.padding(horizontal = Spacing.normal),
            leadingIcon = { Icon(painterResource(R.drawable.ic_search), contentDescription = null) },
            keyboardOptions = KeyboardOptions(imeAction = ImeAction.Search),
        )
        Box(modifier = Modifier.fillMaxWidth().height(listHeight)) {
            if (matches.isEmpty()) {
                EmptyState(title = stringResource(R.string.no_site_available), icon = painterResource(R.drawable.ic_site))
            } else {
                LazyColumn {
                    items(matches, key = { site -> site.id.orEmpty() }) { site ->
                        CheckboxRow(
                            label = site.label,
                            checked = site.id in state.values.siteIds,
                            onCheckedChange = { viewModel.toggleSite(site) },
                            enabled = state.canToggle(site),
                            subtitle = if (site.isActiveSite) null else inactive,
                            muted = !site.isActiveSite,
                        )
                    }
                }
            }
        }
        PrimaryButton(
            text = stringResource(R.string.ok),
            onClick = viewModel::dismissSheet,
            modifier = Modifier.fillMaxWidth().padding(horizontal = Spacing.normal).padding(top = Spacing.small),
        )
    }
}
