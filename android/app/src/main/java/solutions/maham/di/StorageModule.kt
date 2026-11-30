package solutions.maham.di

import android.content.Context
import androidx.datastore.core.DataStore
import androidx.datastore.core.handlers.ReplaceFileCorruptionHandler
import androidx.datastore.preferences.core.PreferenceDataStoreFactory
import androidx.datastore.preferences.core.Preferences
import androidx.datastore.preferences.core.emptyPreferences
import dagger.Module
import dagger.Provides
import dagger.hilt.InstallIn
import dagger.hilt.android.qualifiers.ApplicationContext
import dagger.hilt.components.SingletonComponent
import java.io.File
import java.util.concurrent.Executors
import javax.inject.Singleton
import solutions.maham.core.session.TokenStore
import solutions.maham.core.storage.PreferenceStore
import solutions.maham.data.AesGcmTokenCipher
import solutions.maham.data.DataStorePreferenceStore
import solutions.maham.data.EncryptedTokenStore
import solutions.maham.data.KeystoreKeySource

@Module
@InstallIn(SingletonComponent::class)
object StorageModule {

    // DataStore insists on this extension.
    private const val PREFERENCES_FILE = "maham_preferences.preferences_pb"
    private const val SESSION_FILE = "session.bin"
    private const val SESSION_KEY_ALIAS = "maham.session"

    @Provides
    @Singleton
    fun preferencesDataStore(@ApplicationContext context: Context): DataStore<Preferences> =
        PreferenceDataStoreFactory.create(
            // A damaged file starts over empty: the app then behaves like a fresh install,
            // and the session is dropped at the next start for lack of a stored user.
            corruptionHandler = ReplaceFileCorruptionHandler { emptyPreferences() },
            // Kept out of backups and device-to-device transfer, which `allowBackup="false"`
            // alone no longer stops: the file holds the device id, which must not be the same
            // on two phones, and the stored user.
            produceFile = { File(context.noBackupFilesDir, PREFERENCES_FILE) },
        )

    @Provides
    @Singleton
    fun preferenceStore(dataStore: DataStore<Preferences>): PreferenceStore = DataStorePreferenceStore(dataStore)

    @Provides
    @Singleton
    fun tokenStore(@ApplicationContext context: Context): TokenStore = EncryptedTokenStore(
        // Not transferred either: the Keystore key does not travel, so a copied file could
        // never be opened.
        file = File(context.noBackupFilesDir, SESSION_FILE),
        cipher = AesGcmTokenCipher(KeystoreKeySource(SESSION_KEY_ALIAS)),
        writer = Executors.newSingleThreadExecutor { task -> Thread(task, "session-store").apply { isDaemon = true } },
    )
}
