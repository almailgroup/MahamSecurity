package solutions.maham.feature.employees

import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.ExperimentalLayoutApi
import androidx.compose.foundation.layout.FlowRow
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.consumeWindowInsets
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.widthIn
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.selection.selectableGroup
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.foundation.text.input.TextFieldLineLimits
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.FilterChip
import androidx.compose.material3.Icon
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
import androidx.compose.ui.text.input.KeyboardCapitalization
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.text.style.TextDirection
import androidx.compose.ui.unit.dp
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import java.time.format.DateTimeFormatter
import solutions.maham.R
import solutions.maham.core.employee.EmployeeAddressKind
import solutions.maham.core.employee.EmployeeFormField
import solutions.maham.core.employee.EmployeeFormRules
import solutions.maham.core.employee.EmployeePrerequisite
import solutions.maham.core.employee.EmployeeRules
import solutions.maham.core.employee.LeavePolicyBalanceRow
import solutions.maham.core.employee.LeavePolicyChange
import solutions.maham.designsystem.component.AccessDeniedState
import solutions.maham.designsystem.component.AttachmentItem
import solutions.maham.designsystem.component.AttachmentViewer
import solutions.maham.designsystem.component.Avatar
import solutions.maham.designsystem.component.ChoiceRow
import solutions.maham.designsystem.component.CountryCodeButton
import solutions.maham.designsystem.component.CountryPickerSheet
import solutions.maham.designsystem.component.DayPickerDialog
import solutions.maham.designsystem.component.DetailRow
import solutions.maham.designsystem.component.DigitsOnly
import solutions.maham.designsystem.component.ErrorState
import solutions.maham.designsystem.component.LoadingState
import solutions.maham.designsystem.component.MahamBottomSheet
import solutions.maham.designsystem.component.MahamPasswordField
import solutions.maham.designsystem.component.MahamScreen
import solutions.maham.designsystem.component.MahamTextField
import solutions.maham.designsystem.component.OptionPage
import solutions.maham.designsystem.component.PickerField
import solutions.maham.designsystem.component.PrimaryButton
import solutions.maham.designsystem.component.RefreshBox
import solutions.maham.designsystem.component.SecondaryButton
import solutions.maham.designsystem.message.AppMessenger
import solutions.maham.designsystem.message.reportFileUnavailable
import solutions.maham.designsystem.text.asString
import solutions.maham.designsystem.text.currentLocale
import solutions.maham.designsystem.theme.Sizes
import solutions.maham.designsystem.theme.Spacing
import solutions.maham.feature.complaints.FormSubmitBar
import solutions.maham.feature.complaints.RecordFileSourceSheet
import solutions.maham.feature.complaints.RecordFilesField
import solutions.maham.feature.complaints.rememberRecordFilePicker
import solutions.maham.feature.editprofile.SectionTitle
import solutions.maham.feature.editprofile.rememberGalleryPicker
import solutions.maham.feature.leave.formatDays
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
                        PhotoHeader(state, onChange = gallery)
                        if (state.prerequisites.isNotEmpty()) PrerequisiteBanner(state.prerequisites, state.isEditing)
                        AccountFields(state, viewModel)
                        AddressFields(EmployeeAddressKind.PERMANENT, state, viewModel)
                        AddressFields(EmployeeAddressKind.PRESENT, state, viewModel)
                        WorkFields(state, viewModel)
                        IdentityFields(state, viewModel)
                        ExtraFields(state, viewModel, onOpenFile = { shownFile = it })
                    }
                }
            }
            error != null && !state.loading -> ErrorState(error = error, onRetry = viewModel::load, modifier = area)
            else -> LoadingState(modifier = area)
        }
    }
    state.sheet?.let { sheet -> FormSheet(sheet, state, viewModel, filePicker) }
    state.datePicker?.let { field ->
        val range = state.range(field)
        DayPickerDialog(
            selected = state.dateOf(field),
            earliest = range.start,
            latest = range.endInclusive,
            onPick = viewModel::chooseDate,
            onDismiss = viewModel::dismissDatePicker,
            // An empty birthday starts at the latest day allowed; any other date at today.
            initial = if (field == EmployeeDateField.BIRTH) range.endInclusive else state.today.coerceIn(range.start, range.endInclusive),
        )
    }
    state.policyChange?.let { PolicyChangeSheet(it, state.isConfirmingPolicy, viewModel) }
    shownFile?.let { file ->
        AttachmentViewer(item = file, onDismiss = { shownFile = null }, onUnavailable = messenger::reportFileUnavailable)
    }
}

