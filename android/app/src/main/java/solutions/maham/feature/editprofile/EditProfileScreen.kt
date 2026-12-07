package solutions.maham.feature.editprofile

import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.PickVisualMediaRequest
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.consumeWindowInsets
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.widthIn
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.selection.selectableGroup
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.foundation.text.input.InputTransformation
import androidx.compose.foundation.text.input.TextFieldBuffer
import androidx.compose.foundation.text.input.TextFieldState
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.rememberUpdatedState
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.semantics.heading
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.KeyboardCapitalization
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.text.style.TextDirection
import androidx.compose.ui.unit.dp
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import java.time.LocalDate
import java.time.format.DateTimeFormatter
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.launch
import kotlinx.coroutines.withContext
import solutions.maham.R
import solutions.maham.core.profile.CredentialKind
import solutions.maham.core.profile.Gender
import solutions.maham.core.profile.ProfileField
import solutions.maham.core.profile.ProfileFormKind
import solutions.maham.core.profile.pickerNames
import solutions.maham.designsystem.component.Avatar
import solutions.maham.designsystem.component.ChoiceRow
import solutions.maham.designsystem.component.CountryCodeButton
import solutions.maham.designsystem.component.CountryPickerSheet
import solutions.maham.designsystem.component.DayPickerDialog
import solutions.maham.designsystem.component.DigitsOnly
import solutions.maham.designsystem.component.ListRow
import solutions.maham.designsystem.component.MahamBottomSheet
import solutions.maham.designsystem.component.MahamScreen
import solutions.maham.designsystem.component.MahamTextButton
import solutions.maham.designsystem.component.MahamTextField
import solutions.maham.designsystem.component.OptionPage
import solutions.maham.designsystem.component.PickerField
import solutions.maham.designsystem.component.PrimaryButton
import solutions.maham.designsystem.component.RefreshBox
import solutions.maham.designsystem.message.AppMessenger
import solutions.maham.designsystem.message.MessageKind
import solutions.maham.designsystem.text.asString
import solutions.maham.designsystem.text.currentLocale
import solutions.maham.designsystem.text.uiText
import solutions.maham.designsystem.theme.Sizes
import solutions.maham.designsystem.theme.Spacing
import solutions.maham.platform.PickedFiles
import solutions.maham.platform.rememberFilePicker

/** Left-to-right isolate marks: a phone number keeps its order inside Arabic text. */
private const val LTR_ISOLATE = '\u2066'
private const val POP_ISOLATE = '\u2069'

/** The days a birth date and an expiry date can be picked from, as in the Flutter form. */
private val FIRST_BIRTH_DAY: LocalDate = LocalDate.of(1900, 1, 1)
private const val EXPIRY_YEARS_AHEAD = 20L

