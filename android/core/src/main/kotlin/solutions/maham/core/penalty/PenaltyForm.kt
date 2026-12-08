package solutions.maham.core.penalty

import java.time.LocalDate
import solutions.maham.core.location.DevicePosition
import solutions.maham.core.model.PenaltyOption
import solutions.maham.core.model.SiteOption
import solutions.maham.core.task.AttachmentRules
import solutions.maham.core.task.LocalFile
import solutions.maham.core.task.PenaltyAmountError
import solutions.maham.core.task.PenaltyCommentError
import solutions.maham.core.task.TaskPenaltyRules
import solutions.maham.core.task.TaskWorkforce

/** The images of a new penalty: photos only, five of at most 5 MB. */
val PENALTY_FILE_RULES = AttachmentRules(setOf("jpeg", "jpg", "png", "webp"), maxSizeMb = 5, maxCount = 5)

/** The storage folder of penalty images, as the Flutter app names it. */
const val PENALTY_UPLOAD_FOLDER = "image"

/** What keeps a new penalty from being sent; the form shows it as a message. */
enum class PenaltyFormProblem { FIELDS, LOCATION }

/**
 * What the "Add Penalty" form holds.
 *
 * @property requiresLocation everybody but the company itself sends where they are.
 * @property canChooseWorkforce the company and its roles choose between an employee and a site
 *   supervisor; a site supervisor penalizes employees only.
 * @property today the company's day, the latest day a penalty can be for.
 * @property position where the phone was found; null until then.
 * @property submitted "Submit" was pressed; the fields show their problems from then on.
 */
data class PenaltyDraft(
    val requiresLocation: Boolean,
    val canChooseWorkforce: Boolean,
    val workforce: TaskWorkforce,
    val today: LocalDate,
    val date: LocalDate = today,
    val site: SiteOption? = null,
    val person: PenaltyPerson? = null,
    val option: PenaltyOption? = null,
    val amount: String = "",
    val comments: String = "",
    val files: List<LocalFile> = emptyList(),
    val position: DevicePosition? = null,
    val submitted: Boolean = false,
) {
    /** The first day of the previous month, the earliest day a penalty can be for. */
    val earliestDate: LocalDate
        get() = today.withDayOfMonth(1).minusMonths(1)

    val siteMissing: Boolean
        get() = site?.id.isNullOrEmpty()

    val personMissing: Boolean
        get() = person?.id.isNullOrEmpty()

    val optionMissing: Boolean
        get() = option?.id.isNullOrEmpty()

    val amountError: PenaltyAmountError?
        get() = TaskPenaltyRules.amountError(amount)

    val commentError: PenaltyCommentError?
        get() = TaskPenaltyRules.commentError(comments)

    /** Every field the form asks for is filled in and right; the location is checked apart. */
    val fieldsComplete: Boolean
        get() = !siteMissing && !personMissing && !optionMissing && amountError == null && commentError == null

    val canAddFiles: Boolean
        get() = PENALTY_FILE_RULES.hasRoom(files.size)

    /** Another kind of person: the site and the person are picked again. */
    fun withWorkforce(next: TaskWorkforce): PenaltyDraft =
        if (!canChooseWorkforce || next == workforce) this else copy(workforce = next, site = null, person = null)

    /** Another site drops the person, who was picked from the old site's. */
    fun withSite(next: SiteOption): PenaltyDraft =
        if (next.id == site?.id) this else copy(site = next, person = null)

    /** A day outside the allowed range is not taken. */
    fun withDate(next: LocalDate): PenaltyDraft =
        if (next.isBefore(earliestDate) || next.isAfter(today)) this else copy(date = next)

    /**
     * The first reason the penalty cannot be sent, in the order the Flutter form checks: the
     * fields, then the location.
     */
    fun problem(): PenaltyFormProblem? = when {
        !fieldsComplete -> PenaltyFormProblem.FIELDS
        requiresLocation && position == null -> PenaltyFormProblem.LOCATION
        else -> null
    }

    /** The request for the images already uploaded; null while the form has a [problem]. */
    fun request(attachments: List<PenaltyAttachmentBody>): PenaltyCreateBody? {
        if (problem() != null) return null
        val personId = person?.id ?: return null
        val optionId = option?.id ?: return null
        val amountValue = amount.trim().toDoubleOrNull() ?: return null
        return PenaltyCreateBody(
            guardId = personId,
            comments = comments.trim(),
            penaltyAmount = amountValue,
            penaltyOptionId = optionId,
            latitude = position?.latitude?.takeIf { requiresLocation },
            longitude = position?.longitude?.takeIf { requiresLocation },
            date = date.toString(),
            siteId = site?.id,
            assigneeUserType = workforce.userType,
            attachments = attachments.takeIf { it.isNotEmpty() },
        )
    }
}
