import 'dart:async';

import 'package:flutter/foundation.dart';
import 'package:security_saas/src/data/services/socket_client_service.dart';
import 'package:security_saas/src/presentation/ui/settings/option/chat/chat_models.dart';
import 'package:security_saas/src/utils/constants.dart';

/// Shared chat socket listeners. Settings badge and the chat screen both read this
/// so leaving a conversation does not drop inbox updates.
class ChatSocketBus {
  ChatSocketBus._();

  static final ChatSocketBus instance = ChatSocketBus._();

  final unreadCount = ValueNotifier<int>(0);

  final _inbox = StreamController<Map<String, dynamic>>.broadcast();
  final _contacts = StreamController<Map<String, dynamic>>.broadcast();
  final _conversationOpened = StreamController<Map<String, dynamic>>.broadcast();
  final _messages = StreamController<Map<String, dynamic>>.broadcast();
  final _message = StreamController<Map<String, dynamic>>.broadcast();
  final _messageEdited = StreamController<Map<String, dynamic>>.broadcast();
  final _messageDeleted = StreamController<Map<String, dynamic>>.broadcast();
  final _inboxUpdated = StreamController<Map<String, dynamic>>.broadcast();
  final _stopped = StreamController<Map<String, dynamic>>.broadcast();
  final _resumed = StreamController<Map<String, dynamic>>.broadcast();
  final _readDone = StreamController<Map<String, dynamic>>.broadcast();
  final _error = StreamController<Map<String, dynamic>>.broadcast();
  final _cleared = StreamController<Map<String, dynamic>>.broadcast();
  final _conversationDeleted = StreamController<Map<String, dynamic>>.broadcast();
  final _groupEligible = StreamController<Map<String, dynamic>>.broadcast();
  final _groupMembers = StreamController<Map<String, dynamic>>.broadcast();
  final _groupCreated = StreamController<Map<String, dynamic>>.broadcast();
  final _groupUpdated = StreamController<Map<String, dynamic>>.broadcast();
  final _groupDeleted = StreamController<Map<String, dynamic>>.broadcast();
  final _groupRemoved = StreamController<Map<String, dynamic>>.broadcast();
  final _groupMembersUpdated = StreamController<Map<String, dynamic>>.broadcast();

  Stream<Map<String, dynamic>> get inbox => _inbox.stream;
  Stream<Map<String, dynamic>> get contacts => _contacts.stream;
  Stream<Map<String, dynamic>> get conversationOpened => _conversationOpened.stream;
  Stream<Map<String, dynamic>> get messages => _messages.stream;
  Stream<Map<String, dynamic>> get message => _message.stream;
  Stream<Map<String, dynamic>> get messageEdited => _messageEdited.stream;
  Stream<Map<String, dynamic>> get messageDeleted => _messageDeleted.stream;
  Stream<Map<String, dynamic>> get inboxUpdated => _inboxUpdated.stream;
  Stream<Map<String, dynamic>> get stopped => _stopped.stream;
  Stream<Map<String, dynamic>> get resumed => _resumed.stream;
  Stream<Map<String, dynamic>> get readDone => _readDone.stream;
  Stream<Map<String, dynamic>> get errors => _error.stream;
  Stream<Map<String, dynamic>> get cleared => _cleared.stream;
  Stream<Map<String, dynamic>> get conversationDeleted => _conversationDeleted.stream;
  Stream<Map<String, dynamic>> get groupEligible => _groupEligible.stream;
  Stream<Map<String, dynamic>> get groupMembersStream => _groupMembers.stream;
  Stream<Map<String, dynamic>> get groupCreated => _groupCreated.stream;
  Stream<Map<String, dynamic>> get groupUpdated => _groupUpdated.stream;
  Stream<Map<String, dynamic>> get groupDeleted => _groupDeleted.stream;
  Stream<Map<String, dynamic>> get groupRemoved => _groupRemoved.stream;
  Stream<Map<String, dynamic>> get groupMembersUpdated => _groupMembersUpdated.stream;

  SocketClientService? _socket;

