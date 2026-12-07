package solutions.maham.feature.sites

import androidx.compose.foundation.text.input.TextFieldState
import androidx.compose.foundation.text.input.clearText
import androidx.lifecycle.ViewModel
import androidx.lifecycle.viewModelScope
import dagger.assisted.Assisted
import dagger.assisted.AssistedFactory
import dagger.assisted.AssistedInject
import dagger.hilt.android.lifecycle.HiltViewModel
import kotlinx.coroutines.Job
import kotlinx.coroutines.channels.Channel
import kotlinx.coroutines.flow.Flow
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.SharingStarted
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.map
import kotlinx.coroutines.flow.receiveAsFlow
import kotlinx.coroutines.flow.stateIn
import kotlinx.coroutines.flow.update
import kotlinx.coroutines.launch
import solutions.maham.R
import solutions.maham.core.location.DeviceLocator
import solutions.maham.core.location.DevicePosition
import solutions.maham.core.location.FoundPlace
import solutions.maham.core.location.PlaceFinder
import solutions.maham.core.location.PlaceNamer
import solutions.maham.core.site.SiteLocationRules
import solutions.maham.core.site.SitePlace
import solutions.maham.designsystem.component.onSearchSettled
import solutions.maham.designsystem.message.AppMessenger
import solutions.maham.designsystem.message.MessageKind
import solutions.maham.designsystem.text.uiText

sealed interface SiteLocationEvent {
    /** The picker needs the location permission to put the point where the phone is. */
    data object AskLocationPermission : SiteLocationEvent

    /** The phone's maps app, at the chosen point, to check it. */
    data class ShowOnMap(val position: DevicePosition) : SiteLocationEvent

    /** The chosen point goes back to the form. */
    data class Chosen(val place: SitePlace) : SiteLocationEvent
}

/**
 * @property position the chosen point; null until one is chosen.
 * @property address the point's address as the phone names it, else its coordinates.
 * @property isFinding the point's address is being looked up.
 * @property isLocating the phone's position is being read.
 * @property results what the last search found, at most [SiteLocationRules.SEARCH_RESULTS].
 * @property searchedNothing the last search found nothing.
 */
data class SiteLocationUiState(
    val position: DevicePosition? = null,
    val address: String = "",
    val isFinding: Boolean = false,
    val isLocating: Boolean = false,
    val isSearching: Boolean = false,
    val results: List<FoundPlace> = emptyList(),
    val searchedNothing: Boolean = false,
    val locationDenied: Boolean = false,
    val canSave: Boolean = false,
)

/**
 * "Select Location" (Flutter `LocationProviderView`): the point a site's check-ins are measured
 * from. It opens on the site's point, or else on the phone's position; a search by name or the
 * phone's position moves it, and the point's address is looked up. A line of details can be put
 * before the address. The phone's geocoder finds and names places, so no map key is needed.
 *
 * @param initial the point the site has, which the picker opens on.
 */
