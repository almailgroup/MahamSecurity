package solutions.maham.core.site

import kotlin.time.Instant
import kotlinx.serialization.SerialName
import kotlinx.serialization.Serializable
import solutions.maham.core.location.DevicePosition
import solutions.maham.core.model.ACTIVE_STATUS
import solutions.maham.core.model.Address
import solutions.maham.core.model.AddressSerializer
import solutions.maham.core.model.GeoPoint
import solutions.maham.core.model.GeoPointSerializer
import solutions.maham.core.model.LenientDoubleSerializer
import solutions.maham.core.model.LenientInstantSerializer
import solutions.maham.core.model.LenientIntSerializer
import solutions.maham.core.model.LenientStringSerializer
import solutions.maham.core.model.SiteOption

/**
 * A site of the company, a login account of its own (`GET site/site-list`, `GET site/get-site`).
 *
 * The list leaves out the address ids and the QR code; `get-site` sends them, the QR code only
 * to the company and to roles that hold `site_qr`.
 *
 * @property location the map point; the server stores `[0, 0]` for a site without one.
 * @property allowedRadius how far from [location] a check-in counts, in kilometres.
 * @property qrKey what the site's QR code holds, `<site id>.<secret>`.
 */
@Serializable
data class Site(
    @SerialName("_id")
    @Serializable(with = LenientStringSerializer::class)
    val id: String? = null,
    @Serializable(with = LenientStringSerializer::class)
    val name: String? = null,
    @Serializable(with = LenientStringSerializer::class)
    val email: String? = null,
    @Serializable(with = LenientStringSerializer::class)
    val mobile: String? = null,
    @Serializable(with = LenientStringSerializer::class)
    val profileImage: String? = null,
    @Serializable(with = LenientIntSerializer::class)
    val isActive: Int? = null,
    @Serializable(with = AddressSerializer::class)
    val address: Address? = null,
    @Serializable(with = GeoPointSerializer::class)
    val location: GeoPoint? = null,
    @Serializable(with = LenientDoubleSerializer::class)
    val allowedRadius: Double? = null,
    @Serializable(with = LenientStringSerializer::class)
    val countryId: String? = null,
    @Serializable(with = LenientStringSerializer::class)
    val stateId: String? = null,
    @Serializable(with = LenientStringSerializer::class)
    val cityId: String? = null,
    @Serializable(with = LenientStringSerializer::class)
    val qrKey: String? = null,
    @Serializable(with = LenientInstantSerializer::class)
    val qrGeneratedAt: Instant? = null,
    @Serializable(with = LenientInstantSerializer::class)
    val createdAt: Instant? = null,
    @Serializable(with = LenientInstantSerializer::class)
    val updatedAt: Instant? = null,
) {
    val isActiveSite: Boolean
        get() = isActive == ACTIVE_STATUS

    /** The map point, or null for none: the server's `[0, 0]` means the site has no point. */
    val position: DevicePosition?
        get() {
            val latitude = location?.latitude ?: return null
            val longitude = location.longitude ?: return null
            if (latitude == 0.0 && longitude == 0.0) return null
            return DevicePosition(latitude, longitude)
        }

    /** The address to show: the typed line, else the map's address, else the place names. */
    val addressText: String?
        get() = address?.fullAddress.filled()
            ?: address?.displayAddress.filled()
            ?: listOfNotNull(address?.city.filled(), address?.state.filled(), address?.country.filled()).joinToString(", ").filled()

    /** The site as the screens of other features filter by it. */
    val option: SiteOption
        get() = SiteOption(id = id, name = name, email = email)
}

/** What `POST site/regenerate-qr` answers: the new code and when it was made. */
@Serializable
data class RegeneratedSiteQr(
    @Serializable(with = LenientStringSerializer::class)
    val qrKey: String? = null,
    @Serializable(with = LenientStringSerializer::class)
    val siteId: String? = null,
    @Serializable(with = LenientInstantSerializer::class)
    val generatedAt: Instant? = null,
)

/**
 * The QR code a site shows for check-ins.
 *
 * @property generatedAt when it was made; null when the server does not say.
 */
data class SiteQrCode(val key: String, val generatedAt: Instant?) {

    /** A code a guard's scanner takes: two filled parts joined by a dot, the site id and a secret. */
    val isScannable: Boolean
        get() {
            val parts = key.split('.')
            return parts.size == 2 && parts.all { it.isNotBlank() }
        }
}

/**
 * What the site list is asked for.
 *
 * @property isActive 1 active only, 2 inactive only, null both.
 */
data class SiteQuery(val search: String? = null, val isActive: Int? = null)

internal fun String?.filled(): String? = this?.trim()?.takeIf { it.isNotEmpty() }
