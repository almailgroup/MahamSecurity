package solutions.maham.core.visitor

import java.time.LocalDate
import java.time.LocalDateTime
import java.time.LocalTime
import java.time.ZoneId
import java.time.temporal.ChronoUnit
import java.time.format.DateTimeFormatter
import java.util.Locale
import kotlin.time.Instant
import kotlinx.serialization.Serializable
import solutions.maham.core.country.Countries
import solutions.maham.core.country.Country
import solutions.maham.core.model.Visitor
import solutions.maham.core.model.VisitorFile
import solutions.maham.core.model.VisitorFiles
import solutions.maham.core.task.LocalFile
import solutions.maham.core.time.at
import solutions.maham.core.validation.NameError
import solutions.maham.core.validation.Validators

enum class VisitorFormMode { ADD, EDIT }

/** Why a text of the visitor form is refused; the screen picks the words. */
enum class VisitorTextError {
    REQUIRED,
    INVALID_NAME,

    /** A civil ID is twelve digits, and nothing else. */
    CIVIL_ID_LENGTH,

    /** A passport number is at least [VisitorDraft.PASSPORT_MIN] characters. */
    PASSPORT_TOO_SHORT,

    /** A passport number is at most [VisitorDraft.PASSPORT_MAX] characters. */
    PASSPORT_TOO_LONG,

    /** A passport number is letters A to Z and digits only: no hyphens or spaces. */
    PASSPORT_FORMAT,
    INVALID_MOBILE,
    INVALID_EMAIL,

    /** A new visitor needs notes. */
    NOTES_REQUIRED,

    /** Notes that are filled need at least [VisitorDraft.NOTES_MIN] characters. */
    NOTES_TOO_SHORT,
}

/**
 * One vehicle row of the form.
 *
 * @property key tells the rows apart while they are added and removed.
 * @property newPhoto a photo picked on the phone, uploaded on save.
 * @property storedPhoto the photo the server has, for a vehicle of the visitor being changed.
 * @property existingId the id the server knows the vehicle by; removing the row names it.
 */
data class VehicleDraft(
    val key: Int,
    val vehicleNo: String = "",
    val newPhoto: LocalFile? = null,
    val storedPhoto: VisitorFile? = null,
    val existingId: String? = null,
) {
    val hasPhoto: Boolean
        get() = newPhoto != null || storedPhoto != null

    /** How numbers are compared: trimmed and in upper case. */
    val comparableNo: String
        get() = vehicleNo.trim().uppercase(Locale.ROOT)
}

/** A vehicle as the add and update requests send it. */
@Serializable
data class VisitorVehicleEntry(val vehicleNo: String, val vehicleImage: VisitorFile? = null)

/** What the pages of a typed civil ID or passport lack: they are one or two, stored ones counted. */
enum class VisitorFilesError {
    MISSING,
    TOO_MANY,
}

/** The body of `POST visitor/add-visitor` and `PUT visitor/update-visitor`; nulls are left out. */
@Serializable
data class VisitorRequest(
    val site: String? = null,
    val visitorId: String? = null,
    val name: String? = null,
    val mobile: String? = null,
    val email: String? = null,
    val checkIn: String? = null,
    val checkOut: String? = null,
    val vehicleNo: String? = null,
    val purpose: Int? = null,
    val reason: String? = null,
    val notes: String? = null,
    val civilId: String? = null,
    val passportNumber: String? = null,
    val hasVehicle: Boolean? = null,
    val vehicles: List<VisitorVehicleEntry>? = null,
    val removeVehicles: List<String>? = null,
    val civilIdImages: List<VisitorFile>? = null,
    val passportImages: List<VisitorFile>? = null,
)

/** The body of `POST visitor/scan`. */
@Serializable
data class VisitorScanBody(val visitorId: String, val location: String)

/**
 * Everything the visitor entry form holds, with the rules of the Flutter `VisitorEntryState`.
 * Texts are checked as typed; [nameTouched] and the other flags say which errors may show.
 *
 * @property siteId the site of the guard's running schedule, for a new visitor.
 * @property visitorId the visitor being changed.
 * @property legacyVehicleNo the single vehicle number older records keep. It is not shown or
 *   checked, and a change does not send it, because the server ignores it there.
 */
