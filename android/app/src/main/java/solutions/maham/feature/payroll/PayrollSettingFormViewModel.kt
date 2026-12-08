package solutions.maham.feature.payroll

import androidx.compose.foundation.text.input.TextFieldState
import androidx.compose.runtime.snapshotFlow
import androidx.lifecycle.ViewModel
import androidx.lifecycle.viewModelScope
import dagger.assisted.Assisted
import dagger.assisted.AssistedFactory
import dagger.assisted.AssistedInject
import dagger.hilt.android.lifecycle.HiltViewModel
import java.time.YearMonth
import kotlin.coroutines.cancellation.CancellationException
import kotlinx.coroutines.channels.Channel
import kotlinx.coroutines.flow.Flow
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.SharingStarted
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.combine
import kotlinx.coroutines.flow.drop
import kotlinx.coroutines.flow.receiveAsFlow
import kotlinx.coroutines.flow.stateIn
import kotlinx.coroutines.flow.update
import kotlinx.coroutines.launch
import solutions.maham.R
import solutions.maham.core.model.PayrollSetting
import solutions.maham.core.payroll.PayrollAccess
import solutions.maham.core.payroll.PayrollRecords
import solutions.maham.core.payroll.PayrollSettingField
import solutions.maham.core.payroll.PayrollSettingForm
import solutions.maham.core.repository.PayrollRepository
import solutions.maham.core.session.Access
import solutions.maham.core.session.SessionManager
import solutions.maham.core.session.SessionState
import solutions.maham.core.session.user
import solutions.maham.core.task.TaskTextError
import solutions.maham.core.task.TaskWorkforce
import solutions.maham.core.time.CompanyTime
import solutions.maham.core.time.TimeSource
import solutions.maham.core.time.dayAt
import solutions.maham.designsystem.message.AppMessenger
import solutions.maham.designsystem.text.uiText

/**
 * @property setting null when the list no longer holds the record (the app was restarted on
 *   this screen); the form then says so and offers to go back.
 * @property errors the message under each field that was typed in, or under every refused one
 *   once a tap on the unfinished form asked for them.
 * @property monthMissing no effective month is chosen, shown once a tap asked for it.
 * @property firstMonth the first month the picker offers: the company's current one.
 */
data class PayrollSettingFormUiState(
    val canUse: Boolean = false,
    val setting: PayrollSetting? = null,
    val workforce: TaskWorkforce = TaskWorkforce.EMPLOYEES,
    val effectiveMonth: YearMonth? = null,
    val firstMonth: YearMonth,
    val errors: Map<PayrollSettingField, TaskTextError> = emptyMap(),
    val monthMissing: Boolean = false,
    val canSave: Boolean = false,
    val isSaving: Boolean = false,
    val showsMonthPicker: Boolean = false,
) {
    /** The form is there to fill in and nothing is being sent, so a tap can say what is missing. */
    val canAskForMissing: Boolean
        get() = canUse && setting != null && !isSaving

    val pickerStart: YearMonth
        get() = PayrollSettingForm.pickerStart(effectiveMonth, firstMonth)
}

sealed interface PayrollSettingFormEvent {
    data object Saved : PayrollSettingFormEvent
}

/**
 * "Edit Payroll" (Flutter `AddPayrollScreen` in edit mode): the month the wages take effect
 * from, the basic, gross and net wage, and the bank account the salary is paid into. The person
 * stays as they are. Saving without a change goes back as a success, as the Flutter form does.
 */
