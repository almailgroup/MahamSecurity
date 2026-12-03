package solutions.maham.core.location

/**
 * A place as the phone names it. The parts are what a check-in sends to the server; an unknown
 * part is an empty text.
 *
 * @property street the first part of the phone's address line.
 */
data class PlaceAddress(
    val fullAddress: String,
    val street: String,
    val city: String,
    val state: String,
    val country: String,
    val postalCode: String,
) {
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
        ): PlaceAddress = PlaceAddress(
            fullAddress = listOf(name, street, district, city, state, postalCode, country)
                .filterNot { it.isNullOrEmpty() }
                .joinToString(", "),
            street = street.orEmpty(),
            city = city.orEmpty(),
            state = state.orEmpty(),
            country = country.orEmpty(),
            postalCode = postalCode.orEmpty(),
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
