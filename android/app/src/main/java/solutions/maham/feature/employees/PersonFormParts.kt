package solutions.maham.feature.employees

import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.selection.selectableGroup
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.foundation.text.input.TextFieldLineLimits
import androidx.compose.foundation.text.input.TextFieldState
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.remember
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
import java.time.LocalDate
import java.time.format.DateTimeFormatter
import solutions.maham.R
import solutions.maham.core.country.Country
import solutions.maham.core.employee.EmployeeAddress
import solutions.maham.core.employee.EmployeeAddressKind
import solutions.maham.core.employee.EmployeeChoice
import solutions.maham.core.employee.EmployeeFieldError
import solutions.maham.core.employee.EmployeeFormField
import solutions.maham.core.employee.EmployeeFormRules
import solutions.maham.core.employee.EmployeeFormValues
import solutions.maham.core.employee.EmployeeRules
import solutions.maham.core.employee.LeavePolicyBalanceRow
import solutions.maham.core.employee.LeavePolicyChange
import solutions.maham.core.model.AttachedFile
import solutions.maham.core.profile.Gender
import solutions.maham.core.profile.Nationality
import solutions.maham.core.task.LocalFile
import solutions.maham.designsystem.component.AttachmentItem
import solutions.maham.designsystem.component.Avatar
import solutions.maham.designsystem.component.ChoiceChip
import solutions.maham.designsystem.component.ChoiceChips
import solutions.maham.designsystem.component.ChoiceRow
import solutions.maham.designsystem.component.CountryCodeButton
import solutions.maham.designsystem.component.CountryPickerSheet
import solutions.maham.designsystem.component.DayPickerDialog
import solutions.maham.designsystem.component.DetailRow
import solutions.maham.designsystem.component.DigitsOnly
import solutions.maham.designsystem.component.MahamBottomSheet
import solutions.maham.designsystem.component.MahamPasswordField
import solutions.maham.designsystem.component.MahamTextField
import solutions.maham.designsystem.component.OptionPage
import solutions.maham.designsystem.component.PickerField
import solutions.maham.designsystem.component.PrimaryButton
import solutions.maham.designsystem.component.SecondaryButton
import solutions.maham.designsystem.component.SwitchRow
import solutions.maham.designsystem.component.errorAnchor
import solutions.maham.designsystem.text.asString
import solutions.maham.designsystem.text.currentLocale
import solutions.maham.designsystem.theme.Spacing
import solutions.maham.feature.complaints.RecordFileSourceSheet
import solutions.maham.feature.complaints.RecordFilesField
import solutions.maham.feature.editprofile.SectionTitle
import solutions.maham.feature.leave.formatDays
import solutions.maham.platform.FilePicker

/*
 * The parts the employee and site supervisor forms share: the picture, the contact and
 * personal fields, the two addresses, the identity documents, the days off, the files, the
 * pickers of those fields and the change of leave policy.
 */

/** What the shared parts read of a form. */
internal interface PersonFormState {
    val isEditing: Boolean
    val person: EmployeeFormValues
    val isBusy: Boolean
    val photoUrl: String?
    val isProcessingPhoto: Boolean
    val countries: List<Nationality>
    val nationalityNames: List<String>
    val nationalityTitle: String?
    val storedDocuments: List<AttachedFile>
    val newFiles: List<LocalFile>
    val fileCount: Int
    val today: LocalDate

    /** The message under [field], once the user changed it. */
    fun error(field: EmployeeFormField): EmployeeFieldError?

    /** Whether the picker of [choice] says it is required: it is empty and a tap on the unfinished form asked. */
    fun missing(choice: EmployeeChoice): Boolean

    fun address(kind: EmployeeAddressKind): EmployeeAddress

    fun dateOf(field: EmployeeDateField): LocalDate?

    fun range(field: EmployeeDateField): ClosedRange<LocalDate>
}

/** What the shared parts do with a form. */
internal interface PersonFormActions {
    fun input(field: EmployeeFormField): TextFieldState

    /** The present address line while "Same as permanent address" is off. */
    val presentLine: TextFieldState

