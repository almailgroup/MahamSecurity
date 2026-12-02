package solutions.maham.core.model

import kotlin.time.Instant
import kotlinx.serialization.KSerializer
import kotlinx.serialization.SerialName
import kotlinx.serialization.Serializable
import kotlinx.serialization.SerializationException
import kotlinx.serialization.descriptors.SerialDescriptor
import kotlinx.serialization.descriptors.nullable
import kotlinx.serialization.encoding.Decoder
import kotlinx.serialization.encoding.Encoder
import kotlinx.serialization.json.JsonDecoder
import kotlinx.serialization.json.JsonElement
import kotlinx.serialization.json.JsonEncoder
import kotlinx.serialization.json.JsonNull
import kotlinx.serialization.json.JsonObject
import kotlinx.serialization.json.JsonPrimitive

/*
 * The task records of `task/…`. A task is what a company user or a site supervisor creates for
 * one employee or one site supervisor; the server turns it into one task day per working day
 * ([TaskDay], a "scheduled task"). Enumerations are kept as the numbers the server sends and
 * read through the enums of `solutions.maham.core.task`, so that a value this version does not
 * know never loses the record.
 */

/** A file attached to a task or to a task day: `{_id, name, fileUrl, fileType, fileSize, thumbnail}`. */
@Serializable
data class TaskDocument(
    @SerialName("_id")
    @Serializable(with = LenientStringSerializer::class)
    val id: String? = null,
    @Serializable(with = LenientStringSerializer::class)
    val name: String? = null,
    @Serializable(with = LenientStringSerializer::class)
    val fileUrl: String? = null,
    @Serializable(with = LenientStringSerializer::class)
    val fileType: String? = null,
    @Serializable(with = LenientIntSerializer::class)
    val fileSize: Int? = null,
    @Serializable(with = LenientInstantSerializer::class)
    val createdAt: Instant? = null,
)

/**
 * The employee or site supervisor a task is for, as the task lists populate it.
 *
 * @property isActive 1 active, 2 inactive; only the list of tasks sends it.
 */
@Serializable
data class TaskPerson(
    @SerialName("_id")
    @Serializable(with = LenientStringSerializer::class)
    val id: String? = null,
    @Serializable(with = LenientStringSerializer::class)
    val name: String? = null,
    @Serializable(with = LenientStringSerializer::class)
    val email: String? = null,
    @Serializable(with = LenientStringSerializer::class)
    val mobile: String? = null,
    @Serializable(with = LenientIntSerializer::class)
    val isActive: Int? = null,
)

/** Who created a task. The server sends the populated user or, on older records, the bare id. */
@Serializable
data class TaskCreator(
    @SerialName("_id")
    @Serializable(with = LenientStringSerializer::class)
    val id: String? = null,
    @Serializable(with = LenientStringSerializer::class)
    val name: String? = null,
)

/** The name of the site a schedule belongs to (`scheduleObj.siteInfo`). */
@Serializable
data class TaskSiteInfo(
    @Serializable(with = LenientStringSerializer::class)
    val name: String? = null,
)

/**
 * The schedule a task is tied to, as the list of tasks populates it.
 *
 * @property isDeleted 1 when the schedule has been deleted since.
 */
@Serializable
data class TaskScheduleRef(
    @SerialName("_id")
    @Serializable(with = LenientStringSerializer::class)
    val id: String? = null,
    @Serializable(with = LenientIntSerializer::class)
    val isDeleted: Int? = null,
    @Serializable(with = LenientIntSerializer::class)
    val isCancel: Int? = null,
    @Serializable(with = LenientInstantSerializer::class)
    val fromDate: Instant? = null,
    @Serializable(with = LenientInstantSerializer::class)
    val toDate: Instant? = null,
    @Serializable(with = TaskSiteInfoSerializer::class)
    val siteInfo: TaskSiteInfo? = null,
)

