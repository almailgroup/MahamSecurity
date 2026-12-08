package solutions.maham.feature.visitors

import androidx.compose.animation.animateContentSize
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.consumeWindowInsets
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.widthIn
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.rotate
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.semantics.heading
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.text.style.TextDirection
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import solutions.maham.R
import solutions.maham.core.model.Visitor
import solutions.maham.core.model.VisitorFile
import solutions.maham.core.model.VisitorFiles
import solutions.maham.core.model.VisitorPerson
import solutions.maham.core.model.VisitorScan
import solutions.maham.core.visitor.VisitorPurpose
import solutions.maham.designsystem.component.AttachmentItem
import solutions.maham.designsystem.component.AttachmentTiles
import solutions.maham.designsystem.component.AttachmentViewer
import solutions.maham.designsystem.component.BottomActionBar
import solutions.maham.designsystem.component.ButtonSize
import solutions.maham.designsystem.component.ContactLink
import solutions.maham.designsystem.component.ContactLinkButton
import solutions.maham.designsystem.component.CountBadge
import solutions.maham.designsystem.component.ErrorState
import solutions.maham.designsystem.component.LoadingState
import solutions.maham.designsystem.component.MahamCard
import solutions.maham.designsystem.component.MahamScreen
import solutions.maham.designsystem.component.MahamTextButton
import solutions.maham.designsystem.component.PrimaryButton
import solutions.maham.designsystem.component.TopBarAction
import solutions.maham.designsystem.message.AppMessenger
import solutions.maham.designsystem.message.MessageKind
import solutions.maham.designsystem.text.leftToRight
import solutions.maham.designsystem.text.uiText
import solutions.maham.designsystem.theme.Sizes
import solutions.maham.designsystem.theme.Spacing

/**
 * "Visitor Entry": one visitor with the pass and the scans; a guard can change it. [onEdit] opens
 * the form, with the check-out set to now when `checkOutNow`.
 */
