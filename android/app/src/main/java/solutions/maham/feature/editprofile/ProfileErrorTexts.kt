package solutions.maham.feature.editprofile

import solutions.maham.R
import solutions.maham.core.profile.ProfileFieldError
import solutions.maham.designsystem.text.UiText
import solutions.maham.designsystem.text.uiText

/** The longest email address the form takes, as its message names it. */
private const val MAX_EMAIL_LENGTH = 100

/** The message of a refused field, as the Flutter form words it. */
internal fun ProfileFieldError.message(): UiText = when (this) {
    ProfileFieldError.NAME_TOO_SHORT -> uiText(R.string.name_min)
    ProfileFieldError.NAME_TOO_LONG -> uiText(R.string.name_max)
    ProfileFieldError.NAME_LETTERS_ONLY -> uiText(R.string.name_letters_only)
    ProfileFieldError.EMAIL_TOO_LONG -> uiText(R.string.maximum_maxlength_characters_only_allowed, MAX_EMAIL_LENGTH.toString())
    ProfileFieldError.EMAIL_INVALID -> uiText(R.string.email_invalid)
    ProfileFieldError.MOBILE_INVALID -> uiText(R.string.error_mobile_invalid_format)
    ProfileFieldError.DATE_OF_BIRTH_IN_FUTURE -> uiText(R.string.date_of_birth_past)
    ProfileFieldError.HEIGHT_FORMAT -> uiText(R.string.height_format)
    ProfileFieldError.WEIGHT_FORMAT -> uiText(R.string.weight_format)
    ProfileFieldError.QUALIFICATION_LENGTH -> uiText(R.string.qualification_length)
    ProfileFieldError.EXPERIENCE_RANGE -> uiText(R.string.experience_range)
    ProfileFieldError.CIVIL_ID_FORMAT -> uiText(R.string.civil_id_format)
    ProfileFieldError.CIVIL_ID_EXPIRY_REQUIRED -> uiText(R.string.civil_id_expiry_required)
    ProfileFieldError.PASSPORT_TOO_SHORT -> uiText(R.string.passport_number_min)
    ProfileFieldError.PASSPORT_TOO_LONG -> uiText(R.string.passport_number_max)
    ProfileFieldError.PASSPORT_FORMAT -> uiText(R.string.passport_number_format)
    ProfileFieldError.PASSPORT_EXPIRY_REQUIRED -> uiText(R.string.passport_expiry_required)
    ProfileFieldError.DRIVING_LICENCE_FORMAT -> uiText(R.string.driving_licence_format)
    ProfileFieldError.DRIVING_LICENCE_EXPIRY_REQUIRED -> uiText(R.string.driving_licence_expiry_required)
    ProfileFieldError.DATE_IN_PAST -> uiText(R.string.past_dates_not_allowed)
}