/** "User Profile". */
@Composable
fun EditProfileScreen(
    viewModel: EditProfileViewModel,
    messenger: AppMessenger,
    onBack: () -> Unit,
    onChangeCredential: (kind: CredentialKind, token: String) -> Unit,
) {
    val state by viewModel.state.collectAsStateWithLifecycle()
    LaunchedEffect(viewModel) {
        viewModel.events.collect { event ->
            when (event) {
                is EditProfileEvent.OpenCredentialChange -> onChangeCredential(event.kind, event.token)
            }
        }
    }
    val cameraLabel = stringResource(R.string.camera_permission_label)
    val camera = rememberFilePicker(
        onPicked = { files -> files.firstOrNull()?.let(viewModel::onPicturePicked) },
        onCameraDenied = { messenger.show(uiText(R.string.permission_denied_description, cameraLabel), MessageKind.ERROR) },
        onUnavailable = { messenger.show(uiText(R.string.export_open_unavailable), MessageKind.ERROR) },
    )
    val gallery = rememberGalleryPicker(
        onPicked = viewModel::onPicturePicked,
        onUnavailable = { messenger.show(uiText(R.string.export_open_unavailable), MessageKind.ERROR) },
    )

    MahamScreen(title = stringResource(R.string.user_profile), onBack = onBack) { padding ->
        RefreshBox(
            isRefreshing = state.isRefreshing,
            onRefresh = viewModel::refresh,
            modifier = Modifier.fillMaxSize().padding(padding).consumeWindowInsets(padding),
        ) {
            Box(modifier = Modifier.fillMaxSize().verticalScroll(rememberScrollState()), contentAlignment = Alignment.TopCenter) {
                Column(
                    modifier = Modifier.widthIn(max = Sizes.contentMaxWidth).fillMaxWidth().padding(Spacing.normal),
                    verticalArrangement = Arrangement.spacedBy(Spacing.medium),
                ) {
                    Header(state, onChangePicture = { viewModel.openSheet(EditProfileSheet.PICTURE_SOURCE) })
                    when (state.kind) {
                        ProfileFormKind.ACCOUNT -> AccountForm(state, viewModel)
                        ProfileFormKind.EMPLOYEE -> EmployeeForm(state, viewModel)
                    }
                    if (state.canUpdate) {
                        PrimaryButton(
                            text = stringResource(R.string.save),
                            onClick = viewModel::save,
                            modifier = Modifier.fillMaxWidth().padding(top = Spacing.small),
                            enabled = state.canSave || state.isSaving,
                            loading = state.isSaving,
                        )
                    }
                }
            }
        }
    }

    when (state.sheet) {
        EditProfileSheet.PICTURE_SOURCE -> MahamBottomSheet(onDismiss = viewModel::dismissSheet, title = stringResource(R.string.edit_profile_picture)) {
            ListRow(
                title = stringResource(R.string.camera),
                leading = { Icon(painterResource(R.drawable.ic_camera), contentDescription = null) },
                onClick = {
                    viewModel.dismissSheet()
                    camera.capturePhoto()
                },
            )
            ListRow(
                title = stringResource(R.string.gallery),
                leading = { Icon(painterResource(R.drawable.ic_image), contentDescription = null) },
                onClick = {
                    viewModel.dismissSheet()
                    gallery()
                },
            )
        }
        EditProfileSheet.GENDER -> MahamBottomSheet(onDismiss = viewModel::dismissSheet, title = stringResource(R.string.select_gender)) {
            Column(modifier = Modifier.selectableGroup()) {
                Gender.entries.forEach { gender ->
                    ChoiceRow(
                        label = stringResource(gender.labelRes),
                        selected = state.fields.gender == gender,
                        onClick = { viewModel.chooseGender(gender) },
                    )
                }
            }
        }
        EditProfileSheet.NATIONALITY -> MahamBottomSheet(onDismiss = viewModel::dismissSheet, scrollsContent = false) {
            OptionPage(
                title = stringResource(R.string.select_nationality),
                options = state.nationalities.pickerNames(),
                label = { it },
                isSelected = { it == state.nationalityName },
                emptyText = stringResource(R.string.no_data_found),
                searchable = true,
                onPick = viewModel::chooseNationality,
                onBack = viewModel::dismissSheet,
            )
        }
        EditProfileSheet.COUNTRY -> CountryPickerSheet(onSelect = viewModel::chooseCountry, onDismiss = viewModel::dismissSheet)
        null -> Unit
    }
    state.datePicker?.let { field ->
        val birth = field == ProfileDateField.DATE_OF_BIRTH
        DayPickerDialog(
            selected = state.dateOf(field),
            earliest = if (birth) FIRST_BIRTH_DAY else state.today,
            latest = if (birth) state.today else state.today.plusYears(EXPIRY_YEARS_AHEAD),
            onPick = viewModel::chooseDate,
            onDismiss = viewModel::dismissDatePicker,
            initial = state.today,
        )
    }
}