    /** The days of each type of the new policy while "Change Leave Policy" is open. */
    val policyDays: Map<String, TextFieldState>

    fun openSheet(sheet: EmployeeFormSheet)

    fun dismissSheet()

    fun chooseGender(gender: Gender)

    fun chooseNationality(name: String)

    fun chooseMobileCountry(country: Country)

    fun openDatePicker(field: EmployeeDateField)

    fun dismissDatePicker()

    fun chooseDate(date: LocalDate)

    fun clearDate(field: EmployeeDateField)

    fun setSameAsPermanent(isOn: Boolean)

    fun chooseCountry(kind: EmployeeAddressKind, country: Nationality)

    fun chooseState(kind: EmployeeAddressKind, id: String)

    fun chooseCity(kind: EmployeeAddressKind, id: String)

    fun explainPlace(level: PlaceLevel)

    fun toggleWeekOff(day: Int)

    fun openFileSource()

    fun removeNewFile(file: LocalFile)

    fun removeStoredDocument(file: AttachedFile)

    fun fileUrl(path: String): String?

    fun confirmPolicyChange()

    fun dismissPolicyChange()
}

/** "Label *" for a field that must be filled in. */
internal fun requiredLabel(label: String, isRequired: Boolean = true): String = if (isRequired) "$label *" else label

@Composable
private fun PersonFormState.errorText(field: EmployeeFormField): String? = error(field)?.message()?.asString()

/** The message under the picker of [choice] while it is [PersonFormState.missing]. */
@Composable
internal fun PersonFormState.choiceError(choice: EmployeeChoice): String? = if (missing(choice)) stringResource(choice.messageRes) else null

private val EmployeeChoice.messageRes: Int
    get() = when (this) {
        EmployeeChoice.COUNTRY -> R.string.please_select_country
        EmployeeChoice.STATE -> R.string.please_select_state
        EmployeeChoice.CITY -> R.string.please_select_city
        EmployeeChoice.SITE -> R.string.please_select_site
        EmployeeChoice.BIRTH_DATE, EmployeeChoice.JOIN_DATE -> R.string.please_select_date
        EmployeeChoice.EMPLOYEE_TYPE, EmployeeChoice.GENDER, EmployeeChoice.NATIONALITY, EmployeeChoice.LEAVE_POLICY ->
            R.string.error_extra_input_required
    }

/** Days as the forms write them, `2026-12-07`. */
@Composable
internal fun rememberFormDayFormat(): DateTimeFormatter {
    val locale = currentLocale
    return remember(locale) { DateTimeFormatter.ofPattern("yyyy-MM-dd", locale) }
}

