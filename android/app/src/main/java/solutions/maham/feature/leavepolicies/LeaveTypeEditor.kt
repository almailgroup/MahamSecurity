package solutions.maham.feature.leavepolicies

import androidx.activity.compose.BackHandler
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.ColumnScope
import androidx.compose.foundation.layout.ExperimentalLayoutApi
import androidx.compose.foundation.layout.FlowRow
import androidx.compose.foundation.layout.consumeWindowInsets
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.imePadding
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.widthIn
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.foundation.text.input.InputTransformation
import androidx.compose.foundation.text.input.TextFieldBuffer
import androidx.compose.foundation.text.input.TextFieldState
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateListOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.semantics.heading
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.KeyboardType
import java.util.UUID
import solutions.maham.R
import solutions.maham.core.leavepolicy.CompanyLeaveType
import solutions.maham.core.leavepolicy.LeavePolicyRules
import solutions.maham.core.leavepolicy.LeaveTypeFormError
import solutions.maham.core.leavepolicy.LeaveTypeFormValues
import solutions.maham.core.leavepolicy.NoticeRuleText
import solutions.maham.designsystem.component.ButtonSize
import solutions.maham.designsystem.component.ChoiceChip
import solutions.maham.designsystem.component.ChoiceChips
import solutions.maham.designsystem.component.ConfirmationDialog
import solutions.maham.designsystem.component.DetailRow
import solutions.maham.designsystem.component.DigitsOnly
import solutions.maham.designsystem.component.MahamCard
import solutions.maham.designsystem.component.MahamScreen
import solutions.maham.designsystem.component.MahamTextField
import solutions.maham.designsystem.component.SecondaryButton
import solutions.maham.designsystem.component.StatusChip
import solutions.maham.designsystem.component.StatusTone
import solutions.maham.designsystem.theme.Sizes
import solutions.maham.designsystem.theme.Spacing
import solutions.maham.feature.broadcasts.CardTag
import solutions.maham.feature.complaints.FormSubmitBar

/** One notice rule's two fields; [key] keeps a rule's place while rules come and go. */
class NoticeRuleFields(val key: Long, leaveDays: String = "", applyBeforeDays: String = "") {
    val leaveDays = TextFieldState(leaveDays)
    val applyBeforeDays = TextFieldState(applyBeforeDays)

    fun text() = NoticeRuleText(leaveDays.text.toString(), applyBeforeDays.text.toString())
}

/**
 * "Add Leave Type" and "Edit Leave Type" while open (Flutter `AddLeaveTypeScreen`): a type's
 * name, code, pay, days and rules. It hands the finished type back; the policy form keeps it and
 * the policy's details save it.
 *
 * @param original the type to change; null for a new one.
 */
class LeaveTypeEditor(val original: CompanyLeaveType? = null) {

    private val start = LeaveTypeFormValues.of(original)
    private var nextKey = 0L

    val isEditing: Boolean
        get() = original != null

    val name = TextFieldState(start.name)
    val code = TextFieldState(start.code)
    val daysPerYear = TextFieldState(start.daysPerYear)
    val eligibleAfterDays = TextFieldState(start.eligibleAfterDays)
    val carryForwardDays = TextFieldState(start.carryForwardDays)

    var isPaid by mutableStateOf(start.isPaid)
    var medicalDocumentRequired by mutableStateOf(start.medicalDocumentRequired)
    var advanceNoticeRequired by mutableStateOf(start.advanceNoticeRequired)

    val rules = mutableStateListOf<NoticeRuleFields>().apply {
        start.rules.forEach { add(NoticeRuleFields(nextKey++, it.leaveDays, it.applyBeforeDays)) }
    }

    /** The messages show once "Add Type" or "Save Type" was tapped. */
    var isSubmitted by mutableStateOf(false)
        private set

    /** The rule the user asked to remove, waiting for the answer. */
    var removingRule by mutableStateOf<Long?>(null)
        private set

