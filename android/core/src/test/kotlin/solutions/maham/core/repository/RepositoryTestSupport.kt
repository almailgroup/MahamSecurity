package solutions.maham.core.repository

import kotlinx.coroutines.runBlocking
import kotlinx.serialization.json.Json
import kotlinx.serialization.json.JsonObject
import kotlinx.serialization.json.jsonObject
import mockwebserver3.RecordedRequest
import org.junit.Assert.assertEquals
import org.junit.Assert.fail
import solutions.maham.core.network.ApiException
import solutions.maham.core.network.decryptedBody
import solutions.maham.core.session.DeviceIdentity

internal class FakeDevice(
    private val id: String = "device-1",
    var token: String? = "push-token-1",
    var tokenFailure: Exception? = null,
) : DeviceIdentity {
    var deletedPushTokens = 0
        private set

    override suspend fun deviceId(): String = id

    override suspend fun pushToken(): String? {
        tokenFailure?.let { throw it }
        return token
    }

    override suspend fun deletePushToken() {
        deletedPushTokens++
    }
}

internal fun json(text: String): JsonObject = Json.parseToJsonElement(text).jsonObject

/** Compares the decrypted request body member by member, so member order does not matter. */
internal fun RecordedRequest.assertBody(expected: String) {
    assertEquals(json(expected), json(decryptedBody()))
}

internal fun RecordedRequest.assertCall(method: String, target: String) {
    assertEquals(method, this.method)
    assertEquals(target, this.target)
}

internal inline fun <reified E : ApiException> failureOf(crossinline call: suspend () -> Any?): E {
    val error = runBlocking { runCatching { call() }.exceptionOrNull() }
    if (error !is E) fail("Expected ${E::class.simpleName} but got $error")
    return error as E
}