/**
 * A task (`GET task/get-task`), and the task a task day belongs to.
 *
 * @property type 1 daily, 2 weekly, 3 one time; see `solutions.maham.core.task.TaskType`.
 * @property status 1 active, 2 inactive: whether the task is switched on.
 * @property userType who the task is for: 5 an employee, 8 a site supervisor.
 * @property guard the employee; for a site supervisor's task the list sends [siteSupervisor] instead.
 * @property siteSupervisorId the site supervisor of a site supervisor's task. Older records keep
 *   it as [siteManagementId] or [siteId].
 * @property daysOfWeek the weekdays of a weekly task, 0 (Sunday) to 6 (Saturday).
 * @property scheduleLabel "Site | dd-MM-yyyy to dd-MM-yyyy" as the server writes it.
 * @property hasStartedScheduledTasks true once a day of the task is in progress, completed or rescheduled.
 * @property pendingApprovalCount the completed days that wait for the creator's approval.
 */
@Serializable
data class Task(
    @SerialName("_id")
    @Serializable(with = LenientStringSerializer::class)
    val id: String? = null,
    @Serializable(with = LenientStringSerializer::class)
    val title: String? = null,
    @Serializable(with = LenientStringSerializer::class)
    val description: String? = null,
    @Serializable(with = LenientInstantSerializer::class)
    val startDate: Instant? = null,
    @Serializable(with = LenientInstantSerializer::class)
    val endDate: Instant? = null,
    @Serializable(with = LenientIntSerializer::class)
    val type: Int? = null,
    @Serializable(with = LenientIntSerializer::class)
    val status: Int? = null,
    @Serializable(with = LenientIntSerializer::class)
    val priority: Int? = null,
    @Serializable(with = LenientIntSerializer::class)
    val userType: Int? = null,
    @Serializable(with = LenientStringSerializer::class)
    val guardId: String? = null,
    @Serializable(with = LenientStringSerializer::class)
    val siteSupervisorId: String? = null,
    @Serializable(with = LenientStringSerializer::class)
    val siteManagementId: String? = null,
    @Serializable(with = LenientStringSerializer::class)
    val siteId: String? = null,
    @Serializable(with = LenientStringSerializer::class)
    val scheduleId: String? = null,
    @Serializable(with = LenientStringSerializer::class)
    val scheduleLabel: String? = null,
    @Serializable(with = TaskScheduleRefSerializer::class)
    val scheduleObj: TaskScheduleRef? = null,
    @Serializable(with = TaskCreatorSerializer::class)
    val createdBy: TaskCreator? = null,
    @Serializable(with = TaskPersonSerializer::class)
    val guard: TaskPerson? = null,
    @Serializable(with = TaskPersonSerializer::class)
    val siteSupervisor: TaskPerson? = null,
    @SerialName("taskDocument")
    val documents: List<TaskDocument> = emptyList(),
    @Serializable(with = LenientIntListSerializer::class)
    val daysOfWeek: List<Int> = emptyList(),
    @Serializable(with = LenientBooleanSerializer::class)
    val hasStartedScheduledTasks: Boolean? = null,
    @Serializable(with = LenientIntSerializer::class)
    val scheduledTaskCount: Int? = null,
    @Serializable(with = LenientIntSerializer::class)
    val pendingApprovalCount: Int? = null,
) {
    /** The person the task is for, whichever member the server used. */
    val assignee: TaskPerson?
        get() = guard ?: siteSupervisor

    /** The site supervisor's id under whichever name the record keeps it. */
    val supervisorId: String?
        get() = siteSupervisorId?.takeIf { it.isNotEmpty() }
            ?: siteManagementId?.takeIf { it.isNotEmpty() }
            ?: siteId?.takeIf { it.isNotEmpty() }
}

/** The schedule of a task day: only its dates. */
@Serializable
data class TaskDaySchedule(
    @SerialName("_id")
    @Serializable(with = LenientStringSerializer::class)
    val id: String? = null,
    @Serializable(with = LenientInstantSerializer::class)
    val fromDate: Instant? = null,
    @Serializable(with = LenientInstantSerializer::class)
    val toDate: Instant? = null,
)

