package solutions.maham.feature.visitors

import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.consumeWindowInsets
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.navigationBarsPadding
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.widthIn
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.selection.selectableGroup
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.foundation.text.input.TextFieldLineLimits
import androidx.compose.foundation.text.input.rememberTextFieldState
import androidx.compose.foundation.text.input.setTextAndPlaceCursorAtEnd
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Surface
import androidx.compose.material3.Switch
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.key
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberUpdatedState
import androidx.compose.runtime.setValue
import androidx.compose.runtime.snapshotFlow
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.KeyboardCapitalization
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.text.style.TextDirection
import androidx.compose.ui.unit.dp
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import solutions.maham.R
import solutions.maham.core.task.AttachmentRules
import solutions.maham.core.visitor.VehicleDraft
import solutions.maham.core.visitor.VisitorDraft
import solutions.maham.core.visitor.VisitorFormMode
import solutions.maham.core.visitor.VisitorPurpose
import solutions.maham.core.visitor.VisitorTextError
import solutions.maham.designsystem.component.AccessDeniedState
import solutions.maham.designsystem.component.AttachmentItem
import solutions.maham.designsystem.component.AttachmentTile
import solutions.maham.designsystem.component.AttachmentViewer
import solutions.maham.designsystem.component.ChoiceRow
import solutions.maham.designsystem.component.ClockPickerDialog
import solutions.maham.designsystem.component.CodeCharacters
import solutions.maham.designsystem.component.CountryCodeButton
import solutions.maham.designsystem.component.CountryPickerSheet
import solutions.maham.designsystem.component.DayPickerDialog
import solutions.maham.designsystem.component.DigitsOnly
import solutions.maham.designsystem.component.EmptyState
import solutions.maham.designsystem.component.FileField
import solutions.maham.designsystem.component.LoadingState
import solutions.maham.designsystem.component.MahamBottomSheet
import solutions.maham.designsystem.component.MahamCard
import solutions.maham.designsystem.component.MahamScreen
import solutions.maham.designsystem.component.MahamTextField
import solutions.maham.designsystem.component.PersonNameCharacters
import solutions.maham.designsystem.component.PickSourceSheet
import solutions.maham.designsystem.component.PickerField
import solutions.maham.designsystem.component.PrimaryButton
import solutions.maham.designsystem.component.SecondaryButton
import solutions.maham.designsystem.message.AppMessenger
import solutions.maham.designsystem.message.MessageKind
import solutions.maham.designsystem.text.uiText
import solutions.maham.designsystem.theme.Sizes
import solutions.maham.designsystem.theme.Spacing
import solutions.maham.platform.rememberFilePicker

