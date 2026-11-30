package solutions.maham.core

import kotlinx.serialization.Serializable
import kotlinx.serialization.json.Json

@Serializable
data class Probe(val name: String)

fun probeJson(): String = Json.encodeToString(Probe.serializer(), Probe("maham"))
