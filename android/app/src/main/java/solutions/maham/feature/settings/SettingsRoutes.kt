package solutions.maham.feature.settings

import kotlinx.serialization.Serializable

/** "Change Language" (`/home/language`). */
@Serializable
data object LanguageRoute

/** "Change Password" (`/home/change-password`). */
@Serializable
data object ChangePasswordRoute

/** The four steps that turn two-factor authentication on (`/home/2fa-status`). */
@Serializable
data object TwoFactorSetupRoute

/** The list of the legal pages (`/home/legal`). */
@Serializable
data object LegalRoute

/**
 * One legal page, to read (`/home/legal/legal-data-details`).
 *
 * @property type the value of `LegalDocumentType`.
 */
@Serializable
data class LegalDocumentRoute(val type: Int)
