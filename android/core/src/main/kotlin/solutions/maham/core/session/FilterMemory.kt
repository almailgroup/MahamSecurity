package solutions.maham.core.session

import java.util.concurrent.ConcurrentHashMap
import kotlin.reflect.KClass

/**
 * The filters a person last applied to each list, kept in memory until the session ends, so a
 * list opened again starts on the filter used last instead of asking again. [SessionManager]
 * owns it and forgets everything at every sign-in and sign-out.
 *
 * A list opened for one site, person or status (from a details screen or a count) starts on
 * what it was opened for; it neither reads nor changes what is kept here.
 *
 * ```
 * private val remembered = sessionManager.filterMemory.forList(LeaveListViewModel::class, LeaveListFilter(), isUsed = siteId == null)
 * private val local = MutableStateFlow(Local(filter = remembered.initial))
 * fun applyFilter() { ...; remembered.keep(draft) }
 * ```
 *
 * Values must compare by content (data classes, enums, strings), because a value equal to the
 * list's unfiltered value is forgotten rather than kept.
 */
class FilterMemory {
    // Written from the session's transitions as well as from screens.
    private val values = ConcurrentHashMap<String, Any>()

    /**
     * The filter last applied to [list], or null when it has none.
     *
     * @param context tells apart lists one screen draws, such as news and announcements.
     */
    fun <T : Any> recall(list: KClass<*>, type: KClass<T>, context: String = ""): T? {
        val value = values[key(list, type, context)] ?: return null
        val javaType = type.javaObjectType
        return if (javaType.isInstance(value)) javaType.cast(value) else null
    }

    /** Keeps [value] for [list]. A value that hides nothing is forgotten, so the list opens unfiltered next time. */
    fun <T : Any> remember(list: KClass<*>, type: KClass<T>, value: T?, unfiltered: T?, context: String = "") {
        val key = key(list, type, context)
        if (value == null || value == unfiltered) values.remove(key) else values[key] = value
    }

    /** Forgets every list's filters: at sign-in and sign-out. */
    fun clear() = values.clear()

    /**
     * One list's place in the memory.
     *
     * @param unfiltered the filter that hides nothing; the list starts on it when nothing is kept.
     * @param isUsed false for a list opened for a fixed site, person or status, which neither
     *   reads nor changes the memory.
     */
    inline fun <reified T : Any> forList(
        list: KClass<*>,
        unfiltered: T,
        context: String = "",
        isUsed: Boolean = true,
    ): ListFilterMemory<T> = ListFilterMemory(this.takeIf { isUsed }, list, T::class, unfiltered, context)

    private fun key(list: KClass<*>, type: KClass<*>, context: String) = "${list.java.name}|${type.java.name}|$context"
}

/** What [FilterMemory.forList] gives one list: the filter it starts on, and where it keeps a new one. */
class ListFilterMemory<T : Any>(
    private val memory: FilterMemory?,
    private val list: KClass<*>,
    private val type: KClass<T>,
    private val unfiltered: T,
    private val context: String,
) {
    /** True when the list reads and keeps its filters here. */
    val isUsed: Boolean
        get() = memory != null

    /** The filter used last in this session, or the unfiltered value. */
    val initial: T
        get() = memory?.recall(list, type, context) ?: unfiltered

    /** Keeps the filter just applied (or cleared) for the next time the list opens. */
    fun keep(value: T) {
        memory?.remember(list, type, value, unfiltered, context)
    }
}
