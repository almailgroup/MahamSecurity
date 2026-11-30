package solutions.maham.core.network

import okhttp3.HttpUrl
import okhttp3.Interceptor
import okhttp3.Response
import solutions.maham.core.session.TokenStore

/**
 * Adds the headers the Flutter client sends on every API call: `Accept`, `Content-Type`,
 * `lang`, `type`, `timezone` and, once a token is stored, `Authorization`.
 *
 * `User-Agent` is left to OkHttp. Its default contains none of `Mozilla`, `Chrome` and
 * `Safari`, which the login route would take for a browser and refuse guards. The header
 * `env: test` is never sent.
 */
internal class HeadersInterceptor(
    private val apiBase: HttpUrl,
    private val tokenStore: TokenStore,
    private val languageProvider: LanguageProvider,
    private val timeZoneProvider: TimeZoneProvider,
) : Interceptor {

    override fun intercept(chain: Interceptor.Chain): Response {
        val request = chain.request()
        if (!request.url.isUnder(apiBase)) return chain.proceed(request)

        val builder = request.newBuilder()
            .header(ApiHeaders.ACCEPT, ApiHeaders.JSON)
            .header(ApiHeaders.LANGUAGE, language())
            .header(ApiHeaders.CLIENT_TYPE, ApiHeaders.CLIENT_TYPE_VALUE)

        // OkHttp takes Content-Type from a typed body. Without one (GET, or a write with an
        // empty body) the header is set here, because the Flutter client sends it on every call.
        if (request.body?.contentType() == null) {
            builder.header(ApiHeaders.CONTENT_TYPE, ApiHeaders.JSON)
        }

        val timeZone = headerSafe(timeZoneProvider.timeZoneName())
        if (timeZone.isNotEmpty()) builder.header(ApiHeaders.TIME_ZONE, timeZone)

        // The refresh call arrives with the refresh token already in place.
        if (request.header(ApiHeaders.AUTHORIZATION) == null) {
            val accessToken = tokenStore.read()?.accessToken
            if (!accessToken.isNullOrEmpty() && accessToken.isHeaderSafe()) {
                builder.header(ApiHeaders.AUTHORIZATION, ApiHeaders.BEARER_PREFIX + accessToken)
            }
        }
        return chain.proceed(builder.build())
    }

    private fun language(): String =
        languageProvider.languageCode()?.takeIf { it in ApiHeaders.SUPPORTED_LANGUAGES }
            ?: ApiHeaders.DEFAULT_LANGUAGE

    // A zone name can be localised; only its printable ASCII part can travel in a header.
    private fun headerSafe(value: String): String =
        value.filter { it in ' '..'~' }.trim()
}
