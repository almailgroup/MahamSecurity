package solutions.maham.feature.employees

import androidx.compose.foundation.text.input.TextFieldState
import androidx.compose.runtime.snapshotFlow
import java.time.LocalDate
import kotlin.coroutines.cancellation.CancellationException
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Job
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.flow.update
import kotlinx.coroutines.launch
import solutions.maham.R
import solutions.maham.core.employee.EmployeeAddress
import solutions.maham.core.employee.EmployeeAddressKind
import solutions.maham.core.employee.EmployeeFormValues
import solutions.maham.core.employee.EmployeeRules
import solutions.maham.core.employee.LeavePolicyChange
import solutions.maham.core.employee.LeavePolicyOption
import solutions.maham.core.profile.Nationality
import solutions.maham.core.repository.EmployeeRepository
import solutions.maham.core.task.LocalFile
import solutions.maham.designsystem.message.AppMessenger
import solutions.maham.designsystem.message.MessageKind
import solutions.maham.designsystem.text.uiText
import solutions.maham.feature.editprofile.FaceDetector

/*
 * The logic the employee and site supervisor forms share: a supervisor is an account of the
 * same shape, with the same addresses, picture and change of leave policy.
 */

/**
 * The country, state and city pickers of the two addresses of a form. Choosing a country reads
 * its states, choosing a state its cities; an answer for a place chosen before is dropped.
 *
 * @param read the address of a kind as the form holds it (the present one as typed, not as "Same as permanent address" shows it).
 * @param isPresentLocked true while "Same as permanent address" is on, which locks the present address.
 */
internal class AddressPickers(
    private val scope: CoroutineScope,
    private val repository: EmployeeRepository,
    private val messenger: AppMessenger,
    private val read: (EmployeeAddressKind) -> EmployeeAddress,
    private val write: (EmployeeAddressKind, EmployeeAddress) -> Unit,
    private val isPresentLocked: () -> Boolean,
) {
    private val generations = mutableMapOf(EmployeeAddressKind.PERMANENT to 0, EmployeeAddressKind.PRESENT to 0)

    fun chooseCountry(kind: EmployeeAddressKind, country: Nationality) {
        if (isLocked(kind)) return
        val id = country.id.filled() ?: return
        val block = read(kind)
        if (block.countryId == id) return
        write(kind, block.withCountry(id, country.name.orEmpty()))
        scope.launch { loadStates(id, kind, keepSelection = false) }
    }

    fun chooseState(kind: EmployeeAddressKind, id: String) {
        if (isLocked(kind)) return
        val block = read(kind)
        val place = block.states?.firstOrNull { it.id == id } ?: return
        if (block.stateId == id) return
        write(kind, block.withState(id, place.name.orEmpty()))
        scope.launch { loadCities(id, kind, keepSelection = false) }
    }

    fun chooseCity(kind: EmployeeAddressKind, id: String) {
        if (isLocked(kind)) return
        val block = read(kind)
        val place = block.cities?.firstOrNull { it.id == id } ?: return
        write(kind, block.withCity(id, place.name.orEmpty()))
    }

    /** "Please select country first" and "Please select state first", for a field that cannot open yet. */
    fun explain(level: PlaceLevel) {
        val message = if (level == PlaceLevel.CITY) R.string.please_select_state_first else R.string.please_select_country_first
        messenger.show(uiText(message), MessageKind.ERROR)
    }

    /** Drops answers still on their way for [kind], when its address is replaced as a whole. */
    fun restart(kind: EmployeeAddressKind) {
        nextGeneration(kind)
    }

    /**
     * Reads the states and cities of the addresses a change opened with; a country stored by
     * name only is found in [countries] first.
     */
    suspend fun resolveStored(countries: List<Nationality>) {
        EmployeeAddressKind.entries.forEach { kind ->
            var block = read(kind)
            if (!block.hasCountry) return@forEach
            if (block.countryId == null) {
                val wanted = block.countryName.trim().lowercase()
                block = block.copy(countryId = countries.firstOrNull { it.name?.trim()?.lowercase() == wanted }?.id)
                write(kind, block)
            }
            val countryId = block.countryId ?: return@forEach
            loadStates(countryId, kind, keepSelection = true)
        }
    }

    private fun isLocked(kind: EmployeeAddressKind) = kind == EmployeeAddressKind.PRESENT && isPresentLocked()

    private fun nextGeneration(kind: EmployeeAddressKind): Int {
        val next = generations.getValue(kind) + 1
        generations[kind] = next
        return next
    }

    private suspend fun loadStates(countryId: String, kind: EmployeeAddressKind, keepSelection: Boolean) {
        val generation = nextGeneration(kind)
        try {
            val states = repository.states(countryId)
            if (generations[kind] != generation) return
            val block = read(kind)
            write(kind, block.copy(states = states, stateId = if (keepSelection) EmployeeAddress.resolve(block.stateId, block.stateName, states) else block.stateId))
            val stateId = read(kind).stateId
            if (keepSelection && stateId != null) loadCities(stateId, kind, keepSelection = true)
        } catch (cancelled: CancellationException) {
            throw cancelled
        } catch (failure: Exception) {
            messenger.showError(failure)
        }
    }

    private suspend fun loadCities(stateId: String, kind: EmployeeAddressKind, keepSelection: Boolean) {
        val generation = nextGeneration(kind)
        try {
            val cities = repository.cities(stateId)
            if (generations[kind] != generation) return
            val block = read(kind)
            write(kind, block.copy(cities = cities, cityId = if (keepSelection) EmployeeAddress.resolve(block.cityId, block.cityName, cities) else block.cityId))
        } catch (cancelled: CancellationException) {
            throw cancelled
        } catch (failure: Exception) {
            messenger.showError(failure)
        }
    }
}