private fun required(label: String, isRequired: Boolean = true): String = if (isRequired) "$label *" else label

@Composable
private fun errorOf(state: EmployeeFormUiState, field: EmployeeFormField): String? = state.errors[field]?.message()?.asString()

@Composable
private fun rememberDayFormat(): DateTimeFormatter {
    val locale = currentLocale
    return remember(locale) { DateTimeFormatter.ofPattern("yyyy-MM-dd", locale) }
}

/** The picture, taken from the library; a picture without a face is refused. */
@Composable
private fun PhotoHeader(state: EmployeeFormUiState, onChange: () -> Unit) {
    // A worded button under the picture, not a small badge on it, so the change is easy to find and hit.
    Column(
        modifier = Modifier.fillMaxWidth(),
        horizontalAlignment = Alignment.CenterHorizontally,
        verticalArrangement = Arrangement.spacedBy(Spacing.medium),
    ) {
        Box(contentAlignment = Alignment.Center) {
            Avatar(name = state.values.name, imageUrl = state.photoUrl, size = 96.dp)
            if (state.isProcessingPhoto) CircularProgressIndicator(modifier = Modifier.size(96.dp))
        }
        SecondaryButton(
            text = stringResource(R.string.edit_profile_picture),
            onClick = onChange,
            enabled = !state.isBusy,
            leadingIcon = painterResource(R.drawable.ic_camera),
        )
    }
}

/** What the company must add or fix before the employee can be saved. */
@Composable
private fun PrerequisiteBanner(items: List<EmployeePrerequisite>, isEditing: Boolean) {
    val colors = MaterialTheme.colorScheme
    Row(
        modifier = Modifier
            .fillMaxWidth()
            .background(colors.errorContainer.copy(alpha = 0.35f), MaterialTheme.shapes.medium)
            .border(BorderStroke(1.dp, colors.error.copy(alpha = 0.4f)), MaterialTheme.shapes.medium)
            .padding(Spacing.normal)
            .semantics(mergeDescendants = true) {},
        horizontalArrangement = Arrangement.spacedBy(Spacing.medium),
    ) {
        Icon(painterResource(R.drawable.ic_warning), contentDescription = null, tint = colors.error)
        Column(modifier = Modifier.weight(1f), verticalArrangement = Arrangement.spacedBy(Spacing.small)) {
            Text(stringResource(R.string.guard_prerequisite_banner_title), style = MaterialTheme.typography.titleSmall, fontWeight = FontWeight.Bold)
            Text(
                stringResource(if (isEditing) R.string.guard_prerequisite_banner_intro_edit else R.string.guard_prerequisite_banner_intro),
                style = MaterialTheme.typography.bodySmall,
            )
            items.forEach { item -> Text("• ${stringResource(item.labelRes)}", style = MaterialTheme.typography.bodySmall) }
            Text(
                stringResource(if (isEditing) R.string.guard_prerequisite_banner_footer_edit else R.string.guard_prerequisite_banner_footer),
                style = MaterialTheme.typography.bodySmall,
                color = colors.onSurfaceVariant,
            )
        }
    }
}