/** The picture, taken from the library, with a worded button to change it. */
@Composable
internal fun PersonPhotoHeader(state: PersonFormState, onChange: () -> Unit) {
    // A worded button under the picture, not a small badge on it, so the change is easy to find and hit.
    Column(
        modifier = Modifier.fillMaxWidth(),
        horizontalAlignment = Alignment.CenterHorizontally,
        verticalArrangement = Arrangement.spacedBy(Spacing.medium),
    ) {
        Box(contentAlignment = Alignment.Center) {
            Avatar(name = state.person.name, imageUrl = state.photoUrl, size = 96.dp)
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

/** What the company must add or fix before the form can be saved: the [items] between an [intro] and a [footer]. */
@Composable
internal fun PrerequisiteBanner(items: List<String>, intro: String, footer: String) {
    val colors = MaterialTheme.colorScheme
    // What the company must add first keeps the form from being saved: a tap on its button scrolls here.
    Row(
        modifier = errorAnchor(hasError = true)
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
            Text(intro, style = MaterialTheme.typography.bodySmall)
            items.forEach { item -> Text("• $item", style = MaterialTheme.typography.bodySmall) }
            Text(footer, style = MaterialTheme.typography.bodySmall, color = colors.onSurfaceVariant)
        }
    }
}

/**
 * A line under a group of fields that asks for one of two of them. Like a field's message, a tap
 * on the unfinished form scrolls to it.
 */
@Composable
internal fun FormWarning(text: String) {
    Text(text, modifier = errorAnchor(hasError = true), style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.error)
}

/** Name, email, mobile with its country and, for a new account, the password. */
@Composable
internal fun PersonContactFields(state: PersonFormState, actions: PersonFormActions, namePlaceholder: String) {
    val values = state.person
    MahamTextField(
        state = actions.input(EmployeeFormField.NAME),
        label = requiredLabel(stringResource(R.string.full_name)),
        placeholder = namePlaceholder,
        error = state.errorText(EmployeeFormField.NAME),
        keyboardOptions = KeyboardOptions(capitalization = KeyboardCapitalization.Words),
    )
    MahamTextField(
        state = actions.input(EmployeeFormField.EMAIL),
        label = stringResource(R.string.email_address),
        placeholder = stringResource(R.string.enter_your_email_address),
        error = state.errorText(EmployeeFormField.EMAIL),
        keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Email),
        textDirection = TextDirection.Ltr,
    )
    MahamTextField(
        state = actions.input(EmployeeFormField.MOBILE),
        label = stringResource(R.string.mobile_number),
        placeholder = stringResource(R.string.enter_mobile_number),
        error = state.errorText(EmployeeFormField.MOBILE),
        leadingIcon = { CountryCodeButton(country = values.mobile.country, onClick = { actions.openSheet(EmployeeFormSheet.MobileCountry) }) },
        inputTransformation = DigitsOnly,
        maxLength = EmployeeRules.MOBILE_LIMIT,
        keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Number),
        textDirection = TextDirection.Ltr,
    )
    if (values.needsMobileOrEmail) FormWarning(stringResource(R.string.mobile_or_email_required_error))
    if (!state.isEditing) {
        MahamPasswordField(
            state = actions.input(EmployeeFormField.PASSWORD),
            label = requiredLabel(stringResource(R.string.password)),
            placeholder = stringResource(R.string.enter_your_password),
            error = state.errorText(EmployeeFormField.PASSWORD),
        )
    }
}

/**
 * Gender and date of birth.
 *
 * @param locked a change of an employee keeps the gender, as the Flutter form does.
 */
@Composable
internal fun PersonBodyFields(state: PersonFormState, actions: PersonFormActions, locked: Boolean) {
    val values = state.person
    val dayFormat = rememberFormDayFormat()
    if (locked) {
        LockedField(requiredLabel(stringResource(R.string.gender)), values.gender?.let { stringResource(it.titleRes) })
    } else {
        PickerField(
            label = requiredLabel(stringResource(R.string.gender)),
            value = values.gender?.let { stringResource(it.titleRes) },
            onClick = { actions.openSheet(EmployeeFormSheet.GenderList) },
            onClear = null,
            error = state.choiceError(EmployeeChoice.GENDER),
        )
    }
    PickerField(
        label = requiredLabel(stringResource(R.string.date_of_birth)),
        value = values.dateOfBirth?.format(dayFormat),
        onClick = { actions.openDatePicker(EmployeeDateField.BIRTH) },
        onClear = null,
        iconRes = R.drawable.ic_calendar,
        error = state.choiceError(EmployeeChoice.BIRTH_DATE),
    )
}

/**
 * Height and weight, side by side.
 *
 * @param locked a change of an employee keeps them, as the Flutter form does.
 */
@Composable
internal fun PersonMeasureFields(state: PersonFormState, actions: PersonFormActions, locked: Boolean) {
    val measureInput = remember { FilteredInput(EmployeeRules::measureInput) }
    Row(horizontalArrangement = Arrangement.spacedBy(Spacing.medium)) {
        MahamTextField(
            state = actions.input(EmployeeFormField.HEIGHT),
            label = stringResource(R.string.height),
            placeholder = stringResource(R.string.enter_height),
            error = state.errorText(EmployeeFormField.HEIGHT),
            modifier = Modifier.weight(1f),
            enabled = !locked,
            inputTransformation = measureInput,
            keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Decimal),
        )
        MahamTextField(
            state = actions.input(EmployeeFormField.WEIGHT),
            label = stringResource(R.string.weight),
            placeholder = stringResource(R.string.enter_weight),
            error = state.errorText(EmployeeFormField.WEIGHT),
            modifier = Modifier.weight(1f),
            enabled = !locked,
            inputTransformation = measureInput,
            keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Decimal),
        )
    }
}