@Composable
internal fun VisitorDetailsScreen(
    viewModel: VisitorDetailsViewModel,
    messenger: AppMessenger,
    onBack: () -> Unit,
    onEdit: (visitorId: String, checkOutNow: Boolean) -> Unit,
) {
    val state by viewModel.state.collectAsStateWithLifecycle()
    val formats = rememberVisitorFormats(state.zone)
    var shownFile by remember { mutableStateOf<AttachmentItem?>(null) }
    val visitor = state.visitor

    LaunchedEffect(viewModel) {
        viewModel.events.collect { event ->
            when (event) {
                is VisitorDetailsEvent.OpenFormToCheckOut -> onEdit(event.visitorId, true)
            }
        }
    }

    MahamScreen(
        title = stringResource(R.string.visitor_entry_title),
        onBack = onBack,
        actions = {
            if (state.canEdit && visitor != null) {
                TopBarAction(icon = painterResource(R.drawable.ic_edit), label = stringResource(R.string.edit), onClick = { onEdit(visitor.id, false) })
            }
        },
        bottomBar = {
            // A visitor still inside leaves in one tap: saved at once, with no question.
            if (state.canCheckOut) {
                BottomActionBar {
                    PrimaryButton(
                        text = stringResource(R.string.attendance_check_out),
                        onClick = viewModel::checkOut,
                        modifier = Modifier.fillMaxWidth(),
                        loading = state.isCheckingOut,
                        leadingIcon = painterResource(R.drawable.ic_arrow_up_right),
                        size = ButtonSize.KEY,
                    )
                }
            }
        },
    ) { padding ->
        val area = Modifier.fillMaxSize().padding(padding).consumeWindowInsets(padding)
        when {
            visitor != null -> Box(modifier = area.verticalScroll(rememberScrollState()), contentAlignment = Alignment.TopCenter) {
                Column(
                    modifier = Modifier.widthIn(max = Sizes.contentMaxWidth).fillMaxWidth().padding(Spacing.normal),
                    verticalArrangement = Arrangement.spacedBy(Spacing.medium),
                ) {
                    VisitorFactsCard(visitor, formats)
                    DutyCard(guard = visitor.guard, site = visitor.site)
                    DocumentSections(visitor, viewModel::fileUrl, onOpen = { shownFile = it })
                    if (visitor.vehicles.isNotEmpty()) VehiclesCard(visitor, viewModel::fileUrl, onOpen = { shownFile = it })
                    state.passAddress?.let { PassCard(it) }
                    ScansCard(scans = state.scans, isLoading = state.isLoading, formats = formats)
                }
            }
            state.isLoading -> LoadingState(modifier = area)
            else -> ErrorState(error = state.error ?: IllegalStateException(), modifier = area, onRetry = viewModel::retry)
        }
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
private fun VisitorFactsCard(visitor: Visitor, formats: VisitorFormats) {
    MahamCard(modifier = Modifier.fillMaxWidth()) {
        Column(verticalArrangement = Arrangement.spacedBy(Spacing.small)) {
            Row(horizontalArrangement = Arrangement.spacedBy(Spacing.medium), verticalAlignment = Alignment.CenterVertically) {
                VisitorBadge(R.drawable.ic_profile)
                Column(modifier = Modifier.weight(1f)) {
                    Text(
                        text = visitor.name.orEmpty(),
                        modifier = Modifier.semantics { heading() },
                        style = MaterialTheme.typography.titleLarge.copy(fontWeight = FontWeight.Bold),
                    )
                    listOfNotNull(visitor.mobile?.leftToRight(), visitor.email).filter { it.isNotEmpty() }.forEach { contact ->
                        Text(
                            text = contact,
                            style = MaterialTheme.typography.bodySmall.copy(textDirection = TextDirection.Ltr),
                            color = MaterialTheme.colorScheme.onSurfaceVariant,
                        )
                    }
                }
                VisitorStatusChip(visitor)
            }
            ContactLink.call(visitor.mobile)?.let { ContactLinkButton(it) }
            HorizontalDivider(modifier = Modifier.padding(vertical = Spacing.xSmall), color = MaterialTheme.colorScheme.outlineVariant)
            visitor.visitorPassId?.takeIf { it.isNotEmpty() }?.let { VisitorInfoLine(R.drawable.ic_qr_code, stringResource(R.string.pass_id_label), it) }
            VisitorInfoLine(R.drawable.ic_arrow_down_left, stringResource(R.string.checkin), formats.dateTime(visitor.checkIn).ifEmpty { "-" })
            if (!visitor.isCheckedIn) {
                VisitorInfoLine(R.drawable.ic_arrow_up_right, stringResource(R.string.checkout), formats.dateTime(visitor.checkOut))
            }
            val purpose = VisitorPurpose.of(visitor.purpose)?.let { stringResource(it.labelRes) }
            VisitorInfoLine(R.drawable.ic_note, stringResource(R.string.purpose), purpose ?: "-")
            visitor.reason?.takeIf { it.isNotEmpty() }?.let { VisitorInfoLine(R.drawable.ic_info, stringResource(R.string.reason), it) }
            visitor.email?.takeIf { it.isNotEmpty() }?.let { VisitorInfoLine(R.drawable.ic_email, stringResource(R.string.email), it) }
            visitor.vehicleNo?.takeIf { it.isNotEmpty() }?.let { VisitorInfoLine(R.drawable.ic_car, stringResource(R.string.vehicle_no), it) }
            visitor.civilId?.takeIf { it.isNotEmpty() }?.let { VisitorInfoLine(R.drawable.ic_security, stringResource(R.string.civil_id), it) }
            visitor.passportNumber?.takeIf { it.isNotEmpty() }?.let { VisitorInfoLine(R.drawable.ic_legal, stringResource(R.string.passport), it) }
            visitor.notes?.takeIf { it.isNotEmpty() }?.let { NotesLine(it) }
        }
    }
}

/** The notes, three lines with "read more" when they are longer. */
@Composable
private fun NotesLine(notes: String) {
    var expanded by rememberSaveable { mutableStateOf(false) }
    var overflows by remember { mutableStateOf(false) }
    Column(modifier = Modifier.fillMaxWidth().animateContentSize()) {
        Row(horizontalArrangement = Arrangement.spacedBy(Spacing.small)) {
            Icon(
                painter = painterResource(R.drawable.ic_note),
                contentDescription = null,
                modifier = Modifier.size(18.dp),
                tint = MaterialTheme.colorScheme.onSurfaceVariant,
            )
            Text("${stringResource(R.string.notes)}:", style = MaterialTheme.typography.bodyMedium, color = MaterialTheme.colorScheme.onSurfaceVariant)
        }
        Text(
            text = notes,
            modifier = Modifier.padding(start = 26.dp, top = Spacing.xSmall),
            style = MaterialTheme.typography.bodyMedium,
            maxLines = if (expanded) Int.MAX_VALUE else NOTES_LINES,
            overflow = TextOverflow.Ellipsis,
            onTextLayout = { layout -> if (!expanded) overflows = layout.hasVisualOverflow },
        )
        if (overflows || expanded) {
            MahamTextButton(
                text = stringResource(if (expanded) R.string.read_less else R.string.read_more).trim(),
                onClick = { expanded = !expanded },
                modifier = Modifier.padding(start = Spacing.medium),
            )
        }
    }
}

private const val NOTES_LINES = 3

/** "Duty Information": the site the visit was to and the employee who registered it. */
@Composable
private fun DutyCard(guard: VisitorPerson?, site: VisitorPerson?) {
    if (guard == null && site == null) return
    Column(verticalArrangement = Arrangement.spacedBy(Spacing.small)) {
        SectionTitle(stringResource(R.string.duty_information))
        MahamCard(modifier = Modifier.fillMaxWidth()) {
            Column(verticalArrangement = Arrangement.spacedBy(Spacing.medium)) {
                site?.let { DutyRow(stringResource(R.string.site), it, R.drawable.ic_site) }
                if (site != null && guard != null) HorizontalDivider(color = MaterialTheme.colorScheme.outlineVariant)
                guard?.let { DutyRow(stringResource(R.string.employee), it, R.drawable.ic_security) }
            }
        }
    }
}

@Composable
private fun DutyRow(title: String, person: VisitorPerson, iconRes: Int) {
    Row(horizontalArrangement = Arrangement.spacedBy(Spacing.medium), verticalAlignment = Alignment.CenterVertically) {
        VisitorBadge(iconRes)
        Column(modifier = Modifier.weight(1f).semantics(mergeDescendants = true) {}) {
            Text(title, style = MaterialTheme.typography.labelMedium, color = MaterialTheme.colorScheme.onSurfaceVariant)
            Text(person.name?.takeIf { it.isNotEmpty() } ?: "-", style = MaterialTheme.typography.titleSmall)
            person.mobile?.takeIf { it.isNotEmpty() }?.let { ContactLine(R.drawable.ic_support, it.leftToRight()) }
            person.email?.takeIf { it.isNotEmpty() }?.let { ContactLine(R.drawable.ic_email, it) }
        }
    }
}

@Composable
private fun ContactLine(iconRes: Int, value: String) {
    Row(horizontalArrangement = Arrangement.spacedBy(Spacing.xSmall), verticalAlignment = Alignment.CenterVertically) {
        Icon(painterResource(iconRes), contentDescription = null, modifier = Modifier.size(14.dp), tint = MaterialTheme.colorScheme.onSurfaceVariant)
        Text(
            text = value,
            style = MaterialTheme.typography.bodySmall.copy(textDirection = TextDirection.Ltr),
            color = MaterialTheme.colorScheme.onSurfaceVariant,
            maxLines = 1,
            overflow = TextOverflow.Ellipsis,
        )
    }
}

@Composable
private fun SectionTitle(text: String) {
    Text(
        text = text,
        modifier = Modifier.padding(horizontal = Spacing.xSmall).semantics { heading() },
        style = MaterialTheme.typography.titleMedium.copy(fontWeight = FontWeight.Bold),
    )
}

/**
 * The civil ID pages, else (for older records) the single document; then the passport pages.
 */
@Composable
private fun DocumentSections(visitor: Visitor, fileUrl: (String) -> String?, onOpen: (AttachmentItem) -> Unit) {
    val civilTitle = "${stringResource(R.string.civil_id_label)} ${stringResource(R.string.document_image_label)}"
    val passportTitle = "${stringResource(R.string.passport_number)} ${stringResource(R.string.document_image_label)}"
    val legacy = visitor.legacyDocuments.firstOrNull { !VisitorFiles.isRecordId(it) }
    when {
        visitor.civilIdImages.isNotEmpty() -> DocumentSection(civilTitle, visitor.civilIdImages, fileUrl, onOpen)
        visitor.passportImages.isEmpty() && legacy != null ->
            DocumentSection(stringResource(R.string.uploaded_document), listOf(VisitorFile(fileUrl = legacy)), fileUrl, onOpen)
    }
    if (visitor.passportImages.isNotEmpty()) DocumentSection(passportTitle, visitor.passportImages, fileUrl, onOpen)
}

@Composable
private fun DocumentSection(title: String, files: List<VisitorFile>, fileUrl: (String) -> String?, onOpen: (AttachmentItem) -> Unit) {
    val items = files.mapNotNull { file -> fileUrl(file.fileUrl)?.let { AttachmentItem.of(it, file.name) } }
    if (items.isEmpty()) return
    Column(verticalArrangement = Arrangement.spacedBy(Spacing.small)) {
        SectionTitle(title)
        MahamCard(modifier = Modifier.fillMaxWidth()) {
            AttachmentTiles(items = items, onOpen = onOpen, tileSize = 96.dp)
        }
    }
}

@Composable
private fun VehiclesCard(visitor: Visitor, fileUrl: (String) -> String?, onOpen: (AttachmentItem) -> Unit) {
    Column(verticalArrangement = Arrangement.spacedBy(Spacing.small)) {
        SectionTitle(stringResource(R.string.vehicles_label))
        MahamCard(modifier = Modifier.fillMaxWidth()) {
            Column(verticalArrangement = Arrangement.spacedBy(Spacing.medium)) {
                visitor.vehicles.forEachIndexed { index, vehicle ->
                    if (index > 0) HorizontalDivider(color = MaterialTheme.colorScheme.outlineVariant)
                    Row(horizontalArrangement = Arrangement.spacedBy(Spacing.medium), verticalAlignment = Alignment.CenterVertically) {
                        VisitorBadge(R.drawable.ic_car)
                        Column(modifier = Modifier.weight(1f).semantics(mergeDescendants = true) {}) {
                            Text(stringResource(R.string.plate_number), style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
                            Text(vehicle.vehicleNo?.takeIf { it.isNotEmpty() } ?: "-", style = MaterialTheme.typography.titleMedium.copy(fontWeight = FontWeight.Bold))
                        }
                        vehicle.imagePath?.let(fileUrl)?.let { url ->
                            AttachmentTiles(items = listOf(AttachmentItem.of(url)), onOpen = onOpen, tileSize = 48.dp)
                        }
                    }
                }
            }
        }
    }
}

/** "Visitor Pass QR", folded until tapped. */
@Composable
private fun PassCard(address: String) {
    var shown by rememberSaveable { mutableStateOf(false) }
    val title = stringResource(R.string.visitor_pass_qr_title)
    MahamCard(modifier = Modifier.fillMaxWidth().animateContentSize()) {
        Row(
            modifier = Modifier
                .fillMaxWidth()
                .clickable(role = Role.Button, onClickLabel = stringResource(R.string.tap_to_show_hide_qr)) { shown = !shown }
                .heightIn(min = Sizes.listRowMinHeight),
            horizontalArrangement = Arrangement.spacedBy(Spacing.medium),
            verticalAlignment = Alignment.CenterVertically,
        ) {
            VisitorBadge(R.drawable.ic_qr_code)
            Column(modifier = Modifier.weight(1f)) {
                Text(title, style = MaterialTheme.typography.titleMedium.copy(fontWeight = FontWeight.Bold))
                Text(stringResource(R.string.tap_to_show_hide_qr), style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
            }
            Icon(
                painter = painterResource(R.drawable.ic_arrow_down),
                contentDescription = null,
                modifier = Modifier.rotate(if (shown) 180f else 0f),
                tint = MaterialTheme.colorScheme.onSurfaceVariant,
            )
        }
        if (shown) {
            HorizontalDivider(modifier = Modifier.padding(vertical = Spacing.medium), color = MaterialTheme.colorScheme.outlineVariant)
            Column(modifier = Modifier.fillMaxWidth(), horizontalAlignment = Alignment.CenterHorizontally) {
                VisitorPassCode(content = address, description = title)
                Text(
                    text = stringResource(R.string.visitor_pass_qr_scan_desc),
                    modifier = Modifier.padding(top = Spacing.medium),
                    style = MaterialTheme.typography.bodySmall,
                    color = MaterialTheme.colorScheme.onSurfaceVariant,
                    textAlign = TextAlign.Center,
                )
            }
        }
    }
}

/** "Scan History": every scan of the pass, newest first; a scan unfolds to who scanned it. */
@Composable
private fun ScansCard(scans: List<VisitorScan>, isLoading: Boolean, formats: VisitorFormats) {
    MahamCard(modifier = Modifier.fillMaxWidth()) {
        Row(horizontalArrangement = Arrangement.spacedBy(Spacing.small), verticalAlignment = Alignment.CenterVertically) {
            VisitorBadge(R.drawable.ic_clock)
            Text(
                text = stringResource(R.string.scan_history_title),
                modifier = Modifier.weight(1f).semantics { heading() },
                style = MaterialTheme.typography.titleMedium.copy(fontWeight = FontWeight.Bold),
            )
            if (isLoading) {
                CircularProgressIndicator(modifier = Modifier.size(16.dp), strokeWidth = 2.dp)
            } else {
                CountBadge(scans.size)
            }
        }
        HorizontalDivider(modifier = Modifier.padding(vertical = Spacing.small), color = MaterialTheme.colorScheme.outlineVariant)
        when {
            isLoading && scans.isEmpty() -> Unit
            scans.isEmpty() -> Text(
                text = stringResource(R.string.no_scan_history_available),
                modifier = Modifier.padding(vertical = Spacing.small),
                style = MaterialTheme.typography.bodyMedium,
                color = MaterialTheme.colorScheme.onSurfaceVariant,
            )
            else -> Column {
                scans.forEachIndexed { index, scan ->
                    if (index > 0) HorizontalDivider(color = MaterialTheme.colorScheme.outlineVariant)
                    ScanRow(number = index + 1, scan = scan, formats = formats)
                }
            }
        }
    }
}

@Composable
private fun ScanRow(number: Int, scan: VisitorScan, formats: VisitorFormats) {
    var expanded by rememberSaveable(scan.id) { mutableStateOf(false) }
    val scannedBy = scan.scannedByName?.takeIf { it.isNotEmpty() }
    Column(
        modifier = Modifier
            .fillMaxWidth()
            .clickable(enabled = scannedBy != null, role = Role.Button) { expanded = !expanded }
            .heightIn(min = Sizes.listRowMinHeight)
            .padding(vertical = Spacing.small)
            .animateContentSize(),
    ) {
        Row(horizontalArrangement = Arrangement.spacedBy(Spacing.medium), verticalAlignment = Alignment.CenterVertically) {
            Box(
                modifier = Modifier.size(32.dp).background(MaterialTheme.colorScheme.secondaryContainer, CircleShape),
                contentAlignment = Alignment.Center,
            ) {
                Text("$number", style = MaterialTheme.typography.labelMedium, color = MaterialTheme.colorScheme.onSecondaryContainer)
            }
            Column(modifier = Modifier.weight(1f)) {
                Row(horizontalArrangement = Arrangement.spacedBy(Spacing.xSmall), verticalAlignment = Alignment.CenterVertically) {
                    Icon(painterResource(R.drawable.ic_location), contentDescription = null, modifier = Modifier.size(14.dp))
                    Text(
                        text = scan.location?.takeIf { it.isNotEmpty() } ?: stringResource(R.string.unknown_location),
                        style = MaterialTheme.typography.titleSmall,
                        maxLines = if (expanded) Int.MAX_VALUE else 1,
                        overflow = TextOverflow.Ellipsis,
                    )
                }
                Text(
                    text = "${formats.scanDay(scan.scannedAt)}  ${formats.scanTime(scan.scannedAt)}",
                    style = MaterialTheme.typography.bodySmall,
                    color = MaterialTheme.colorScheme.onSurfaceVariant,
                )
            }
            if (scannedBy != null) {
                Icon(
                    painter = painterResource(R.drawable.ic_arrow_down),
                    contentDescription = null,
                    modifier = Modifier.size(20.dp).rotate(if (expanded) 180f else 0f),
                    tint = MaterialTheme.colorScheme.onSurfaceVariant,
                )
            }
        }
        if (expanded && scannedBy != null) {
            Text(
                text = stringResource(R.string.scanned_by, scannedBy),
                modifier = Modifier.padding(start = 44.dp, top = Spacing.xSmall),
                style = MaterialTheme.typography.bodySmall,
                color = MaterialTheme.colorScheme.onSurfaceVariant,
            )
        }
    }
}
