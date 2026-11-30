package solutions.maham.data

import androidx.datastore.core.DataStore
import androidx.datastore.preferences.core.MutablePreferences
import androidx.datastore.preferences.core.Preferences
import androidx.datastore.preferences.core.booleanPreferencesKey
import androidx.datastore.preferences.core.edit
import androidx.datastore.preferences.core.emptyPreferences
import androidx.datastore.preferences.core.stringPreferencesKey
import java.io.IOException
import kotlinx.coroutines.flow.first
import solutions.maham.core.storage.PreferenceStore

/**
 * The app's preferences in a Preferences DataStore. The first read loads the file; later
 * reads answer from DataStore's memory copy.
 *
 * A file that cannot be read counts as empty and a write that fails is dropped, as the
 * [PreferenceStore] contract asks: the session logic repairs itself on the next start, and a
 * full disk must not crash a sign-in or a sign-out.
 */
class DataStorePreferenceStore(private val dataStore: DataStore<Preferences>) : PreferenceStore {

    // Values are looked up through the untyped map so that an entry of another type reads as
    // missing instead of failing the cast.
    override suspend fun string(key: String): String? =
        snapshot().asMap()[stringPreferencesKey(key)] as? String

    override suspend fun boolean(key: String): Boolean? =
        snapshot().asMap()[booleanPreferencesKey(key)] as? Boolean

    override suspend fun putString(key: String, value: String?) = edit { preferences ->
        val entry = stringPreferencesKey(key)
        if (value == null) preferences.remove(entry) else preferences[entry] = value
    }

    override suspend fun putBoolean(key: String, value: Boolean?) = edit { preferences ->
        val entry = booleanPreferencesKey(key)
        if (value == null) preferences.remove(entry) else preferences[entry] = value
    }

    override suspend fun removeAllExcept(keys: Set<String>) = edit { preferences ->
        preferences.asMap().keys
            .filter { it.name !in keys }
            .forEach { preferences.remove(it) }
    }

    private suspend fun snapshot(): Preferences = try {
        dataStore.data.first()
    } catch (_: IOException) {
        emptyPreferences()
    }

    private suspend fun edit(change: (MutablePreferences) -> Unit) {
        try {
            dataStore.edit { change(it) }
        } catch (_: IOException) {
            // Best effort by contract.
        }
    }
}