    /** The form as typed; the name and code keep only what their fields take. */
    fun values() = LeaveTypeFormValues(
        name = LeavePolicyRules.leaveName(name.text.toString()),
        code = LeavePolicyRules.leaveCode(code.text.toString()),
        isPaid = isPaid,
        daysPerYear = daysPerYear.text.toString(),
        eligibleAfterDays = eligibleAfterDays.text.toString(),
        carryForwardDays = carryForwardDays.text.toString(),
        medicalDocumentRequired = medicalDocumentRequired,
        advanceNoticeRequired = advanceNoticeRequired,
        rules = rules.map { it.text() },
    )

    val errors: Set<LeaveTypeFormError>
        get() = if (isSubmitted) values().errors else emptySet()

    /** The name and the days are right, so the type can be handed back. */
    val isComplete: Boolean
        get() = values().errors.isEmpty()

    /** Turns on every message, as a tap on the unfinished form does. */
    fun showErrors() {
        isSubmitted = true
    }

    fun addRule() {
        rules += NoticeRuleFields(nextKey++)
    }

    /** The last rule stays. */
    val canRemoveRules: Boolean
        get() = rules.size > 1

    fun askRemoveRule(key: Long) {
        if (canRemoveRules) removingRule = key
    }

    fun dismissRemoveRule() {
        removingRule = null
    }

    fun confirmRemoveRule() {
        val key = removingRule ?: return
        removingRule = null
        if (canRemoveRules) rules.removeAll { it.key == key }
    }

    /** The finished type, or null with the messages shown. A new type gets an id of its own until the server stores it. */
    fun submit(): CompanyLeaveType? {
        showErrors()
        return values().build(original) { "new-${UUID.randomUUID()}" }
    }
}

/** English letters and spaces, as the Flutter leave name field takes. */
private object LeaveNameLetters : InputTransformation {
    override fun TextFieldBuffer.transformInput() {
        val typed = asCharSequence().toString()
        val kept = LeavePolicyRules.leaveName(typed)
        if (kept != typed) replace(0, length, kept)
    }
}

/** Up to six English letters, as the Flutter leave code field takes. */
private object LeaveCodeLetters : InputTransformation {
    override fun TextFieldBuffer.transformInput() {
        val typed = asCharSequence().toString()
        val kept = LeavePolicyRules.leaveCode(typed)
        if (kept != typed) replace(0, length, kept)
    }
}

/**
 * The leave type form as a page of its own over the screen that opened it. Back closes it
 * without keeping anything.
 */