  void attach(SocketClientService socket) {
    _socket = socket;
    _listen(ChatSocketEvent.inbox, (data) {
      final map = asStringKeyMap(data);
      _publishUnread(map);
      _inbox.add(map);
    });
    _listen(ChatSocketEvent.contacts, (data) => _contacts.add(asStringKeyMap(data)));
    _listen(ChatSocketEvent.conversationOpened, (data) => _conversationOpened.add(asStringKeyMap(data)));
    _listen(ChatSocketEvent.messages, (data) => _messages.add(asStringKeyMap(data)));
    _listen(ChatSocketEvent.message, (data) {
      _message.add(asStringKeyMap(data));
      refreshInbox();
    });
    _listen(ChatSocketEvent.messageEdited, (data) => _messageEdited.add(asStringKeyMap(data)));
    _listen(ChatSocketEvent.messageDeleted, (data) => _messageDeleted.add(asStringKeyMap(data)));
    _listen(ChatSocketEvent.inboxUpdated, (data) {
      _inboxUpdated.add(asStringKeyMap(data));
      refreshInbox();
    });
    _listen(ChatSocketEvent.conversationStopped, (data) {
      _stopped.add(asStringKeyMap(data));
      refreshInbox();
    });
    _listen(ChatSocketEvent.conversationResumed, (data) {
      _resumed.add(asStringKeyMap(data));
      refreshInbox();
    });
    _listen(ChatSocketEvent.readDone, (data) {
      _readDone.add(asStringKeyMap(data));
      refreshInbox();
    });
    _listen(ChatSocketEvent.error, (data) => _error.add(asStringKeyMap(data)));
    _listen(ChatSocketEvent.cleared, (data) {
      _cleared.add(asStringKeyMap(data));
      refreshInbox();
    });
    _listen(ChatSocketEvent.conversationDeleted, (data) {
      _conversationDeleted.add(asStringKeyMap(data));
      refreshInbox();
    });
    _listen(ChatSocketEvent.groupEligibleContacts, (data) => _groupEligible.add(asStringKeyMap(data)));
    _listen(ChatSocketEvent.groupMembers, (data) => _groupMembers.add(asStringKeyMap(data)));
    _listen(ChatSocketEvent.groupCreated, (data) {
      _groupCreated.add(asStringKeyMap(data));
      refreshInbox();
    });
    _listen(ChatSocketEvent.groupUpdated, (data) {
      _groupUpdated.add(asStringKeyMap(data));
      refreshInbox();
    });
    _listen(ChatSocketEvent.groupDeleted, (data) {
      _groupDeleted.add(asStringKeyMap(data));
      refreshInbox();
    });
    _listen(ChatSocketEvent.groupRemoved, (data) {
      _groupRemoved.add(asStringKeyMap(data));
      refreshInbox();
    });
    _listen(ChatSocketEvent.groupMembersUpdated, (data) {
      _groupMembersUpdated.add(asStringKeyMap(data));
      refreshInbox();
    });
    refreshInbox();
  }

  void detach(SocketClientService socket) {
    for (final event in ChatSocketEvent.incoming) {
      socket.off(event);
    }
    if (identical(_socket, socket)) _socket = null;
    unreadCount.value = 0;
  }

  void emit(String event, [Map<String, dynamic>? data]) {
    // Zod treats null as invalid. Omit those keys the same way the web client omits undefined.
    final payload = <String, dynamic>{};
    data?.forEach((key, value) {
      if (value != null) payload[key] = value;
    });
    _socket?.send(event, payload);
  }

  void refreshInbox() {
    emit(ChatSocketEvent.getInbox, {'page': 1, 'limit': 20});
  }

  void _listen(String event, void Function(dynamic data) handler) {
    final socket = _socket;
    if (socket == null) return;
    socket.off(event);
    socket.listen<dynamic>(event, handler);
  }

  void _publishUnread(Map<String, dynamic> payload) {
    final meta = asStringKeyMap(payload['meta']);
    final rawTotal = meta['unreadTotal'];
    if (rawTotal != null) {
      unreadCount.value = int.tryParse('$rawTotal') ?? 0;
      return;
    }
    final rows = payload['data'];
    if (rows is! List) return;
    var total = 0;
    for (final row in rows) {
      total += int.tryParse('${asStringKeyMap(row)['unreadCount']}') ?? 0;
    }
    unreadCount.value = total;
  }
}