private val EmployeePrerequisite.labelRes: Int
    get() = when (this) {
        EmployeePrerequisite.ADD_EMPLOYEE_TYPE -> R.string.guard_prerequisite_add_employee_type
        EmployeePrerequisite.ADD_LEAVE_POLICY -> R.string.guard_prerequisite_add_leave_policy
        EmployeePrerequisite.ADD_SITE -> R.string.guard_prerequisite_add_site
        EmployeePrerequisite.INACTIVE_SITE -> R.string.guard_prerequisite_inactive_site
    }

/** A line under a group of fields that asks for one of two of them. */
@Composable
private fun FormWarning(text: String) {
    Text(text, style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.error)
}

/** Name, how to reach the employee, password, type and personal details. */
@Composable
private fun AccountFields(state: EmployeeFormUiState, viewModel: EmployeeFormViewModel) {
    val values = state.values
    val dayFormat = rememberDayFormat()
    val measureInput = remember { FilteredInput(EmployeeRules::measureInput) }
    SectionTitle(R.string.personal_details)
    MahamTextField(
        state = viewModel.input(EmployeeFormField.NAME),
        label = required(stringResource(R.string.full_name)),
        placeholder = stringResource(R.string.enter_first_name),
        error = errorOf(state, EmployeeFormField.NAME),
        keyboardOptions = KeyboardOptions(capitalization = KeyboardCapitalization.Words),
    )
    MahamTextField(
        state = viewModel.input(EmployeeFormField.EMAIL),
        label = stringResource(R.string.email_address),
        placeholder = stringResource(R.string.enter_your_email_address),
        error = errorOf(state, EmployeeFormField.EMAIL),
        keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Email),
        textDirection = TextDirection.Ltr,
    )
    MahamTextField(
        state = viewModel.input(EmployeeFormField.MOBILE),
        label = stringResource(R.string.mobile_number),
        placeholder = stringResource(R.string.enter_mobile_number),
        error = errorOf(state, EmployeeFormField.MOBILE),
        leadingIcon = { CountryCodeButton(country = values.mobile.country, onClick = { viewModel.openSheet(EmployeeFormSheet.MobileCountry) }) },
        inputTransformation = DigitsOnly,
        maxLength = EmployeeRules.MOBILE_LIMIT,
        keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Number),
        textDirection = TextDirection.Ltr,
    )
    if (values.needsMobileOrEmail) FormWarning(stringResource(R.string.mobile_or_email_required_error))
    if (!state.isEditing) {
        MahamPasswordField(
            state = viewModel.input(EmployeeFormField.PASSWORD),
            label = required(stringResource(R.string.password)),
            placeholder = stringResource(R.string.enter_your_password),
            error = errorOf(state, EmployeeFormField.PASSWORD),
        )
    }
    PickerField(
        label = required(stringResource(R.string.employee_type)),
        value = state.typeTitle,
        onClick = { viewModel.openSheet(EmployeeFormSheet.TypeList) },
        onClear = null,
    )
    if (state.locksPersonalDetails) {
        LockedField(required(stringResource(R.string.gender)), values.gender?.let { stringResource(it.titleRes) })
    } else {
        PickerField(
            label = required(stringResource(R.string.gender)),
            value = values.gender?.let { stringResource(it.titleRes) },
            onClick = { viewModel.openSheet(EmployeeFormSheet.GenderList) },
            onClear = null,
        )
    }
    PickerField(
        label = required(stringResource(R.string.date_of_birth)),
        value = values.dateOfBirth?.format(dayFormat),
        onClick = { viewModel.openDatePicker(EmployeeDateField.BIRTH) },
        onClear = null,
        iconRes = R.drawable.ic_calendar,
    )
    Row(horizontalArrangement = Arrangement.spacedBy(Spacing.medium)) {
        MahamTextField(
            state = viewModel.input(EmployeeFormField.HEIGHT),
            label = stringResource(R.string.height),
            placeholder = stringResource(R.string.enter_height),
            error = errorOf(state, EmployeeFormField.HEIGHT),
            modifier = Modifier.weight(1f),
            enabled = !state.locksPersonalDetails,
            inputTransformation = measureInput,
            keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Decimal),
        )
        MahamTextField(
            state = viewModel.input(EmployeeFormField.WEIGHT),
            label = stringResource(R.string.weight),
            placeholder = stringResource(R.string.enter_weight),
            error = errorOf(state, EmployeeFormField.WEIGHT),
            modifier = Modifier.weight(1f),
            enabled = !state.locksPersonalDetails,
            inputTransformation = measureInput,
            keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Decimal),
        )
    }
}

