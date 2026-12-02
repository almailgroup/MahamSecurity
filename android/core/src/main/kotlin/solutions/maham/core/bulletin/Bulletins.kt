package solutions.maham.core.bulletin

import solutions.maham.core.model.Permission
import solutions.maham.core.policy.PolicyFilter
import solutions.maham.core.policy.PolicyListType
import solutions.maham.core.session.Access

/*
 * News and announcements: two lists the company writes for its people, alike in every way but
 * their names, their paths and their permission keys. Who an item is for, the filter of the
 * company's list and the roles of a company item work as they do for policies, so those types
 * are shared with the policy screens.
 */

/**
 * Which of the two lists.
 *
 * @property idParameter the query member that names one item on the status and delete calls.
 * @property uploadFolder the folder the form's files are stored under, as the Flutter forms name it.
 */
enum class BulletinKind(
    val idParameter: String,
    val uploadFolder: String,
    internal val listPermission: Permission,
    internal val addPermission: Permission,
    internal val editPermission: Permission,
    internal val deletePermission: Permission,
    internal val statusPermission: Permission,
) {
    NEWS(
        idParameter = "newsId",
        uploadFolder = "news",
        listPermission = Permission.NEWS_CREATE_LIST,
        addPermission = Permission.ADD_NEWS,
        editPermission = Permission.EDIT_NEWS,
        deletePermission = Permission.DELETE_NEWS,
        statusPermission = Permission.NEWS_STATUS,
    ),
    ANNOUNCEMENT(
        idParameter = "announcementId",
        uploadFolder = "announcement",
        listPermission = Permission.ANNOUNCEMENT_CREATE_LIST,
        addPermission = Permission.ADD_ANNOUNCEMENT,
        editPermission = Permission.EDIT_ANNOUNCEMENT,
        deletePermission = Permission.DELETE_ANNOUNCEMENT,
        statusPermission = Permission.ANNOUNCEMENT_STATUS,
    ),
}

/**
 * What a list of news or announcements asks for.
 *
 * @property type the company's own items ([PolicyListType.CREATED]) or the active ones addressed
 *   to the caller ([PolicyListType.ASSIGNED]).
 * @property search matched by the server against the English title and description.
 */
data class BulletinListQuery(
    val type: PolicyListType,
    val search: String? = null,
    val filter: PolicyFilter = PolicyFilter(),
)

/**
 * What the signed-in user may do with the company's news or announcements. A company may do
 * everything; a company role needs the keys the Flutter screens check.
 *
 * @property canView `news_create_list` or `announcement_create_list`; without it the screen is
 *   refused, as the server refuses the list.
 */
data class BulletinRights(
    val canView: Boolean,
    val canAdd: Boolean,
    val canEdit: Boolean,
    val canDelete: Boolean,
    val canChangeStatus: Boolean,
) {
    val hasAnyAction: Boolean
        get() = canEdit || canDelete || canChangeStatus

    companion object {
        fun of(kind: BulletinKind, access: Access): BulletinRights {
            val canView = access.allows(kind.listPermission)
            return BulletinRights(
                canView = canView,
                canAdd = canView && access.allows(kind.addPermission),
                canEdit = access.allows(kind.editPermission),
                canDelete = access.allows(kind.deletePermission),
                canChangeStatus = canView && access.allows(kind.statusPermission),
            )
        }
    }
}