/** The permanent address, or the present one with "Same as permanent address". */
@Composable
internal fun PersonAddressFields(kind: EmployeeAddressKind, state: PersonFormState, actions: PersonFormActions) {
    val isPermanent = kind == EmployeeAddressKind.PERMANENT
    val locked = !isPermanent && state.person.sameAsPermanent
    val address = state.address(kind)
    Text(
        text = if (isPermanent) requiredLabel(stringResource(R.string.permanent_address)) else stringResource(R.string.present_address_label),
        modifier = Modifier.padding(top = Spacing.small).semantics { heading() },
        style = MaterialTheme.typography.titleMedium,
        fontWeight = FontWeight.Bold,
    )
    if (!isPermanent) {
        SwitchRow(
            label = stringResource(R.string.same_as_permanent_address),
            checked = state.person.sameAsPermanent,
            onCheckedChange = actions::setSameAsPermanent,
            contentPadding = PaddingValues(vertical = Spacing.xSmall),
        )
    }
    MahamTextField(
        state = if (isPermanent || locked) actions.input(EmployeeFormField.ADDRESS) else actions.presentLine,
        label = requiredLabel(stringResource(R.string.address_label), isPermanent),
        placeholder = stringResource(if (isPermanent) R.string.permanent_please_enter_address else R.string.present_please_enter_address),
        error = if (isPermanent) state.errorText(EmployeeFormField.ADDRESS) else null,
        enabled = !locked,
        maxLength = EmployeeRules.ADDRESS_LIMIT,
    )
    PlaceFields(
        address = address,
        countryRequired = isPermanent,
        missing = if (isPermanent) address.missingPlace?.takeIf(state::missing) else null,
        locked = locked,
        onOpen = { level -> actions.openSheet(EmployeeFormSheet.Place(kind, level)) },
        onExplain = actions::explainPlace,
    )
}

/**
 * The country, state and city of an address, chosen from the server's lists. A state or city
 * that cannot be chosen yet explains why; a country without any says so in the field.
 *
 * @param missing the level a tap on the unfinished form found empty; its picker says so.
 */
@Composable
internal fun PlaceFields(
    address: EmployeeAddress,
    countryRequired: Boolean,
    locked: Boolean,
    missing: EmployeeChoice? = null,
    onOpen: (PlaceLevel) -> Unit,
    onExplain: (PlaceLevel) -> Unit,
) {
    val countryLabel = requiredLabel(stringResource(R.string.country), countryRequired)
    val stateText = address.stateName.ifEmpty { null }
        ?: if (address.hasCountry && address.hasNoStates) stringResource(R.string.this_country_has_no_state) else null
    val cityText = address.cityName.ifEmpty { null }
        ?: if (address.hasCountry && address.hasNoCities) stringResource(R.string.this_state_has_no_city) else null
    val missingText = missing?.let { stringResource(it.messageRes) }
    if (locked) {
        LockedField(countryLabel, address.countryName.ifEmpty { null })
        LockedField(stringResource(R.string.state), stateText)
        LockedField(stringResource(R.string.city), cityText)
        return
    }
    PickerField(
        label = countryLabel,
        value = address.countryName.ifEmpty { null },
        onClick = { onOpen(PlaceLevel.COUNTRY) },
        onClear = null,
        error = missingText.takeIf { missing == EmployeeChoice.COUNTRY },
    )
    PickerField(
        label = stringResource(R.string.state),
        value = stateText,
        onClick = {
            when {
                address.canChooseState -> onOpen(PlaceLevel.STATE)
                // The country's states are still being read, or it has none.
                address.countryId == null -> onExplain(PlaceLevel.STATE)
            }
        },
        onClear = null,
        error = missingText.takeIf { missing == EmployeeChoice.STATE },
    )
    PickerField(
        label = stringResource(R.string.city),
        value = cityText,
        onClick = {
            when {
                address.canChooseCity -> onOpen(PlaceLevel.CITY)
                address.stateName.isEmpty() && !address.hasNoCities -> onExplain(PlaceLevel.CITY)
            }
        },
        onClear = null,
        error = missingText.takeIf { missing == EmployeeChoice.CITY },
    )
}