/** The permanent address, or the present one with "Same as permanent address". */
@Composable
private fun AddressFields(kind: EmployeeAddressKind, state: EmployeeFormUiState, viewModel: EmployeeFormViewModel) {
    val isPermanent = kind == EmployeeAddressKind.PERMANENT
    val locked = !isPermanent && state.values.sameAsPermanent
    val address = state.address(kind)
    Text(
        text = if (isPermanent) required(stringResource(R.string.permanent_address)) else stringResource(R.string.present_address_label),
        modifier = Modifier.padding(top = Spacing.small).semantics { heading() },
        style = MaterialTheme.typography.titleMedium,
        fontWeight = FontWeight.Bold,
    )
    if (!isPermanent) {
        SwitchRow(
            label = stringResource(R.string.same_as_permanent_address),
            checked = state.values.sameAsPermanent,
            onCheckedChange = viewModel::setSameAsPermanent,
        )
    }
    MahamTextField(
        state = if (isPermanent || locked) viewModel.input(EmployeeFormField.ADDRESS) else viewModel.presentLine,
        label = required(stringResource(R.string.address_label), isPermanent),
        placeholder = stringResource(if (isPermanent) R.string.permanent_please_enter_address else R.string.present_please_enter_address),
        error = if (isPermanent) errorOf(state, EmployeeFormField.ADDRESS) else null,
        enabled = !locked,
        maxLength = EmployeeRules.ADDRESS_LIMIT,
    )
    val countryLabel = required(stringResource(R.string.country), isPermanent)
    val stateText = address.stateName.ifEmpty { null }
        ?: if (address.hasCountry && address.hasNoStates) stringResource(R.string.this_country_has_no_state) else null
    val cityText = address.cityName.ifEmpty { null }
        ?: if (address.hasCountry && address.hasNoCities) stringResource(R.string.this_state_has_no_city) else null
    if (locked) {
        LockedField(countryLabel, address.countryName.ifEmpty { null })
        LockedField(stringResource(R.string.state), stateText)
        LockedField(stringResource(R.string.city), cityText)
        return
    }
    PickerField(
        label = countryLabel,
        value = address.countryName.ifEmpty { null },
        onClick = { viewModel.openSheet(EmployeeFormSheet.Place(kind, PlaceLevel.COUNTRY)) },
        onClear = null,
    )
    PickerField(
        label = stringResource(R.string.state),
        value = stateText,
        onClick = {
            when {
                address.canChooseState -> viewModel.openSheet(EmployeeFormSheet.Place(kind, PlaceLevel.STATE))
                // The country's states are still being read, or it has none.
                address.countryId == null -> viewModel.explainPlace(PlaceLevel.STATE)
            }
        },
        onClear = null,
    )
    PickerField(
        label = stringResource(R.string.city),
        value = cityText,
        onClick = {
            when {
                address.canChooseCity -> viewModel.openSheet(EmployeeFormSheet.Place(kind, PlaceLevel.CITY))
                address.stateName.isEmpty() && !address.hasNoCities -> viewModel.explainPlace(PlaceLevel.CITY)
            }
        },
        onClear = null,
    )
}