@Composable
internal fun LeaveTypeEditorPage(editor: LeaveTypeEditor, isSaving: Boolean, onBack: () -> Unit, onSubmit: () -> Unit) {
    BackHandler(onBack = onBack)
    val errors = editor.errors
    MahamScreen(
        title = stringResource(if (editor.isEditing) R.string.edit_leave_type else R.string.add_leave_type),
        onBack = onBack,
        bottomBar = {
            FormSubmitBar(
                text = stringResource(if (editor.isEditing) R.string.save_type else R.string.add_type),
                enabled = !isSaving && editor.isComplete,
                loading = isSaving,
                onClick = onSubmit,
                onIncomplete = editor::showErrors,
            )
        },
    ) { padding ->
        Column(
            modifier = Modifier
                .fillMaxSize()
                .padding(padding)
                .consumeWindowInsets(padding)
                .imePadding()
                .verticalScroll(rememberScrollState())
                .padding(Spacing.normal),
            horizontalAlignment = Alignment.CenterHorizontally,
        ) {
            Column(modifier = Modifier.fillMaxWidth().widthIn(max = Sizes.contentMaxWidth), verticalArrangement = Arrangement.spacedBy(Spacing.medium)) {
                EditorSection(stringResource(R.string.basic_information)) {
                    MahamTextField(
                        state = editor.name,
                        label = stringResource(R.string.leave_name),
                        placeholder = stringResource(R.string.please_enter_sick_leave),
                        error = if (LeaveTypeFormError.NAME_REQUIRED in errors) stringResource(R.string.required) else null,
                        inputTransformation = LeaveNameLetters,
                    )
                    MahamTextField(
                        state = editor.code,
                        label = stringResource(R.string.leave_code_letters_only),
                        placeholder = stringResource(R.string.please_enter_leave_code),
                        inputTransformation = LeaveCodeLetters,
                    )
                    YesNoChoice(
                        label = stringResource(R.string.paid_unpaid),
                        yesLabel = stringResource(R.string.paid_label),
                        noLabel = stringResource(R.string.unpaid_label),
                        value = editor.isPaid,
                        onChange = { editor.isPaid = it },
                    )
                }
                EditorSection(stringResource(R.string.accrual_allowances)) {
                    DaysField(
                        state = editor.daysPerYear,
                        label = stringResource(R.string.number_of_days_per_year),
                        placeholder = stringResource(R.string.eg12),
                        error = if (LeaveTypeFormError.DAYS_INVALID in errors) stringResource(R.string.enter_valid_days) else null,
                    )
                    DaysField(editor.eligibleAfterDays, stringResource(R.string.eligible_after_days), stringResource(R.string.eg90))
                    DaysField(editor.carryForwardDays, stringResource(R.string.carry_forward_days), stringResource(R.string.eg5))
                }
                EditorSection(stringResource(R.string.rules_requirements)) {
                    YesNoChoice(
                        label = stringResource(R.string.medical_document_required),
                        value = editor.medicalDocumentRequired,
                        onChange = { editor.medicalDocumentRequired = it },
                    )
                    YesNoChoice(
                        label = stringResource(R.string.advance_notice_required),
                        value = editor.advanceNoticeRequired,
                        onChange = { editor.advanceNoticeRequired = it },
                    )
                    if (editor.advanceNoticeRequired) NoticeRules(editor)
                }
            }
        }
    }
    if (editor.removingRule != null) {
        ConfirmationDialog(
            title = stringResource(R.string.remove_rule),
            message = stringResource(R.string.delete_desc),
            confirmLabel = stringResource(R.string.remove),
            onConfirm = editor::confirmRemoveRule,
            onDismiss = editor::dismissRemoveRule,
            destructive = true,
        )
    }
}

@Composable
private fun EditorSection(title: String, content: @Composable ColumnScope.() -> Unit) {
    MahamCard(modifier = Modifier.fillMaxWidth()) {
        Column(verticalArrangement = Arrangement.spacedBy(Spacing.medium)) {
            Text(title, modifier = Modifier.semantics { heading() }, style = MaterialTheme.typography.titleMedium, fontWeight = FontWeight.SemiBold)
            content()
        }
    }
}

@Composable
private fun DaysField(state: TextFieldState, label: String, placeholder: String, error: String? = null) {
    MahamTextField(
        state = state,
        label = label,
        placeholder = placeholder,
        error = error,
        inputTransformation = DigitsOnly,
        keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Number),
    )
}

/** A yes or no question as two large chips; the Flutter form asks it with a drop-down. */
@Composable
internal fun YesNoChoice(
    label: String,
    value: Boolean,
    onChange: (Boolean) -> Unit,
    yesLabel: String = stringResource(R.string.yes_label),
    noLabel: String = stringResource(R.string.no_label),
) {
    Column(verticalArrangement = Arrangement.spacedBy(Spacing.small)) {
        Text(label, style = MaterialTheme.typography.titleSmall, color = MaterialTheme.colorScheme.onSurface)
        ChoiceChips {
            ChoiceChip(label = yesLabel, selected = value, onClick = { onChange(true) }, role = Role.RadioButton)
            ChoiceChip(label = noLabel, selected = !value, onClick = { onChange(false) }, role = Role.RadioButton)
        }
    }
}