/** Opens the system photo picker for one picture and copies it into the cache. */
@Composable
internal fun rememberGalleryPicker(onPicked: (solutions.maham.core.task.LocalFile) -> Unit, onUnavailable: () -> Unit): () -> Unit {
    val context = LocalContext.current
    val scope = rememberCoroutineScope()
    val picked by rememberUpdatedState(onPicked)
    val unavailable by rememberUpdatedState(onUnavailable)
    val launcher = rememberLauncherForActivityResult(ActivityResultContracts.PickVisualMedia()) { uri ->
        if (uri == null) return@rememberLauncherForActivityResult
        scope.launch {
            val file = withContext(Dispatchers.IO) { PickedFiles.copy(context, uri) }
            if (file == null) unavailable() else picked(file)
        }
    }
    return { launcher.launch(PickVisualMediaRequest(ActivityResultContracts.PickVisualMedia.ImageOnly)) }
}

/** The picture with its camera button, the name and the email address. */
@Composable
private fun Header(state: EditProfileUiState, onChangePicture: () -> Unit) {
    Column(modifier = Modifier.fillMaxWidth(), horizontalAlignment = Alignment.CenterHorizontally, verticalArrangement = Arrangement.spacedBy(Spacing.xSmall)) {
        Box {
            Avatar(name = state.displayName, imageUrl = state.pictureInProgress?.let { "file://$it" } ?: state.imageUrl, size = 96.dp)
            if (state.pictureInProgress != null) {
                CircularProgressIndicator(modifier = Modifier.size(96.dp))
            }
            if (state.canUpdate) {
                IconButton(
                    onClick = onChangePicture,
                    enabled = !state.isBusy,
                    modifier = Modifier
                        .align(Alignment.BottomEnd)
                        .size(40.dp)
                        .background(MaterialTheme.colorScheme.surface, CircleShape),
                ) {
                    Icon(
                        painter = painterResource(R.drawable.ic_camera),
                        contentDescription = stringResource(R.string.edit_profile_picture),
                        tint = MaterialTheme.colorScheme.primary,
                    )
                }
            }
        }
        Text(
            text = state.displayName.ifEmpty { "-" },
            style = MaterialTheme.typography.titleMedium.copy(fontWeight = FontWeight.Bold),
            textAlign = TextAlign.Center,
        )
        Text(
            text = state.email,
            style = MaterialTheme.typography.bodyMedium.copy(textDirection = TextDirection.Ltr),
            color = MaterialTheme.colorScheme.onSurfaceVariant,
        )
    }
}

@Composable
private fun error(state: EditProfileUiState, field: ProfileField): String? = state.errors[field]?.message()?.asString()

/** Name, and the email address and mobile number that change through a one-time code. */
@Composable
private fun AccountForm(state: EditProfileUiState, viewModel: EditProfileViewModel) {
    val readOnly = !state.canUpdate
    MahamTextField(
        state = viewModel.name,
        label = stringResource(R.string.full_name),
        placeholder = stringResource(R.string.full_name),
        error = error(state, ProfileField.NAME),
        readOnly = readOnly,
        keyboardOptions = KeyboardOptions(capitalization = KeyboardCapitalization.Words),
    )
    MahamTextField(
        state = viewModel.email,
        label = stringResource(R.string.email_address),
        placeholder = stringResource(R.string.enter_your_email_address),
        error = error(state, ProfileField.EMAIL),
        readOnly = true,
        textDirection = TextDirection.Ltr,
        trailingIcon = if (state.canUpdate) {
            {
                MahamTextButton(
                    text = stringResource(if (state.fields.email.isEmpty()) R.string.add else R.string.change),
                    onClick = { viewModel.changeCredential(CredentialKind.EMAIL) },
                    enabled = !state.isBusy && state.sendingCode == null,
                    loading = state.sendingCode == CredentialKind.EMAIL,
                )
            }
        } else {
            null
        },
    )
    PickerField(
        label = stringResource(R.string.phone_number),
        value = state.mobile.formatted.takeIf { it.isNotEmpty() }?.let { "$LTR_ISOLATE$it$POP_ISOLATE" },
        onClick = { if (state.canUpdate && state.sendingCode == null) viewModel.changeCredential(CredentialKind.MOBILE) },
        onClear = null,
        iconRes = R.drawable.ic_arrow_right,
        error = error(state, ProfileField.MOBILE),
    )
    if (state.sendingCode == CredentialKind.MOBILE) {
        Box(modifier = Modifier.fillMaxWidth(), contentAlignment = Alignment.Center) { CircularProgressIndicator(modifier = Modifier.size(24.dp)) }
    }
}

