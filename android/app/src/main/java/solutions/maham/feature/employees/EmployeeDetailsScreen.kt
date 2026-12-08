package solutions.maham.feature.employees

import android.content.ClipData
import androidx.annotation.DrawableRes
import androidx.annotation.StringRes
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.ExperimentalLayoutApi
import androidx.compose.foundation.layout.FlowRow
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.consumeWindowInsets
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.widthIn
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.ClipEntry
import androidx.compose.ui.platform.LocalClipboard
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.semantics.heading
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import java.time.format.DateTimeFormatter
import kotlinx.coroutines.launch
import solutions.maham.R
import solutions.maham.core.employee.EmployeeBalanceLine
import solutions.maham.core.employee.EmployeeDetailField
import solutions.maham.core.employee.EmployeeDetailRow
import solutions.maham.core.employee.EmployeeDetailSection
import solutions.maham.core.employee.EmployeeDetailSectionKind
import solutions.maham.core.employee.EmployeeDetailValue
import solutions.maham.core.employee.EmployeeDocumentKind
import solutions.maham.core.employee.EmployeeDocumentStatus
import solutions.maham.core.employee.EmployeeDocumentTile
import solutions.maham.core.employee.EmployeeHeader
import solutions.maham.designsystem.component.AccessDeniedState
import solutions.maham.designsystem.component.AttachmentItem
import solutions.maham.designsystem.component.AttachmentTiles
import solutions.maham.designsystem.component.AttachmentViewer
import solutions.maham.designsystem.component.Avatar
import solutions.maham.designsystem.component.DetailCard
import solutions.maham.designsystem.component.ContactLink
import solutions.maham.designsystem.component.ContactLinkButton
import solutions.maham.designsystem.component.DetailRow
import solutions.maham.designsystem.component.ErrorState
import solutions.maham.designsystem.component.LoadingState
import solutions.maham.designsystem.component.MahamBottomSheet
import solutions.maham.designsystem.component.MahamCard
import solutions.maham.designsystem.component.MahamScreen
import solutions.maham.designsystem.component.MahamTextButton
import solutions.maham.designsystem.component.SecondaryButton
import solutions.maham.designsystem.component.StatusChip
import solutions.maham.designsystem.component.StatusTone
import solutions.maham.designsystem.message.AppMessenger
import solutions.maham.designsystem.message.MessageKind
import solutions.maham.designsystem.text.currentLocale
import solutions.maham.designsystem.text.leftToRight
import solutions.maham.designsystem.text.uiText
import solutions.maham.designsystem.theme.Sizes
import solutions.maham.designsystem.theme.Spacing
import solutions.maham.feature.leave.BalanceFigure
import solutions.maham.feature.leave.formatDays

/** "Employee Details". */
@Composable
internal fun EmployeeDetailsScreen(
    viewModel: EmployeeDetailsViewModel,
    messenger: AppMessenger,
    onBack: () -> Unit,
    onOpenPayrollHistory: () -> Unit,
) {
    val state by viewModel.state.collectAsStateWithLifecycle()
    var shownFile by remember { mutableStateOf<AttachmentItem?>(null) }
    MahamScreen(
        title = stringResource(R.string.employee_details),
        onBack = onBack,
    ) { padding ->
        val area = Modifier.fillMaxSize().padding(padding).consumeWindowInsets(padding)
        val error = state.error
        when {
            !state.canView -> AccessDeniedState(onGoBack = onBack, modifier = area)
            state.employee != null -> Box(modifier = area.verticalScroll(rememberScrollState()), contentAlignment = Alignment.TopCenter) {
                EmployeeDetails(
                    state = state,
                    viewModel = viewModel,
                    onOpenFile = { shownFile = it },
                    onOpenPayrollHistory = onOpenPayrollHistory,
                    modifier = Modifier.widthIn(max = Sizes.contentMaxWidth).fillMaxWidth().padding(Spacing.normal),
                )
            }
            error != null && !state.loading -> ErrorState(error = error, onRetry = viewModel::load, modifier = area)
            else -> LoadingState(modifier = area)
        }
    }
    state.balances?.let { BalancesSheet(it, viewModel) }
    shownFile?.let { file ->
        AttachmentViewer(
            item = file,
            onDismiss = { shownFile = null },
            onUnavailable = { messenger.show(uiText(R.string.export_open_unavailable), MessageKind.ERROR) },
        )
    }
}

