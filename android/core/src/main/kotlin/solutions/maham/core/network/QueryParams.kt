package solutions.maham.core.network

/**
 * Builds the map for a Retrofit `@QueryMap`. Query values are never encrypted. Null values are
 * left out, numbers are written as plain digits, booleans as `true` or `false`, and a list of
 * ids as one comma-joined value.
 */
class QueryParams @PublishedApi internal constructor() {
    private val values = LinkedHashMap<String, String>()

    fun put(name: String, value: String?) {
        if (value != null) values[name] = value
    }

    fun put(name: String, value: Number?) {
        if (value != null) values[name] = value.toString()
    }

    fun put(name: String, value: Boolean?) {
        if (value != null) values[name] = value.toString()
    }

    fun putIds(name: String, ids: Collection<String>?) {
        if (ids != null) values[name] = ids.joinToString(",")
    }

    /**
     * Pages are counted from 1. The server paginates only when both parameters are present, so
     * a zero in either one asks for the whole list and sends neither.
     */
    fun page(page: Int, limit: Int) {
        if (page <= 0 || limit <= 0) return
        values["page"] = page.toString()
        values["limit"] = limit.toString()
    }

    @PublishedApi
    internal fun build(): Map<String, String> = values.toMap()
}

inline fun queryParams(block: QueryParams.() -> Unit): Map<String, String> =
    QueryParams().apply(block).build()
