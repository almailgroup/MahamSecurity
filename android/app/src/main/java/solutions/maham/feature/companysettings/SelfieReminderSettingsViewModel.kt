package solutions.maham.feature.companysettings

import androidx.compose.foundation.text.input.TextFieldState
import androidx.compose.foundation.text.input.setTextAndPlaceCursorAtEnd
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.setValue
import androidx.compose.runtime.snapshotFlow
import androidx.lifecycle.ViewModel
import androidx.lifecycle.viewModelScope
import dagger.hilt.android.lifecycle.HiltViewModel
import javax.inject.Inject
import kotlin.coroutines.cancellation.CancellationException
import kotlinx.coroutines.async
import kotlinx.coroutines.channels.Channel
import kotlinx.coroutines.coroutineScope
import kotlinx.coroutines.flow.Flow
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.SharingStarted
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.combine
import kotlinx.coroutines.flow.receiveAsFlow
import kotlinx.coroutines.flow.stateIn
import kotlinx.coroutines.flow.update
import kotlinx.coroutines.launch
import solutions.maham.R
import solutions.maham.core.companysettings.CompanySettingsRules
import solutions.maham.core.companysettings.NumberError
import solutions.maham.core.companysettings.SelfieReminderConfiguration
import solutions.maham.core.companysettings.SelfieReminderField
import solutions.maham.core.companysettings.SelfieReminderSiteOverride
import solutions.maham.core.companysettings.SelfieReminderValues
import solutions.maham.core.model.SiteOption
import solutions.maham.core.repository.CompanySettingsRepository
import solutions.maham.core.session.Access
import solutions.maham.core.session.SessionManager
import solutions.maham.core.session.SessionState
import solutions.maham.designsystem.message.AppMessenger
import solutions.maham.designsystem.text.uiText

sealed interface SelfieReminderSettingsEvent {
    data object Saved : SelfieReminderSettingsEvent
}

/**
 * One site that has its own settings.
 *
 * @property siteName the site's name, or null when the site is not in the list ("Unknown Site").
 * @property errors the refused numbers while the site's reminders are on.
 */
data class SelfieSiteRow(
    val siteId: String,
    val siteName: String?,
    val isEnabled: Boolean,
    val errors: Map<SelfieReminderField, NumberError> = emptyMap(),
)

/**
 * @property availableSites the sites without settings of their own yet, for "Select Site".
 * @property removing the site whose settings the user asked to remove, waiting for the answer.
 */
data class SelfieReminderSettingsUiState(
    val canView: Boolean = false,
    val canUpdate: Boolean = false,
    val isLoading: Boolean = false,
    val loadError: Throwable? = null,
    val isLoaded: Boolean = false,
    val isEnabled: Boolean = false,
    val companyErrors: Map<SelfieReminderField, NumberError> = emptyMap(),
    val sites: List<SelfieSiteRow> = emptyList(),
    val availableSites: List<SiteOption> = emptyList(),
    val isPickingSite: Boolean = false,
    val removing: SelfieSiteRow? = null,
    val isSaving: Boolean = false,
    val canSave: Boolean = false,
)

/**
 * "Selfie Reminder Settings" (Flutter `SelfieReminderSettingsScreen`): whether employees are asked
 * for selfies during a shift, how often and how long they have, for the company and for sites
 * that differ from it. Without the update key the screen is read only: its switches are off
 * limits and it offers no site to add.
 */