/** Passport and civil ID with their expiry dates; one of the two is required. */
@Composable
internal fun PersonIdentityFields(state: PersonFormState, actions: PersonFormActions) {
    val values = state.person
    val passportInput = remember { FilteredInput(EmployeeRules::passportInput) }
    SectionTitle(R.string.identification_documents)
    MahamTextField(
        state = actions.input(EmployeeFormField.PASSPORT_NUMBER),
        label = stringResource(R.string.passport_number),
        placeholder = stringResource(R.string.enter_passport_number),
        error = state.errorText(EmployeeFormField.PASSPORT_NUMBER),
        inputTransformation = passportInput,
        keyboardOptions = KeyboardOptions(capitalization = KeyboardCapitalization.Characters),
        textDirection = TextDirection.Ltr,
    )
    ExpiryField(
        state = state,
        actions = actions,
        field = EmployeeDateField.PASSPORT_EXPIRY,
        label = requiredLabel(stringResource(R.string.passport_expiry_date), values.passportNumber.isNotBlank()),
        error = state.errorText(EmployeeFormField.PASSPORT_EXPIRY),
    )
    MahamTextField(
        state = actions.input(EmployeeFormField.CIVIL_ID),
        label = stringResource(R.string.civil_id_label),
        placeholder = stringResource(R.string.enter_civil_id),
        error = state.errorText(EmployeeFormField.CIVIL_ID),
        inputTransformation = DigitsOnly,
        maxLength = EmployeeRules.CIVIL_ID_LENGTH,
        keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Number),
        textDirection = TextDirection.Ltr,
    )
    ExpiryField(
        state = state,
        actions = actions,
        field = EmployeeDateField.CIVIL_ID_EXPIRY,
        label = requiredLabel(stringResource(R.string.civil_id_expiry_date_label), values.civilId.isNotBlank()),
        error = state.errorText(EmployeeFormField.CIVIL_ID_EXPIRY),
    )
    if (values.needsCivilIdOrPassport) FormWarning(stringResource(R.string.civil_id_or_passport_required_error))
}

/** The driving licence with its expiry date. */
@Composable
internal fun PersonLicenceFields(state: PersonFormState, actions: PersonFormActions) {
    val licenceInput = remember { FilteredInput(EmployeeRules::drivingLicenceInput) }
    MahamTextField(
        state = actions.input(EmployeeFormField.DRIVING_LICENCE),
        label = stringResource(R.string.driving_licence_number),
        placeholder = stringResource(R.string.enter_driving_licence_number),
        error = state.errorText(EmployeeFormField.DRIVING_LICENCE),
        inputTransformation = licenceInput,
        keyboardOptions = KeyboardOptions(capitalization = KeyboardCapitalization.Characters),
        textDirection = TextDirection.Ltr,
    )
    ExpiryField(state, actions, EmployeeDateField.LICENCE_EXPIRY, stringResource(R.string.driving_licence_expiry_date), error = null)
}

@Composable
private fun ExpiryField(state: PersonFormState, actions: PersonFormActions, field: EmployeeDateField, label: String, error: String?) {
    val dayFormat = rememberFormDayFormat()
    PickerField(
        label = label,
        value = state.dateOf(field)?.format(dayFormat),
        onClick = { actions.openDatePicker(field) },
        onClear = { actions.clearDate(field) },
        iconRes = R.drawable.ic_calendar,
        error = error,
    )
}

