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
import solutions.maham.core.location.PlaceAddress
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
 * Where the map is to be moved, once per move: the same point asked for twice moves it twice,
 * after the user panned away in between.
 */
data class MapFocus(val position: DevicePosition, val move: Int)

/**
 * @property position the chosen point; null until one is chosen.
 * @property address the point's address as the phone names it, else its coordinates.
 * @property isFinding the point's address is being looked up.
 * @property isLocating the phone's position is being read.
 * @property results what the last search found, at most [SiteLocationRules.SEARCH_RESULTS].
 * @property searchedNothing the last search found nothing.
 * @property mapFocus where the map moves to: the site's point, the phone's position or a search
 *   result. A tap on the map moves the point and leaves the map where the user put it.
 * @property showsPhone the app may read the phone's position, so the map can show it.
 * @property pointMissing "Save" was tapped before a point with an address was chosen.
 */
data class SiteLocationUiState(
    val position: DevicePosition? = null,
    val mapFocus: MapFocus? = null,
    val address: String = "",
    val isFinding: Boolean = false,
    val isLocating: Boolean = false,
    val isSearching: Boolean = false,
    val results: List<FoundPlace> = emptyList(),
    val searchedNothing: Boolean = false,
    val locationDenied: Boolean = false,
    val showsPhone: Boolean = false,
    val canSave: Boolean = false,
    val pointMissing: Boolean = false,
) {
    /** No point is being looked up, so a tap on "Save" before one is chosen can say so. */
    val canAskForPoint: Boolean
        get() = !isFinding && !isLocating
}

/**
 * "Select Location" (Flutter `LocationProviderView`): the point a site's check-ins are measured
 * from. It opens on the site's point, or else on the phone's position; a search by name or the
 * phone's position moves it, and so does a tap on the map when the app has a map key. The point's
 * address is looked up, and a line of details can be put before it. The phone's geocoder finds
 * and names places, so the search works without a map key.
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
        val allowed = locator.hasPermission()
        local.update { it.copy(showsPhone = allowed) }
        if (start != null) {
            local.update {
                it.copy(position = start.position, address = start.address.trim(), country = start.country, mapFocus = MapFocus(start.position, 0))
            }
            if (start.address.isBlank()) lookUp(start.position, fallback = null)
        } else if (allowed) {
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
        mapFocus = local.mapFocus,
        showsPhone = local.showsPhone,
        canSave = SiteLocationRules.canSave(local.position, local.address, local.isFinding),
        pointMissing = local.showsMissing && (local.position == null || local.address.isBlank()),
    )

    // The phone's position

    /** "Use my location": asks for the permission first when the app does not have it. */
    fun useMyLocation() {
        if (local.value.isLocating) return
        if (locator.hasPermission()) locate() else eventChannel.trySend(SiteLocationEvent.AskLocationPermission)
    }

    fun onLocationPermission(granted: Boolean) {
        if (granted) {
            local.update { it.copy(locationDenied = false, showsPhone = true) }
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
            moveTo(position, fallback = null, focus = true)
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
        moveTo(result.position, fallback = result.address, focus = true)
    }

    // The point

    /** A tap on the map: the point moves there, and the map stays where the user put it. */
    fun placeAt(position: DevicePosition) {
        moveTo(position, fallback = null, focus = false)
    }

    private fun moveTo(position: DevicePosition, fallback: PlaceAddress?, focus: Boolean) {
        local.update { now ->
            val mapFocus = if (focus) MapFocus(position, (now.mapFocus?.move ?: -1) + 1) else now.mapFocus
            now.copy(position = position, mapFocus = mapFocus)
        }
        lookUp(position, fallback)
    }

    /**
     * Finds the point's address and country; a point moved again in the meantime drops the
     * answer. Where the phone cannot name the point, [fallback] (the search result) does.
     */
    private fun lookUp(position: DevicePosition, fallback: PlaceAddress?) {
        lookupJob?.cancel()
        local.update { it.copy(isFinding = true) }
        lookupJob = viewModelScope.launch {
            val named = namer.addressOf(position)
            val found = named?.fullAddress?.trim().orEmpty()
            val address = found.ifEmpty { fallback?.fullAddress?.trim().orEmpty() }.ifEmpty { SiteLocationRules.coordinatesText(position) }
            val country = named?.countryInEnglish.orEmpty().ifEmpty { fallback?.countryInEnglish.orEmpty() }
            local.update { it.copy(address = address, country = country, isFinding = false) }
        }
    }

    fun showOnMap() {
        local.value.position?.let { eventChannel.trySend(SiteLocationEvent.ShowOnMap(it)) }
    }

    /** A tap on "Save" before a point is chosen: the place for it says so. */
    fun showMissing() = local.update { it.copy(showsMissing = true) }

    /** "Save": the details, when given, go before the address. */
    fun save() {
        if (!state.value.canSave) return
        val position = local.value.position ?: return
        val address = SiteLocationRules.displayAddress(details.text.toString(), local.value.address)
        eventChannel.trySend(SiteLocationEvent.Chosen(SitePlace(position.latitude, position.longitude, address, local.value.country)))
    }

    private data class Local(
        val position: DevicePosition? = null,
        val address: String = "",
        val country: String = "",
        val isFinding: Boolean = false,
        val isLocating: Boolean = false,
        val isSearching: Boolean = false,
        val results: List<FoundPlace> = emptyList(),
        val searchedNothing: Boolean = false,
        val locationDenied: Boolean = false,
        val mapFocus: MapFocus? = null,
        val showsPhone: Boolean = false,
        val showsMissing: Boolean = false,
    )
}