/** Nationality, site, leave policy, employee number and join date. */
@Composable
private fun WorkFields(state: EmployeeFormUiState, viewModel: EmployeeFormViewModel) {
    val values = state.values
    val dayFormat = rememberDayFormat()
    val numberInput = remember { FilteredInput(EmployeeRules::employeeNumberInput) }
    SectionTitle(R.string.professional_details)
    PickerField(
        label = required(stringResource(R.string.nationality_label)),
        value = state.nationalityTitle,
        onClick = { viewModel.openSheet(EmployeeFormSheet.NationalityList) },
        onClear = null,
    )
    if (state.showsSiteField) {
        PickerField(
            label = required(stringResource(R.string.site)),
            value = state.siteTitle,
            onClick = { viewModel.openSheet(EmployeeFormSheet.SiteList) },
            onClear = null,
        )
    } else {
        // A change keeps the employee at their site.
        LockedField(required(stringResource(R.string.site)), state.siteTitle)
    }
    Box {
        PickerField(
            label = required(stringResource(R.string.leave_policy)),
            value = state.policyTitle,
            onClick = { viewModel.openSheet(EmployeeFormSheet.PolicyList) },
            onClear = null,
        )
        if (state.isCheckingPolicy) {
            CircularProgressIndicator(
                modifier = Modifier.align(Alignment.CenterEnd).padding(end = Spacing.normal).size(20.dp),
                strokeWidth = 2.dp,
            )
        }
    }
    MahamTextField(
        state = viewModel.input(EmployeeFormField.EMPLOYEE_NUMBER),
        label = required(stringResource(R.string.employee_id_label), state.isEditing),
        placeholder = stringResource(R.string.enter_employee_id),
        error = errorOf(state, EmployeeFormField.EMPLOYEE_NUMBER),
        inputTransformation = numberInput,
        keyboardOptions = KeyboardOptions(capitalization = KeyboardCapitalization.Characters),
        textDirection = TextDirection.Ltr,
    )
    val joinLabel = required(stringResource(R.string.join_date))
    if (state.locksPersonalDetails) {
        LockedField(joinLabel, values.joinDate?.format(dayFormat))
    } else {
        PickerField(
            label = joinLabel,
            value = values.joinDate?.format(dayFormat),
            onClick = { viewModel.openDatePicker(EmployeeDateField.JOIN) },
            onClear = null,
            iconRes = R.drawable.ic_calendar,
        )
    }
}

/** Passport, civil ID and driving licence with their expiry dates. */
@Composable
private fun IdentityFields(state: EmployeeFormUiState, viewModel: EmployeeFormViewModel) {
    val values = state.values
    val passportInput = remember { FilteredInput(EmployeeRules::passportInput) }
    val licenceInput = remember { FilteredInput(EmployeeRules::drivingLicenceInput) }
    SectionTitle(R.string.identification_documents)
    MahamTextField(
        state = viewModel.input(EmployeeFormField.PASSPORT_NUMBER),
        label = stringResource(R.string.passport_number),
        placeholder = stringResource(R.string.enter_passport_number),
        error = errorOf(state, EmployeeFormField.PASSPORT_NUMBER),
        inputTransformation = passportInput,
        keyboardOptions = KeyboardOptions(capitalization = KeyboardCapitalization.Characters),
        textDirection = TextDirection.Ltr,
    )
    ExpiryField(
        state = state,
        viewModel = viewModel,
        field = EmployeeDateField.PASSPORT_EXPIRY,
        label = required(stringResource(R.string.passport_expiry_date), values.passportNumber.isNotBlank()),
        error = errorOf(state, EmployeeFormField.PASSPORT_EXPIRY),
    )
    MahamTextField(
        state = viewModel.input(EmployeeFormField.CIVIL_ID),
        label = stringResource(R.string.civil_id_label),
        placeholder = stringResource(R.string.enter_civil_id),
        error = errorOf(state, EmployeeFormField.CIVIL_ID),
        inputTransformation = DigitsOnly,
        maxLength = EmployeeRules.CIVIL_ID_LENGTH,
        keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Number),
        textDirection = TextDirection.Ltr,
    )
    ExpiryField(
        state = state,
        viewModel = viewModel,
        field = EmployeeDateField.CIVIL_ID_EXPIRY,
        label = required(stringResource(R.string.civil_id_expiry_date_label), values.civilId.isNotBlank()),
        error = errorOf(state, EmployeeFormField.CIVIL_ID_EXPIRY),
    )
    if (values.needsCivilIdOrPassport) FormWarning(stringResource(R.string.civil_id_or_passport_required_error))
    MahamTextField(
        state = viewModel.input(EmployeeFormField.DRIVING_LICENCE),
        label = stringResource(R.string.driving_licence_number),
        placeholder = stringResource(R.string.enter_driving_licence_number),
        error = errorOf(state, EmployeeFormField.DRIVING_LICENCE),
        inputTransformation = licenceInput,
        keyboardOptions = KeyboardOptions(capitalization = KeyboardCapitalization.Characters),
        textDirection = TextDirection.Ltr,
    )
    ExpiryField(state, viewModel, EmployeeDateField.LICENCE_EXPIRY, stringResource(R.string.driving_licence_expiry_date), error = null)
}

