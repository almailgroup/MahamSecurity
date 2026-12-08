package solutions.maham.core.location

import java.util.Locale

/**
 * A place as the phone names it. The parts are what a check-in sends to the server; an unknown
 * part is an empty text.
 *
 * @property street the first part of the phone's address line.
 * @property country the country in the phone's language.
 * @property countryCode the country's two-letter ISO code, when the phone gives it.
 */
data class PlaceAddress(
    val fullAddress: String,
    val street: String,
    val city: String,
    val state: String,
    val country: String,
    val postalCode: String,
    val countryCode: String = "",
) {
    /** The country's English name, as the server's country list has it; else as the phone names it. */
    val countryInEnglish: String
        get() = countryCode.trim().takeIf { it.length == 2 }
            ?.let { code -> Locale.Builder().setRegion(code).build().getDisplayCountry(Locale.ENGLISH) }
            ?.takeIf { it.isNotBlank() }
            ?: country

    companion object {
        /**
         * Builds the address from the parts the phone's geocoder gives, in the order the
         * Flutter app joins them: name, street, district, city, region, postal code, country.
         */
        fun of(
            name: String?,
            street: String?,
            district: String?,
            city: String?,
            state: String?,
            postalCode: String?,
            country: String?,
            countryCode: String? = null,
        ): PlaceAddress = PlaceAddress(
            fullAddress = listOf(name, street, district, city, state, postalCode, country)
                .filterNot { it.isNullOrEmpty() }
                .joinToString(", "),
            street = street.orEmpty(),
            city = city.orEmpty(),
            state = state.orEmpty(),
            country = country.orEmpty(),
            postalCode = postalCode.orEmpty(),
            countryCode = countryCode.orEmpty(),
        )
    }
}

/** A position on the map, in degrees. */
data class DevicePosition(val latitude: Double, val longitude: Double)

/**
 * @property address null when the phone could not name the place.
 * @property accuracyMeters how far off the position may be; null when the phone does not say.
 */
data class DevicePlace(
    val latitude: Double,
    val longitude: Double,
    val address: PlaceAddress?,
    val accuracyMeters: Double? = null,
) {
    val position: DevicePosition
        get() = DevicePosition(latitude, longitude)
}

/** Where the phone is. */
interface DeviceLocator {

    /** True when the user has allowed the app to read the location, precisely or roughly. */
    fun hasPermission(): Boolean

    /** True when location is switched on in the phone's settings. */
    fun isLocationServiceOn(): Boolean

    /**
     * The current position with its address, or null without permission, with location
     * switched off, or when no position could be had. Never throws.
     */
    suspend fun currentPlace(): DevicePlace?

    /** The current position without its address, which is quicker. Null as [currentPlace]. Never throws. */
    suspend fun currentPosition(): DevicePosition?
}

/** Names a place on the map, as the phone's geocoder does, such as where a record was made. */
fun interface PlaceNamer {
    /** The address of [position], or null when the phone cannot name it. Never throws. */
    suspend fun addressOf(position: DevicePosition): PlaceAddress?
}

/**
 * A place a search found: where it is and how the phone names it.
 *
 * @property address null when the phone gives the point without a name.
 */
data class FoundPlace(val position: DevicePosition, val address: PlaceAddress?) {

    /** What a list of results shows: the address, else the coordinates. */
    val label: String
        get() = address?.fullAddress?.takeIf { it.isNotBlank() }
            ?: String.format(Locale.ROOT, "%.5f, %.5f", position.latitude, position.longitude)
}

/** Finds places by what the user types, as the phone's geocoder does, which needs no key of its own. */
fun interface PlaceFinder {
    /** The places [query] names, at most [limit] of them; empty when none is found or the phone cannot search. Never throws. */
    suspend fun search(query: String, limit: Int): List<FoundPlace>
}