/** "Add Visitor Entry" and "Edit Visitor Entry". */
@Composable
internal fun VisitorFormScreen(viewModel: VisitorFormViewModel, messenger: AppMessenger, onBack: () -> Unit, onSaved: () -> Unit) {
    val state by viewModel.state.collectAsStateWithLifecycle()
    val formats = rememberVisitorFormats(state.zone)
    var shownFile by remember { mutableStateOf<AttachmentItem?>(null) }
    val cameraLabel = stringResource(R.string.camera_permission_label)
    val picker = rememberFilePicker(
        onPicked = viewModel::onFilesPicked,
        onCameraDenied = { messenger.show(uiText(R.string.permission_denied_description, cameraLabel), MessageKind.ERROR) },
        onUnavailable = { messenger.show(uiText(R.string.export_open_unavailable), MessageKind.ERROR) },
    )

    LaunchedEffect(viewModel) {
        viewModel.events.collect { event ->
            when (event) {
                VisitorFormEvent.Saved -> onSaved()
            }
        }
    }

    val isEdit = state.mode == VisitorFormMode.EDIT
    MahamScreen(
        title = stringResource(if (isEdit) R.string.update_visitor_entry else R.string.add_visitor_entry),
        onBack = onBack,
        bottomBar = {
            if (state.canOpen && !state.isLoading && !state.missing) {
                Surface(color = MaterialTheme.colorScheme.surface) {
                    Box(modifier = Modifier.fillMaxWidth().navigationBarsPadding().padding(Spacing.normal), contentAlignment = Alignment.Center) {
                        PrimaryButton(
                            text = stringResource(if (isEdit) R.string.update else R.string.create),
                            onClick = viewModel::save,
                            enabled = state.canSave || state.isSaving,
                            loading = state.isSaving,
                            modifier = Modifier.widthIn(max = Sizes.contentMaxWidth).fillMaxWidth(),
                        )
                    }
                }
            }
        },
    ) { padding ->
        val area = Modifier.fillMaxSize().padding(padding).consumeWindowInsets(padding)
        when {
            !state.canOpen -> AccessDeniedState(onGoBack = onBack, modifier = area)
            state.isLoading -> LoadingState(modifier = area)
            state.missing -> EmptyState(title = stringResource(R.string.no_data_found), modifier = area)
            else -> Box(modifier = area.verticalScroll(rememberScrollState()), contentAlignment = Alignment.TopCenter) {
                VisitorFields(
                    state = state,
                    viewModel = viewModel,
                    formats = formats,
                    onOpenFile = { shownFile = it },
                    modifier = Modifier.widthIn(max = Sizes.contentMaxWidth).fillMaxWidth().padding(Spacing.normal),
                )
            }
        }
    }

    state.purposeSheet?.let { PurposeSheet(state, viewModel) }
    if (state.choosingCountry) CountryPickerSheet(onSelect = viewModel::chooseCountry, onDismiss = viewModel::closeCountries)
    state.picking?.let { field ->
        val draft = state.draft
        when (field) {
            VisitorFormPick.CHECK_IN_DAY, VisitorFormPick.CHECK_OUT_DAY -> {
                val range = viewModel.dayRange(field)
                DayPickerDialog(
                    selected = if (field == VisitorFormPick.CHECK_IN_DAY) draft.checkInDate else draft.checkOutDate,
                    earliest = range.start,
                    latest = range.endInclusive,
                    onPick = viewModel::chooseDay,
                    onDismiss = viewModel::closePick,
                    initial = range.start,
                )
            }
            VisitorFormPick.CHECK_IN_TIME, VisitorFormPick.CHECK_OUT_TIME -> ClockPickerDialog(
                initial = if (field == VisitorFormPick.CHECK_IN_TIME) draft.checkInTime else draft.checkOutTime,
                onPick = viewModel::chooseTime,
                onDismiss = viewModel::closePick,
            )
        }
    }
    if (state.choosingSourceFor != null) {
        PickSourceSheet(
            onCamera = {
                viewModel.closeFileSource()
                picker.capturePhoto()
            },
            onFiles = {
                viewModel.closeFileSource()
                picker.pickFiles(AttachmentRules.VISITOR_DOCUMENT.mimeTypes)
            },
            onDismiss = viewModel::closeFileSource,
        )
    }
    shownFile?.let { file ->
        AttachmentViewer(
            item = file,
            onDismiss = { shownFile = null },
            onUnavailable = { messenger.show(uiText(R.string.export_open_unavailable), MessageKind.ERROR) },
        )
    }
}