/**
 * One step of an attempt: the status the day moved to, with what the assignee attached.
 *
 * @property documents the stored paths of the photos and files of the step.
 */
@Serializable
data class TaskStatusChange(
    @Serializable(with = LenientIntSerializer::class)
    val status: Int? = null,
    @Serializable(with = LenientStringSerializer::class)
    val note: String? = null,
    @Serializable(with = LenientStringListSerializer::class)
    val documents: List<String> = emptyList(),
    @Serializable(with = LenientInstantSerializer::class)
    val changedAt: Instant? = null,
)

/**
 * One try at a task day. Rescheduling a day ends its attempt and starts a new one.
 *
 * @property rescheduleReason why this attempt was moved to another day.
 */
@Serializable
data class TaskAttempt(
    @Serializable(with = LenientIntSerializer::class)
    val attemptNumber: Int? = null,
    @Serializable(with = LenientIntSerializer::class)
    val status: Int? = null,
    val statusHistory: List<TaskStatusChange> = emptyList(),
    @Serializable(with = LenientInstantSerializer::class)
    val startedAt: Instant? = null,
    @Serializable(with = LenientInstantSerializer::class)
    val completedAt: Instant? = null,
    @Serializable(with = LenientStringSerializer::class)
    val rescheduleReason: String? = null,
    @Serializable(with = LenientInstantSerializer::class)
    val rescheduledAt: Instant? = null,
)

/** A note of the older record shape, before attempts existed. [type] is the status it was written in. */
@Serializable
data class TaskNote(
    @SerialName("_id")
    @Serializable(with = LenientStringSerializer::class)
    val id: String? = null,
    @Serializable(with = LenientStringSerializer::class)
    val text: String? = null,
    @Serializable(with = LenientInstantSerializer::class)
    val addedAt: Instant? = null,
    @Serializable(with = LenientIntSerializer::class)
    val type: Int? = null,
)

/**
 * A task day ("scheduled task"): one day of a task, which the assignee works on and the creator
 * approves. `GET task/get-task-details`, `task/get-scheduled-task` and `task/schedule-task-details`.
 *
 * @property status 1 pending, 2 in progress, 3 completed, 4 canceled, 5 rescheduled.
 * @property isApproved 0 pending, 1 approved.
 * @property guard the assignee, employee or site supervisor.
 * @property taskDocuments the files attached to the task when it was created.
 * @property scheduledTaskDocuments the files the assignee attached to the day.
 * @property incompletePenaltyDecision 1 a penalty was applied, 2 it was waived, 3 it was revoked.
 * @property deadlineAt after it the day can no longer be completed: the end of the assignee's shift
 *   plus the auto-checkout grace for an employee, the end of the company's day for a site
 *   supervisor. Only the lists send it.
 * @property skipReason 1 leave, 2 holiday, 3 week off: the day was stored without expecting work.
 * @property visibleToAssignee false until the assignee has checked in on the day.
 */