/**
 * @property isChecking the server is asked whether the policy may change, and what it would do.
 * @property change "Change Leave Policy" while it waits for its confirmation.
 */
data class LeavePolicyChangeState(
    val isChecking: Boolean = false,
    val change: LeavePolicyChange? = null,
    val isConfirming: Boolean = false,
)

/**
 * The change of an account's leave policy (Flutter `canChangeLeavePolicy`,
 * `changeLeavePolicyPreview`, `ChangeLeavePolicyDialog`): the server is asked whether the policy
 * may change, shows what it would do, and moves the account once confirmed. It serves employees
 * and site supervisors alike.
 *
 * @param onChanged called with the new policy's id once the server moved the account.
 */
internal class LeavePolicyChanger(
    private val scope: CoroutineScope,
    private val repository: EmployeeRepository,
    private val messenger: AppMessenger,
    private val onChanged: (String) -> Unit,
) {
    private val mutableState = MutableStateFlow(LeavePolicyChangeState())
    val state: StateFlow<LeavePolicyChangeState> = mutableState.asStateFlow()

    private var daysJob: Job? = null

    /** The days of each type of the new policy while "Change Leave Policy" is open. */
    var days: Map<String, TextFieldState> = emptyMap()
        private set

    /** Asks about moving [userId] to [policy]; nothing happens while a check or a change is open. */
    fun start(userId: String, policy: LeavePolicyOption) {
        val policyId = policy.id.filled() ?: return
        val now = mutableState.value
        if (now.isChecking || now.change != null) return
        mutableState.update { it.copy(isChecking = true) }
        scope.launch {
            try {
                val check = repository.leavePolicyChangeCheck(userId)
                if (check.canChange != true) {
                    // The server's reason is an untranslated key; the Flutter app shows this.
                    messenger.show(uiText(R.string.cannot_change_leave_policy), MessageKind.ERROR)
                    return@launch
                }
                val preview = repository.previewLeavePolicyChange(userId, policyId)
                open(LeavePolicyChange.of(policy, preview))
            } catch (cancelled: CancellationException) {
                throw cancelled
            } catch (failure: Exception) {
                messenger.showError(failure)
            } finally {
                mutableState.update { it.copy(isChecking = false) }
            }
        }
    }

    private fun open(change: LeavePolicyChange) {
        val fields = change.allocations.associate { allocation -> allocation.code to TextFieldState(allocation.days) }
        days = fields
        mutableState.update { it.copy(change = change) }
        daysJob?.cancel()
        daysJob = scope.launch {
            snapshotFlow { fields.mapValues { it.value.text.toString() } }.collect { typed ->
                mutableState.update { current ->
                    val open = current.change ?: return@update current
                    current.copy(change = typed.entries.fold(open) { change, (code, text) -> change.withDays(code, text) })
                }
            }
        }
    }

    fun dismiss() {
        if (mutableState.value.isConfirming) return
        close()
    }

    private fun close() {
        daysJob?.cancel()
        days = emptyMap()
        mutableState.update { it.copy(change = null) }
    }

    /** "Confirm Policy Change": the server moves [userId] at once. */
    fun confirm(userId: String) {
        val change = mutableState.value.change ?: return
        val policyId = change.policy.id.filled() ?: return
        if (!change.isValid || mutableState.value.isConfirming) return
        mutableState.update { it.copy(isConfirming = true) }
        scope.launch {
            try {
                repository.confirmLeavePolicyChange(userId, policyId, change.overrides())
                onChanged(policyId)
                mutableState.update { it.copy(isConfirming = false) }
                close()
            } catch (cancelled: CancellationException) {
                throw cancelled
            } catch (failure: Exception) {
                mutableState.update { it.copy(isConfirming = false) }
                messenger.showError(failure)
            }
        }
    }
}

/**
 * The picture picked for an account, kept only when it shows a face, as the server asks of an
 * employee's picture; otherwise the user is told why. Throws only on cancellation.
 */
internal suspend fun pictureWithFace(file: LocalFile, faces: FaceDetector, messenger: AppMessenger): LocalFile? = try {
    if (faces.hasFace(file.path)) {
        file
    } else {
        messenger.show(uiText(R.string.face_not_detected_please_upload_a_profile_with_your_face), MessageKind.ERROR)
        null
    }
} catch (cancelled: CancellationException) {
    throw cancelled
} catch (failure: Exception) {
    messenger.showError(failure)
    null
}

/** The day [field] holds. */
internal fun EmployeeFormValues.dateOf(field: EmployeeDateField): LocalDate? = when (field) {
    EmployeeDateField.BIRTH -> dateOfBirth
    EmployeeDateField.JOIN -> joinDate
    EmployeeDateField.CIVIL_ID_EXPIRY -> civilIdExpiry
    EmployeeDateField.PASSPORT_EXPIRY -> passportExpiry
    EmployeeDateField.LICENCE_EXPIRY -> drivingLicenceExpiry
}

/** The days a date field offers: the Flutter ranges, widened to take in a stored date. */
internal fun EmployeeFormValues.dateRange(field: EmployeeDateField, today: LocalDate): ClosedRange<LocalDate> = when (field) {
    EmployeeDateField.BIRTH -> EmployeeRules.birthRange(today, dateOfBirth)
    EmployeeDateField.JOIN -> EmployeeRules.joinRange(today, joinDate)
    EmployeeDateField.CIVIL_ID_EXPIRY -> EmployeeRules.expiryRange(today, civilIdExpiry)
    EmployeeDateField.PASSPORT_EXPIRY -> EmployeeRules.expiryRange(today, passportExpiry)
    EmployeeDateField.LICENCE_EXPIRY -> EmployeeRules.expiryRange(today, drivingLicenceExpiry)
}