@Composable
private fun VisitorFields(
    state: VisitorFormUiState,
    viewModel: VisitorFormViewModel,
    formats: VisitorFormats,
    onOpenFile: (AttachmentItem) -> Unit,
    modifier: Modifier = Modifier,
) {
    val draft = state.draft
    Column(modifier = modifier, verticalArrangement = Arrangement.spacedBy(Spacing.medium)) {
        MahamTextField(
            state = viewModel.name,
            label = stringResource(R.string.name),
            placeholder = stringResource(R.string.enter_first_name),
            error = draft.nameError?.takeIf { draft.nameTouched }?.let { textError(it) },
            inputTransformation = PersonNameCharacters,
            keyboardOptions = KeyboardOptions(capitalization = KeyboardCapitalization.Words),
        )
        MahamTextField(
            state = viewModel.mobile,
            label = stringResource(R.string.mobile_number),
            placeholder = stringResource(R.string.enter_mobile_number),
            error = draft.mobileError?.takeIf { draft.mobileTouched }?.let { textError(it) },
            inputTransformation = DigitsOnly,
            leadingIcon = { CountryCodeButton(country = draft.country, onClick = viewModel::openCountries) },
            keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Phone),
            textDirection = TextDirection.Ltr,
        )
        MahamTextField(
            state = viewModel.email,
            label = stringResource(R.string.email_label),
            placeholder = stringResource(R.string.enter_email_address_hint),
            error = draft.emailError?.takeIf { draft.emailTouched }?.let { textError(it) },
            keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Email, autoCorrectEnabled = false),
            textDirection = TextDirection.Ltr,
        )
        if (!draft.hasMobileOrEmail) WarningNote(stringResource(R.string.mobile_or_email_required_error))
        if (draft.mode == VisitorFormMode.EDIT) TimeFields(draft, formats, viewModel)
        PickerField(
            label = stringResource(R.string.purpose_of_visit),
            value = draft.purpose?.let { purpose ->
                val label = stringResource(purpose.labelRes)
                if (purpose == VisitorPurpose.OTHER && draft.reason.isNotEmpty()) "$label (${draft.reason})" else label
            } ?: stringResource(R.string.please_select_purpose_of_visit),
            onClick = viewModel::openPurposes,
            onClear = null,
        )
        MahamTextField(
            state = viewModel.civilId,
            label = stringResource(R.string.civil_id_label),
            placeholder = stringResource(R.string.enter_civil_id_hint),
            error = draft.civilIdError?.let { textError(it) },
            inputTransformation = DigitsOnly,
            maxLength = VisitorDraft.CIVIL_ID_LENGTH,
            keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Number),
            textDirection = TextDirection.Ltr,
        )
        if (draft.needsCivilIdFiles) DocumentField(VisitorFileTarget.CivilId, draft, viewModel, onOpenFile)
        MahamTextField(
            state = viewModel.passportNumber,
            label = stringResource(R.string.passport_number),
            placeholder = stringResource(R.string.enter_passport_number_hint),
            error = draft.passportError?.takeIf { draft.passportTouched }?.let { textError(it) },
            inputTransformation = CodeCharacters,
            keyboardOptions = KeyboardOptions(capitalization = KeyboardCapitalization.Characters, autoCorrectEnabled = false),
            textDirection = TextDirection.Ltr,
        )
        if (draft.needsPassportFiles) DocumentField(VisitorFileTarget.Passport, draft, viewModel, onOpenFile)
        if (!draft.civilIdOrPassportValid) WarningNote(stringResource(R.string.civil_id_or_passport_required_error))
        MahamTextField(
            state = viewModel.notes,
            label = stringResource(R.string.notes),
            placeholder = stringResource(R.string.please_enter_notes),
            lineLimits = TextFieldLineLimits.MultiLine(minHeightInLines = 3, maxHeightInLines = 5),
            maxLength = VisitorDraft.NOTES_MAX,
            keyboardOptions = KeyboardOptions(capitalization = KeyboardCapitalization.Sentences),
        )
        HasVehicleCard(on = draft.hasVehicle, onChange = viewModel::setHasVehicle)
        if (draft.hasVehicle) VehicleFields(state, viewModel, onOpenFile)
    }
}