@Composable
private fun NoticeRules(editor: LeaveTypeEditor) {
    Text(stringResource(R.string.notice_rules), modifier = Modifier.semantics { heading() }, style = MaterialTheme.typography.titleSmall)
    editor.rules.forEachIndexed { index, rule ->
        MahamCard(modifier = Modifier.fillMaxWidth()) {
            Column(verticalArrangement = Arrangement.spacedBy(Spacing.medium)) {
                Text(stringResource(R.string.notice_rule_card_title, (index + 1).toString()), style = MaterialTheme.typography.titleSmall, fontWeight = FontWeight.SemiBold)
                DaysField(rule.leaveDays, stringResource(R.string.leave_duration_days), stringResource(R.string.days))
                DaysField(rule.applyBeforeDays, stringResource(R.string.apply_before_days), stringResource(R.string.days))
                val text = rule.text()
                Text(
                    text = if (text.isComplete) {
                        stringResource(R.string.notice_rule_preview_text, text.leaveDays.trim(), text.applyBeforeDays.trim())
                    } else {
                        stringResource(R.string.enter_notice_rule_prompt)
                    },
                    style = MaterialTheme.typography.bodyMedium,
                    color = MaterialTheme.colorScheme.onSurfaceVariant,
                )
                if (editor.canRemoveRules) {
                    SecondaryButton(
                        text = stringResource(R.string.remove),
                        onClick = { editor.askRemoveRule(rule.key) },
                        modifier = Modifier.fillMaxWidth(),
                        destructive = true,
                        leadingIcon = painterResource(R.drawable.ic_delete),
                        size = ButtonSize.COMPACT,
                    )
                }
            }
        }
    }
    SecondaryButton(
        text = stringResource(R.string.add_rule),
        onClick = editor::addRule,
        modifier = Modifier.fillMaxWidth(),
        leadingIcon = painterResource(R.drawable.ic_add),
    )
}

/**
 * A leave type's card: its name and code, pay and status, its figures and notice rules.
 * [actions] follow at the bottom.
 */
@Composable
internal fun LeaveTypeCardView(type: CompanyLeaveType, modifier: Modifier = Modifier, actions: @Composable ColumnScope.() -> Unit = {}) {
    val yes = stringResource(R.string.yes_label)
    val no = stringResource(R.string.no_label)
    val days = stringResource(R.string.days)
    MahamCard(modifier = modifier.fillMaxWidth()) {
        Column(verticalArrangement = Arrangement.spacedBy(Spacing.small)) {
            Text(type.name, style = MaterialTheme.typography.titleMedium, fontWeight = FontWeight.SemiBold)
            TypeTags(type)
            DetailRow(stringResource(R.string.days_per_year), type.daysPerYear.toString())
            DetailRow(stringResource(R.string.eligible_after), "${type.eligibleAfterDays} $days")
            DetailRow(stringResource(R.string.carry_forward), "${type.carryForwardDays} $days")
            DetailRow(stringResource(R.string.medical_doc), if (type.medicalDocumentRequired) yes else no)
            DetailRow(stringResource(R.string.advance_notice), if (type.advanceNoticeRequired) yes else no)
            if (type.noticeRules.isNotEmpty()) {
                Text(stringResource(R.string.notice_rules_colon), style = MaterialTheme.typography.bodyMedium, fontWeight = FontWeight.Medium)
                type.noticeRules.forEach { rule ->
                    Text(
                        stringResource(R.string.leave_notice_rule_value, LeavePolicyRules.number(rule.leaveDays), rule.applyBeforeDays.toString()),
                        style = MaterialTheme.typography.bodyMedium,
                        color = MaterialTheme.colorScheme.onSurfaceVariant,
                    )
                }
            }
            actions()
        }
    }
}

@OptIn(ExperimentalLayoutApi::class)
@Composable
private fun TypeTags(type: CompanyLeaveType) {
    FlowRow(horizontalArrangement = Arrangement.spacedBy(Spacing.small), verticalArrangement = Arrangement.spacedBy(Spacing.small)) {
        if (type.code.isNotBlank()) CardTag(text = type.code, emphasised = false)
        StatusChip(label = stringResource(if (type.isPaid) R.string.paid_label else R.string.unpaid_label), tone = if (type.isPaid) StatusTone.INFO else StatusTone.NEUTRAL)
        StatusChip(label = stringResource(if (type.isActive) R.string.active else R.string.inactive), tone = if (type.isActive) StatusTone.SUCCESS else StatusTone.NEUTRAL)
    }
}
