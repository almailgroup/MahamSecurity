package solutions.maham.core.site

import java.util.Locale
import kotlinx.serialization.Serializable
import kotlinx.serialization.json.JsonObject
import kotlinx.serialization.json.buildJsonObject
import kotlinx.serialization.json.put
import solutions.maham.core.employee.EmployeeAddress
import solutions.maham.core.employee.EmployeeFieldError
import solutions.maham.core.employee.EmployeeRules
import solutions.maham.core.location.DevicePosition
import solutions.maham.core.profile.ProfilePhone

/** The fields of the site form that can show a message. */
enum class SiteFormField { NAME, EMAIL, MOBILE, PASSWORD, ADDRESS, RADIUS }

/**
 * The map point of a site with the address shown for it (`displayAddress`), as the location
 * picker hands it back to the form.
 *
 * @property country the English name of the point's country, which fills an empty country of
 *   the form; empty when the phone could not name it. It is not sent.
 */
@Serializable
data class SitePlace(val latitude: Double, val longitude: Double, val address: String, val country: String = "") {

    val position: DevicePosition
        get() = DevicePosition(latitude, longitude)

    /**
     * What the point gives an empty address line: its address, cut to the line's limit; nothing
     * for a point the phone could only give the coordinates of.
     */
    val addressLine: String?
        get() = address.trim()
            .takeIf { it.isNotEmpty() && it != SiteLocationRules.coordinatesText(position) }
            ?.take(EmployeeRules.ADDRESS_LIMIT)
            ?.trim()
}

/**
 * Everything the site form holds. The address line and the place names are those of the
 * site's postal address; [place] is the map point check-ins are measured from.
 *
 * @property radius the allowed radius as typed, in kilometres.
 */
data class SiteFormValues(
    val name: String = "",
    val email: String = "",
    val mobile: ProfilePhone = ProfilePhone(),
    val password: String = "",
    val address: EmployeeAddress = EmployeeAddress(),
    val place: SitePlace? = null,
    val radius: String = "",
) {
    /** Whether the field's rule fails, whether or not its message shows yet. The password is asked of a new site only. */
    fun failure(field: SiteFormField, isEditing: Boolean): EmployeeFieldError? = when (field) {
        SiteFormField.NAME -> SiteRules.nameError(name)
        SiteFormField.EMAIL -> SiteRules.emailError(email)
        SiteFormField.MOBILE -> SiteRules.mobileError(mobile)
        SiteFormField.PASSWORD -> if (isEditing) null else EmployeeRules.passwordError(password)?.let(EmployeeFieldError::Password)
        SiteFormField.ADDRESS -> EmployeeRules.addressError(address.line)
        SiteFormField.RADIUS -> SiteRules.radiusError(radius)
    }

    /** Every rule passes, the country (and its state and city, where it has any) is chosen, and so is the map point. */
    fun isValid(isEditing: Boolean): Boolean =
        SiteFormField.entries.all { failure(it, isEditing) == null } && address.isComplete && address.countryId != null && place != null

    /** The request; call it only when [isValid]. */
    fun draft(isEditing: Boolean): SiteDraft {
        val stateId = address.resolvedStateId
        val cityId = address.resolvedCityId
        val point = place
        return SiteDraft(
            name = name.trim(),
            email = email.trim(),
            mobile = mobile.formatted,
            password = if (isEditing) null else password,
            address = address.line.trim(),
            country = address.countryName.trim(),
            countryId = address.countryId.orEmpty(),
            state = address.stateName.trim().takeIf { stateId != null && it.isNotEmpty() },
            city = address.cityName.trim().takeIf { cityId != null && it.isNotEmpty() },
            stateId = stateId,
            cityId = cityId,
            latitude = point?.latitude ?: 0.0,
            longitude = point?.longitude ?: 0.0,
            displayAddress = point?.address?.trim().orEmpty(),
            allowedRadius = radius.trim().toDoubleOrNull() ?: 0.0,
        )
    }

    companion object {
        /** The form of [site] as a change opens it; the states and cities are read afterwards. */
        fun of(site: Site): SiteFormValues {
            val stored = site.address
            val position = site.position
            return SiteFormValues(
                name = site.name.orEmpty(),
                email = site.email.orEmpty(),
                mobile = ProfilePhone.parse(site.mobile),
                address = EmployeeAddress(
                    line = stored?.fullAddress.orEmpty(),
                    countryId = site.countryId.filled(),
                    countryName = stored?.country.orEmpty(),
                    stateId = site.stateId.filled(),
                    stateName = stored?.state.orEmpty(),
                    cityId = site.cityId.filled(),
                    cityName = stored?.city.orEmpty(),
                ),
                place = position?.let {
                    SitePlace(it.latitude, it.longitude, stored?.displayAddress.filled() ?: SiteLocationRules.coordinatesText(it))
                },
                radius = site.allowedRadius?.let(SiteRules::radiusText).orEmpty(),
            )
        }
    }
}

/**
 * The add and edit request of a site (`POST site/add-site`, `PUT site/update-site`).
 *
 * A state or city goes, with its name, only when it is one of the lists' entries, as in the
 * Flutter form: the server writes an empty name over the stored one, so an untouched change of
 * a site whose stored state has no id would otherwise erase it.
 *
 * @property password sent for a new site only.
 * @property state null when the state is not one of the list's; [city] likewise.
 */
data class SiteDraft(
    val name: String,
    val email: String,
    val mobile: String,
    val password: String?,
    val address: String,
    val country: String,
    val countryId: String,
    val state: String?,
    val city: String?,
    val stateId: String?,
    val cityId: String?,
    val latitude: Double,
    val longitude: Double,
    val displayAddress: String,
    val allowedRadius: Double,
) {
    /** The body of the request; [siteId] makes it a change. */
    fun body(siteId: String?): JsonObject = buildJsonObject {
        put("name", name)
        put("email", email)
        put("mobile", mobile)
        put("address", address)
        put("country", country)
        put("countryId", countryId)
        state?.let { put("state", it) }
        city?.let { put("city", it) }
        stateId?.let { put("stateId", it) }
        cityId?.let { put("cityId", it) }
        put("latitude", latitude)
        put("longitude", longitude)
        put("displayAddress", displayAddress)
        put("allowedRadius", allowedRadius)
        if (siteId != null) {
            put("siteId", siteId)
        } else if (password != null) {
            put("password", password)
        }
    }
}

/** The location picker of the site form: the address shown for a point, and when it can be kept. */
object SiteLocationRules {

    const val DETAILS_LIMIT = 100

    /** How many places a search offers, as the Flutter picker shows them. */
    const val SEARCH_RESULTS = 5

    /** A point the phone cannot name: its coordinates, with a decimal point in every language. */
    fun coordinatesText(position: DevicePosition): String =
        String.format(Locale.ROOT, "%.5f, %.5f", position.latitude, position.longitude)

    /** The address the form keeps: the details typed in front of the point's address. */
    fun displayAddress(details: String, address: String): String {
        val extra = details.trim()
        val found = address.trim()
        return when {
            extra.isEmpty() -> found
            found.isEmpty() -> extra
            else -> "$extra, $found"
        }
    }

    /** "Save" needs a point whose address is known, and no lookup still running. */
    fun canSave(position: DevicePosition?, address: String, isFinding: Boolean): Boolean =
        position != null && !isFinding && address.isNotBlank()
}
