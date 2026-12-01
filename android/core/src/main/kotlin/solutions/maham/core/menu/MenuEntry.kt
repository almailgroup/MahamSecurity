package solutions.maham.core.menu

/**
 * One line of a menu as it is drawn for the signed-in user.
 *
 * @property badge the number of waiting items; nothing is drawn at zero.
 * @property children not null for a group, which opens in place to show them instead of
 *   leading anywhere itself.
 */
data class MenuEntry<T>(
    val item: T,
    val badge: Int = 0,
    val children: List<MenuEntry<T>>? = null,
) {
    val isGroup: Boolean
        get() = children != null
}
