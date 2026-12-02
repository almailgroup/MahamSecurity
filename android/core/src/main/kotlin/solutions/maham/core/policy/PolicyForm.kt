package solutions.maham.core.policy

import solutions.maham.core.model.Policy
import solutions.maham.core.model.RoleTemplate
import solutions.maham.core.repository.PolicyRequest
import solutions.maham.core.richtext.RichText
import solutions.maham.core.richtext.RichTextHtml
import solutions.maham.core.settings.AppLanguage

/** Why a title or a description of the policy form is refused. */
enum class PolicyTextError { REQUIRED, TOO_SHORT, TOO_LONG, NO_LETTER }

/**
 * The limits of a text of the policy form (the Flutter `ExtraInput`). A value is checked
 * trimmed, except that an untrimmed empty value is "required".
 */
data class PolicyTextRule(val minLength: Int, val maxLength: Int, val needsLetter: Boolean) {

    fun check(value: String): PolicyTextError? {
        if (value.isEmpty()) return PolicyTextError.REQUIRED
        val trimmed = value.trim()
        return when {
            trimmed.length < minLength -> PolicyTextError.TOO_SHORT
            trimmed.length > maxLength -> PolicyTextError.TOO_LONG
            needsLetter && !value.codePoints().anyMatch(Character::isLetter) -> PolicyTextError.NO_LETTER
            else -> null
        }
    }

    companion object {
        /** A title the user has typed in. */
        val TITLE = PolicyTextRule(minLength = 5, maxLength = 150, needsLetter = true)

        /** A description the user has typed in, counted without its formats. */
        val DESCRIPTION = PolicyTextRule(minLength = 15, maxLength = 5000, needsLetter = true)

        /**
         * A value the user has not touched, such as the stored title of a policy being edited:
         * the Flutter form checks it with its default limits until it is changed.
         */
        val UNTOUCHED = PolicyTextRule(minLength = 2, maxLength = 10000, needsLetter = false)
    }
}

/**
 * One language of the form.
 *
 * @property titleTouched whether the title was changed, so that it is checked with
 *   [PolicyTextRule.TITLE] and its error shown; [descriptionTouched] likewise.
 */
data class PolicyContent(
    val title: String = "",
    val description: RichText = RichText.EMPTY,
    val titleTouched: Boolean = false,
    val descriptionTouched: Boolean = false,
) {
    /** The description as the Flutter form measures it: its text without formats, trimmed. */
    val descriptionText: String
        get() = description.text.trim()

    val titleError: PolicyTextError?
        get() = (if (titleTouched) PolicyTextRule.TITLE else PolicyTextRule.UNTOUCHED).check(title)

    val descriptionError: PolicyTextError?
        get() = (if (descriptionTouched) PolicyTextRule.DESCRIPTION else PolicyTextRule.UNTOUCHED).check(descriptionText)

    val isValid: Boolean
        get() = titleError == null && descriptionError == null
}

/**
 * Everything the add and edit form of a policy holds, and what saving sends.
 *
 * @property id empty for a new policy.
 * @property templateId the template the policy is based on; empty for none.
 * @property roleCodes the roles as the policy being edited stores them, until [roleIds] are known.
 * @property roleIds the chosen roles of [roles], or [PolicyRoles.ALL].
 */
data class PolicyDraft(
    val id: String = "",
    val contents: Map<AppLanguage, PolicyContent> = AppLanguage.entries.associateWith { PolicyContent() },
    val audience: PolicyAudience = PolicyAudience.COMPANY,
    val templateId: String = "",
    val roleCodes: List<String> = emptyList(),
    val roleIds: List<String> = emptyList(),
) {
    val isEditing: Boolean
        get() = id.isNotEmpty()

    fun content(language: AppLanguage): PolicyContent = contents[language] ?: PolicyContent()

    /** Roles are asked for only for a company policy. */
    val needsRoles: Boolean
        get() = audience == PolicyAudience.COMPANY

    val hasRoles: Boolean
        get() = !needsRoles || roleIds.isNotEmpty() || roleCodes.isNotEmpty()

    /** The first language, in tab order, whose title or description is refused. */
    val firstInvalidLanguage: AppLanguage?
        get() = AppLanguage.entries.firstOrNull { !content(it).isValid }

    val isValid: Boolean
        get() = firstInvalidLanguage == null && hasRoles

    fun withContent(language: AppLanguage, change: (PolicyContent) -> PolicyContent): PolicyDraft =
        copy(contents = contents + (language to change(content(language))))

    /** A new audience; roles are kept only for a company policy. */
    fun withAudience(audience: PolicyAudience): PolicyDraft =
        if (audience == PolicyAudience.COMPANY) copy(audience = audience) else copy(audience = audience, roleCodes = emptyList(), roleIds = emptyList())

    /** The body of the save request, with the role codes looked up in [roles]. */
    fun request(roles: List<RoleTemplate>): PolicyRequest = PolicyRequest(
        id = id,
        title = AppLanguage.entries.associate { it.code to content(it).title.trim() },
        description = AppLanguage.entries.associate { it.code to RichTextHtml.write(content(it).description) },
        targetType = audience.targetType,
        roleCodes = when {
            !needsRoles -> emptyList()
            roleIds.isEmpty() -> roleCodes
            else -> PolicyRoles.codesFor(roleIds, roles)
        },
        policyTemplate = templateId,
    )

    companion object {
        /** The form filled in with [policy], for editing it. */
        fun of(policy: Policy): PolicyDraft {
            val codes = policy.roleCodes
            return PolicyDraft(
                id = policy.id.orEmpty(),
                contents = AppLanguage.entries.associateWith { language ->
                    PolicyContent(
                        title = policy.title.exact(language.code),
                        description = RichTextHtml.parse(policy.description.exact(language.code)),
                    )
                },
                audience = PolicyAudience.of(policy.targetType) ?: PolicyAudience.COMPANY,
                templateId = policy.policyTemplate?.id.orEmpty(),
                roleCodes = codes,
                roleIds = if (codes.any { it.equals(PolicyRoles.ALL, ignoreCase = true) }) listOf(PolicyRoles.ALL) else emptyList(),
            )
        }
    }
}