/** Every field of an employee's profile, in three sections. */
@Composable
private fun EmployeeForm(state: EditProfileUiState, viewModel: EditProfileViewModel) {
    val readOnly = !state.canUpdate || state.isBusy
    val dayFormat = DateTimeFormatter.ofPattern("yyyy-MM-dd", currentLocale)
    SectionTitle(R.string.personal_details)
    MahamTextField(
        state = viewModel.name,
        label = stringResource(R.string.full_name),
        placeholder = stringResource(R.string.full_name),
        error = error(state, ProfileField.NAME),
        readOnly = readOnly,
        keyboardOptions = KeyboardOptions(capitalization = KeyboardCapitalization.Words),
    )
    MahamTextField(
        state = viewModel.email,
        label = stringResource(R.string.email_address),
        placeholder = stringResource(R.string.enter_your_email_address),
        error = error(state, ProfileField.EMAIL),
        readOnly = readOnly,
        textDirection = TextDirection.Ltr,
        keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Email),
    )
    MahamTextField(
        state = viewModel.mobileNumber,
        label = stringResource(R.string.phone_number),
        placeholder = stringResource(R.string.phone_number),
        error = error(state, ProfileField.MOBILE),
        readOnly = readOnly,
        leadingIcon = { CountryCodeButton(country = state.fields.mobile.country, onClick = { viewModel.openSheet(EditProfileSheet.COUNTRY) }, enabled = !readOnly) },
        inputTransformation = DigitsOnly,
        keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Number),
        textDirection = TextDirection.Ltr,
    )
    DateField(stringResource(R.string.date_of_birth), state.fields.dateOfBirth?.format(dayFormat), error(state, ProfileField.DATE_OF_BIRTH)) {
        viewModel.openDatePicker(ProfileDateField.DATE_OF_BIRTH)
    }
    PickerField(
        label = stringResource(R.string.gender),
        value = stringResource(state.fields.gender.labelRes),
        onClick = { viewModel.openSheet(EditProfileSheet.GENDER) },
        onClear = null,
    )
    PickerField(
        label = stringResource(R.string.nationality_label),
        value = state.nationalityName,
        onClick = { if (state.nationalities.isNotEmpty()) viewModel.openSheet(EditProfileSheet.NATIONALITY) },
        onClear = null,
    )
    Row(horizontalArrangement = Arrangement.spacedBy(Spacing.medium)) {
        MahamTextField(
            state = viewModel.height,
            label = stringResource(R.string.height),
            placeholder = stringResource(R.string.enter_height),
            error = error(state, ProfileField.HEIGHT),
            readOnly = readOnly,
            modifier = Modifier.weight(1f),
            inputTransformation = Allowed { it in '0'..'9' || it == '.' },
            maxLength = MEASURE_LENGTH,
            keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Decimal),
        )
        MahamTextField(
            state = viewModel.weight,
            label = stringResource(R.string.weight),
            placeholder = stringResource(R.string.enter_weight),
            error = error(state, ProfileField.WEIGHT),
            readOnly = readOnly,
            modifier = Modifier.weight(1f),
            inputTransformation = Allowed { it in '0'..'9' || it == '.' },
            maxLength = MEASURE_LENGTH,
            keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Decimal),
        )
    }

    SectionTitle(R.string.professional_details)
    MahamTextField(
        state = viewModel.qualification,
        label = stringResource(R.string.qualification),
        placeholder = stringResource(R.string.enter_qualification),
        error = error(state, ProfileField.QUALIFICATION),
        readOnly = readOnly,
    )
    MahamTextField(
        state = viewModel.experience,
        label = stringResource(R.string.experience),
        placeholder = stringResource(R.string.enter_experience),
        error = error(state, ProfileField.EXPERIENCE),
        readOnly = readOnly,
        inputTransformation = DigitsOnly,
        maxLength = EXPERIENCE_LENGTH,
        keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Number),
    )

    SectionTitle(R.string.identification_documents)
    MahamTextField(
        state = viewModel.civilId,
        label = stringResource(R.string.civil_id),
        placeholder = stringResource(R.string.enter_civil_id),
        error = error(state, ProfileField.CIVIL_ID),
        readOnly = readOnly,
        inputTransformation = DigitsOnly,
        maxLength = CIVIL_ID_LENGTH,
        keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Number),
        textDirection = TextDirection.Ltr,
    )
    DateField(stringResource(R.string.civil_id_expiry_date_label), state.fields.civilIdExpiry?.format(dayFormat), error(state, ProfileField.CIVIL_ID_EXPIRY)) {
        viewModel.openDatePicker(ProfileDateField.CIVIL_ID_EXPIRY)
    }
    MahamTextField(
        state = viewModel.passportNumber,
        label = stringResource(R.string.passport_number),
        placeholder = stringResource(R.string.enter_passport_number),
        error = error(state, ProfileField.PASSPORT_NUMBER),
        readOnly = readOnly,
        inputTransformation = Allowed { it in 'A'..'Z' || it in 'a'..'z' || it in '0'..'9' },
        maxLength = PASSPORT_LENGTH,
        keyboardOptions = KeyboardOptions(capitalization = KeyboardCapitalization.Characters),
        textDirection = TextDirection.Ltr,
    )
    DateField(stringResource(R.string.passport_expiry_date), state.fields.passportExpiry?.format(dayFormat), error(state, ProfileField.PASSPORT_EXPIRY)) {
        viewModel.openDatePicker(ProfileDateField.PASSPORT_EXPIRY)
    }
    MahamTextField(
        state = viewModel.drivingLicence,
        label = stringResource(R.string.driving_licence_number),
        placeholder = stringResource(R.string.enter_driving_licence_number),
        error = error(state, ProfileField.DRIVING_LICENCE),
        readOnly = readOnly,
        inputTransformation = Allowed { it in 'A'..'Z' || it in 'a'..'z' || it in '0'..'9' || it == '-' },
        maxLength = LICENCE_LENGTH,
        keyboardOptions = KeyboardOptions(capitalization = KeyboardCapitalization.Characters),
        textDirection = TextDirection.Ltr,
    )
    DateField(
        stringResource(R.string.driving_licence_expiry_date),
        state.fields.drivingLicenceExpiry?.format(dayFormat),
        error(state, ProfileField.DRIVING_LICENCE_EXPIRY),
    ) {
        viewModel.openDatePicker(ProfileDateField.DRIVING_LICENCE_EXPIRY)
    }
}

