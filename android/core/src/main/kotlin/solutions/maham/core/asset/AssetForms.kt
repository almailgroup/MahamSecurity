package solutions.maham.core.asset

import kotlinx.serialization.Serializable
import kotlinx.serialization.json.JsonArray
import kotlinx.serialization.json.JsonNull
import kotlinx.serialization.json.JsonObject
import kotlinx.serialization.json.JsonPrimitive
import kotlinx.serialization.json.buildJsonObject
import kotlinx.serialization.json.put
import solutions.maham.core.model.Asset
import solutions.maham.core.model.AssetPhoto
import solutions.maham.core.task.AttachmentRules
import solutions.maham.core.task.LocalFile

/** The photos of an asset: five images of at most 5 MB. */
val ASSET_PHOTO_RULES = AttachmentRules(setOf("jpeg", "jpg", "png", "webp"), maxSizeMb = 5, maxCount = 5)

/** The storage folder of asset photos, as the Flutter app names it. */
const val ASSET_UPLOAD_FOLDER = "asset"

/** Why a name, a serial number or a category title is refused. */
enum class AssetTextError { REQUIRED, TOO_SHORT, TOO_LONG, FORMAT }

/** The text rules of the asset forms, as the Flutter forms check them. */
object AssetTextRules {
    const val MIN_LENGTH = 2
    const val MAX_LENGTH = 50
    const val MAX_NOTES = 255

    private val NAME = Regex("^[\\p{L}\\p{M}\\p{N} ._\\-]+$")
    private val SERIAL = Regex("^[\\p{L}\\p{N}._\\-/]+$")
    private val CATEGORY = Regex("^[\\p{L}\\p{M}\\p{N} .\\-_]+$")

    fun nameError(text: String): AssetTextError? = check(text, NAME)

    fun serialError(text: String): AssetTextError? = check(text, SERIAL)

    fun categoryError(text: String): AssetTextError? = check(text, CATEGORY)

    /** A description or the notes of a step: optional, at most 255 characters. */
    fun notesTooLong(text: String): Boolean = text.trim().length > MAX_NOTES

    private fun check(text: String, pattern: Regex): AssetTextError? {
        val trimmed = text.trim()
        return when {
            trimmed.isEmpty() -> AssetTextError.REQUIRED
            trimmed.length < MIN_LENGTH -> AssetTextError.TOO_SHORT
            trimmed.length > MAX_LENGTH -> AssetTextError.TOO_LONG
            !pattern.matches(trimmed) -> AssetTextError.FORMAT
            else -> null
        }
    }
}

/** A photo of the add or edit form: one already stored, or one picked on the phone. */
sealed interface AssetFormPhoto {
    data class Stored(val photo: AssetPhoto) : AssetFormPhoto

    data class Picked(val file: LocalFile) : AssetFormPhoto
}

/**
 * A photo that was uploaded, as the asset request lists it.
 *
 * @property thumbnail the key of the thumbnail the server made; null when it made none.
 */
data class UploadedAssetPhoto(val name: String, val fileUrl: String, val fileType: String, val fileSize: Long, val thumbnail: String? = null)

/**
 * What the add and edit form of an asset holds.
 *
 * @property assetId the asset being changed; null for a new one.
 * @property submitted "Submit" was pressed; the fields show their problems from then on.
 */