data class VisitorDraft(
    val mode: VisitorFormMode,
    val siteId: String = "",
    val visitorId: String = "",
    val name: String = "",
    val country: Country = Countries.default,
    val mobile: String = "",
    val email: String = "",
    val checkInDate: LocalDate? = null,
    val checkInTime: LocalTime? = null,
    val checkOutDate: LocalDate? = null,
    val checkOutTime: LocalTime? = null,
    val purpose: VisitorPurpose? = null,
    val reason: String = "",
    val civilId: String = "",
    val passportNumber: String = "",
    val notes: String = "",
    val legacyVehicleNo: String = "",
    val civilIdFiles: List<VisitorFile> = emptyList(),
    val newCivilIdFiles: List<LocalFile> = emptyList(),
    val passportFiles: List<VisitorFile> = emptyList(),
    val newPassportFiles: List<LocalFile> = emptyList(),
    val hasVehicle: Boolean = false,
    val vehicles: List<VehicleDraft> = listOf(VehicleDraft(key = 0)),
    val removedVehicleIds: List<String> = emptyList(),
    val nameTouched: Boolean = false,
    val mobileTouched: Boolean = false,
    val emailTouched: Boolean = false,
    val passportTouched: Boolean = false,
    val notesTouched: Boolean = false,
) {
    // Texts

    val nameError: VisitorTextError?
        get() = when (Validators.personName(name)) {
            null -> null
            NameError.REQUIRED -> VisitorTextError.REQUIRED
            NameError.INVALID_FORMAT -> VisitorTextError.INVALID_NAME
        }

    /** Only a wrong number shows; an empty one is covered by the mobile-or-email note. */
    val mobileError: VisitorTextError?
        get() = if (mobile.isNotEmpty() && Validators.mobile(mobile, country.phoneRule) != null) VisitorTextError.INVALID_MOBILE else null

    val emailError: VisitorTextError?
        get() = if (email.isNotEmpty() && Validators.email(email) != null) VisitorTextError.INVALID_EMAIL else null

    /** Twelve digits once trimmed, as the server checks it; a stored number sent again too. */
    val civilIdError: VisitorTextError?
        get() = if (civilId.isNotEmpty() && !CIVIL_ID_PATTERN.matches(civilId.trim())) VisitorTextError.CIVIL_ID_LENGTH else null

    /** Seven to ten letters or digits once trimmed, as the server checks it; a stored number sent again too. */
    val passportError: VisitorTextError?
        get() {
            if (passportNumber.isEmpty()) return null
            val trimmed = passportNumber.trim()
            return when {
                trimmed.length < PASSPORT_MIN -> VisitorTextError.PASSPORT_TOO_SHORT
                trimmed.length > PASSPORT_MAX -> VisitorTextError.PASSPORT_TOO_LONG
                !PASSPORT_PATTERN.matches(trimmed) -> VisitorTextError.PASSPORT_FORMAT
                else -> null
            }
        }

    /**
     * The server trims the notes and wants at least [NOTES_MIN] characters once they are filled;
     * a new visitor needs them, a change may leave them empty (`visitorValidator.ts`).
     */
    val notesError: VisitorTextError?
        get() {
            val length = notes.trim().length
            return when {
                length == 0 -> VisitorTextError.NOTES_REQUIRED.takeIf { notesRequired }
                length < NOTES_MIN -> VisitorTextError.NOTES_TOO_SHORT
                else -> null
            }
        }

    val notesRequired: Boolean
        get() = mode == VisitorFormMode.ADD

    /** "Please enter either a mobile number or an email address." shows while both are empty. */
    val hasMobileOrEmail: Boolean
        get() = mobile.isNotEmpty() || email.isNotEmpty()

    private val mobileOrEmailValid: Boolean
        get() = hasMobileOrEmail && mobileError == null && emailError == null

    /** At least one of the two numbers is filled in and fine; the note shows otherwise. */
    val civilIdOrPassportValid: Boolean
        get() = (civilId.trim().isNotEmpty() && civilIdError == null) ||
            (passportNumber.trim().isNotEmpty() && passportError == null)

    private val reasonValid: Boolean
        get() = purpose != VisitorPurpose.OTHER || reason.trim().length in REASON_MIN..REASON_MAX

    /**
     * The stored civil ID as the server takes it on every change (`visitorUpdateValidator`):
     * twelve digits, with one or two stored pages.
     */
    private val storedCivilIdAccepted: Boolean
        get() = CIVIL_ID_PATTERN.matches(civilId.trim()) && civilIdFiles.size in 1..MAX_FILES_PER_DOCUMENT

    /** The stored passport likewise: 7 to 10 letters or digits, with one or two stored pages. */
    private val storedPassportAccepted: Boolean
        get() = PASSPORT_PATTERN.matches(passportNumber.trim()) && passportFiles.size in 1..MAX_FILES_PER_DOCUMENT

    // Documents

    /** The civil ID asks for its pages once a number is typed; the passport likewise. */
    val needsCivilIdFiles: Boolean
        get() = civilId.trim().isNotEmpty()

    val needsPassportFiles: Boolean
        get() = passportNumber.trim().isNotEmpty()

    val civilIdFileCount: Int
        get() = civilIdFiles.size + newCivilIdFiles.size

    val passportFileCount: Int
        get() = passportFiles.size + newPassportFiles.size

    /** The server takes one or two pages with a number (`visitorValidator.ts`), the stored ones counted. */
    val civilIdFilesError: VisitorFilesError?
        get() = filesError(needsCivilIdFiles, civilIdFileCount)

    val passportFilesError: VisitorFilesError?
        get() = filesError(needsPassportFiles, passportFileCount)

    private val documentsValid: Boolean
        get() = civilIdFilesError == null && passportFilesError == null

    private fun filesError(needed: Boolean, count: Int): VisitorFilesError? = when {
        !needed -> null
        count == 0 -> VisitorFilesError.MISSING
        count > MAX_FILES_PER_DOCUMENT -> VisitorFilesError.TOO_MANY
        else -> null
    }

    // Vehicles

    /** The numbers that appear on more than one row. */
    val duplicateVehicleNos: Set<String>
        get() = vehicles.map { it.comparableNo }.filter { it.isNotEmpty() }.groupingBy { it }.eachCount()
            .filterValues { it > 1 }.keys

    /** Every row has a number and a photo, and no number repeats. */
    val vehiclesComplete: Boolean
        get() = vehicles.isNotEmpty() && duplicateVehicleNos.isEmpty() &&
            vehicles.all { it.vehicleNo.trim().isNotEmpty() && it.hasPhoto }

    private val vehiclesValid: Boolean
        get() = !hasVehicle || vehiclesComplete

    // Times

    /** A check-out needs both its day and its time, or neither. */
    val checkOutConsistent: Boolean
        get() = (checkOutDate == null) == (checkOutTime == null)

    private val checkInValid: Boolean
        get() = mode == VisitorFormMode.ADD || (checkInDate != null && checkInTime != null)

    val isValid: Boolean
        get() = nameError == null && purpose != null && reasonValid &&
            civilIdError == null && passportError == null && notesError == null && checkInValid &&
            mobileOrEmailValid && civilIdOrPassportValid && documentsValid && vehiclesValid && checkOutConsistent

    // Changes

    fun withPurpose(purpose: VisitorPurpose, reason: String): VisitorDraft =
        copy(purpose = purpose, reason = if (purpose == VisitorPurpose.OTHER) reason.trim() else "")

    /** A new check-in day asks for the time again; the check-out is taken out. */
    fun withCheckInDate(date: LocalDate): VisitorDraft =
        copy(checkInDate = date, checkInTime = null, checkOutDate = null, checkOutTime = null)

    /** A new check-in time takes the check-out out, as in the Flutter form. */
    fun withCheckInTime(time: LocalTime): VisitorDraft = copy(checkInTime = time, checkOutDate = null, checkOutTime = null)

    /** A new check-out day asks for its time again. */
    fun withCheckOutDate(date: LocalDate): VisitorDraft = copy(checkOutDate = date, checkOutTime = null)

    /**
     * The check-out at [now] on the company's clock [zone], to the millisecond, as the iOS app
     * sends it. The server refuses a check-out before the check-in it stores with its seconds,
     * so a check-out cut to the minute refused a visitor checked in that same minute.
     */
    fun withCheckOutAt(now: Instant, zone: ZoneId): VisitorDraft {
        val left = now.at(zone)
        return copy(checkOutDate = left.toLocalDate(), checkOutTime = left.toLocalTime().truncatedTo(ChronoUnit.MILLIS))
    }

    fun withVehicleNo(key: Int, vehicleNo: String): VisitorDraft = editVehicle(key) { it.copy(vehicleNo = vehicleNo) }

    fun withVehiclePhoto(key: Int, photo: LocalFile): VisitorDraft = editVehicle(key) { it.copy(newPhoto = photo, storedPhoto = null) }

    fun withoutVehiclePhoto(key: Int): VisitorDraft = editVehicle(key) { it.copy(newPhoto = null, storedPhoto = null) }

    /** Turning vehicles on starts with one empty row; turning them off keeps the rows. */
    fun withHasVehicle(on: Boolean): VisitorDraft =
        copy(hasVehicle = on, vehicles = if (on && vehicles.isEmpty()) listOf(VehicleDraft(key = nextVehicleKey)) else vehicles)

    fun withVehicleAdded(): VisitorDraft = copy(vehicles = vehicles + VehicleDraft(key = nextVehicleKey))

    /** A vehicle the server knows is named in the update, so that it is taken out there too. */
    fun withoutVehicle(key: Int): VisitorDraft {
        val removed = vehicles.firstOrNull { it.key == key } ?: return this
        val left = vehicles - removed
        return copy(
            vehicles = left,
            removedVehicleIds = removedVehicleIds + listOfNotNull(removed.existingId?.takeIf { it.isNotEmpty() }),
            hasVehicle = left.isNotEmpty(),
        )
    }

    private val nextVehicleKey: Int
        get() = (vehicles.maxOfOrNull { it.key } ?: -1) + 1

    private fun editVehicle(key: Int, change: (VehicleDraft) -> VehicleDraft) =
        copy(vehicles = vehicles.map { if (it.key == key) change(it) else it })

    // Requests

    /** `+<code> <number>`, as the Flutter form writes it; null without a number. */
    val mobileValue: String?
        get() = if (mobile.isNotEmpty()) "+${country.dialCode} $mobile".trim() else null

    private val emailValue: String?
        get() = email.trim().takeIf { email.isNotEmpty() }

    private val reasonValue: String?
        get() = reason.trim().takeIf { purpose == VisitorPurpose.OTHER && it.isNotEmpty() }

    /**
     * The body that adds the visitor. Pages are sent only with their number.
     *
     * @param civilIdFiles every page of the civil ID, those uploaded just now included.
     * @param vehicles the vehicles with their photos uploaded.
     */
    fun addRequest(civilIdFiles: List<VisitorFile>, passportFiles: List<VisitorFile>, vehicles: List<VisitorVehicleEntry>): VisitorRequest =
        VisitorRequest(
            site = siteId,
            name = name.trim(),
            mobile = mobileValue,
            email = emailValue,
            vehicleNo = legacyVehicleNo.trim().takeIf { it.isNotEmpty() },
            purpose = purpose?.value,
            reason = reasonValue,
            notes = notes.trim(),
            civilId = civilId.trim().takeIf { it.isNotEmpty() },
            passportNumber = passportNumber.trim().takeIf { it.isNotEmpty() },
            hasVehicle = hasVehicle,
            vehicles = vehicles.takeIf { hasVehicle && it.isNotEmpty() },
            civilIdImages = civilIdFiles.takeIf { needsCivilIdFiles && it.isNotEmpty() },
            passportImages = passportFiles.takeIf { needsPassportFiles && it.isNotEmpty() },
        )

    /**
     * The body that changes the visitor. The times are the company's wall clock without an
     * offset, which the server reads in the company's time zone. An empty number is sent as
     * such, which takes it and its pages out. The [legacyVehicleNo] is left out: the server
     * drops it on a change.
     */
    fun updateRequest(civilIdFiles: List<VisitorFile>, passportFiles: List<VisitorFile>, vehicles: List<VisitorVehicleEntry>): VisitorRequest =
        VisitorRequest(
            visitorId = visitorId,
            name = name.trim(),
            mobile = mobileValue,
            email = emailValue,
            checkIn = wallClock(checkInDate, checkInTime),
            checkOut = wallClock(checkOutDate, checkOutTime),
            purpose = purpose?.value,
            reason = reasonValue,
            notes = notes.trim(),
            civilId = civilId.trim(),
            passportNumber = passportNumber.trim(),
            hasVehicle = hasVehicle,
            vehicles = vehicles.takeIf { hasVehicle && it.isNotEmpty() },
            removeVehicles = removedVehicleIds.takeIf { it.isNotEmpty() },
            civilIdImages = if (needsCivilIdFiles) civilIdFiles else emptyList(),
            passportImages = if (needsPassportFiles) passportFiles else emptyList(),
        )

    companion object {
        /**
         * "Check-out" on the log and the details, for [stored] as read again from the server: its
         * id, the check-out at [now] on the company's clock [zone] ([withCheckOutAt]), and the one
         * identity the server asks for on every change. That is the civil ID with its pages when
         * it is twelve digits with one or two pages, else the passport with its pages when it is
         * 7 to 10 letters or digits with one or two pages. The pages are those the edit form loads
         * ([edit], older records' single document included), sent as the form sends them: whole
         * file objects, never record ids, which the server would delete. Nothing else is sent, so
         * the server keeps the rest of the visitor as it is.
         *
         * Null when neither identity is usable; the edit form must complete it first.
         */
        fun checkOutRequest(stored: Visitor, now: Instant, zone: ZoneId): VisitorRequest? {
            val draft = edit(stored, zone).withCheckOutAt(now, zone)
            val checkOut = wallClock(draft.checkOutDate, draft.checkOutTime)
            return when {
                draft.storedCivilIdAccepted -> VisitorRequest(
                    visitorId = draft.visitorId,
                    checkOut = checkOut,
                    civilId = draft.civilId.trim(),
                    civilIdImages = draft.civilIdFiles,
                )
                draft.storedPassportAccepted -> VisitorRequest(
                    visitorId = draft.visitorId,
                    checkOut = checkOut,
                    passportNumber = draft.passportNumber.trim(),
                    passportImages = draft.passportFiles,
                )
                else -> null
            }
        }

        const val CIVIL_ID_LENGTH = 12
        const val PASSPORT_MIN = 7
        const val PASSPORT_MAX = 10
        const val REASON_MIN = 2
        const val REASON_MAX = 255
        const val NOTES_MIN = 2
        const val NOTES_MAX = 225
        const val MAX_FILES_PER_DOCUMENT = 2

        /** The check-in and check-out days reach this far past the day they start from. */
        const val DAYS_AHEAD = 60L

        private val WALL_CLOCK: DateTimeFormatter = DateTimeFormatter.ofPattern("yyyy-MM-dd'T'HH:mm:ss.SSS", Locale.ROOT)

        // The server's patterns, after it trims the text (`visitorValidator.ts`).
        private val CIVIL_ID_PATTERN = Regex("[0-9]{$CIVIL_ID_LENGTH}")
        private val PASSPORT_PATTERN = Regex("[A-Za-z0-9]{$PASSPORT_MIN,$PASSPORT_MAX}")

        // The pickers and the stored times give minutes; only a check-out at now carries seconds.
        private fun wallClock(date: LocalDate?, time: LocalTime?): String? =
            if (date == null || time == null) null else LocalDateTime.of(date, time).format(WALL_CLOCK)

        /** A new visitor at the site of the guard's running schedule. */
        fun add(siteId: String): VisitorDraft = VisitorDraft(mode = VisitorFormMode.ADD, siteId = siteId)

        /**
         * The form filled in with [visitor], its times on the company's clock [zone]. Records
         * from before the civil ID and passport pages were kept apart give their single
         * document to the number they have.
         */
        fun edit(visitor: Visitor, zone: ZoneId): VisitorDraft {
            val phone = PhoneNumber.parse(visitor.mobile)
            val checkIn = visitor.checkIn?.at(zone)
            val checkOut = visitor.checkOut?.at(zone)
            val purpose = VisitorPurpose.of(visitor.purpose)
            val documents = legacyFiles(visitor)
            return VisitorDraft(
                mode = VisitorFormMode.EDIT,
                visitorId = visitor.id,
                name = visitor.name.orEmpty(),
                country = phone.country,
                mobile = phone.number,
                email = visitor.email.orEmpty(),
                checkInDate = checkIn?.toLocalDate(),
                checkInTime = checkIn?.toLocalTime()?.withSecond(0)?.withNano(0),
                checkOutDate = checkOut?.toLocalDate(),
                checkOutTime = checkOut?.toLocalTime()?.withSecond(0)?.withNano(0),
                purpose = purpose,
                reason = if (purpose == VisitorPurpose.OTHER) visitor.reason.orEmpty() else "",
                civilId = visitor.civilId.orEmpty(),
                passportNumber = visitor.passportNumber.orEmpty(),
                notes = visitor.notes.orEmpty(),
                legacyVehicleNo = visitor.vehicleNo.orEmpty(),
                civilIdFiles = documents.first,
                passportFiles = documents.second,
                hasVehicle = visitor.vehicles.isNotEmpty(),
                vehicles = vehicleRows(visitor),
            )
        }

        /** The files and vehicles of [visitor] as read again from the server, over [draft]. */
        fun withStoredFiles(draft: VisitorDraft, visitor: Visitor): VisitorDraft {
            val documents = legacyFiles(visitor)
            return draft.copy(
                civilIdFiles = documents.first.ifEmpty { draft.civilIdFiles },
                passportFiles = documents.second.ifEmpty { draft.passportFiles },
                vehicles = vehicleRows(visitor),
            )
        }

        private fun vehicleRows(visitor: Visitor): List<VehicleDraft> =
            visitor.vehicles.mapIndexed { index, vehicle ->
                VehicleDraft(
                    key = index,
                    vehicleNo = vehicle.vehicleNo.orEmpty(),
                    storedPhoto = vehicle.imagePath?.let { VisitorFile(fileUrl = it) },
                    existingId = vehicle.imageId,
                )
            }.ifEmpty { listOf(VehicleDraft(key = 0)) }

        private fun legacyFiles(visitor: Visitor): Pair<List<VisitorFile>, List<VisitorFile>> {
            if (visitor.civilIdImages.isNotEmpty() || visitor.passportImages.isNotEmpty()) {
                return visitor.civilIdImages to visitor.passportImages
            }
            val paths = visitor.legacyDocuments.filter(VisitorFiles::isStoredPath).map { VisitorFile(fileUrl = it) }
            val hasCivil = !visitor.civilId.isNullOrEmpty()
            val hasPassport = !visitor.passportNumber.isNullOrEmpty()
            return when {
                hasCivil && hasPassport -> paths.take(1) to paths.drop(1).take(1)
                hasCivil -> paths to emptyList()
                hasPassport -> emptyList<VisitorFile>() to paths
                else -> emptyList<VisitorFile>() to emptyList()
            }
        }
    }
}

