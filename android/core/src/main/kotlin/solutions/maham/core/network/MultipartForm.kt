package solutions.maham.core.network

import java.io.File
import okhttp3.MediaType.Companion.toMediaType
import okhttp3.MultipartBody
import okhttp3.RequestBody.Companion.asRequestBody
import okhttp3.RequestBody.Companion.toRequestBody

/**
 * A `multipart/form-data` request body. Pass the result of [build] to a Retrofit function as
 * `@Body body: MultipartBody`. It is sent as it is, without the payload cipher: the server
 * decrypts JSON bodies only.
 *
 * No current endpoint takes multipart; files go to S3 through presigned URLs.
 */
class MultipartForm {
    private val builder = MultipartBody.Builder().setType(MultipartBody.FORM)
    private var parts = 0

    fun field(name: String, value: String): MultipartForm = apply {
        builder.addFormDataPart(name, value)
        parts++
    }

    /** @param contentType the MIME type of the file, for example `image/jpeg`. */
    fun file(name: String, fileName: String, contentType: String, bytes: ByteArray): MultipartForm = apply {
        builder.addFormDataPart(name, fileName, bytes.toRequestBody(contentType.toMediaType()))
        parts++
    }

    /** Streams [file] from disk when the request is written. */
    fun file(name: String, fileName: String, contentType: String, file: File): MultipartForm = apply {
        builder.addFormDataPart(name, fileName, file.asRequestBody(contentType.toMediaType()))
        parts++
    }

    fun build(): MultipartBody {
        check(parts > 0) { "A multipart form needs at least one part" }
        return builder.build()
    }
}