@Composable
private fun ExpiryField(state: EmployeeFormUiState, viewModel: EmployeeFormViewModel, field: EmployeeDateField, label: String, error: String?) {
    val dayFormat = rememberDayFormat()
    PickerField(
        label = label,
        value = state.dateOf(field)?.format(dayFormat),
        onClick = { viewModel.openDatePicker(field) },
        onClear = { viewModel.clearDate(field) },
        iconRes = R.drawable.ic_calendar,
        error = error,
    )
}

/** Qualification, experience, days off, asset returns, notes and files. */
@OptIn(ExperimentalLayoutApi::class)
@Composable
private fun ExtraFields(state: EmployeeFormUiState, viewModel: EmployeeFormViewModel, onOpenFile: (AttachmentItem) -> Unit) {
    MahamTextField(
        state = viewModel.input(EmployeeFormField.QUALIFICATION),
        label = stringResource(R.string.qualification),
        placeholder = stringResource(R.string.enter_qualification),
        error = errorOf(state, EmployeeFormField.QUALIFICATION),
        maxLength = EmployeeRules.QUALIFICATION_LIMIT,
    )
    MahamTextField(
        state = viewModel.input(EmployeeFormField.EXPERIENCE),
        label = stringResource(R.string.experience),
        placeholder = stringResource(R.string.enter_experience),
        error = errorOf(state, EmployeeFormField.EXPERIENCE),
        inputTransformation = DigitsOnly,
        maxLength = EmployeeRules.EXPERIENCE_DIGITS,
        keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Number),
    )
    Column(verticalArrangement = Arrangement.spacedBy(Spacing.small)) {
        Text(stringResource(R.string.week_off), style = MaterialTheme.typography.labelMedium, color = MaterialTheme.colorScheme.onSurfaceVariant)
        FlowRow(
            modifier = Modifier.selectableGroup(),
            horizontalArrangement = Arrangement.spacedBy(Spacing.medium),
            verticalArrangement = Arrangement.spacedBy(Spacing.small),
        ) {
            weekDayNames.forEachIndexed { day, name ->
                FilterChip(
                    selected = day in state.values.weekOffDays,
                    onClick = { viewModel.toggleWeekOff(day) },
                    label = { Text(stringResource(name), style = MaterialTheme.typography.bodyLarge) },
                    modifier = Modifier.heightIn(min = Sizes.touchTarget),
                )
            }
        }
        Text(stringResource(R.string.employee_week_off_hint), style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
    }
    SwitchRow(
        label = stringResource(R.string.can_return_assets),
        checked = state.values.assetReturnEnabled,
        onCheckedChange = viewModel::setAssetReturn,
        note = stringResource(R.string.can_return_assets_note),
    )
    MahamTextField(
        state = viewModel.input(EmployeeFormField.NOTES),
        label = stringResource(R.string.notes),
        placeholder = stringResource(R.string.enter_notes),
        error = errorOf(state, EmployeeFormField.NOTES),
        lineLimits = TextFieldLineLimits.MultiLine(minHeightInLines = 3, maxHeightInLines = 6),
        maxLength = EmployeeRules.NOTES_LIMIT,
        keyboardOptions = KeyboardOptions(capitalization = KeyboardCapitalization.Sentences),
    )
    RecordFilesField(
        label = stringResource(R.string.employee_documents),
        stored = state.storedDocuments,
        picked = state.newFiles,
        fileUrl = viewModel::fileUrl,
        canAdd = !state.isBusy && EmployeeRules.DOCUMENTS.hasRoom(state.fileCount),
        onAdd = viewModel::openFileSource,
        onOpen = onOpenFile,
        onRemoveStored = viewModel::removeStoredDocument,
        onRemovePicked = viewModel::removeNewFile,
    )
}