@HiltViewModel(assistedFactory = PayrollSettingFormViewModel.Factory::class)
class PayrollSettingFormViewModel @AssistedInject constructor(
    @Assisted private val route: PayrollSettingFormRoute,
    private val records: PayrollRecords,
    private val repository: PayrollRepository,
    private val sessionManager: SessionManager,
    private val time: TimeSource,
    private val messenger: AppMessenger,
) : ViewModel() {

    @AssistedFactory
    interface Factory {
        fun create(route: PayrollSettingFormRoute): PayrollSettingFormViewModel
    }

    private val setting: PayrollSetting? = records.setting(route.settingId)

    private val initialTexts = setting?.let(PayrollSettingForm::initialTexts).orEmpty()

    /** One field per [PayrollSettingField], in the form's order. */
    val fields: Map<PayrollSettingField, TextFieldState> =
        PayrollSettingField.entries.associateWith { TextFieldState(initialTexts[it].orEmpty()) }

    private val initialMonth = setting?.effectiveMonth.orEmpty()

    private val local = MutableStateFlow(Local(effectiveMonth = initialMonth))

    private val eventChannel = Channel<PayrollSettingFormEvent>(Channel.BUFFERED)

    val events: Flow<PayrollSettingFormEvent> = eventChannel.receiveAsFlow()

    private val texts = snapshotFlow { texts() }

    val state: StateFlow<PayrollSettingFormUiState> = combine(sessionManager.state, local, texts, ::describe)
        .stateIn(viewModelScope, SharingStarted.Eagerly, describe(sessionManager.state.value, local.value, texts()))

    init {
        fields.forEach { (field, state) ->
            viewModelScope.launch {
                snapshotFlow { state.text.toString() }.drop(1).collect { local.update { it.copy(touched = it.touched + field) } }
            }
        }
    }

    private fun texts(): Map<PayrollSettingField, String> = fields.mapValues { (_, state) -> state.text.toString() }

    private fun firstMonth(session: SessionState): YearMonth = YearMonth.from(time.now().dayAt(CompanyTime.zoneOf(session.user)))

    private fun describe(session: SessionState, local: Local, texts: Map<PayrollSettingField, String>): PayrollSettingFormUiState {
        val canUse = Access.of(session).allows(PayrollAccess.UPDATE)
        val errors = PayrollSettingField.entries.mapNotNull { field ->
            val text = texts[field].orEmpty()
            val touched = field in local.touched
            val error = if (local.showsAllErrors) {
                PayrollSettingForm.currentError(field, text, touched)
            } else {
                PayrollSettingForm.error(field, text, touched)
            }
            error?.let { field to it }
        }.toMap()
        val canSave = canUse && setting != null && !local.isSaving && local.effectiveMonth.isNotBlank() &&
            !setting.personId.isNullOrEmpty() && PayrollSettingForm.isValid(texts, local.touched)
        return PayrollSettingFormUiState(
            canUse = canUse,
            setting = setting,
            workforce = workforceOf(route.userType),
            effectiveMonth = PayrollSettingForm.parseMonth(local.effectiveMonth),
            firstMonth = firstMonth(session),
            errors = errors,
            monthMissing = local.showsAllErrors && local.effectiveMonth.isBlank(),
            canSave = canSave,
            isSaving = local.isSaving,
            showsMonthPicker = local.picking,
        )
    }

    /** The months of [year] the picker offers. */
    fun monthsOf(year: Int): List<Int> = PayrollSettingForm.months(year, state.value.firstMonth)

    fun years(): List<Int> = PayrollSettingForm.years(state.value.firstMonth)

    fun openMonthPicker() = local.update { it.copy(picking = true) }

    fun dismissMonthPicker() = local.update { it.copy(picking = false) }

    fun selectEffectiveMonth(month: YearMonth) {
        if (month.monthValue !in monthsOf(month.year)) return
        local.update { it.copy(effectiveMonth = PayrollSettingForm.monthValue(month), picking = false) }
    }

    /** A tap on "Update" while the form is unfinished: every refused field and an empty month say so. */
    fun showAllErrors() = local.update { it.copy(showsAllErrors = true) }

    fun save() {
        val state = state.value
        val setting = setting ?: return
        if (!state.canSave) return
        val texts = texts()
        val effectiveMonth = local.value.effectiveMonth
        val unchanged = effectiveMonth == initialMonth && PayrollSettingField.entries.all { texts[it] == initialTexts[it].orEmpty() }
        if (unchanged) {
            messenger.showSuccess(uiText(R.string.payroll_updated_successfully))
            eventChannel.trySend(PayrollSettingFormEvent.Saved)
            return
        }
        val update = PayrollSettingForm.update(setting, texts, effectiveMonth) ?: return
        local.update { it.copy(isSaving = true) }
        viewModelScope.launch {
            try {
                repository.updateSetting(update)
                messenger.showSuccess(uiText(R.string.payroll_updated_successfully))
                records.markChanged()
                eventChannel.trySend(PayrollSettingFormEvent.Saved)
            } catch (cancelled: CancellationException) {
                throw cancelled
            } catch (failure: Exception) {
                messenger.showError(failure)
            } finally {
                local.update { it.copy(isSaving = false) }
            }
        }
    }

    private data class Local(
        val effectiveMonth: String,
        val touched: Set<PayrollSettingField> = emptySet(),
        val showsAllErrors: Boolean = false,
        val isSaving: Boolean = false,
        val picking: Boolean = false,
    )
}