@Serializable
data class TaskDay(
    @SerialName("_id")
    @Serializable(with = LenientStringSerializer::class)
    val id: String? = null,
    @Serializable(with = LenientStringSerializer::class)
    val note: String? = null,
    val notes: List<TaskNote> = emptyList(),
    val attempts: List<TaskAttempt> = emptyList(),
    @Serializable(with = LenientInstantSerializer::class)
    val startDate: Instant? = null,
    @Serializable(with = LenientInstantSerializer::class)
    val endDate: Instant? = null,
    @Serializable(with = LenientInstantSerializer::class)
    val createdAt: Instant? = null,
    @Serializable(with = LenientStringSerializer::class)
    val rescheduledReason: String? = null,
    @Serializable(with = LenientInstantSerializer::class)
    val rescheduledAt: Instant? = null,
    @Serializable(with = LenientIntSerializer::class)
    val type: Int? = null,
    @Serializable(with = LenientIntSerializer::class)
    val status: Int? = null,
    @Serializable(with = LenientIntSerializer::class)
    val userType: Int? = null,
    @Serializable(with = TaskDayScheduleSerializer::class)
    val schedule: TaskDaySchedule? = null,
    @Serializable(with = TaskSerializer::class)
    val task: Task? = null,
    @Serializable(with = TaskPersonSerializer::class)
    val guard: TaskPerson? = null,
    val scheduledTaskDocuments: List<TaskDocument> = emptyList(),
    val taskDocuments: List<TaskDocument> = emptyList(),
    @Serializable(with = LenientIntSerializer::class)
    val isApproved: Int? = null,
    @Serializable(with = LenientInstantSerializer::class)
    val approvedAt: Instant? = null,
    @Serializable(with = LenientIntSerializer::class)
    val incompletePenaltyDecision: Int? = null,
    @Serializable(with = LenientDoubleSerializer::class)
    val incompletePenaltyAmount: Double? = null,
    @Serializable(with = LenientStringSerializer::class)
    val incompletePenaltyComments: String? = null,
    @Serializable(with = LenientInstantSerializer::class)
    val incompletePenaltyDecidedAt: Instant? = null,
    @Serializable(with = LenientBooleanSerializer::class)
    val isIncompletePenaltyLocked: Boolean? = null,
    @Serializable(with = LenientBooleanSerializer::class)
    val isSalaryReleasedForTaskMonth: Boolean? = null,
    @Serializable(with = LenientBooleanSerializer::class)
    val hasTaskLinkedPenalty: Boolean? = null,
    @Serializable(with = LenientInstantSerializer::class)
    val deadlineAt: Instant? = null,
    @Serializable(with = LenientIntSerializer::class)
    val skipReason: Int? = null,
    @Serializable(with = LenientBooleanSerializer::class)
    val halfDayLeave: Boolean? = null,
    @Serializable(with = LenientInstantSerializer::class)
    val rescheduledFromDate: Instant? = null,
    @Serializable(with = LenientIntSerializer::class)
    val rescheduledFromSkipReason: Int? = null,
    @Serializable(with = LenientBooleanSerializer::class)
    val visibleToAssignee: Boolean? = null,
)

/**
 * A schedule a task can be tied to (`GET task/active-schedules`): one of the assignee's schedules
 * that has not ended.
 *
 * @property label "Site | dd-MMM-yyyy → dd-MMM-yyyy", already in the caller's language.
 */
@Serializable
data class ActiveSchedule(
    @Serializable(with = LenientStringSerializer::class)
    val scheduleId: String? = null,
    @Serializable(with = LenientStringSerializer::class)
    val label: String? = null,
    @Serializable(with = LenientInstantSerializer::class)
    val fromDate: Instant? = null,
    @Serializable(with = LenientInstantSerializer::class)
    val toDate: Instant? = null,
)

/** A site supervisor as a picker offers it (`GET site-supervisor/list`). */
@Serializable
data class SiteSupervisorOption(
    @SerialName("_id")
    @Serializable(with = LenientStringSerializer::class)
    val id: String? = null,
    @Serializable(with = LenientStringSerializer::class)
    val name: String? = null,
    @Serializable(with = LenientStringSerializer::class)
    val email: String? = null,
    @Serializable(with = LenientIntSerializer::class)
    val isActive: Int? = null,
)

/** A reference to a user or a task in the list of task penalties: only its id and its name or title. */
@Serializable
data class TaskPenaltyRef(
    @SerialName("_id")
    @Serializable(with = LenientStringSerializer::class)
    val id: String? = null,
    @Serializable(with = LenientStringSerializer::class)
    val name: String? = null,
    @Serializable(with = LenientStringSerializer::class)
    val title: String? = null,
)

/**
 * A decision on an incomplete task day (`GET task/incomplete-task-penalties`). The penalty is
 * kept on the task day, not in the list of penalties; [id] is the task day's id.
 *
 * @property incompletePenaltyDecision 1 applied, 2 waived ("skipped"), 3 revoked; none is pending.
 * @property startDate the day of the task.
 */