/**
 * A stored mobile number, `+<code> <number>`, split for the country button and the number
 * field. Without the space the number is left empty, as the Flutter form does.
 */
data class PhoneNumber(val country: Country, val number: String) {
    companion object {
        fun parse(stored: String?): PhoneNumber {
            val text = stored.orEmpty()
            val space = text.indexOf(' ')
            if (space == -1) return PhoneNumber(Countries.default, "")
            val code = text.substring(0, space).removePrefix("+")
            return PhoneNumber(Countries.byDialCode(code) ?: Countries.default, text.substring(space + 1))
        }
    }
}

/** What the name and code fields let through, as the Flutter input formatters do. */
object VisitorInput {

    /** The characters of a person's name: letters of any script with their marks, spaces and hyphens. */
    fun nameCharacters(text: String): String = Validators.personNameCharacters(text)

    /** A vehicle number: upper case A to Z, digits and hyphens. */
    fun codeCharacters(text: String): String =
        text.uppercase(Locale.ROOT).filter { it in 'A'..'Z' || it in '0'..'9' || it == '-' }

    /** A passport number: upper case A to Z and digits, as the server takes it. */
    fun passportCharacters(text: String): String =
        text.uppercase(Locale.ROOT).filter { it in 'A'..'Z' || it in '0'..'9' }
}
