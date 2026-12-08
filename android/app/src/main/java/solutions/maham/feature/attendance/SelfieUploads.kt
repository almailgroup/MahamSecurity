package solutions.maham.feature.attendance

import java.io.File
import solutions.maham.R
import solutions.maham.core.attendance.PunchRules
import solutions.maham.core.network.ApiException
import solutions.maham.core.repository.UploadRepository
import solutions.maham.designsystem.text.UiText
import solutions.maham.designsystem.text.toMessage
import solutions.maham.designsystem.text.uiText

/*
 * What every attendance selfie shares, whether it goes with a check-in or a check-out or a
 * notification asked for it during the shift: where it is stored and how a failure is told.
 */

private const val SELFIE_CONTENT_TYPE = "image/jpeg"

/** Stores [photo] in the folder of the attendance selfies and returns its storage key. */
internal suspend fun UploadRepository.uploadSelfie(photo: File): String =
    uploadImage(photo, SELFIE_CONTENT_TYPE, PunchRules.SELFIE_FOLDER)

/**
 * What a failed selfie upload tells the user: the lost connection as such, nothing once the
 * session has ended, and otherwise the Flutter app's "try again".
 */
internal fun selfieUploadFailure(failure: Throwable): UiText? = when (failure) {
    is ApiException.NoConnection, is ApiException.Timeout, is ApiException.SessionEnded -> failure.toMessage()
    else -> uiText(R.string.unable_to_submit_selfie_please_retry)
}

/** Said when the phone's position cannot be read, which a selfie cannot be sent without. */
internal val SELFIE_LOCATION_NEEDED: UiText = uiText(R.string.please_enable_location_services_or_grant_permission_in_app_settings)