data class AssetDraft(
    val assetId: String? = null,
    val name: String = "",
    val serialNumber: String = "",
    val categoryId: String? = null,
    val condition: AssetCondition = AssetCondition.GOOD,
    val description: String = "",
    val photos: List<AssetFormPhoto> = emptyList(),
    val submitted: Boolean = false,
) {
    val isEdit: Boolean
        get() = assetId != null

    val nameError: AssetTextError?
        get() = AssetTextRules.nameError(name)

    val serialError: AssetTextError?
        get() = AssetTextRules.serialError(serialNumber)

    val categoryMissing: Boolean
        get() = categoryId.isNullOrEmpty()

    val descriptionTooLong: Boolean
        get() = AssetTextRules.notesTooLong(description)

    val isValid: Boolean
        get() = nameError == null && serialError == null && !categoryMissing && !descriptionTooLong

    val canAddPhotos: Boolean
        get() = ASSET_PHOTO_RULES.hasRoom(photos.size)

    val pickedFiles: List<LocalFile>
        get() = photos.filterIsInstance<AssetFormPhoto.Picked>().map { it.file }

    /**
     * The body of `POST assets` and `PUT assets/<id>`. The photos are the stored ones that were
     * kept, then the new uploads; the description is sent as null when it was cleared, so that
     * the server clears it too.
     */
    fun body(uploaded: List<UploadedAssetPhoto>): JsonObject = buildJsonObject {
        put("name", name.trim())
        put("serialNumber", serialNumber.trim())
        put("category", categoryId.orEmpty())
        put("condition", condition.value)
        put("description", description.trim().takeIf { it.isNotEmpty() }?.let(::JsonPrimitive) ?: JsonNull)
        val stored = photos.filterIsInstance<AssetFormPhoto.Stored>().map { it.photo.toJson() }
        val fresh = uploaded.map { photo ->
            buildJsonObject {
                put("name", photo.name)
                put("fileUrl", photo.fileUrl)
                put("fileType", photo.fileType)
                put("fileSize", photo.fileSize)
                photo.thumbnail?.let { put("thumbnail", it) }
            }
        }
        put("photos", JsonArray(stored + fresh))
    }

    companion object {
        fun add(): AssetDraft = AssetDraft()

        fun edit(asset: Asset): AssetDraft = AssetDraft(
            assetId = asset.id,
            name = asset.name.orEmpty(),
            serialNumber = asset.serialNumber.orEmpty(),
            categoryId = asset.categoryId,
            condition = AssetCondition.of(asset.condition) ?: AssetCondition.GOOD,
            description = asset.description.orEmpty(),
            photos = asset.photos.map { AssetFormPhoto.Stored(it) },
        )
    }
}

private fun AssetPhoto.toJson(): JsonObject = buildJsonObject {
    put("name", name?.trim().orEmpty())
    put("fileUrl", key?.let(::JsonPrimitive) ?: JsonNull)
    put("fileType", (fileType ?: type)?.let(::JsonPrimitive) ?: JsonNull)
    put("fileSize", (fileSize ?: size)?.let(::JsonPrimitive) ?: JsonNull)
    thumbnail?.let { put("thumbnail", it) }
}

/** Who an asset is given to: a site supervisor (with the site) or an employee. */
enum class AssetAssignTarget { SUPERVISOR, EMPLOYEE }

/** A person an asset can be given to, as the pickers list them. */
data class AssetPerson(val id: String, val label: String)

/** What keeps a step from being sent, in the order the Flutter sheet checks. */
enum class AssetAssignProblem { NOTES, ASSETS, SITE, PERSON }

/**
 * The "Assign Asset", "Assign to employee" and "Reassign Asset" form.
 *
 * @property siteActor a site supervisor gives assets with their sites to employees only.
 * @property reassign the [preset] asset moves to another person; it cannot be changed.
 * @property preset the asset the form was opened for, if any.
 * @property siteId the site picked by the company side.
 * @property userId the supervisor or the employee picked.
 */
