package solutions.maham.core.realtime

import kotlinx.coroutines.flow.SharedFlow
import kotlinx.serialization.json.JsonElement
import kotlinx.serialization.json.JsonObject

/** @property payload the first argument of the event, or null when it came without one. */
data class SocketMessage(val event: String, val payload: JsonElement?)

/** The names of the socket events the app uses, as the server spells them. */
object SocketEvents {
    /** Server to app: the account was switched off or deleted; the payload carries the reason. */
    const val FORCE_LOGOUT = "forceLogout"

    /** Server to app: `{ "count": n }`, the unread notifications. Sent on connecting and on every change. */
    const val NOTIFICATION_COUNT = "notificationCount"

    /** Server to app: `{ "type": "new" | "read" | ..., "data": ... }`. */
    const val NOTIFICATION = "notification"

    /** Server to app: the permissions of the user's role have changed. */
    const val ROLE_UPDATED = "roleUpdated"

    /** App to server: send the alerts of the last ten minutes again, each as a [SOS_ALERT]. */
    const val GET_ACTIVE_SOS_ALERTS = "getActiveSosAlerts"

    /** Server to app: an SOS alert was raised, or removed. */
    const val SOS_ALERT = "sosAlert"

    /** Everything the app listens for. */
    val INCOMING: List<String> = listOf(FORCE_LOGOUT, NOTIFICATION_COUNT, NOTIFICATION, ROLE_UPDATED, GET_ACTIVE_SOS_ALERTS, SOS_ALERT) +
        ChatEvents.INCOMING + SupportChatEvents.INCOMING

    /**
     * NOT HANDLED YET: what the server sends to a signed-in app for screens that are not built.
     * The app does not subscribe to these, so they are dropped on arrival. A feature that needs
     * one moves it to [INCOMING] and adds a branch to `RealtimeSession.handle`, or listens on
     * [SocketClient.messages] itself.
     *
     * - News and announcements: refresh signals for their lists, which the Flutter app ignores too.
     *
     * The Flutter app listens for no attendance event; the server sends none.
     */
    val NOT_HANDLED_YET = listOf("newsUpdate", "announcementUpdate")
}

/** The chat events, as the server's `chatHandler` names them. */
object ChatEvents {
    // App to server.
    const val GET_INBOX = "chatGetInbox"
    const val GET_CONTACTS = "chatGetContacts"
    const val JOIN = "joinChat"
    const val LEAVE = "leaveChat"
    const val GET_MESSAGES = "chatGetMessages"
    const val READ = "chatRead"
    const val SEND = "chatSend"
    const val REPLY = "chatReply"
    const val EDIT = "chatEdit"
    const val DELETE_MESSAGE = "chatDeleteMessage"
    const val CLEAR = "chatClear"
    const val DELETE_CONVERSATION = "chatDeleteConversation"
    const val GET_GROUP_ELIGIBLE_CONTACTS = "chatGroupEligibleContacts"
    const val CREATE_GROUP = "chatCreateGroup"
    const val GET_GROUP_MEMBERS = "chatGetGroupMembers"
    const val UPDATE_GROUP = "chatUpdateGroup"
    const val ADD_GROUP_MEMBERS = "chatAddGroupMembers"
    const val REMOVE_GROUP_MEMBER = "chatRemoveGroupMember"
    const val LEAVE_GROUP = "chatLeaveGroup"
    const val DELETE_GROUP = "chatDeleteGroup"

    // Server to app.
    const val INBOX = "chatInbox"
    const val CONTACTS = "chatContacts"
    const val MESSAGES = "chatMessages"
    const val MESSAGE = "chatMessage"
    const val MESSAGE_EDITED = "chatMessageEdited"
    const val MESSAGE_DELETED = "chatMessageDeleted"
    const val INBOX_UPDATED = "chatInboxUpdated"
    const val CONVERSATION_STOPPED = "chatConversationStopped"
    const val CONVERSATION_RESUMED = "chatConversationResumed"
    const val READ_DONE = "chatReadDone"
    const val ERROR = "chatError"
    const val CLEARED = "chatCleared"
    const val CONVERSATION_DELETED = "chatConversationDeleted"

    /** The answer to [GET_GROUP_ELIGIBLE_CONTACTS], which the server sends under the same name. */
    const val GROUP_ELIGIBLE_CONTACTS = GET_GROUP_ELIGIBLE_CONTACTS
    const val GROUP_MEMBERS = "chatGroupMembers"
    const val GROUP_CREATED = "chatGroupCreated"
    const val GROUP_UPDATED = "chatGroupUpdated"
    const val GROUP_DELETED = "chatGroupDeleted"
    const val GROUP_REMOVED = "chatGroupRemoved"
    const val GROUP_MEMBERS_UPDATED = "chatGroupMembersUpdated"

    /**
     * Everything the chat listens for. The Flutter app also listens for `chatConversationOpened`,
     * which the server never sends, so it is left out.
     */
    val INCOMING = listOf(
        INBOX, CONTACTS, MESSAGES, MESSAGE, MESSAGE_EDITED, MESSAGE_DELETED, INBOX_UPDATED,
        CONVERSATION_STOPPED, CONVERSATION_RESUMED, READ_DONE, ERROR, CLEARED, CONVERSATION_DELETED,
        GROUP_ELIGIBLE_CONTACTS, GROUP_MEMBERS, GROUP_CREATED, GROUP_UPDATED, GROUP_DELETED,
        GROUP_REMOVED, GROUP_MEMBERS_UPDATED,
    )
}

/** The live room of one support ticket, as the server's `supporChatHandler` names its events. */
object SupportChatEvents {
    /** App to server: `{ "ticketId": id }`, to hear the ticket's new messages. */
    const val JOIN = "joinSupportChat"

    /** App to server: `{ "ticketId": id }`. */
    const val LEAVE = "leaveSupportChat"

    /** Server to app: `{ "ticketObj": message }`, a message written on the ticket. */
    const val MESSAGE = "supportSendMessage"

    /** Server to app: `{ "ticketId": id, "message": text }`, the ticket was closed. */
    const val CLOSED = "closeTicket"

    val INCOMING = listOf(MESSAGE, CLOSED)
}

/**
 * The live connection to the server. It reconnects by itself; [connections] tells when it is
 * up again, which is when requests that were lost have to be sent again.
 */
interface SocketClient {

    val isConnected: Boolean

    /** One signal per successful connect and reconnect. Not replayed. */
    val connections: SharedFlow<Unit>

    /** The events of [SocketEvents.INCOMING]. Not replayed. */
    val messages: SharedFlow<SocketMessage>

    /** Opens the connection for the signed-in user. Does nothing when it is open or opening. */
    fun connect()

    /** Closes the connection and stops reconnecting. */
    fun disconnect()

    /** Sends an event without a payload. Dropped while not connected. */
    fun send(event: String)

    /** Sends an event with [payload] as its one argument. Dropped while not connected. */
    fun send(event: String, payload: JsonObject)
}