@Composable
private fun EmployeeDetails(
    state: EmployeeDetailsUiState,
    viewModel: EmployeeDetailsViewModel,
    onOpenFile: (AttachmentItem) -> Unit,
    onOpenPayrollHistory: () -> Unit,
    modifier: Modifier,
) {
    val employee = state.employee ?: return
    val dayFormat = rememberDetailDayFormat()
    Column(modifier = modifier, verticalArrangement = Arrangement.spacedBy(Spacing.medium)) {
        state.header?.let { PersonHeaderCard(it, pictureUrl = viewModel.pictureUrl(it.imagePath), onCopied = viewModel::numberCopied) }
        PersonStatsCard(state.stats, dayFormat)
        // A labelled button in the content rather than a bare icon in the top bar, so it is found and easy to hit.
        SecondaryButton(
            text = stringResource(R.string.payroll_history),
            onClick = onOpenPayrollHistory,
            leadingIcon = painterResource(R.drawable.ic_pay),
            modifier = Modifier.fillMaxWidth(),
        )
        state.sections.forEach { section ->
            PersonSectionCard(section, dayFormat, onViewBalances = viewModel::openBalances)
            if (section.kind == EmployeeDetailSectionKind.PROFESSIONAL) {
                val files = employee.documents.mapNotNull { file -> viewModel.fileUrl(file.fileUrl)?.let { AttachmentItem.of(it, file.name) } }
                PersonDocumentsCard(state.documentTiles, files, onOpenFile)
            }
        }
    }
}

/**
 * The picture, name, status, number and contacts of an employee or a site supervisor.
 *
 * @param numberLabel what the number is called: "Employee ID" or "Site Supervisor ID".
 */
@Composable
internal fun PersonHeaderCard(
    header: EmployeeHeader,
    pictureUrl: String?,
    onCopied: () -> Unit,
    @StringRes numberLabel: Int = R.string.employee_id_label,
) {
    val clipboard = LocalClipboard.current
    val scope = rememberCoroutineScope()
    MahamCard(modifier = Modifier.fillMaxWidth()) {
        Row(horizontalArrangement = Arrangement.spacedBy(Spacing.medium), verticalAlignment = Alignment.Top) {
            Avatar(name = header.name, imageUrl = pictureUrl, size = 64.dp)
            Column(modifier = Modifier.weight(1f), verticalArrangement = Arrangement.spacedBy(Spacing.xSmall)) {
                Text(
                    header.name ?: "-",
                    modifier = Modifier.semantics { heading() },
                    style = MaterialTheme.typography.titleLarge,
                    fontWeight = FontWeight.Bold,
                )
                header.typeTitle?.let { Text(it, style = MaterialTheme.typography.bodyMedium, color = MaterialTheme.colorScheme.onSurfaceVariant) }
                ActiveStatusChip(active = header.isActive)
            }
        }
        header.employeeNumber?.let { number ->
            Row(
                modifier = Modifier.padding(top = Spacing.small),
                horizontalArrangement = Arrangement.spacedBy(Spacing.small),
                verticalAlignment = Alignment.CenterVertically,
            ) {
                Text(
                    "${stringResource(numberLabel)}: $number",
                    modifier = Modifier.weight(1f, fill = false),
                    style = MaterialTheme.typography.bodyMedium,
                )
                MahamTextButton(
                    text = stringResource(R.string.copy),
                    onClick = {
                        scope.launch {
                            clipboard.setClipEntry(ClipEntry(ClipData.newPlainText(number, number)))
                            onCopied()
                        }
                    },
                )
            }
        }
        // The phone carries "Call"; the address has no position to show on a map.
        val lines = listOfNotNull(
            header.email?.let { Triple(R.drawable.ic_email, it, null) },
            header.mobile?.let { Triple(R.drawable.ic_support, it.leftToRight(), ContactLink.call(it)) },
            header.location?.let { Triple(R.drawable.ic_location, it, null) },
        )
        if (lines.isNotEmpty()) {
            HorizontalDivider(modifier = Modifier.padding(vertical = Spacing.small), color = MaterialTheme.colorScheme.outlineVariant)
            Column(verticalArrangement = Arrangement.spacedBy(Spacing.xSmall)) {
                lines.forEach { (icon, text, link) ->
                    IconLine(icon, text)
                    link?.let { ContactLinkButton(it) }
                }
            }
        }
    }
}