data class AssetAssignDraft(
    val siteActor: Boolean,
    val reassign: Boolean,
    val preset: Asset? = null,
    val target: AssetAssignTarget = AssetAssignTarget.SUPERVISOR,
    val siteId: String? = null,
    val userId: String? = null,
    val assetIds: List<String> = emptyList(),
    val notes: String = "",
    val submitted: Boolean = false,
) {
    val toEmployee: Boolean
        get() = siteActor || target == AssetAssignTarget.EMPLOYEE

    val toSupervisor: Boolean
        get() = !siteActor && target == AssetAssignTarget.SUPERVISOR

    val hasSite: Boolean
        get() = !siteId.isNullOrEmpty()

    /** Whether the people to pick from are asked for. */
    val loadsPeople: Boolean
        get() = if (toEmployee) siteActor || hasSite else hasSite

    /** Whether the assets to pick from are asked for; a reassign keeps its one asset. */
    val loadsAssets: Boolean
        get() = !reassign && (siteActor || hasSite)

    /** The state the assets are asked for with: the site's for a site supervisor, the pool's for a supervisor. */
    val assetStatus: AssetStatus?
        get() = when {
            siteActor -> AssetStatus.WITH_SITE
            toSupervisor -> AssetStatus.AVAILABLE
            else -> null
        }

    /** The site whose employees are asked for: none for a site supervisor's own step. */
    val employeeSiteId: String?
        get() = if (siteActor) preset?.siteId?.takeIf { reassign } else siteId

    /** The asset ids the step is sent with: the preset one for a reassign. */
    val submittedAssetIds: List<String>
        get() = preset?.id?.takeIf { reassign && it.isNotEmpty() }?.let { listOf(it) } ?: assetIds

    /** Whether [asset] may be given in this step. */
    fun matches(asset: Asset): Boolean {
        if (!asset.isActiveAsset) return false
        if (siteActor) return asset.isWithSite
        if (!hasSite) return false
        if (toSupervisor) return asset.isInCompanyPool
        return asset.isInCompanyPool || (asset.isWithSite && asset.siteId == siteId)
    }

    /** The assets to offer among [loaded], with the preset one first when it may be given. */
    fun offered(loaded: List<Asset>): List<Asset> {
        val matching = loaded.filter(::matches)
        val first = preset?.takeIf { !it.id.isNullOrEmpty() && matches(it) && matching.none { row -> row.id == it.id } }
        return listOfNotNull(first) + matching
    }

    /** The people to offer: not the one who holds the asset being moved. */
    fun offeredPeople(loaded: List<AssetPerson>): List<AssetPerson> {
        val holder = if (!reassign) null else if (toEmployee) preset?.guardId else preset?.supervisorId
        return loaded.filter { it.id.isNotEmpty() && it.id != holder }
    }

    /** Another site: the person is picked again, for a supervisor first; picked assets go unless they are fixed. */
    fun withSite(next: String?): AssetAssignDraft = copy(
        siteId = next,
        userId = null,
        target = AssetAssignTarget.SUPERVISOR,
        assetIds = if (reassign) assetIds else emptyList(),
    )

    fun withTarget(next: AssetAssignTarget): AssetAssignDraft =
        if (next == target) this else copy(target = next, userId = null, assetIds = if (reassign) assetIds else emptyList())

    fun toggleAsset(id: String): AssetAssignDraft =
        copy(assetIds = if (id in assetIds) assetIds - id else assetIds + id)

    /** Keeps only the picked assets that are still offered. */
    fun keepingAssets(offered: List<Asset>): AssetAssignDraft =
        copy(assetIds = assetIds.filter { id -> offered.any { it.id == id } })

    fun problem(): AssetAssignProblem? = when {
        AssetTextRules.notesTooLong(notes) -> AssetAssignProblem.NOTES
        submittedAssetIds.isEmpty() -> AssetAssignProblem.ASSETS
        !siteActor && !hasSite -> AssetAssignProblem.SITE
        userId.isNullOrEmpty() -> AssetAssignProblem.PERSON
        else -> null
    }

    /** The body of `POST assets/assignments`; null while the step has a [problem]. */
    fun body(): AssetAssignBody? {
        if (problem() != null) return null
        return AssetAssignBody(
            level = if (toEmployee) AssetAssignmentLevel.SITE_TO_EMPLOYEE.value else AssetAssignmentLevel.COMPANY_TO_SITE.value,
            toSiteId = siteId.takeIf { !toEmployee },
            toUserId = userId,
            assetIds = submittedAssetIds,
            notes = notes.trim().ifEmpty { null },
            reassign = true.takeIf { reassign },
        )
    }

    companion object {
        /**
         * The form as it opens: a site supervisor gives to an employee; moving an asset an
         * employee holds starts on an employee; otherwise on a supervisor. The site of the
         * preset asset is chosen when it is moved, or when it is with a site.
         */
        fun start(siteActor: Boolean, reassign: Boolean, preset: Asset?): AssetAssignDraft = AssetAssignDraft(
            siteActor = siteActor,
            reassign = reassign,
            preset = preset,
            target = when {
                siteActor -> AssetAssignTarget.EMPLOYEE
                reassign && preset?.isWithEmployee == true -> AssetAssignTarget.EMPLOYEE
                else -> AssetAssignTarget.SUPERVISOR
            },
            siteId = preset?.let { if (reassign || it.isWithSite) it.siteId else null },
            assetIds = listOfNotNull(preset?.id?.takeIf { it.isNotEmpty() }),
        )
    }
}

/** In the company pool: available, held by nobody and at no site. */
val Asset.isInCompanyPool: Boolean
    get() = isAvailable && guardId == null && supervisorId == null && siteId == null

/** The body of `POST assets/assignments`. */
@Serializable
data class AssetAssignBody(
    val level: Int,
    val toSiteId: String? = null,
    val toUserId: String? = null,
    val assetIds: List<String>,
    val notes: String? = null,
    val reassign: Boolean? = null,
)

/** Where a guard sends an asset back to. */
enum class AssetReturnTarget(val value: String) {
    COMPANY("company"),
    SITE("site"),
}

/** The body of `POST assets/<id>/return`. Only a guard says where it goes. */
@Serializable
data class AssetReturnBody(val returnTo: String? = null, val notes: String? = null)

/** The body of `POST assets/<id>/reassign-guard`: a guard hands an asset to a colleague. */
@Serializable
data class AssetHandoverBody(val fromGuardId: String, val toGuardId: String, val notes: String? = null)
