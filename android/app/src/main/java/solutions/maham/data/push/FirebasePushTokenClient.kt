package solutions.maham.data.push

import com.google.firebase.messaging.FirebaseMessaging
import dagger.Module
import dagger.Provides
import dagger.hilt.InstallIn
import dagger.hilt.components.SingletonComponent
import javax.inject.Inject
import javax.inject.Singleton
import kotlinx.coroutines.tasks.await
import solutions.maham.core.session.PushTokenClient
import solutions.maham.core.session.PushTokenSource
import solutions.maham.core.session.RetryingPushTokenSource

/**
 * The Firebase Cloud Messaging token of this installation. It is sent with the sign-in
 * request, which is how the server learns where to deliver this user's notifications.
 *
 * Firebase is looked up on each call, not at construction, so that nothing touches it before
 * a sign-in or sign-out needs the token.
 *
 * The SDK marks the token calls as deprecated in favour of `register()`, which identifies the
 * device by its Firebase installation id instead. The server sends to registration tokens, as
 * it does for the iOS and Flutter apps, so the token calls stay until the server changes.
 */
@Suppress("DEPRECATION")
class FirebasePushTokenClient @Inject constructor() : PushTokenClient {

    override suspend fun fetchToken(): String = FirebaseMessaging.getInstance().token.await()

    override suspend fun deleteToken() {
        FirebaseMessaging.getInstance().deleteToken().await()
    }
}

@Module
@InstallIn(SingletonComponent::class)
object PushTokenModule {

    @Provides
    @Singleton
    fun pushTokenSource(client: FirebasePushTokenClient): PushTokenSource = RetryingPushTokenSource(client)
}