/** Experience, site, week off and leave policy, two to a row. */
@Composable
internal fun PersonStatsCard(stats: List<EmployeeDetailRow>, dayFormat: DateTimeFormatter) {
    MahamCard(modifier = Modifier.fillMaxWidth()) {
        Column(verticalArrangement = Arrangement.spacedBy(Spacing.medium)) {
            stats.chunked(2).forEach { pair ->
                Row(horizontalArrangement = Arrangement.spacedBy(Spacing.medium)) {
                    pair.forEach { stat ->
                        Column(
                            modifier = Modifier.weight(1f).semantics(mergeDescendants = true) {},
                            verticalArrangement = Arrangement.spacedBy(Spacing.xSmall),
                        ) {
                            Text(stringResource(stat.field.labelRes), style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
                            Text(valueText(stat.value, dayFormat), style = MaterialTheme.typography.titleSmall, fontWeight = FontWeight.Bold)
                        }
                    }
                }
            }
        }
    }
}

/**
 * @param onViewBalances opens the leave balances under the leave policy; null shows no button.
 * @param numberLabel what the number is called: "Employee ID" or "Site Supervisor ID".
 */
@Composable
internal fun PersonSectionCard(
    section: EmployeeDetailSection,
    dayFormat: DateTimeFormatter,
    onViewBalances: (() -> Unit)?,
    @StringRes numberLabel: Int = R.string.employee_id_label,
) {
    DetailCard(title = stringResource(section.kind.titleRes), iconRes = section.kind.iconRes) {
        section.rows.forEach { row ->
            val label = if (row.field == EmployeeDetailField.EMPLOYEE_NUMBER) numberLabel else row.field.labelRes
            val value = valueText(row.value, dayFormat)
            DetailRow(
                label = stringResource(label),
                value = if (row.field == EmployeeDetailField.PHONE && row.value != null) value.leftToRight() else value,
            )
            if (row.field == EmployeeDetailField.LEAVE_POLICY && onViewBalances != null) {
                SecondaryButton(
                    text = stringResource(R.string.view_leave_balance),
                    onClick = onViewBalances,
                    leadingIcon = painterResource(R.drawable.ic_leave),
                    modifier = Modifier.fillMaxWidth().padding(vertical = Spacing.small),
                )
            }
        }
    }
}

/** The three identity documents, and the files stored for the employee. */
@OptIn(ExperimentalLayoutApi::class)
@Composable
internal fun PersonDocumentsCard(tiles: List<EmployeeDocumentTile>, files: List<AttachmentItem>, onOpenFile: (AttachmentItem) -> Unit) {
    DetailCard(title = stringResource(R.string.documents), iconRes = R.drawable.ic_document) {
        FlowRow(
            modifier = Modifier.fillMaxWidth(),
            horizontalArrangement = Arrangement.spacedBy(Spacing.small),
            verticalArrangement = Arrangement.spacedBy(Spacing.small),
        ) {
            tiles.forEach { tile ->
                Row(
                    modifier = Modifier.widthIn(min = 160.dp).semantics(mergeDescendants = true) {},
                    horizontalArrangement = Arrangement.spacedBy(Spacing.small),
                    verticalAlignment = Alignment.CenterVertically,
                ) {
                    Icon(
                        painterResource(tile.kind.iconRes),
                        contentDescription = null,
                        modifier = Modifier.size(20.dp),
                        tint = MaterialTheme.colorScheme.onSurfaceVariant,
                    )
                    Column(verticalArrangement = Arrangement.spacedBy(Spacing.xSmall)) {
                        Text(stringResource(tile.kind.titleRes), style = MaterialTheme.typography.bodyMedium, fontWeight = FontWeight.Bold)
                        StatusChip(label = stringResource(tile.status.titleRes), tone = tile.status.tone)
                    }
                }
            }
        }
        if (files.isNotEmpty()) {
            AttachmentTiles(items = files, onOpen = onOpenFile, modifier = Modifier.padding(top = Spacing.small), tileSize = 72.dp)
        }
    }
}

/** "Leave Balances - Policy": each leave type of the employee's policy. */
@Composable
private fun BalancesSheet(sheet: EmployeeBalancesUiState, viewModel: EmployeeDetailsViewModel) {
    val title = stringResource(R.string.leave_balances).let { base -> sheet.policyName?.let { "$base - $it" } ?: base }
    MahamBottomSheet(onDismiss = viewModel::closeBalances, title = title) {
        Column(
            modifier = Modifier.padding(horizontal = Spacing.normal).fillMaxWidth(),
            verticalArrangement = Arrangement.spacedBy(Spacing.medium),
        ) {
            val error = sheet.error
            when {
                sheet.loading -> Box(modifier = Modifier.fillMaxWidth().padding(vertical = Spacing.large), contentAlignment = Alignment.Center) {
                    CircularProgressIndicator()
                }
                error != null -> ErrorState(error = error, onRetry = viewModel::retryBalances)
                sheet.lines.isEmpty() -> Text(
                    stringResource(R.string.no_leave_balances_found),
                    modifier = Modifier.fillMaxWidth().padding(vertical = Spacing.large),
                    style = MaterialTheme.typography.bodyMedium,
                    color = MaterialTheme.colorScheme.onSurfaceVariant,
                )
                else -> sheet.lines.forEach { BalanceCard(it) }
            }
        }
    }
}

@OptIn(ExperimentalLayoutApi::class)
@Composable
private fun BalanceCard(line: EmployeeBalanceLine) {
    MahamCard(modifier = Modifier.fillMaxWidth()) {
        Column(verticalArrangement = Arrangement.spacedBy(Spacing.medium)) {
            FlowRow(
                horizontalArrangement = Arrangement.spacedBy(Spacing.small),
                verticalArrangement = Arrangement.spacedBy(Spacing.xSmall),
                itemVerticalAlignment = Alignment.CenterVertically,
            ) {
                Text(line.name, style = MaterialTheme.typography.titleSmall, fontWeight = FontWeight.Bold)
                line.code?.let { StatusChip(label = it, tone = StatusTone.NEUTRAL) }
                line.isPaid?.let { paid ->
                    StatusChip(
                        label = stringResource(if (paid) R.string.leave_paid_short else R.string.leave_unpaid_short),
                        tone = if (paid) StatusTone.SUCCESS else StatusTone.NEUTRAL,
                    )
                }
            }
            Row {
                BalanceFigure(stringResource(R.string.leave_balance_allocated), formatDays(line.allocated), Modifier.weight(1f))
                BalanceFigure(stringResource(R.string.leave_balance_taken), formatDays(line.taken), Modifier.weight(1f))
                BalanceFigure(stringResource(R.string.leave_balance_remaining), formatDays(line.remaining), Modifier.weight(1f), emphasised = true)
            }
            Row(horizontalArrangement = Arrangement.spacedBy(Spacing.medium)) {
                BalanceDetail(stringResource(R.string.carry_forward), line.carryForwardDays.toString(), Modifier.weight(1f))
                BalanceDetail(stringResource(R.string.eligible_after), line.eligibleAfterDays.toString(), Modifier.weight(1f))
            }
            Row(horizontalArrangement = Arrangement.spacedBy(Spacing.medium)) {
                BalanceDetail(stringResource(R.string.medical_doc), yesNo(line.documentsRequired), Modifier.weight(1f))
                BalanceDetail(
                    label = stringResource(R.string.advance_notice),
                    value = yesNo(line.advanceNoticeRequired),
                    modifier = Modifier.weight(1f),
                    notes = line.noticeRules.map { rule ->
                        stringResource(R.string.advance_notice_rule_hint, formatDays(rule.leaveDays), (rule.applyBeforeDays ?: 0).toString())
                    },
                )
            }
        }
    }
}

@Composable
private fun BalanceDetail(label: String, value: String, modifier: Modifier = Modifier, notes: List<String> = emptyList()) {
    Column(modifier = modifier.semantics(mergeDescendants = true) {}, verticalArrangement = Arrangement.spacedBy(Spacing.xSmall)) {
        Text(label, style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
        Text(value, style = MaterialTheme.typography.bodyMedium, fontWeight = FontWeight.SemiBold)
        notes.forEach { Text(it, style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant) }
    }
}

@Composable
private fun yesNo(value: Boolean): String = stringResource(if (value) R.string.yes_label else R.string.no_label)

@Composable
internal fun rememberDetailDayFormat(): DateTimeFormatter {
    val locale = currentLocale
    return remember(locale) { DateTimeFormatter.ofPattern("dd MMM yyyy", locale) }
}

@Composable
private fun valueText(value: EmployeeDetailValue?, dayFormat: DateTimeFormatter): String = when (value) {
    null -> "-"
    is EmployeeDetailValue.Text -> value.text
    is EmployeeDetailValue.Day -> value.date.format(dayFormat)
    is EmployeeDetailValue.Sex -> stringResource(value.gender.titleRes)
    is EmployeeDetailValue.WeekDays -> value.days.map { stringResource(weekDayNames[it]) }.joinToString(", ")
}

@get:StringRes
private val EmployeeDetailField.labelRes: Int
    get() = when (this) {
        EmployeeDetailField.DATE_OF_BIRTH -> R.string.date_of_birth
        EmployeeDetailField.NATIONALITY -> R.string.nationality_label
        EmployeeDetailField.GENDER -> R.string.gender
        EmployeeDetailField.QUALIFICATION -> R.string.qualification
        EmployeeDetailField.EMPLOYEE_NUMBER -> R.string.employee_id_label
        EmployeeDetailField.PHONE -> R.string.phone_number
        EmployeeDetailField.EMAIL -> R.string.email
        EmployeeDetailField.EMPLOYEE_TYPE -> R.string.employee_type
        EmployeeDetailField.SITE -> R.string.site
        EmployeeDetailField.JOIN_DATE -> R.string.join_date
        EmployeeDetailField.WEEK_OFF -> R.string.week_off
        EmployeeDetailField.LEAVE_POLICY -> R.string.leave_policy
        EmployeeDetailField.WORK_LOCATION -> R.string.work_location
        EmployeeDetailField.CIVIL_ID -> R.string.civil_id_label
        EmployeeDetailField.CIVIL_ID_EXPIRY -> R.string.civil_id_expiry_date_label
        EmployeeDetailField.PASSPORT_NUMBER -> R.string.passport_number
        EmployeeDetailField.PASSPORT_EXPIRY -> R.string.passport_expiry_date
        EmployeeDetailField.DRIVING_LICENCE -> R.string.driving_licence_number
        EmployeeDetailField.DRIVING_LICENCE_EXPIRY -> R.string.driving_licence_expiry_date
        EmployeeDetailField.HEIGHT -> R.string.height
        EmployeeDetailField.WEIGHT -> R.string.weight
        EmployeeDetailField.FULL_ADDRESS -> R.string.full_address
        EmployeeDetailField.COUNTRY -> R.string.country
        EmployeeDetailField.STATE -> R.string.state
        EmployeeDetailField.CITY -> R.string.city
        EmployeeDetailField.NOTES -> R.string.notes
        EmployeeDetailField.EXPERIENCE -> R.string.experience
    }

@get:StringRes
private val EmployeeDetailSectionKind.titleRes: Int
    get() = when (this) {
        EmployeeDetailSectionKind.PERSONAL -> R.string.personal_details
        EmployeeDetailSectionKind.PROFESSIONAL -> R.string.professional_details
        EmployeeDetailSectionKind.IDENTIFICATION -> R.string.identification_documents
        EmployeeDetailSectionKind.PHYSICAL -> R.string.physical_details
        EmployeeDetailSectionKind.PERMANENT_ADDRESS -> R.string.permanent_address
        EmployeeDetailSectionKind.PRESENT_ADDRESS -> R.string.present_address_label
        EmployeeDetailSectionKind.NOTES -> R.string.notes
    }

@get:DrawableRes
private val EmployeeDetailSectionKind.iconRes: Int
    get() = when (this) {
        EmployeeDetailSectionKind.PERSONAL -> R.drawable.ic_profile
        EmployeeDetailSectionKind.PROFESSIONAL -> R.drawable.ic_multi_person
        EmployeeDetailSectionKind.IDENTIFICATION -> R.drawable.ic_security
        EmployeeDetailSectionKind.PHYSICAL -> R.drawable.ic_info
        EmployeeDetailSectionKind.PERMANENT_ADDRESS -> R.drawable.ic_home
        EmployeeDetailSectionKind.PRESENT_ADDRESS -> R.drawable.ic_location
        EmployeeDetailSectionKind.NOTES -> R.drawable.ic_note
    }

@get:StringRes
private val EmployeeDocumentKind.titleRes: Int
    get() = when (this) {
        EmployeeDocumentKind.CIVIL_ID -> R.string.civil_id_label
        EmployeeDocumentKind.PASSPORT -> R.string.passport_number
        EmployeeDocumentKind.DRIVING_LICENCE -> R.string.driving_licence_number
    }

@get:DrawableRes
private val EmployeeDocumentKind.iconRes: Int
    get() = when (this) {
        EmployeeDocumentKind.CIVIL_ID -> R.drawable.ic_profile
        EmployeeDocumentKind.PASSPORT -> R.drawable.ic_document
        EmployeeDocumentKind.DRIVING_LICENCE -> R.drawable.ic_car
    }

@get:StringRes
private val EmployeeDocumentStatus.titleRes: Int
    get() = when (this) {
        EmployeeDocumentStatus.VERIFIED -> R.string.verified
        EmployeeDocumentStatus.PENDING -> R.string.pending
        EmployeeDocumentStatus.NOT_UPLOADED -> R.string.document_not_uploaded
    }

private val EmployeeDocumentStatus.tone: StatusTone
    get() = when (this) {
        EmployeeDocumentStatus.VERIFIED -> StatusTone.SUCCESS
        EmployeeDocumentStatus.PENDING -> StatusTone.PENDING
        EmployeeDocumentStatus.NOT_UPLOADED -> StatusTone.DANGER
    }