@Composable
internal fun SectionTitle(resId: Int) {
    Text(
        text = stringResource(resId),
        modifier = Modifier.padding(top = Spacing.small).semantics { heading() },
        style = MaterialTheme.typography.titleMedium.copy(fontWeight = FontWeight.Bold),
    )
}

@Composable
private fun DateField(label: String, value: String?, error: String?, onClick: () -> Unit) {
    PickerField(label = label, value = value, onClick = onClick, onClear = null, iconRes = R.drawable.ic_calendar, error = error)
}

private val Gender.labelRes: Int
    get() = when (this) {
        Gender.MALE -> R.string.male
        Gender.FEMALE -> R.string.female
        Gender.OTHER -> R.string.other
    }

// The lengths the Flutter fields let through.
private const val MEASURE_LENGTH = 6
private const val EXPERIENCE_LENGTH = 2
private const val CIVIL_ID_LENGTH = 12
private const val PASSPORT_LENGTH = 20
private const val LICENCE_LENGTH = 30

/** Keeps the characters [keep] lets through, as the Flutter input formatters do. */
private class Allowed(private val keep: (Char) -> Boolean) : InputTransformation {
    override fun TextFieldBuffer.transformInput() {
        val typed = asCharSequence()
        if (typed.all(keep)) return
        replace(0, length, typed.filter(keep).toString())
    }
}