@HiltViewModel(assistedFactory = SiteLocationPickerViewModel.Factory::class)
class SiteLocationPickerViewModel @AssistedInject constructor(
    @Assisted private val initial: SitePlace?,
    private val finder: PlaceFinder,
    private val namer: PlaceNamer,
    private val locator: DeviceLocator,
    private val messenger: AppMessenger,
) : ViewModel() {

    @AssistedFactory
    interface Factory {
        fun create(initial: SitePlace?): SiteLocationPickerViewModel
    }

    /** What the user types to find a place. */
    val search = TextFieldState()

    /** Words put before the address, such as a building or a gate. */
    val details = TextFieldState()

    private val local = MutableStateFlow(Local())
    private val eventChannel = Channel<SiteLocationEvent>(Channel.BUFFERED)
    val events: Flow<SiteLocationEvent> = eventChannel.receiveAsFlow()

    private var lookupJob: Job? = null
    private var searchJob: Job? = null

    val state: StateFlow<SiteLocationUiState> = local.map(::describe).stateIn(viewModelScope, SharingStarted.Eagerly, describe(local.value))

    init {
        val start = initial
        if (start != null) {
            local.update { it.copy(position = start.position, address = start.address.trim()) }
            if (start.address.isBlank()) lookUp(start.position, fallback = null)
        } else if (locator.hasPermission()) {
            // The Flutter picker puts the point where the phone is at once.
            locate()
        } else {
            eventChannel.trySend(SiteLocationEvent.AskLocationPermission)
        }
        viewModelScope.launch { search.onSearchSettled { text -> find(text) } }
    }

    private fun describe(local: Local) = SiteLocationUiState(
        position = local.position,
        address = local.address,
        isFinding = local.isFinding,
        isLocating = local.isLocating,
        isSearching = local.isSearching,
        results = local.results,
        searchedNothing = local.searchedNothing,
        locationDenied = local.locationDenied,
        canSave = SiteLocationRules.canSave(local.position, local.address, local.isFinding),
    )

    // The phone's position

    /** "Use my location": asks for the permission first when the app does not have it. */
    fun useMyLocation() {
        if (local.value.isLocating) return
        if (locator.hasPermission()) locate() else eventChannel.trySend(SiteLocationEvent.AskLocationPermission)
    }

    fun onLocationPermission(granted: Boolean) {
        if (granted) {
            local.update { it.copy(locationDenied = false) }
            locate()
        } else {
            local.update { it.copy(locationDenied = true) }
        }
    }

    private fun locate() {
        local.update { it.copy(isLocating = true) }
        viewModelScope.launch {
            val position = try {
                locator.currentPosition()
            } finally {
                local.update { it.copy(isLocating = false) }
            }
            if (position == null) {
                messenger.show(uiText(R.string.please_enable_location_services_or_grant_permission_in_app_settings), MessageKind.ERROR)
                return@launch
            }
            moveTo(position, fallback = null)
        }
    }

    // Search

    private fun find(text: String) {
        searchJob?.cancel()
        val query = text.trim()
        if (query.isEmpty()) {
            local.update { it.copy(results = emptyList(), searchedNothing = false, isSearching = false) }
            return
        }
        local.update { it.copy(isSearching = true) }
        searchJob = viewModelScope.launch {
            val found = finder.search(query, SiteLocationRules.SEARCH_RESULTS)
            local.update { it.copy(results = found, searchedNothing = found.isEmpty(), isSearching = false) }
        }
    }

    /** A search result: the point moves there, named as the phone names it, else as the result. */
    fun choose(result: FoundPlace) {
        searchJob?.cancel()
        search.clearText()
        local.update { it.copy(results = emptyList(), searchedNothing = false, isSearching = false) }
        moveTo(result.position, fallback = result.address?.fullAddress)
    }

    // The point

    private fun moveTo(position: DevicePosition, fallback: String?) {
        local.update { it.copy(position = position) }
        lookUp(position, fallback)
    }

    /** Finds the point's address; a point moved again in the meantime drops the answer. */
    private fun lookUp(position: DevicePosition, fallback: String?) {
        lookupJob?.cancel()
        local.update { it.copy(isFinding = true) }
        lookupJob = viewModelScope.launch {
            val found = namer.addressOf(position)?.fullAddress?.trim().orEmpty()
            val address = found.ifEmpty { fallback?.trim().orEmpty() }.ifEmpty { SiteLocationRules.coordinatesText(position) }
            local.update { it.copy(address = address, isFinding = false) }
        }
    }

    fun showOnMap() {
        local.value.position?.let { eventChannel.trySend(SiteLocationEvent.ShowOnMap(it)) }
    }

    /** "Save": the details, when given, go before the address. */
    fun save() {
        if (!state.value.canSave) return
        val position = local.value.position ?: return
        val address = SiteLocationRules.displayAddress(details.text.toString(), local.value.address)
        eventChannel.trySend(SiteLocationEvent.Chosen(SitePlace(position.latitude, position.longitude, address)))
    }

    private data class Local(
        val position: DevicePosition? = null,
        val address: String = "",
        val isFinding: Boolean = false,
        val isLocating: Boolean = false,
        val isSearching: Boolean = false,
        val results: List<FoundPlace> = emptyList(),
        val searchedNothing: Boolean = false,
        val locationDenied: Boolean = false,
    )
}