@Composable
private fun FormSheet(
    sheet: EmployeeFormSheet,
    state: EmployeeFormUiState,
    viewModel: EmployeeFormViewModel,
    filePicker: FilePicker,
) {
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
        EmployeeFormSheet.GenderList -> MahamBottomSheet(onDismiss = viewModel::dismissSheet, title = stringResource(R.string.select_gender)) {
            Column(modifier = Modifier.selectableGroup()) {
                EmployeeFormRules.genders.forEach { gender ->
                    ChoiceRow(label = stringResource(gender.titleRes), selected = state.values.gender == gender, onClick = { viewModel.chooseGender(gender) })
                }
            }
        }
        EmployeeFormSheet.NationalityList -> OptionSheet(viewModel) {
            OptionPage(
                title = stringResource(R.string.nationality_label),
                options = state.nationalityNames,
                label = { it },
                isSelected = { it == state.nationalityTitle },
                emptyText = noData,
                searchable = true,
                onPick = viewModel::chooseNationality,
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
        EmployeeFormSheet.MobileCountry -> CountryPickerSheet(onSelect = viewModel::chooseMobileCountry, onDismiss = viewModel::dismissSheet)
        EmployeeFormSheet.FileSource -> RecordFileSourceSheet(filePicker, EmployeeRules.DOCUMENTS, onDismiss = viewModel::dismissSheet)
        is EmployeeFormSheet.Place -> OptionSheet(viewModel) {
            val address = state.address(sheet.kind)
            when (sheet.level) {
                PlaceLevel.COUNTRY -> OptionPage(
                    title = stringResource(R.string.country_list),
                    options = EmployeeFormRules.countryChoices(state.countries),
                    label = { it.name.orEmpty() },
                    isSelected = { it.id == address.countryId },
                    emptyText = noData,
                    searchable = true,
                    onPick = { viewModel.chooseCountry(sheet.kind, it) },
                    onBack = viewModel::dismissSheet,
                )
                PlaceLevel.STATE -> OptionPage(
                    title = stringResource(R.string.state_list),
                    options = address.states.orEmpty(),
                    label = { it.name.orEmpty() },
                    isSelected = { it.id == address.stateId },
                    emptyText = noData,
                    searchable = true,
                    onPick = { place -> place.id?.let { viewModel.chooseState(sheet.kind, it) } },
                    onBack = viewModel::dismissSheet,
                )
                PlaceLevel.CITY -> OptionPage(
                    title = stringResource(R.string.city_list),
                    options = address.cities.orEmpty(),
                    label = { it.name.orEmpty() },
                    isSelected = { it.id == address.cityId },
                    emptyText = noData,
                    searchable = true,
                    onPick = { place -> place.id?.let { viewModel.chooseCity(sheet.kind, it) } },
                    onBack = viewModel::dismissSheet,
                )
            }
        }
    }
}

@Composable
private fun OptionSheet(viewModel: EmployeeFormViewModel, content: @Composable () -> Unit) {
    MahamBottomSheet(onDismiss = viewModel::dismissSheet, scrollsContent = false) { content() }
}

/**
 * "Change Leave Policy": the employee's balances now, the days each type of the new policy
 * gives, which can be changed, and the types the new policy drops.
 */
@Composable
private fun PolicyChangeSheet(change: LeavePolicyChange, isConfirming: Boolean, viewModel: EmployeeFormViewModel) {
    val daysInput = remember { FilteredInput(EmployeeRules::daysInput) }
    MahamBottomSheet(onDismiss = viewModel::dismissPolicyChange, title = stringResource(R.string.change_leave_policy)) {
        Column(modifier = Modifier.padding(horizontal = Spacing.normal), verticalArrangement = Arrangement.spacedBy(Spacing.medium)) {
            Text(
                stringResource(R.string.change_leave_policy_desc, change.policy.policyName.orEmpty()),
                style = MaterialTheme.typography.bodyMedium,
                color = MaterialTheme.colorScheme.onSurfaceVariant,
            )
            PolicyHeading(stringResource(R.string.current_balances))
            if (change.currentRows.isEmpty()) {
                Text(stringResource(R.string.no_leave_balances_found), style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
            } else {
                change.currentRows.forEach { BalanceRow(it) }
            }
            PolicyHeading(stringResource(R.string.new_allocations))
            change.allocations.forEach { allocation ->
                val field = viewModel.policyDays[allocation.code] ?: return@forEach
                val paid = allocation.isPaid?.let { stringResource(if (it) R.string.leave_paid_short else R.string.leave_unpaid_short) }
                val name = if (allocation.name.isEmpty()) allocation.code else "${allocation.name} (${allocation.code})"
                MahamTextField(
                    state = field,
                    label = paid?.let { "$name · $it" } ?: name,
                    placeholder = stringResource(R.string.allocated_days),
                    error = if (change.exceedsYear(allocation.code)) stringResource(R.string.please_enter_a_value_less_than_the_maximum_number_of) else null,
                    enabled = !isConfirming,
                    inputTransformation = daysInput,
                    keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Decimal),
                )
            }
            if (change.removedRows.isNotEmpty()) {
                PolicyHeading(stringResource(R.string.removed_from_new_policy))
                Text(stringResource(R.string.removed_from_new_policy_desc), style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
                change.removedRows.forEach { BalanceRow(it) }
            }
            PrimaryButton(
                text = stringResource(R.string.confirm_policy_change),
                onClick = viewModel::confirmPolicyChange,
                modifier = Modifier.fillMaxWidth(),
                enabled = change.isValid || isConfirming,
                loading = isConfirming,
                leadingIcon = painterResource(R.drawable.ic_tick),
            )
            SecondaryButton(
                text = stringResource(R.string.cancel),
                onClick = viewModel::dismissPolicyChange,
                modifier = Modifier.fillMaxWidth(),
                enabled = !isConfirming,
            )
        }
    }
}

@Composable
private fun PolicyHeading(text: String) {
    Text(text, modifier = Modifier.semantics { heading() }, style = MaterialTheme.typography.titleSmall, fontWeight = FontWeight.Bold)
}

/** One leave type of a balance list: its name and code, what was taken, and what is left of the total. */
@Composable
private fun BalanceRow(row: LeavePolicyBalanceRow) {
    Column(
        modifier = Modifier
            .fillMaxWidth()
            .background(MaterialTheme.colorScheme.surfaceContainerHighest.copy(alpha = 0.5f), MaterialTheme.shapes.medium)
            .padding(Spacing.medium)
            .semantics(mergeDescendants = true) {},
        verticalArrangement = Arrangement.spacedBy(Spacing.xSmall),
    ) {
        Text(if (row.code.isEmpty()) row.name else "${row.name} (${row.code})", style = MaterialTheme.typography.labelLarge)
        DetailRow(stringResource(R.string.leave_balance_taken), formatDays(row.taken))
        DetailRow(stringResource(R.string.remaining_total), "${formatDays(row.remaining)} / ${formatDays(row.allocated)}")
    }
}
