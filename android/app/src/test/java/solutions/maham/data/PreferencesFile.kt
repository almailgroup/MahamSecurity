package solutions.maham.data

import androidx.datastore.preferences.core.PreferenceDataStoreFactory
import java.io.File
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.Job
import kotlinx.coroutines.cancelAndJoin
import solutions.maham.core.storage.PreferenceStore

/**
 * A real preferences DataStore over a file of the test, which can be closed and opened again
 * the way a process restart does.
 */
internal class PreferencesFile(private val file: File) {
    private var job: Job? = null

    suspend fun open(): PreferenceStore {
        // DataStore allows one open instance per file, and lets go of the file only when its
        // scope has ended.
        job?.cancelAndJoin()
        val scopeJob = Job().also { job = it }
        return DataStorePreferenceStore(
            PreferenceDataStoreFactory.create(scope = CoroutineScope(Dispatchers.IO + scopeJob)) { file },
        )
    }

    suspend fun close() {
        job?.cancelAndJoin()
        job = null
    }
}
