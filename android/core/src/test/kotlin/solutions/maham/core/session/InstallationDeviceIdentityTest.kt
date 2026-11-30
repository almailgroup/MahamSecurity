package solutions.maham.core.session

import kotlinx.coroutines.test.runTest
import org.junit.Assert.assertEquals
import org.junit.Assert.assertNotEquals
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test
import solutions.maham.core.storage.InMemoryPreferenceStore
import solutions.maham.core.storage.PreferenceKeys
import solutions.maham.core.storage.PreferenceStore

class InstallationDeviceIdentityTest {

    private val store = InMemoryPreferenceStore()

    @Test
    fun `the device id is made once and survives a restart and a sign-out`() = runTest {
        val first = InstallationDeviceIdentity(store).deviceId()
        SessionStorage(store).clear()
        val second = InstallationDeviceIdentity(store).deviceId()

        assertTrue(first.isNotBlank())
        assertEquals(first, second)
        assertEquals(first, store.string(PreferenceKeys.DEVICE_ID))
    }

    @Test
    fun `two installations get different ids`() = runTest {
        assertNotEquals(
            InstallationDeviceIdentity(InMemoryPreferenceStore()).deviceId(),
            InstallationDeviceIdentity(InMemoryPreferenceStore()).deviceId(),
        )
    }

    @Test
    fun `the id stays the same within a process even when it cannot be stored`() = runTest {
        val readOnly = object : PreferenceStore by store {
            override suspend fun putString(key: String, value: String?) = Unit
        }
        val identity = InstallationDeviceIdentity(readOnly)

        assertEquals(identity.deviceId(), identity.deviceId())
    }

    @Test
    fun `without a push integration there is no push token and nothing to delete`() = runTest {
        val identity = InstallationDeviceIdentity(store)

        assertNull(identity.pushToken())
        identity.deletePushToken()
    }

    @Test
    fun `the push token comes from the push integration`() = runTest {
        val source = object : PushTokenSource {
            var deleted = 0
            override suspend fun token(): String = "dummy-push-token"
            override suspend fun delete() {
                deleted++
            }
        }
        val identity = InstallationDeviceIdentity(store, source)

        assertEquals("dummy-push-token", identity.pushToken())
        identity.deletePushToken()
        assertEquals(1, source.deleted)
    }
}