/** The check-in and check-out of a visitor being changed: a day and a time each. */
@Composable
private fun TimeFields(draft: VisitorDraft, formats: VisitorFormats, viewModel: VisitorFormViewModel) {
    Row(horizontalArrangement = Arrangement.spacedBy(Spacing.small)) {
        PickerField(
            label = stringResource(R.string.check_in),
            value = draft.checkInDate?.let(formats::fieldDay) ?: stringResource(R.string.select_date),
            onClick = { viewModel.pick(VisitorFormPick.CHECK_IN_DAY) },
            onClear = null,
            modifier = Modifier.weight(1f),
            iconRes = R.drawable.ic_calendar,
            error = if (draft.checkInDate == null) stringResource(R.string.error_extra_input_required) else null,
        )
        PickerField(
            label = stringResource(R.string.select_time),
            value = draft.checkInTime?.let(formats::fieldTime),
            onClick = { viewModel.pick(VisitorFormPick.CHECK_IN_TIME) },
            onClear = null,
            modifier = Modifier.weight(1f),
            iconRes = R.drawable.ic_clock,
            error = if (draft.checkInTime == null) stringResource(R.string.error_extra_input_required) else null,
        )
    }
    Row(horizontalArrangement = Arrangement.spacedBy(Spacing.small)) {
        PickerField(
            label = stringResource(R.string.check_out),
            value = draft.checkOutDate?.let(formats::fieldDay) ?: stringResource(R.string.select_date),
            onClick = { viewModel.pick(VisitorFormPick.CHECK_OUT_DAY) },
            onClear = null,
            modifier = Modifier.weight(1f),
            iconRes = R.drawable.ic_calendar,
        )
        PickerField(
            label = stringResource(R.string.select_time),
            value = draft.checkOutTime?.let(formats::fieldTime),
            onClick = { viewModel.pick(VisitorFormPick.CHECK_OUT_TIME) },
            onClear = null,
            modifier = Modifier.weight(1f),
            iconRes = R.drawable.ic_clock,
            error = if (!draft.checkOutConsistent) stringResource(R.string.error_extra_input_required) else null,
        )
    }
}

/** The pages of the civil ID or the passport: required once the number is typed, two at most. */
@Composable
private fun DocumentField(target: VisitorFileTarget, draft: VisitorDraft, viewModel: VisitorFormViewModel, onOpenFile: (AttachmentItem) -> Unit) {
    val isCivil = target == VisitorFileTarget.CivilId
    val stored = if (isCivil) draft.civilIdFiles else draft.passportFiles
    val picked = if (isCivil) draft.newCivilIdFiles else draft.newPassportFiles
    val storedItems = stored.mapNotNull { file -> viewModel.fileUrl(file.fileUrl)?.let { AttachmentItem.of(it, file.name) to file } }
    val pickedItems = picked.map { AttachmentItem(location = it.path, name = it.name) to it }
    val title = stringResource(if (isCivil) R.string.civil_id_label else R.string.passport_number)
    FileField(
        label = "$title ${stringResource(R.string.document_image_label)} *",
        items = storedItems.map { it.first } + pickedItems.map { it.first },
        onOpen = onOpenFile,
        onRemove = { item ->
            pickedItems.firstOrNull { it.first == item }?.let { viewModel.removeNewDocument(target, it.second) }
                ?: storedItems.firstOrNull { it.first == item }?.let { viewModel.removeStoredDocument(target, it.second) }
        },
        onAdd = { viewModel.addFile(target) },
        canAdd = stored.size + picked.size < VisitorDraft.MAX_FILES_PER_DOCUMENT,
        error = if (stored.isEmpty() && picked.isEmpty()) {
            stringResource(if (isCivil) R.string.civil_id_document_image_required else R.string.passport_document_image_required)
        } else {
            null
        },
    )
}

@Composable
private fun WarningNote(text: String) {
    Row(horizontalArrangement = Arrangement.spacedBy(Spacing.small), verticalAlignment = Alignment.Top) {
        Icon(painterResource(R.drawable.ic_warning), contentDescription = null, modifier = Modifier.size(20.dp), tint = MaterialTheme.colorScheme.error)
        Text(text, style = MaterialTheme.typography.bodyMedium, color = MaterialTheme.colorScheme.error)
    }
}