@HiltViewModel
class SelfieReminderSettingsViewModel @Inject constructor(
    private val repository: CompanySettingsRepository,
    private val sessionManager: SessionManager,
    private val messenger: AppMessenger,
) : ViewModel() {

    val companyFields: Map<SelfieReminderField, TextFieldState> = SelfieReminderField.entries.associateWith { TextFieldState() }

    /** The fields of each overriding site, kept as snapshot state so that the texts below follow new sites. */
    private var siteFieldMap by mutableStateOf<Map<String, Map<SelfieReminderField, TextFieldState>>>(emptyMap())

    private val local = MutableStateFlow(Local())

    private val eventChannel = Channel<SelfieReminderSettingsEvent>(Channel.BUFFERED)

    val events: Flow<SelfieReminderSettingsEvent> = eventChannel.receiveAsFlow()

    private val texts = snapshotFlow {
        Texts(
            company = companyFields.mapValues { it.value.text.toString() },
            sites = siteFieldMap.mapValues { (_, fields) -> fields.mapValues { it.value.text.toString() } },
        )
    }

    val state: StateFlow<SelfieReminderSettingsUiState> = combine(sessionManager.state, local, texts, ::describe)
        .stateIn(viewModelScope, SharingStarted.Eagerly, describe(sessionManager.state.value, local.value, Texts()))

    init {
        load()
    }

    /** A site's field, for the screen. */
    fun siteField(siteId: String, field: SelfieReminderField): TextFieldState? = siteFieldMap[siteId]?.get(field)

    private fun describe(session: SessionState, local: Local, texts: Texts): SelfieReminderSettingsUiState {
        val access = Access.of(session)
        val canUpdate = access.allows(CompanySettingsRules.SELFIE_UPDATE)
        val companyFailures = if (local.isEnabled) {
            SelfieReminderField.entries.mapNotNull { field -> field.rule(forSite = false).check(texts.company[field].orEmpty())?.let { field to it } }.toMap()
        } else {
            emptyMap()
        }
        val rows = local.overrides.map { site ->
            val values = siteValues(site, texts)
            SelfieSiteRow(
                siteId = site.siteId,
                siteName = local.sites.firstOrNull { it.id == site.siteId }?.name,
                isEnabled = site.isEnabled,
                errors = if (site.isEnabled) SelfieReminderField.entries.mapNotNull { field -> field.siteError(values)?.let { field to it } }.toMap() else emptyMap(),
            )
        }
        val taken = local.overrides.map { it.siteId }.toSet()
        return SelfieReminderSettingsUiState(
            canView = access.allows(CompanySettingsRules.SELFIE_VIEW),
            canUpdate = canUpdate,
            isLoading = local.isLoading,
            loadError = local.loadError,
            isLoaded = local.isLoaded,
            isEnabled = local.isEnabled,
            companyErrors = if (canUpdate) companyFailures else emptyMap(),
            sites = if (canUpdate) rows else rows.map { it.copy(errors = emptyMap()) },
            availableSites = if (canUpdate) local.sites.filter { it.id !in taken } else emptyList(),
            isPickingSite = local.isPickingSite,
            removing = local.removing?.let { id -> rows.firstOrNull { it.siteId == id } },
            isSaving = local.isSaving,
            canSave = canUpdate && local.isLoaded && !local.isSaving && companyFailures.isEmpty() && rows.all { it.errors.isEmpty() },
        )
    }

    /** A site's numbers follow its fields; text that is not a number counts as zero, as the Flutter bloc reads it. */
    private fun siteValues(site: SiteSwitch, texts: Texts): SelfieReminderValues =
        SelfieReminderField.entries.fold(SelfieReminderValues(enabled = site.isEnabled)) { values, field ->
            val text = texts.sites[site.siteId]?.get(field)
            if (text == null) values else field.setIn(values, text.trim().toIntOrNull() ?: 0)
        }

    /** The company's numbers; an empty field falls back to its starting value. */
    private fun companyValues(texts: Texts, enabled: Boolean): SelfieReminderValues =
        SelfieReminderField.entries.fold(SelfieReminderValues(enabled = enabled)) { values, field ->
            field.setIn(values, texts.company[field].orEmpty().trim().toIntOrNull() ?: field.fallback)
        }

    private fun currentTexts() = Texts(
        company = companyFields.mapValues { it.value.text.toString() },
        sites = siteFieldMap.mapValues { (_, fields) -> fields.mapValues { it.value.text.toString() } },
    )

    /** Reads the settings and the sites together; either failing fails the screen, as in the Flutter bloc. Also the retry. */
    fun load() {
        if (!state.value.canView || local.value.isLoading) return
        local.update { it.copy(isLoading = true, loadError = null) }
        viewModelScope.launch {
            try {
                val (configuration, sites) = coroutineScope {
                    val configuration = async { repository.selfieReminders() }
                    val sites = async { repository.sites() }
                    configuration.await() to sites.await()
                }
                populate(configuration, sites)
            } catch (cancelled: CancellationException) {
                throw cancelled
            } catch (failure: Exception) {
                local.update { it.copy(isLoading = false, loadError = failure) }
            }
        }
    }

    private fun populate(configuration: SelfieReminderConfiguration, sites: List<SiteOption>) {
        val company = configuration.companyValues
        companyFields.forEach { (field, input) -> input.setTextAndPlaceCursorAtEnd((field.numberIn(company) ?: field.fallback).toString()) }
        val overrides = configuration.sites.map { site ->
            val values = site.values.copy(
                warningUploadMinutes = site.warningUploadMinutes ?: SelfieReminderField.WARNING_UPLOAD.fallback,
                resendCooldownMinutes = site.resendCooldownMinutes ?: SelfieReminderField.RESEND_COOLDOWN.fallback,
            )
            site.siteId.orEmpty() to values
        }
        siteFieldMap = overrides.associate { (siteId, values) -> siteId to fieldsFor(values) }
        local.update {
            it.copy(
                isLoading = false,
                isLoaded = true,
                isEnabled = company.isEnabled,
                sites = sites.filter { site -> !site.id.isNullOrEmpty() },
                overrides = overrides.map { (siteId, values) -> SiteSwitch(siteId, values.isEnabled) },
            )
        }
    }

    private fun fieldsFor(values: SelfieReminderValues): Map<SelfieReminderField, TextFieldState> =
        SelfieReminderField.entries.associateWith { field -> TextFieldState(field.numberIn(values)?.toString().orEmpty()) }

    fun setEnabled(on: Boolean) {
        if (state.value.canUpdate) local.update { it.copy(isEnabled = on) }
    }

    // Sites

    fun openSitePicker() {
        if (state.value.canUpdate) local.update { it.copy(isPickingSite = true) }
    }

    fun dismissSitePicker() = local.update { it.copy(isPickingSite = false) }

    /** A new site starts from the company's settings as they stand. */
    fun addSite(siteId: String) {
        val now = local.value
        if (!state.value.canUpdate || now.sites.none { it.id == siteId } || now.overrides.any { it.siteId == siteId }) return
        val values = companyValues(currentTexts(), now.isEnabled)
        siteFieldMap = siteFieldMap + (siteId to fieldsFor(values))
        local.update { it.copy(isPickingSite = false, overrides = it.overrides + SiteSwitch(siteId, values.isEnabled)) }
    }

    fun setSiteEnabled(siteId: String, on: Boolean) {
        if (!state.value.canUpdate) return
        local.update { now -> now.copy(overrides = now.overrides.map { if (it.siteId == siteId) it.copy(isEnabled = on) else it }) }
    }

    /** "Remove" asks first ("Delete Site Override"). */
    fun askRemove(siteId: String) {
        if (state.value.canUpdate) local.update { it.copy(removing = siteId) }
    }

    fun dismissRemove() = local.update { it.copy(removing = null) }

    fun confirmRemove() {
        val siteId = local.value.removing ?: return
        siteFieldMap = siteFieldMap - siteId
        local.update { now -> now.copy(removing = null, overrides = now.overrides.filter { it.siteId != siteId }) }
    }

    // Saving

    fun save() {
        if (!state.value.canSave) return
        val now = local.value
        val texts = currentTexts()
        val configuration = SelfieReminderConfiguration(
            company = companyValues(texts, now.isEnabled),
            siteOverrides = now.overrides.map { site -> SelfieReminderSiteOverride.of(site.siteId, siteValues(site, texts)) },
        )
        local.update { it.copy(isSaving = true) }
        viewModelScope.launch {
            try {
                repository.saveSelfieReminders(configuration)
                messenger.showSuccess(uiText(R.string.setting_updated_successfully))
                eventChannel.trySend(SelfieReminderSettingsEvent.Saved)
            } catch (cancelled: CancellationException) {
                throw cancelled
            } catch (failure: Exception) {
                messenger.showError(failure)
            } finally {
                local.update { it.copy(isSaving = false) }
            }
        }
    }

    private data class Texts(
        val company: Map<SelfieReminderField, String> = emptyMap(),
        val sites: Map<String, Map<SelfieReminderField, String>> = emptyMap(),
    )

    private data class SiteSwitch(val siteId: String, val isEnabled: Boolean)

    private data class Local(
        val isLoading: Boolean = false,
        val loadError: Throwable? = null,
        val isLoaded: Boolean = false,
        val isEnabled: Boolean = false,
        val sites: List<SiteOption> = emptyList(),
        val overrides: List<SiteSwitch> = emptyList(),
        val isPickingSite: Boolean = false,
        val removing: String? = null,
        val isSaving: Boolean = false,
    )
}
