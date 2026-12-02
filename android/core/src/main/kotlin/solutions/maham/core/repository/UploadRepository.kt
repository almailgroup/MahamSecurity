package solutions.maham.core.repository

import java.io.File
import java.io.IOException
import kotlin.coroutines.cancellation.CancellationException
import kotlin.coroutines.resume
import kotlin.coroutines.resumeWithException
import kotlinx.coroutines.suspendCancellableCoroutine
import okhttp3.Call
import okhttp3.Callback
import okhttp3.MediaType.Companion.toMediaType
import okhttp3.Request
import okhttp3.RequestBody.Companion.asRequestBody
import okhttp3.Response
import solutions.maham.core.network.ApiClient
import solutions.maham.core.network.ApiException
import solutions.maham.core.network.SignedUrlRequest
import solutions.maham.core.network.ThumbnailRequest
import solutions.maham.core.network.UploadFileRequest
import solutions.maham.core.network.UploadService
import solutions.maham.core.network.apiCall

/** Puts files into the app's storage, from where other requests refer to them by key. */
interface UploadRepository {

    /**
     * Stores the image [file] under [folder] and returns its storage key. Throws
     * [ApiException] when the upload address cannot be had or the transfer fails.
     *
     * @param contentType the media type of the file, such as `image/jpeg`.
     */
    suspend fun uploadImage(file: File, contentType: String, folder: String): String

    /**
     * Stores any [file] (a photo, a video, a PDF) under [folder] and returns its storage key.
     * Only photos and videos get a thumbnail. Throws [ApiException] as [uploadImage] does.
     */
    suspend fun uploadFile(file: File, contentType: String, folder: String): String
}

/**
 * Uploads the way the Flutter app does: ask the server for a one-minute upload address, PUT
 * the bytes there, then ask the server to make the thumbnail other screens list images with.
 */
class DefaultUploadRepository(private val client: ApiClient) : UploadRepository {

    private val service: UploadService = client.create()

    override suspend fun uploadImage(file: File, contentType: String, folder: String): String =
        upload(file, contentType, folder, withThumbnail = true)

    override suspend fun uploadFile(file: File, contentType: String, folder: String): String =
        upload(file, contentType, folder, withThumbnail = contentType.startsWith("image/") || contentType.startsWith("video/"))

    private suspend fun upload(file: File, contentType: String, folder: String, withThumbnail: Boolean): String = apiCall {
        val request = SignedUrlRequest(listOf(UploadFileRequest(fileName = file.name, fileType = contentType, folderName = folder)))
        val target = service.signedUrls(request).data.firstOrNull()
        val key = target?.fileKey?.takeIf(String::isNotEmpty) ?: throw ApiException.InvalidResponse()
        val url = target.url?.takeIf(String::isNotEmpty) ?: throw ApiException.InvalidResponse()

        put(file, contentType, url)
        if (withThumbnail) makeThumbnail(key)
        key
    }

    // The address is outside the API, so the client sends it neither the session nor an encrypted body.
    private suspend fun put(file: File, contentType: String, url: String) {
        val request = try {
            Request.Builder().url(url).put(file.asRequestBody(contentType.toMediaType())).build()
        } catch (invalid: IllegalArgumentException) {
            throw ApiException.InvalidResponse(invalid)
        }
        client.okHttpClient.newCall(request).await().use { response ->
            if (!response.isSuccessful) throw ApiException.Http(status = response.code, serverMessage = null)
        }
    }

    // The image is stored by now; a missing thumbnail must not undo that.
    private suspend fun makeThumbnail(key: String) {
        try {
            service.generateThumbnail(ThumbnailRequest(key))
        } catch (cancelled: CancellationException) {
            throw cancelled
        } catch (_: Exception) {
        }
    }
}

private suspend fun Call.await(): Response = suspendCancellableCoroutine { continuation ->
    continuation.invokeOnCancellation { cancel() }
    enqueue(
        object : Callback {
            override fun onResponse(call: Call, response: Response) {
                continuation.resume(response) { _, unused, _ -> unused.close() }
            }

            override fun onFailure(call: Call, e: IOException) {
                if (!continuation.isCancelled) continuation.resumeWithException(e)
            }
        },
    )
}