/** "Is the visitor arriving with a vehicle?" */
@Composable
private fun HasVehicleCard(on: Boolean, onChange: (Boolean) -> Unit) {
    MahamCard(modifier = Modifier.fillMaxWidth(), onClick = { onChange(!on) }) {
        Row(horizontalArrangement = Arrangement.spacedBy(Spacing.medium), verticalAlignment = Alignment.CenterVertically) {
            VisitorBadge(R.drawable.ic_car)
            Column(modifier = Modifier.weight(1f)) {
                Text(stringResource(R.string.has_vehicle_label), style = MaterialTheme.typography.titleSmall.copy(fontWeight = FontWeight.Bold))
                Text(stringResource(R.string.has_vehicle_desc), style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
            }
            Switch(checked = on, onCheckedChange = onChange)
        }
    }
}

@Composable
private fun VehicleFields(state: VisitorFormUiState, viewModel: VisitorFormViewModel, onOpenFile: (AttachmentItem) -> Unit) {
    val draft = state.draft
    val duplicates = draft.duplicateVehicleNos
    Column(verticalArrangement = Arrangement.spacedBy(Spacing.medium)) {
        Text(stringResource(R.string.vehicles_label), style = MaterialTheme.typography.titleMedium.copy(fontWeight = FontWeight.Bold))
        draft.vehicles.forEachIndexed { index, vehicle ->
            key(vehicle.key) {
                VehicleRow(
                    number = index + 1,
                    vehicle = vehicle,
                    isDuplicate = vehicle.comparableNo.isNotEmpty() && vehicle.comparableNo in duplicates,
                    showErrors = state.showVehicleErrors,
                    canRemove = draft.vehicles.size > 1,
                    isReadingPlate = state.readingPlateFor == vehicle.key,
                    viewModel = viewModel,
                    onOpenFile = onOpenFile,
                )
            }
        }
        SecondaryButton(
            text = stringResource(R.string.add_vehicle_button),
            onClick = viewModel::addVehicle,
            leadingIcon = painterResource(R.drawable.ic_add),
            modifier = Modifier.fillMaxWidth(),
        )
    }
}

/** One vehicle: its photo, which is read for the number, and the number. */
@Composable
private fun VehicleRow(
    number: Int,
    vehicle: VehicleDraft,
    isDuplicate: Boolean,
    showErrors: Boolean,
    canRemove: Boolean,
    isReadingPlate: Boolean,
    viewModel: VisitorFormViewModel,
    onOpenFile: (AttachmentItem) -> Unit,
) {
    val colors = MaterialTheme.colorScheme
    val missingNo = showErrors && vehicle.vehicleNo.trim().isEmpty()
    val missingPhoto = showErrors && !vehicle.hasPhoto
    val title = "${stringResource(R.string.vehicles_label)} $number"
    // The field keeps its own text; a number read off the photo is put into it.
    val field = rememberTextFieldState(vehicle.vehicleNo)
    val latest by rememberUpdatedState(vehicle.vehicleNo)
    LaunchedEffect(vehicle.vehicleNo) {
        if (field.text.toString() != vehicle.vehicleNo) field.setTextAndPlaceCursorAtEnd(vehicle.vehicleNo)
    }
    LaunchedEffect(field) {
        snapshotFlow { field.text.toString() }.collect { text -> if (text != latest) viewModel.changeVehicleNo(vehicle.key, text) }
    }
    Row(
        modifier = Modifier
            .fillMaxWidth()
            .clip(MaterialTheme.shapes.medium)
            .border(BorderStroke(1.dp, if (isDuplicate || missingNo || missingPhoto) colors.error else colors.outlineVariant), MaterialTheme.shapes.medium)
            .padding(Spacing.medium),
        horizontalArrangement = Arrangement.spacedBy(Spacing.medium),
        verticalAlignment = Alignment.Top,
    ) {
        Box(modifier = Modifier.size(80.dp), contentAlignment = Alignment.Center) {
            val photo = vehicle.newPhoto?.let { AttachmentItem(location = it.path, name = it.name) }
                ?: vehicle.storedPhoto?.let { stored -> viewModel.fileUrl(stored.fileUrl)?.let { AttachmentItem.of(it) } }
            if (photo != null) {
                AttachmentTile(item = photo, size = 80.dp, onClick = { onOpenFile(photo) }, onRemove = { viewModel.removeVehiclePhoto(vehicle.key) })
            } else {
                val uploadLabel = stringResource(R.string.upload_file_text)
                Column(
                    modifier = Modifier
                        .size(80.dp)
                        .clip(MaterialTheme.shapes.small)
                        .border(BorderStroke(1.dp, if (missingPhoto) colors.error else colors.outline), MaterialTheme.shapes.small)
                        .clickable(role = Role.Button) { viewModel.addFile(VisitorFileTarget.Vehicle(vehicle.key)) }
                        .semantics { contentDescription = "$title: $uploadLabel" },
                    verticalArrangement = Arrangement.Center,
                    horizontalAlignment = Alignment.CenterHorizontally,
                ) {
                    Icon(painterResource(R.drawable.ic_camera), contentDescription = null, tint = colors.onSurfaceVariant)
                    Text(uploadLabel, style = MaterialTheme.typography.labelSmall, color = colors.onSurfaceVariant)
                }
            }
            if (isReadingPlate) CircularProgressIndicator(modifier = Modifier.size(28.dp), strokeWidth = 3.dp)
        }
        Column(modifier = Modifier.weight(1f), verticalArrangement = Arrangement.spacedBy(Spacing.small)) {
            Row(verticalAlignment = Alignment.CenterVertically) {
                Text(title, modifier = Modifier.weight(1f), style = MaterialTheme.typography.titleSmall.copy(fontWeight = FontWeight.Bold))
                if (canRemove) {
                    IconButton(onClick = { viewModel.removeVehicle(vehicle.key) }) {
                        Icon(painterResource(R.drawable.ic_delete), contentDescription = "${stringResource(R.string.delete)}: $title", tint = colors.error)
                    }
                }
            }
            MahamTextField(
                state = field,
                label = stringResource(R.string.vehicle_no),
                placeholder = stringResource(R.string.please_enter_vehicle_number),
                error = when {
                    isDuplicate -> stringResource(R.string.same_vehicle_no_not_allowed)
                    missingNo -> stringResource(R.string.please_enter_vehicle_number)
                    else -> null
                },
                inputTransformation = CodeCharacters,
                keyboardOptions = KeyboardOptions(capitalization = KeyboardCapitalization.Characters, autoCorrectEnabled = false),
                textDirection = TextDirection.Ltr,
            )
        }
    }
}

/** "Purpose of Visit", with the reason that "Other" asks for. */
@Composable
private fun PurposeSheet(state: VisitorFormUiState, viewModel: VisitorFormViewModel) {
    val selected = state.purposeSheet?.selected
    MahamBottomSheet(onDismiss = viewModel::closePurposes, title = stringResource(R.string.purpose_of_visit)) {
        Column(modifier = Modifier.selectableGroup()) {
            VisitorPurpose.entries.forEach { purpose ->
                ChoiceRow(label = stringResource(purpose.labelRes), selected = purpose == selected, onClick = { viewModel.selectPurpose(purpose) })
            }
        }
        Column(modifier = Modifier.padding(horizontal = Spacing.normal), verticalArrangement = Arrangement.spacedBy(Spacing.medium)) {
            if (selected == VisitorPurpose.OTHER) {
                MahamTextField(
                    state = viewModel.reason,
                    label = "${stringResource(R.string.reason)} *",
                    placeholder = stringResource(R.string.please_enter_reason),
                    lineLimits = TextFieldLineLimits.MultiLine(minHeightInLines = 2, maxHeightInLines = 3),
                    maxLength = VisitorDraft.REASON_MAX,
                    keyboardOptions = KeyboardOptions(capitalization = KeyboardCapitalization.Sentences),
                )
            }
            PrimaryButton(
                text = stringResource(R.string.continue_label),
                onClick = viewModel::confirmPurpose,
                enabled = state.canConfirmPurpose(viewModel.reason.text.toString()),
                modifier = Modifier.fillMaxWidth(),
            )
        }
    }
}

@Composable
private fun textError(error: VisitorTextError): String = when (error) {
    VisitorTextError.REQUIRED -> stringResource(R.string.error_extra_input_required)
    VisitorTextError.INVALID_NAME -> stringResource(R.string.error_invalid_full_name)
    VisitorTextError.CIVIL_ID_LENGTH -> stringResource(R.string.invalid_civil_id_length)
    VisitorTextError.PASSPORT_TOO_SHORT -> stringResource(R.string.minimum_minlength_characters_required, VisitorDraft.PASSPORT_MIN)
    VisitorTextError.PASSPORT_TOO_LONG -> stringResource(R.string.maximum_maxlength_characters_only_allowed, VisitorDraft.PASSPORT_MAX)
    VisitorTextError.INVALID_MOBILE -> stringResource(R.string.error_mobile_invalid_format)
    VisitorTextError.INVALID_EMAIL -> stringResource(R.string.error_email_address_invalid_format)
}