/** Qualification and years of experience, a plain number. */
@Composable
internal fun PersonQualificationFields(state: PersonFormState, actions: PersonFormActions) {
    MahamTextField(
        state = actions.input(EmployeeFormField.QUALIFICATION),
        label = stringResource(R.string.qualification),
        placeholder = stringResource(R.string.enter_qualification),
        error = state.errorText(EmployeeFormField.QUALIFICATION),
        maxLength = EmployeeRules.QUALIFICATION_LIMIT,
    )
    MahamTextField(
        state = actions.input(EmployeeFormField.EXPERIENCE),
        label = stringResource(R.string.experience),
        placeholder = stringResource(R.string.enter_experience),
        error = state.errorText(EmployeeFormField.EXPERIENCE),
        inputTransformation = DigitsOnly,
        maxLength = EmployeeRules.EXPERIENCE_DIGITS,
        keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Number),
    )
}

/** The days off, at most five, under a hint of the form's own words. */
@Composable
internal fun WeekOffField(selected: Set<Int>, hint: String, onToggle: (Int) -> Unit) {
    Column(verticalArrangement = Arrangement.spacedBy(Spacing.small)) {
        Text(stringResource(R.string.week_off), style = MaterialTheme.typography.labelMedium, color = MaterialTheme.colorScheme.onSurfaceVariant)
        ChoiceChips {
            weekDayNames.forEachIndexed { day, name ->
                ChoiceChip(label = stringResource(name), selected = day in selected, onClick = { onToggle(day) })
            }
        }
        Text(hint, style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
    }
}

@Composable
internal fun PersonNotesField(state: PersonFormState, actions: PersonFormActions) {
    MahamTextField(
        state = actions.input(EmployeeFormField.NOTES),
        label = stringResource(R.string.notes),
        placeholder = stringResource(R.string.enter_notes),
        error = state.errorText(EmployeeFormField.NOTES),
        lineLimits = TextFieldLineLimits.MultiLine(minHeightInLines = 3, maxHeightInLines = 6),
        maxLength = EmployeeRules.NOTES_LIMIT,
        keyboardOptions = KeyboardOptions(capitalization = KeyboardCapitalization.Sentences),
    )
}

/** The account's files: pictures and PDFs, six of at most 30 MB. */
@Composable
internal fun PersonFilesField(label: String, state: PersonFormState, actions: PersonFormActions, onOpenFile: (AttachmentItem) -> Unit) {
    RecordFilesField(
        label = label,
        stored = state.storedDocuments,
        picked = state.newFiles,
        fileUrl = actions::fileUrl,
        canAdd = !state.isBusy && EmployeeRules.DOCUMENTS.hasRoom(state.fileCount),
        onAdd = actions::openFileSource,
        onOpen = onOpenFile,
        onRemoveStored = actions::removeStoredDocument,
        onRemovePicked = actions::removeNewFile,
    )
}

/** The day picker of a date field: the form's ranges, widened to take in a stored date. */
@Composable
internal fun PersonDatePicker(field: EmployeeDateField, state: PersonFormState, actions: PersonFormActions) {
    val range = state.range(field)
    DayPickerDialog(
        selected = state.dateOf(field),
        earliest = range.start,
        latest = range.endInclusive,
        onPick = actions::chooseDate,
        onDismiss = actions::dismissDatePicker,
        // An empty birthday starts at the latest day allowed; any other date at today.
        initial = if (field == EmployeeDateField.BIRTH) range.endInclusive else state.today.coerceIn(range.start, range.endInclusive),
    )
}

/**
 * The pickers both forms have: gender, nationality, the mobile's country, the source of a file,
 * and the places of an address. Returns false for a sheet of the form's own.
 */
@Composable
internal fun PersonFormSheet(sheet: EmployeeFormSheet, state: PersonFormState, actions: PersonFormActions, filePicker: FilePicker): Boolean {
    val noData = stringResource(R.string.no_data_found)
    when (sheet) {
        EmployeeFormSheet.GenderList -> MahamBottomSheet(onDismiss = actions::dismissSheet, title = stringResource(R.string.select_gender)) {
            Column(modifier = Modifier.selectableGroup()) {
                EmployeeFormRules.genders.forEach { gender ->
                    ChoiceRow(label = stringResource(gender.titleRes), selected = state.person.gender == gender, onClick = { actions.chooseGender(gender) })
                }
            }
        }
        EmployeeFormSheet.NationalityList -> OptionSheet(actions) {
            OptionPage(
                title = stringResource(R.string.nationality_label),
                options = state.nationalityNames,
                label = { it },
                isSelected = { it == state.nationalityTitle },
                emptyText = noData,
                searchable = true,
                onPick = actions::chooseNationality,
                onBack = actions::dismissSheet,
            )
        }
        EmployeeFormSheet.MobileCountry -> CountryPickerSheet(onSelect = actions::chooseMobileCountry, onDismiss = actions::dismissSheet)
        EmployeeFormSheet.FileSource -> RecordFileSourceSheet(filePicker, EmployeeRules.DOCUMENTS, onDismiss = actions::dismissSheet)
        is EmployeeFormSheet.Place -> OptionSheet(actions) {
            PlaceOptionPage(
                level = sheet.level,
                address = state.address(sheet.kind),
                countries = state.countries,
                onCountry = { actions.chooseCountry(sheet.kind, it) },
                onState = { actions.chooseState(sheet.kind, it) },
                onCity = { actions.chooseCity(sheet.kind, it) },
                onBack = actions::dismissSheet,
            )
        }
        else -> return false
    }
    return true
}

/** The list of countries, of the chosen country's states, or of the chosen state's cities. */
@Composable
internal fun PlaceOptionPage(
    level: PlaceLevel,
    address: EmployeeAddress,
    countries: List<Nationality>,
    onCountry: (Nationality) -> Unit,
    onState: (String) -> Unit,
    onCity: (String) -> Unit,
    onBack: () -> Unit,
) {
    val noData = stringResource(R.string.no_data_found)
    when (level) {
        PlaceLevel.COUNTRY -> OptionPage(
            title = stringResource(R.string.country_list),
            options = EmployeeFormRules.countryChoices(countries),
            label = { it.name.orEmpty() },
            isSelected = { it.id == address.countryId },
            emptyText = noData,
            searchable = true,
            onPick = onCountry,
            onBack = onBack,
        )
        PlaceLevel.STATE -> OptionPage(
            title = stringResource(R.string.state_list),
            options = address.states.orEmpty(),
            label = { it.name.orEmpty() },
            isSelected = { it.id == address.stateId },
            emptyText = noData,
            searchable = true,
            onPick = { place -> place.id?.let(onState) },
            onBack = onBack,
        )
        PlaceLevel.CITY -> OptionPage(
            title = stringResource(R.string.city_list),
            options = address.cities.orEmpty(),
            label = { it.name.orEmpty() },
            isSelected = { it.id == address.cityId },
            emptyText = noData,
            searchable = true,
            onPick = { place -> place.id?.let(onCity) },
            onBack = onBack,
        )
    }
}

@Composable
internal fun OptionSheet(actions: PersonFormActions, content: @Composable () -> Unit) {
    MahamBottomSheet(onDismiss = actions::dismissSheet, scrollsContent = false) { content() }
}

/**
 * "Change Leave Policy": the account's balances now, the days each type of the new policy
 * gives, which can be changed, and the types the new policy drops.
 */
@Composable
internal fun PolicyChangeSheet(change: LeavePolicyChange, isConfirming: Boolean, actions: PersonFormActions) {
    val daysInput = remember { FilteredInput(EmployeeRules::daysInput) }
    MahamBottomSheet(onDismiss = actions::dismissPolicyChange, title = stringResource(R.string.change_leave_policy)) {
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
                val field = actions.policyDays[allocation.code] ?: return@forEach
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
                onClick = actions::confirmPolicyChange,
                modifier = Modifier.fillMaxWidth(),
                enabled = change.isValid || isConfirming,
                loading = isConfirming,
                leadingIcon = painterResource(R.drawable.ic_tick),
                // The days over a year already say so under their fields; a tap points at them.
                onIncomplete = {},
            )
            SecondaryButton(
                text = stringResource(R.string.cancel),
                onClick = actions::dismissPolicyChange,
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