@Serializable
data class TaskPenaltyRecord(
    @SerialName("_id")
    @Serializable(with = LenientStringSerializer::class)
    val id: String? = null,
    @Serializable(with = LenientInstantSerializer::class)
    val startDate: Instant? = null,
    @Serializable(with = LenientInstantSerializer::class)
    val endDate: Instant? = null,
    @Serializable(with = LenientIntSerializer::class)
    val status: Int? = null,
    @Serializable(with = LenientInstantSerializer::class)
    val createdAt: Instant? = null,
    @Serializable(with = LenientDoubleSerializer::class)
    val incompletePenaltyAmount: Double? = null,
    @Serializable(with = LenientStringSerializer::class)
    val incompletePenaltyComments: String? = null,
    @Serializable(with = LenientInstantSerializer::class)
    val incompletePenaltyDecidedAt: Instant? = null,
    @Serializable(with = LenientIntSerializer::class)
    val incompletePenaltyDecision: Int? = null,
    @Serializable(with = TaskPenaltyRefSerializer::class)
    val guard: TaskPenaltyRef? = null,
    @Serializable(with = TaskPenaltyRefSerializer::class)
    val task: TaskPenaltyRef? = null,
    @Serializable(with = TaskPenaltyRefSerializer::class)
    val decidedBy: TaskPenaltyRef? = null,
)

/**
 * A reason a penalty can be given for (`GET penalty-options/active`), with its title in the four
 * languages and an optional preset amount.
 */
@Serializable
data class PenaltyOption(
    @SerialName("_id")
    @Serializable(with = LenientStringSerializer::class)
    val id: String? = null,
    val title: LocalizedText = LocalizedText(),
    @Serializable(with = LenientStringSerializer::class)
    val name: String? = null,
    @Serializable(with = LenientDoubleSerializer::class)
    val amount: Double? = null,
    @Serializable(with = LenientIntSerializer::class)
    val isActive: Int? = null,
    @Serializable(with = LenientBooleanSerializer::class)
    val isDefault: Boolean? = null,
) {
    /** The title in [language], else English, else any; the older [name] when there is no title. */
    fun displayName(language: String): String =
        title.resolve(language).ifEmpty { name?.trim().orEmpty() }
}

internal object TaskPersonSerializer : LenientObjectSerializer<TaskPerson>({ TaskPerson.serializer() })

internal object TaskSiteInfoSerializer : LenientObjectSerializer<TaskSiteInfo>({ TaskSiteInfo.serializer() })

internal object TaskScheduleRefSerializer : LenientObjectSerializer<TaskScheduleRef>({ TaskScheduleRef.serializer() })

internal object TaskDayScheduleSerializer : LenientObjectSerializer<TaskDaySchedule>({ TaskDaySchedule.serializer() })

internal object TaskSerializer : LenientObjectSerializer<Task>({ Task.serializer() })

internal object TaskPenaltyRefSerializer : LenientObjectSerializer<TaskPenaltyRef>({ TaskPenaltyRef.serializer() })

/** The populated creator, or a bare id; anything else reads as no creator. */
internal object TaskCreatorSerializer : KSerializer<TaskCreator?> {
    private val inner = TaskCreator.serializer()

    override val descriptor: SerialDescriptor = JsonElement.serializer().descriptor.nullable

    override fun deserialize(decoder: Decoder): TaskCreator? {
        val json = decoder as? JsonDecoder ?: throw SerializationException("This serializer reads JSON only")
        return when (val element = json.decodeJsonElement()) {
            is JsonObject -> try {
                json.json.decodeFromJsonElement(inner, element)
            } catch (_: SerializationException) {
                null
            }
            is JsonPrimitive -> element.takeIf { it.isString }?.content?.takeIf { it.isNotEmpty() }?.let { TaskCreator(id = it) }
            else -> null
        }
    }

    override fun serialize(encoder: Encoder, value: TaskCreator?) {
        val json = encoder as? JsonEncoder ?: throw SerializationException("This serializer writes JSON only")
        json.encodeJsonElement(if (value == null) JsonNull else json.json.encodeToJsonElement(inner, value))
    }
}
