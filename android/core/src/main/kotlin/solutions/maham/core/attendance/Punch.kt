package solutions.maham.core.attendance

import solutions.maham.core.location.DevicePosition
import solutions.maham.core.location.PlaceAddress

/**
 * What a check-in or a check-out tells the server besides the schedule or the record it is
 * about.
 *
 * @property deviceInfo the phone's maker and model, written together.
 * @property position where the phone is. The server measures the distance to the site from it.
 * @property address the name of a place near [position]; unknown parts are left out.
 * @property reportedPosition sent next to [position] as `latitude` and `longitude`; the
 *   position read at the moment of sending.
 * @property qrKey the text of the site's QR code, exactly as scanned.
 * @property selfieKey the storage key of the uploaded selfie. A guard's punch needs one.
 */
data class Punch(
    val deviceInfo: String,
    val position: DevicePosition,
    val address: PlaceAddress?,
    val reportedPosition: DevicePosition?,
    val qrKey: String?,
    val selfieKey: String?,
)

/** Names the phone for the attendance record. */
fun interface DeviceDescription {
    fun describe(): String
}
