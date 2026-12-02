package solutions.maham.core.media

/**
 * Turns the path the server stores for an uploaded file (a profile image, a document) into
 * the address it can be loaded from. Files live in the bucket of the environment.
 */
class MediaUrls(bucket: String, region: String) {

    private val baseUrl = "https://$bucket.s3.$region.amazonaws.com/"

    /** The address of [path], or null when there is no file. */
    fun url(path: String?): String? = if (path.isNullOrBlank()) null else baseUrl + path

    /** Like [url], for a file the server may also store as a full address already. */
    fun fileUrl(path: String?): String? = if (path?.startsWith("http") == true) path else url(path)
}
