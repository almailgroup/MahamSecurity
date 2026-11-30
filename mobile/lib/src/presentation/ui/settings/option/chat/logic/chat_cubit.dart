import 'dart:async';

import 'package:file_picker/file_picker.dart';
import 'package:flutter/widgets.dart';
import 'package:image_picker/image_picker.dart';
import 'package:mime/mime.dart';
import 'package:security_saas/src/core/base/base_cubit.dart';
import 'package:security_saas/src/data/services/socket_client_service.dart';
import 'package:security_saas/src/presentation/ui/settings/option/chat/chat_models.dart';
import 'package:security_saas/src/presentation/ui/settings/option/chat/chat_socket_bus.dart';
import 'package:security_saas/src/presentation/ui/settings/option/chat/logic/chat_state.dart';
import 'package:security_saas/src/utils/aws_upload_file_helper.dart';
import 'package:security_saas/src/utils/constants.dart';
import 'package:security_saas/src/utils/enum.dart';
import 'package:security_saas/src/utils/media_thumbnail.dart';

class _GroupChatReturn {
  const _GroupChatReturn({required this.commonId, required this.group, required this.isGroupAdmin});

  final String commonId;
  final ChatGroup? group;
  final bool isGroupAdmin;
}

base class ChatCubit extends BaseCubit<ChatState> with WidgetsBindingObserver {
  ChatCubit({
    required SocketClientService socketClientService,
    required AmazonRepository amazonRepository,
    required this.myId,
    required this.myUserType,
    required this.imageBaseUrl,
    this.initialCommonId,
    this.initialSenderId,
    ChatSocketBus? bus,
  }) : _socket = socketClientService,
       _amazonRepository = amazonRepository,
       _bus = bus ?? ChatSocketBus.instance,
       super(const ChatState());

  final SocketClientService _socket;
  final AmazonRepository _amazonRepository;
  final ChatSocketBus _bus;
  final String myId;
  final String? initialCommonId;
  final String? initialSenderId;
  final int? myUserType;
  final String imageBaseUrl;
  String? _replacedGroupImageKey;
  _GroupChatReturn? _groupChatReturn;

  final TextEditingController messageController = TextEditingController();
  final TextEditingController groupNameController = TextEditingController();
  final TextEditingController groupDescriptionController = TextEditingController();
  final List<StreamSubscription<dynamic>> _subscriptions = [];

  Timer? _inboxTimeout;
  Timer? _contactsTimeout;
  Timer? _eligibleTimeout;
  Timer? _membersTimeout;
  final List<({int generation, int page})> _contactRequests = [];
  final List<({int generation, int page, String query})> _eligibleRequests = [];
  int _contactGeneration = 0;
  int _eligibleGeneration = 0;
  static const int _contactPageSize = 20;
  static const int _eligiblePageSize = 50;
  static const int _inboxPageSize = 20;
  static const int groupNameMin = 3;
  static const int groupNameMax = 100;
  static const int groupDescriptionMax = 500;
  Timer? _messagesTimeout;
  Timer? _contactSearchDebounce;
  Timer? _highlightTimer;

  static const int messageMaxLength = 2000;
  static const int maxFiles = 5;
  static const int maxImageBytes = 5 * 1024 * 1024;
  static const int maxVideoBytes = 30 * 1024 * 1024;
  static const int maxAudioBytes = 15 * 1024 * 1024;
  static const int maxPdfBytes = 30 * 1024 * 1024;
  static const int maxDocBytes = 30 * 1024 * 1024;
  static const List<String> _videoExtensions = ['mp4', 'webm', 'mov', 'mkv'];
  static const List<String> _pdfExtensions = ['pdf'];
  static const List<String> _documentExtensions = ['doc', 'docx'];

  late final SocketListener _connectionListener = SocketListener(
    onConnected: _restoreChatSocket,
    onReconnect: _restoreChatSocket,
  );

  void start() {
    WidgetsBinding.instance.addObserver(this);
    _socket.addListener(_connectionListener);
    _subscriptions
      ..add(_bus.inbox.listen(_onInbox))
      ..add(_bus.contacts.listen(_onContacts))
      ..add(_bus.conversationOpened.listen(_onConversationOpened))
      ..add(_bus.messages.listen(_onMessages))
      ..add(_bus.message.listen(_onMessage))
      ..add(_bus.messageEdited.listen(_onMessageEdited))
      ..add(_bus.messageDeleted.listen(_onMessageDeleted))
      ..add(_bus.inboxUpdated.listen(_onInboxUpdated))
      ..add(_bus.stopped.listen(_onStopped))
      ..add(_bus.resumed.listen(_onResumed))
      ..add(_bus.cleared.listen(_onCleared))
      ..add(_bus.conversationDeleted.listen(_onConversationDeleted))
      ..add(_bus.errors.listen(_onError))
      ..add(_bus.groupEligible.listen(_onGroupEligible))
      ..add(_bus.groupMembersStream.listen(_onGroupMembers))
      ..add(_bus.groupCreated.listen(_onGroupCreated))
      ..add(_bus.groupUpdated.listen(_onGroupUpdated))
      ..add(_bus.groupDeleted.listen(_onGroupDeleted))
      ..add(_bus.groupRemoved.listen(_onGroupRemoved))
      ..add(_bus.groupMembersUpdated.listen(_onGroupMembersUpdated));
    _bus.attach(_socket);
    _safeEmit(state.copyWith(connected: _socket.connected));
    loadInbox();
    _openInitialConversation();
  }

  void _openInitialConversation() {
    final commonId = initialCommonId?.trim() ?? '';
    if (commonId.isEmpty) return;
    final groupChat = chatIsGroupCommonId(commonId);
    final senderId = initialSenderId?.trim() ?? '';
    openThread(
      ChatThread(
        commonId: commonId,
        conversationType: groupChat ? 'group' : 'direct',
        peer: !groupChat && senderId.isNotEmpty ? ChatContact(id: senderId, name: '') : null,
      ),
    );
  }

  @override
  void didChangeAppLifecycleState(AppLifecycleState state) {
    if (state == AppLifecycleState.resumed) {
      _socket.ensureConnected();
      _restoreChatSocket();
    }
  }

  void _restoreChatSocket() {
    _bus.attach(_socket);
    final commonId = state.activeCommonId;
    if (commonId != null && commonId.isNotEmpty && _socket.connected) {
      _bus.emit(ChatSocketEvent.join, {'commonId': commonId});
    }
    _safeEmit(state.copyWith(connected: _socket.connected));
  }

  @override
  Future<void> close() {
    WidgetsBinding.instance.removeObserver(this);
    _socket.removeListener(_connectionListener);
    _deleteUnsentUploads(state.pendingMedia);
    _leaveActive();
    _inboxTimeout?.cancel();
    _contactsTimeout?.cancel();
    _messagesTimeout?.cancel();
    _contactSearchDebounce?.cancel();
    _highlightTimer?.cancel();
    _eligibleTimeout?.cancel();
    _membersTimeout?.cancel();
    for (final subscription in _subscriptions) {
      subscription.cancel();
    }
    messageController.dispose();
    groupNameController.dispose();
    groupDescriptionController.dispose();
    return super.close();
  }

  void loadInbox() {
    _safeEmit(
      state.copyWith(
        inboxStatus: state.threads.isEmpty ? ChatSectionStatus.loading : state.inboxStatus,
        inboxPage: 1,
        inboxHasMore: true,
        inboxLoadingMore: false,
      ),
    );
    _requestInbox(page: 1);
  }

  void loadMoreInbox() {
    if (state.inboxLoadingMore || !state.inboxHasMore || state.inboxStatus != ChatSectionStatus.ready) return;
    _safeEmit(state.copyWith(inboxLoadingMore: true));
    _requestInbox(page: state.inboxPage + 1);
  }

  void _requestInbox({required int page}) {
    _armTimeout(_inboxTimeout, (timer) => _inboxTimeout = timer, () {
      if (state.threads.isEmpty) {
        _safeEmit(state.copyWith(inboxStatus: ChatSectionStatus.error, inboxLoadingMore: false));
      } else {
        _safeEmit(state.copyWith(inboxLoadingMore: false));
      }
    });
    _bus.emit(ChatSocketEvent.getInbox, {'page': page, 'limit': _inboxPageSize});
  }

  void loadContacts([String? search]) {
    final query = search ?? state.contactQuery;
    final generation = ++_contactGeneration;
    _contactRequests.add((generation: generation, page: 1));
    _safeEmit(
      state.copyWith(
        contactQuery: query,
        contactsStatus: ChatSectionStatus.loading,
        contacts: const [],
        contactsPage: 1,
        contactsHasMore: true,
        contactsLoadingMore: false,
      ),
    );
    _requestContacts(page: 1, query: query);
  }

  void loadMoreContacts() {
    if (state.contactsLoadingMore || !state.contactsHasMore || state.contactsStatus != ChatSectionStatus.ready) return;
    if (_contactRequests.isNotEmpty) return;
    final page = state.contactsPage + 1;
    _contactRequests.add((generation: _contactGeneration, page: page));
    _safeEmit(state.copyWith(contactsLoadingMore: true));
    _requestContacts(page: page, query: state.contactQuery);
  }

  void _requestContacts({required int page, required String query}) {
    _armTimeout(_contactsTimeout, (timer) => _contactsTimeout = timer, () {
      final request = _contactRequests.isEmpty ? null : _contactRequests.removeAt(0);
      if (request != null && request.generation != _contactGeneration) return;
      if (state.contacts.isEmpty) {
        _safeEmit(state.copyWith(contactsStatus: ChatSectionStatus.error, contactsLoadingMore: false));
      } else {
        _safeEmit(state.copyWith(contactsLoadingMore: false));
      }
    });
    final trimmed = query.trim();
    _bus.emit(ChatSocketEvent.getContacts, {
      if (trimmed.isNotEmpty) 'search': trimmed,
      'page': page,
      'limit': _contactPageSize,
    });
  }

  void onContactSearchChanged(String value) {
    _contactSearchDebounce?.cancel();
    _contactSearchDebounce = Timer(const Duration(milliseconds: 350), () => loadContacts(value));
  }

  void setInboxQuery(String value) => _safeEmit(state.copyWith(inboxQuery: value));

  void setFilter(ChatInboxFilter filter) => _safeEmit(state.copyWith(filter: filter));

  void openNewChat() {
    _safeEmit(state.copyWith(pane: ChatPane.contacts, contactQuery: ''));
    loadContacts('');
  }

  bool get canCreateGroup {
    const creators = {
      UserType.admin,
      UserType.subAdmin,
      UserType.company,
      UserType.companyRole,
      UserType.siteManagement,
      UserType.siteSupervisor,
    };
    return creators.any((type) => type.value == myUserType);
  }

  void back() {
    switch (state.pane) {
      case ChatPane.thread:
        if (_groupChatReturn != null) {
          _restoreGroupInfo();
        } else {
          _closeThread();
        }
      case ChatPane.addMembers:
        _contactSearchDebounce?.cancel();
        _safeEmit(
          state.copyWith(pane: ChatPane.groupMembers, selectedMemberIds: const [], clearGroupMembersError: true),
        );
      case ChatPane.groupMembers:
      case ChatPane.editGroup:
        _safeEmit(state.copyWith(pane: ChatPane.thread, clearGroupNameError: true, clearGroupMembersError: true));
      case ChatPane.createGroup:
        _contactSearchDebounce?.cancel();
        groupNameController.clear();
        groupDescriptionController.clear();
        _safeEmit(
          state.copyWith(
            pane: ChatPane.inbox,
            selectedMemberIds: const [],
            submittingGroup: false,
            clearGroupNameError: true,
            clearGroupMembersError: true,
          ),
        );
      case ChatPane.contacts:
        _contactSearchDebounce?.cancel();
        _safeEmit(state.copyWith(pane: ChatPane.inbox, contactQuery: ''));
      case ChatPane.inbox:
        break;
    }
  }

  void openThread(ChatThread thread) {
    _groupChatReturn = null;
    if (state.activeCommonId != null && state.activeCommonId != thread.commonId) {
      _bus.emit(ChatSocketEvent.leave, {'commonId': state.activeCommonId});
    }
    messageController.clear();
    _deleteUnsentUploads(state.pendingMedia);
    final groupChat = thread.isGroup;
    _safeEmit(
      state.copyWith(
        pane: ChatPane.thread,
        activeCommonId: thread.commonId,
        activePeer: groupChat ? null : thread.peer,
        clearPeer: groupChat || thread.peer == null,
        activeGroup: thread.group,
        clearGroup: !groupChat,
        isGroupAdmin: thread.isGroupAdmin || thread.group?.createdBy == myId,
        isStopped: groupChat ? false : thread.isStopped,
        stopReason: groupChat ? null : thread.stopReason,
        clearStopReason: groupChat || thread.stopReason == null,
        messages: const [],
        messagesStatus: ChatSectionStatus.loading,
        clearEditing: true,
        clearReply: true,
        pendingMedia: const [],
        threads: [
          for (final row in state.threads)
            if (row.commonId == thread.commonId) row.copyWith(unreadCount: 0) else row,
        ],
      ),
    );
    _requestMessages(thread.commonId);
  }

  void startWithContact(ChatContact contact) {
    if (contact.id.isEmpty || contact.id == myId) return;
    final fromGroupInfo = state.pane == ChatPane.groupMembers;
    final groupReturn = fromGroupInfo
        ? _GroupChatReturn(
            commonId: state.activeCommonId ?? state.activeGroup?.commonId ?? '',
            group: state.activeGroup,
            isGroupAdmin: state.isGroupAdmin,
          )
        : null;
    final existing = state.threads.where((row) {
      return !row.isGroup && row.peer?.id == contact.id && row.commonId.isNotEmpty;
    }).firstOrNull;
    if (existing != null) {
      openThread(existing);
      if (groupReturn != null && groupReturn.commonId.isNotEmpty) _groupChatReturn = groupReturn;
      return;
    }
    if (groupReturn != null && groupReturn.commonId.isNotEmpty) {
      _groupChatReturn = groupReturn;
    } else if (!fromGroupInfo && state.pane != ChatPane.thread) {
      _groupChatReturn = null;
    }
    final current = state.activeCommonId;
    if (current != null && current.isNotEmpty) {
      _bus.emit(ChatSocketEvent.leave, {'commonId': current});
    }
    messageController.clear();
    _deleteUnsentUploads(state.pendingMedia);
    _messagesTimeout?.cancel();
    _safeEmit(
      state.copyWith(
        pane: ChatPane.thread,
        activePeer: contact,
        clearCommonId: true,
        clearGroup: true,
        isGroupAdmin: false,
        isStopped: false,
        clearStopReason: true,
        messages: const [],
        messagesStatus: ChatSectionStatus.ready,
        clearEditing: true,
        clearReply: true,
        pendingMedia: const [],
        contacts: state.contacts.where((item) => item.id != contact.id).toList(),
      ),
    );
  }

  void retryMessages() {
    final commonId = state.activeCommonId;
    if (commonId == null) {
      final peer = state.activePeer;
      if (peer != null) startWithContact(peer);
      return;
    }
    _safeEmit(state.copyWith(messagesStatus: ChatSectionStatus.loading, messages: const []));
    _requestMessages(commonId);
  }

  Future<void> pickPhotos() async {
    if (state.isStopped || state.editingId != null || state.uploading) return;
    final files = await ImagePicker().pickMultiImage(imageQuality: 85);
    if (files.isEmpty) return;
    await _uploadPicked(files, fallbackKind: 'image');
  }

  Future<void> pickFromCamera() async {
    if (state.isStopped || state.editingId != null || state.uploading) return;
    final file = await ImagePicker().pickImage(source: ImageSource.camera, imageQuality: 85);
    if (file == null) return;
    await _uploadPicked([file], fallbackKind: 'image');
  }

  Future<void> pickVideos() async {
    if (state.isStopped || state.editingId != null || state.uploading) return;
    final remaining = maxFiles - state.pendingMedia.length;
    if (remaining <= 0) {
      _toast('max_files');
      return;
    }
    final files = await ImagePicker().pickMultiVideo(limit: remaining);
    if (files.isEmpty) return;
    await _uploadPicked(files, fallbackKind: 'video');
  }

  Future<void> pickPdfs() {
    return _pickByFilter(
      type: FileType.custom,
      extensions: _pdfExtensions,
      allowed: _pdfExtensions,
      invalidCode: 'invalid_pdf',
    );
  }

  Future<void> pickDocuments() {
    return _pickByFilter(
      type: FileType.custom,
      extensions: _documentExtensions,
      allowed: _documentExtensions,
      invalidCode: 'invalid_document',
    );
  }

  Future<void> _pickByFilter({
    required FileType type,
    List<String>? extensions,
    required List<String> allowed,
    required String invalidCode,
  }) async {
    if (state.isStopped || state.editingId != null || state.uploading) return;
    final result = await FilePicker.platform.pickFiles(
      type: type,
      allowMultiple: true,
      allowedExtensions: extensions,
    );
    if (result == null || result.files.isEmpty) return;

    final files = <XFile>[];
    for (final file in result.files) {
      final path = file.path;
      final ext = (file.extension ?? _extensionOf(file.name)).toLowerCase();
      if (path == null || path.isEmpty || !allowed.contains(ext)) {
        _toast(invalidCode);
        return;
      }
      files.add(XFile(path, name: file.name));
    }
    await _uploadPicked(files);
  }

  void attachLocation(ChatPendingLocation location) {
    messageController.text = location.address;
    messageController.selection = TextSelection.collapsed(offset: messageController.text.length);
    _deleteUnsentUploads(state.pendingMedia);
    _safeEmit(state.copyWith(pendingLocation: location, clearEditing: true, pendingMedia: const []));
  }

  void shareLocation(ChatPendingLocation location) {
    attachLocation(location);
    send();
  }

  void clearPendingLocation() {
    final address = state.pendingLocation?.address.trim();
    if (address != null && messageController.text.trim() == address) messageController.clear();
    _safeEmit(state.copyWith(clearPendingLocation: true));
  }

  Future<void> _uploadPicked(List<XFile> files, {String? fallbackKind}) async {
    final remaining = maxFiles - state.pendingMedia.length;
    if (remaining <= 0 || files.length > remaining) {
      _toast('max_files');
      return;
    }

    final staged = <PendingChatMedia>[];
    for (final file in files) {
      final path = file.path;
      if (path.isEmpty) {
        _toast('invalid_media');
        return;
      }
      var uploadPath = path;
      var name = file.name.trim().isEmpty ? path.split('/').last : file.name;
      final kind = _detectKind(uploadPath, name: name) ?? fallbackKind;
      if (kind == null) {
        _toast('invalid_media');
        return;
      }
      var size = await file.length();
      if (kind == 'image' && size > maxImageBytes) {
        final shrunk = await _shrinkImage(XFile(uploadPath, name: name));
        if (shrunk != null) {
          uploadPath = shrunk.path;
          name = shrunk.name.trim().isEmpty ? name : shrunk.name;
          size = await shrunk.length();
        }
      }
      final max = switch (kind) {
        'image' => maxImageBytes,
        'video' => maxVideoBytes,
        'pdf' => maxPdfBytes,
        'doc' => maxDocBytes,
        _ => maxAudioBytes,
      };
      if (size > max) {
        _toast('too_large:${(max / (1024 * 1024)).round()}');
        return;
      }
      staged.add(PendingChatMedia(localPath: uploadPath, name: name, kind: kind));
    }

    _safeEmit(state.copyWith(uploading: true));
    try {
      final uploaded = await _amazonRepository.uploadUserFilesToS3(
        files: staged.map((item) => XFile(item.localPath, name: item.name)).toList(),
        folderType: 'chat',
      );
      if (uploaded.length != staged.length) {
        _toast('upload_failed');
        _safeEmit(state.copyWith(uploading: false));
        return;
      }
      final address = state.pendingLocation?.address.trim();
      if (address != null && messageController.text.trim() == address) messageController.clear();
      _safeEmit(
        state.copyWith(
          uploading: false,
          clearPendingLocation: true,
          pendingMedia: [
            ...state.pendingMedia,
            for (var i = 0; i < staged.length; i++)
              staged[i].copyWith(uploadedPath: uploaded[i].filename, thumbnail: uploaded[i].thumbnail),
          ],
        ),
      );
    } catch (_) {
      _toast('upload_failed');
      _safeEmit(state.copyWith(uploading: false));
    }
  }

  void removePending(int index) {
    if (index < 0 || index >= state.pendingMedia.length) return;
    final removed = state.pendingMedia[index];
    final next = [...state.pendingMedia]..removeAt(index);
    _safeEmit(state.copyWith(pendingMedia: next));
    _deleteUnsentUploads([removed]);
  }

  void beginReply(ChatMessage message) {
    if (state.isStopped || message.isSystem) return;
    messageController.clear();
    _safeEmit(state.copyWith(replyTo: message, clearEditing: true));
  }

  void beginEdit(ChatMessage message) {
    if (!canEdit(message)) return;
    messageController.text = message.text;
    messageController.selection = TextSelection.collapsed(offset: messageController.text.length);
    _deleteUnsentUploads(state.pendingMedia);
    _safeEmit(
      state.copyWith(editingId: message.id, clearReply: true, pendingMedia: const [], clearPendingLocation: true),
    );
  }

  void cancelComposeExtra() {
    if (state.editingId != null) messageController.clear();
    _safeEmit(state.copyWith(clearEditing: true, clearReply: true));
  }

  void send() {
    final peer = state.activePeer;
    final group = state.activeGroup;
    final groupChat = state.isGroupChat;
    final text = messageController.text.trim();
    if ((!groupChat && peer == null) || state.isStopped || state.uploading) return;

    if (state.editingId != null) {
      if (text.isEmpty) return;
      if (text.length > messageMaxLength) {
        _toast('too_long');
        return;
      }
      _bus.emit(ChatSocketEvent.edit, {'messageId': state.editingId, 'msg': text});
      messageController.clear();
      _safeEmit(state.copyWith(clearEditing: true, clearReply: true));
      return;
    }

    final location = state.pendingLocation;
    final outgoing = location != null ? location.address.trim() : text;
    if (outgoing.trim().isEmpty && location == null && state.pendingMedia.isEmpty) return;
    if (text.length > messageMaxLength) {
      _toast('too_long');
      return;
    }
    if (location == null && state.pendingMedia.any((item) => (item.uploadedPath ?? '').isEmpty)) {
      _toast('upload_failed');
      return;
    }

    final media = location == null
        ? [
            for (final item in state.pendingMedia)
              {
                'media': item.uploadedPath,
                'name': _pendingMediaName(item),
                if ((item.thumbnail ?? '').trim().isNotEmpty) 'thumbnail': item.thumbnail,
                'caption': '',
              },
          ]
        : const <Map<String, dynamic>>[];
    final msgType = location != null
        ? ChatMessageType.location
        : media.length > 1
        ? ChatMessageType.multiple
        : media.length == 1
        ? chatMsgTypeFromKind(state.pendingMedia.first.kind)
        : ChatMessageType.text;
    final payload = <String, dynamic>{
      if (groupChat && group != null && group.id.isNotEmpty) 'to': group.id,
      if (!groupChat && peer != null) 'to': peer.id,
      if (state.activeCommonId != null) 'commonId': state.activeCommonId,
      'messageData': {
        'msg': outgoing,
        'msgType': msgType.value,
        'media': media,
        if (location != null) 'latitude': location.latitude,
        if (location != null) 'longitude': location.longitude,
      },
      if (state.replyTo != null) 'replyMsgId': state.replyTo!.id,
    };
    final optimistic = ChatMessage(
      id: 'local-${DateTime.now().microsecondsSinceEpoch}',
      from: myId,
      to: groupChat ? (group?.id ?? '') : (peer?.id ?? ''),
      commonId: state.activeCommonId ?? '',
      text: outgoing,
      msgType: msgType,
      media: [
        for (final item in media)
          ChatMediaItem(
            media: item['media']?.toString() ?? '',
            name: item['name']?.toString() ?? '',
            thumbnail: item['thumbnail']?.toString(),
            caption: item['caption']?.toString(),
          ),
      ],
      latitude: location?.latitude,
      longitude: location?.longitude,
      createdAt: DateTime.now(),
    );
    _bus.emit(state.replyTo == null ? ChatSocketEvent.send : ChatSocketEvent.reply, payload);
    messageController.clear();
    _safeEmit(
      state.copyWith(
        clearReply: true,
        pendingMedia: const [],
        clearPendingLocation: true,
        messages: [...state.messages, optimistic],
        messagesStatus: ChatSectionStatus.ready,
      ),
    );
  }

  String _pendingMediaName(PendingChatMedia item) {
    final name = item.name.trim();
    if (name.isNotEmpty) return name.split('/').last;
    final stored = (item.uploadedPath ?? '').trim().split('/').last;
    if (stored.isNotEmpty) return stored;
    return switch (item.kind) {
      'pdf' => 'file.pdf',
      'doc' => 'file.docx',
      'video' => 'file.mp4',
      'audio' => 'file.mp3',
      _ => 'file.jpg',
    };
  }

  void deleteMessage(String messageId) {
    _bus.emit(ChatSocketEvent.deleteMessage, {'messageId': messageId});
  }

  void clearChat() {
    final commonId = state.activeCommonId;
    if (commonId == null) return;
    _bus.emit(ChatSocketEvent.clear, {'commonId': commonId});
    _safeEmit(state.copyWith(messages: const [], messagesStatus: ChatSectionStatus.ready));
  }

  void deleteConversation() {
    final commonId = state.activeCommonId;
    if (commonId == null) return;
    _bus.emit(ChatSocketEvent.deleteConversation, {'commonId': commonId});
    _bus.emit(ChatSocketEvent.leave, {'commonId': commonId});
    _deleteUnsentUploads(state.pendingMedia);
    _safeEmit(
      state.copyWith(
        pane: ChatPane.inbox,
        clearCommonId: true,
        clearPeer: true,
        clearGroup: true,
        isGroupAdmin: false,
        isStopped: false,
        clearStopReason: true,
        messages: const [],
        clearEditing: true,
        clearReply: true,
        pendingMedia: const [],
        threads: state.threads.where((row) => row.commonId != commonId).toList(),
      ),
    );
    messageController.clear();
    _bus.refreshInbox();
  }

  void focusMessage(String? messageId) {
    if (messageId == null || messageId.isEmpty) return;
    final exists = state.messages.any((message) => message.id == messageId && !message.isDeleted);
    if (!exists) {
      _toast('original_unavailable');
      return;
    }
    _highlightTimer?.cancel();
    _safeEmit(
      state.copyWith(highlightedMessageId: messageId, scrollToMessageId: messageId, scrollTick: state.scrollTick + 1),
    );
    _highlightTimer = Timer(const Duration(milliseconds: 1600), () {
      _safeEmit(state.copyWith(clearHighlight: true, clearScroll: true));
    });
  }

  bool canEdit(ChatMessage message) {
    if (message.isSystem || state.isStopped || message.isDeleted || message.from != myId) return false;
    if (message.canEdit == false) return false;
    if (message.msgType != ChatMessageType.text) return false;
    final createdAt = message.createdAt;
    if (createdAt == null) return false;
    return DateTime.now().difference(createdAt) <= Duration(minutes: state.editWindowMinutes);
  }

  List<ChatContact> visibleContacts() {
    final query = state.contactQuery.trim().toLowerCase();
    final inConversation = <String>{
      for (final thread in state.threads)
        if (thread.hasMessage && (thread.peer?.id.isNotEmpty ?? false)) thread.peer!.id,
    };
    final contacts = <String, ChatContact>{};
    for (final contact in state.contacts) {
      if (contact.id.isEmpty || inConversation.contains(contact.id)) continue;
      contacts[contact.id] = contact;
    }
    for (final thread in state.threads) {
      final peer = thread.peer;
      if (peer == null || peer.id.isEmpty || thread.hasMessage || contacts.containsKey(peer.id)) continue;
      if (query.isNotEmpty && !_contactMatches(peer, query)) continue;
      contacts[peer.id] = peer;
    }
    return contacts.values.toList();
  }

  bool _contactMatches(ChatContact contact, String query) {
    return contact.name.toLowerCase().contains(query) ||
        (contact.email ?? '').toLowerCase().contains(query) ||
        (contact.mobile ?? '').toLowerCase().contains(query);
  }

  List<ChatThread> visibleThreads() {
    final query = state.inboxQuery.trim().toLowerCase();
    final threads = state.threads.where((thread) {
      if (!thread.isGroup && !thread.hasMessage) return false;
      final matchesFilter = switch (state.filter) {
        ChatInboxFilter.all => true,
        ChatInboxFilter.unread => thread.unreadCount > 0,
        ChatInboxFilter.groups => thread.isGroup,
        ChatInboxFilter.employee => !thread.isGroup && thread.peer?.userType == UserType.guard.value,
        ChatInboxFilter.supervisor => !thread.isGroup && thread.peer?.userType == UserType.siteSupervisor.value,
        ChatInboxFilter.management => !thread.isGroup && thread.peer?.userType == UserType.siteManagement.value,
        ChatInboxFilter.admin => !thread.isGroup && thread.peer?.userType == UserType.admin.value,
        ChatInboxFilter.subAdmin => !thread.isGroup && thread.peer?.userType == UserType.subAdmin.value,
      };
      if (!matchesFilter) return false;
      if (query.isEmpty) return true;
      final name = (thread.isGroup ? thread.group?.name : thread.peer?.name) ?? '';
      final preview = thread.lastMessage?.text ?? '';
      final extra = thread.isGroup
          ? (thread.group?.description ?? '')
          : '${thread.peer?.email ?? ''} ${thread.peer?.mobile ?? ''}';
      return name.toLowerCase().contains(query) ||
          preview.toLowerCase().contains(query) ||
          extra.toLowerCase().contains(query);
    }).toList();
    threads.sort((a, b) {
      final aTime = a.lastMessage?.createdAt ?? DateTime.fromMillisecondsSinceEpoch(0);
      final bTime = b.lastMessage?.createdAt ?? DateTime.fromMillisecondsSinceEpoch(0);
      return bTime.compareTo(aTime);
    });
    return threads;
  }

  void _requestMessages(String commonId) {
    _armTimeout(_messagesTimeout, (timer) => _messagesTimeout = timer, () {
      if (state.messagesStatus == ChatSectionStatus.loading && state.messages.isEmpty) {
        _safeEmit(state.copyWith(messagesStatus: ChatSectionStatus.error));
      }
    });
    _bus.emit(ChatSocketEvent.join, {'commonId': commonId});
    _bus.emit(ChatSocketEvent.getMessages, {'commonId': commonId, 'page': 1, 'limit': 50});
    _bus.emit(ChatSocketEvent.read, {'commonId': commonId});
  }

  void _onInbox(Map<String, dynamic> payload) {
    _inboxTimeout?.cancel();
    final rows = payload['data'];
    final threads = rows is List
        ? rows.map(ChatThread.fromDynamic).where((row) => row.commonId.isNotEmpty).toList()
        : <ChatThread>[];
    final meta = asStringKeyMap(payload['meta']);
    final page = int.tryParse('${meta['page']}') ?? 1;
    final limit = int.tryParse('${meta['limit']}') ?? _inboxPageSize;
    final total = int.tryParse('${meta['total']}') ?? threads.length;
    final activeId = state.activeCommonId;
    final normalized = [
      for (final row in threads)
        if (activeId != null && row.commonId == activeId) row.copyWith(unreadCount: 0) else row,
    ];
    final merged = page <= 1
        ? normalized
        : [
            ...state.threads,
            for (final row in normalized)
              if (!state.threads.any((item) => item.commonId == row.commonId)) row,
          ];
    var next = state.copyWith(
      threads: merged,
      inboxStatus: ChatSectionStatus.ready,
      connected: true,
      inboxPage: page,
      inboxHasMore: threads.isNotEmpty && page * limit < total,
      inboxLoadingMore: false,
    );
    if (activeId != null) {
      final active = threads.cast<ChatThread?>().firstWhere((row) => row?.commonId == activeId, orElse: () => null);
      if (active != null) {
        final groupChat = active.isGroup;
        next = next.copyWith(
          activePeer: groupChat ? null : (active.peer ?? state.activePeer),
          clearPeer: groupChat,
          activeGroup: groupChat ? (active.group ?? state.activeGroup) : null,
          clearGroup: !groupChat,
          isGroupAdmin: groupChat && (active.isGroupAdmin || active.group?.createdBy == myId),
          isStopped: groupChat ? false : active.isStopped,
          stopReason: groupChat ? null : active.stopReason,
          clearStopReason: groupChat || active.stopReason == null,
        );
        if (active.unreadCount > 0) {
          _bus.emit(ChatSocketEvent.read, {'commonId': activeId});
        }
      }
    }
    _safeEmit(next);
  }

  void _onContacts(Map<String, dynamic> payload) {
    _contactsTimeout?.cancel();
    final request = _contactRequests.isEmpty ? null : _contactRequests.removeAt(0);
    if (request != null && request.generation != _contactGeneration) return;
    final page = request?.page ?? 1;
    final rows = payload['data'];
    final incoming = rows is List
        ? rows.map(ChatContact.fromDynamic).where((contact) => contact.id.isNotEmpty).toList()
        : <ChatContact>[];
    final meta = asStringKeyMap(payload['meta']);
    final total = int.tryParse('${meta['total']}') ?? incoming.length;
    final limit = int.tryParse('${meta['limit']}') ?? _contactPageSize;
    final contacts = page <= 1
        ? incoming
        : [
            ...state.contacts,
            for (final contact in incoming)
              if (!state.contacts.any((item) => item.id == contact.id)) contact,
          ];
    _safeEmit(
      state.copyWith(
        contacts: contacts,
        contactsStatus: ChatSectionStatus.ready,
        contactsPage: page,
        contactsHasMore: incoming.isNotEmpty && page * limit < total,
        contactsLoadingMore: false,
      ),
    );
  }

  void _onConversationOpened(Map<String, dynamic> payload) {
    final commonId = payload['commonId']?.toString() ?? '';
    if (commonId.isEmpty) return;
    final peerRaw = payload['peer'];
    final peer = peerRaw == null ? state.activePeer : ChatContact.fromDynamic(peerRaw);
    _safeEmit(
      state.copyWith(
        pane: ChatPane.thread,
        activeCommonId: commonId,
        activePeer: peer,
        clearGroup: true,
        isGroupAdmin: false,
        isStopped: payload['isStopped'] == true,
        stopReason: payload['stopReason']?.toString(),
        clearStopReason: payload['stopReason'] == null,
        contacts: peer == null ? state.contacts : state.contacts.where((item) => item.id != peer.id).toList(),
        messagesStatus: ChatSectionStatus.loading,
      ),
    );
    _requestMessages(commonId);
    _bus.refreshInbox();
  }

  void _onMessages(Map<String, dynamic> payload) {
    final conversation = asStringKeyMap(payload['conversation']);
    final commonId = conversation['commonId']?.toString();
    final activeId = state.activeCommonId;
    if (activeId == null || activeId.isEmpty || commonId != activeId) return;
    _messagesTimeout?.cancel();
    final rows = payload['data'];
    final messages = rows is List
        ? rows.map(ChatMessage.fromDynamic).where((message) => message.id.isNotEmpty && !message.isDeleted).toList()
        : <ChatMessage>[];
    final meta = asStringKeyMap(payload['meta']);
    final window = int.tryParse('${meta['editWindowMinutes']}');
    final stopped = chatIsGroupCommonId(commonId) ? false : conversation['isStopped'] == true;
    final reason = chatIsGroupCommonId(commonId) ? null : conversation['stopReason']?.toString();
    final groupRaw = conversation['group'];
    final group = groupRaw == null ? null : ChatGroup.fromDynamic(groupRaw);
    final groupChat =
        chatIsGroupCommonId(commonId) || conversation['conversationType']?.toString() == 'group' || group != null;
    _safeEmit(
      state.copyWith(
        messages: messages,
        messagesStatus: ChatSectionStatus.ready,
        editWindowMinutes: window ?? state.editWindowMinutes,
        isStopped: conversation.isEmpty ? state.isStopped : stopped,
        stopReason: reason,
        clearStopReason: conversation.isNotEmpty && (groupChat || reason == null),
        activeGroup: group ?? (groupChat ? state.activeGroup : null),
        clearGroup: conversation.isNotEmpty && !groupChat,
        isGroupAdmin: groupChat && (conversation['isGroupAdmin'] == true || group?.createdBy == myId),
        threads: commonId == null
            ? state.threads
            : [
                for (final row in state.threads)
                  if (row.commonId == commonId)
                    row.copyWith(
                      isStopped: stopped,
                      stopReason: reason,
                      clearStopReason: reason == null,
                      group: group,
                      isGroupAdmin: conversation['isGroupAdmin'] == true || group?.createdBy == myId,
                    )
                  else
                    row,
              ],
      ),
    );
  }

  void _onMessage(Map<String, dynamic> payload) {
    final message = ChatMessage.fromDynamic(payload);
    if (message.commonId.isEmpty || message.isDeleted) return;
    final peerId = state.activePeer?.id;
    final activeId = state.activeCommonId;
    final openedNew =
        (activeId == null || activeId.isEmpty) &&
        peerId != null &&
        peerId.isNotEmpty &&
        !chatIsGroupCommonId(message.commonId) &&
        (message.from == myId || message.to == myId) &&
        (message.from == peerId || message.to == peerId);
    if (!openedNew && activeId != message.commonId) return;
    final withoutLocal = <ChatMessage>[];
    var droppedLocal = false;
    for (final item in state.messages) {
      if (!droppedLocal && item.id != message.id && _sameOutgoing(item, message)) {
        droppedLocal = true;
        continue;
      }
      withoutLocal.add(item);
    }
    final exists = withoutLocal.any((item) => item.id == message.id);
    final next = exists
        ? [for (final item in withoutLocal) item.id == message.id ? message : item]
        : [...withoutLocal, message];
    final known = state.threads.any((row) => row.commonId == message.commonId);
    final threads = known
        ? [
            for (final row in state.threads)
              if (row.commonId == message.commonId)
                row.copyWith(unreadCount: 0, lastMessage: message, updatedAt: message.createdAt ?? row.updatedAt)
              else
                row,
          ]
        : [
            ChatThread(
              commonId: message.commonId,
              conversationType: chatIsGroupCommonId(message.commonId) ? 'group' : 'direct',
              peer: state.activePeer,
              group: state.activeGroup,
              isGroupAdmin: state.isGroupAdmin,
              lastMessage: message,
              updatedAt: message.createdAt,
            ),
            ...state.threads,
          ];
    _safeEmit(
      state.copyWith(
        activeCommonId: openedNew ? message.commonId : null,
        messages: next,
        messagesStatus: ChatSectionStatus.ready,
        threads: threads,
      ),
    );
    if (openedNew) {
      _bus.emit(ChatSocketEvent.join, {'commonId': message.commonId});
      _requestMessages(message.commonId);
    } else if (message.from != myId) {
      _bus.emit(ChatSocketEvent.read, {'commonId': message.commonId});
    }
  }

  void _onMessageEdited(Map<String, dynamic> payload) {
    final message = ChatMessage.fromDynamic(payload);
    if (message.isDeleted) {
      _safeEmit(state.copyWith(messages: state.messages.where((item) => item.id != message.id).toList()));
      return;
    }
    _safeEmit(state.copyWith(messages: [for (final item in state.messages) item.id == message.id ? message : item]));
  }

  void _onMessageDeleted(Map<String, dynamic> payload) {
    final message = ChatMessage.fromDynamic(payload);
    _safeEmit(
      state.copyWith(
        messages: state.messages.where((item) => item.id != message.id).toList(),
        clearEditing: state.editingId == message.id,
        clearReply: state.replyTo?.id == message.id,
      ),
    );
  }

  void _onInboxUpdated(Map<String, dynamic> payload) {
    final commonId = payload['commonId']?.toString();
    if (commonId != null && commonId == state.activeCommonId) {
      _safeEmit(
        state.copyWith(
          threads: [
            for (final row in state.threads)
              if (row.commonId == commonId) row.copyWith(unreadCount: 0) else row,
          ],
        ),
      );
      _bus.emit(ChatSocketEvent.read, {'commonId': commonId});
    }
    if (state.pane == ChatPane.contacts) loadContacts(state.contactQuery);
  }

  void _onStopped(Map<String, dynamic> payload) {
    final commonId = payload['commonId']?.toString();
    if (chatIsGroupCommonId(commonId)) return;
    final reason = payload['stopReason']?.toString() ?? 'GUARD_SITE_CHANGED';
    if (commonId != null && commonId == state.activeCommonId) {
      _safeEmit(state.copyWith(isStopped: true, stopReason: reason));
    }
  }

  void _onResumed(Map<String, dynamic> payload) {
    final commonId = payload['commonId']?.toString();
    _safeEmit(
      state.copyWith(
        isStopped: commonId != null && commonId == state.activeCommonId ? false : state.isStopped,
        clearStopReason: commonId != null && commonId == state.activeCommonId,
        threads: [
          for (final row in state.threads)
            if (row.commonId == commonId) row.copyWith(isStopped: false, clearStopReason: true) else row,
        ],
      ),
    );
  }

  void _onCleared(Map<String, dynamic> payload) {
    final commonId = payload['commonId']?.toString();
    if (commonId != null && commonId == state.activeCommonId) {
      _safeEmit(state.copyWith(messages: const [], messagesStatus: ChatSectionStatus.ready));
    }
  }

  void _onConversationDeleted(Map<String, dynamic> payload) {
    final commonId = payload['commonId']?.toString();
    if (commonId == null) return;
    if (commonId == state.activeCommonId) {
      messageController.clear();
      _deleteUnsentUploads(state.pendingMedia);
      _safeEmit(
        state.copyWith(
          pane: ChatPane.inbox,
          clearCommonId: true,
          clearPeer: true,
          clearGroup: true,
          isGroupAdmin: false,
          messages: const [],
          clearEditing: true,
          clearReply: true,
          pendingMedia: const [],
          threads: state.threads.where((row) => row.commonId != commonId).toList(),
        ),
      );
      return;
    }
    _safeEmit(state.copyWith(threads: state.threads.where((row) => row.commonId != commonId).toList()));
  }

  void _onError(Map<String, dynamic> payload) {
    final event = payload['event']?.toString() ?? '';
    final message = payload['message']?.toString();
    if (event == ChatSocketEvent.getInbox && state.threads.isEmpty) {
      _inboxTimeout?.cancel();
      _safeEmit(state.copyWith(inboxStatus: ChatSectionStatus.error));
    } else if (event == ChatSocketEvent.getContacts) {
      _contactsTimeout?.cancel();
      final request = _contactRequests.isEmpty ? null : _contactRequests.removeAt(0);
      if (request != null && request.generation != _contactGeneration) return;
      if (state.contacts.isEmpty) {
        _safeEmit(state.copyWith(contactsStatus: ChatSectionStatus.error, contactsLoadingMore: false));
      } else {
        _safeEmit(state.copyWith(contactsLoadingMore: false));
      }
    } else if (event == ChatSocketEvent.getMessages && state.messages.isEmpty) {
      _messagesTimeout?.cancel();
      _safeEmit(state.copyWith(messagesStatus: ChatSectionStatus.error));
    } else if (event == ChatSocketEvent.openConversation) {
      if (_groupChatReturn != null) {
        _restoreGroupInfo();
      } else {
        _safeEmit(state.copyWith(pane: ChatPane.contacts, messagesStatus: ChatSectionStatus.error));
      }
    } else if (event == ChatSocketEvent.getGroupEligibleContacts) {
      _eligibleTimeout?.cancel();
      final request = _eligibleRequests.isEmpty ? null : _eligibleRequests.removeAt(0);
      if (request != null && request.generation != _eligibleGeneration) return;
      _safeEmit(
        state.copyWith(
          eligibleStatus: state.eligibleContacts.isEmpty ? ChatSectionStatus.error : state.eligibleStatus,
          eligibleLoadingMore: false,
        ),
      );
    } else if (event == ChatSocketEvent.getGroupMembers) {
      _membersTimeout?.cancel();
      _safeEmit(state.copyWith(groupMembersStatus: ChatSectionStatus.error));
    } else if (event == ChatSocketEvent.createGroup ||
        event == ChatSocketEvent.updateGroup ||
        event == ChatSocketEvent.addGroupMembers) {
      _replacedGroupImageKey = null;
      _safeEmit(state.copyWith(submittingGroup: false));
    }
    if (event == ChatSocketEvent.send || event == ChatSocketEvent.reply) {
      _safeEmit(state.copyWith(messages: state.messages.where((item) => !item.id.startsWith('local-')).toList()));
    }
    if (message != null && message.isNotEmpty) _toast(message);
  }

  bool _sameOutgoing(ChatMessage local, ChatMessage incoming) {
    if (!local.id.startsWith('local-') || local.from != incoming.from || local.msgType != incoming.msgType) {
      return false;
    }
    if (local.media.isNotEmpty || incoming.media.isNotEmpty) {
      final localKeys = local.media.map((item) => _storedMediaKey(item.media)).toList()..sort();
      final incomingKeys = incoming.media.map((item) => _storedMediaKey(item.media)).toList()..sort();
      if (localKeys.length != incomingKeys.length || localKeys.isEmpty) return false;
      for (var i = 0; i < localKeys.length; i++) {
        if (localKeys[i] != incomingKeys[i]) return false;
      }
      return true;
    }
    if (local.msgType == ChatMessageType.location) {
      return local.latitude == incoming.latitude && local.longitude == incoming.longitude;
    }
    return local.text.trim() == incoming.text.trim();
  }

  String _storedMediaKey(String value) => value.trim().replaceFirst(RegExp(r'^/'), '');

  void _restoreGroupInfo() {
    final saved = _groupChatReturn;
    _groupChatReturn = null;
    if (saved == null) return;
    final current = state.activeCommonId;
    if (current != null && current.isNotEmpty && current != saved.commonId) {
      _bus.emit(ChatSocketEvent.leave, {'commonId': current});
    }
    messageController.clear();
    _deleteUnsentUploads(state.pendingMedia);
    _safeEmit(
      state.copyWith(
        pane: ChatPane.groupMembers,
        activeCommonId: saved.commonId,
        activeGroup: saved.group,
        clearPeer: true,
        isGroupAdmin: saved.isGroupAdmin,
        isStopped: false,
        clearStopReason: true,
        messages: const [],
        messagesStatus: ChatSectionStatus.loading,
        clearEditing: true,
        clearReply: true,
        pendingMedia: const [],
        clearPendingLocation: true,
      ),
    );
    _requestMessages(saved.commonId);
  }

  void _closeThread() {
    _groupChatReturn = null;
    _leaveActive();
    messageController.clear();
    _deleteUnsentUploads(state.pendingMedia);
    _safeEmit(
      state.copyWith(
        pane: ChatPane.inbox,
        clearCommonId: true,
        clearPeer: true,
        clearGroup: true,
        isGroupAdmin: false,
        isStopped: false,
        clearStopReason: true,
        messages: const [],
        clearEditing: true,
        clearReply: true,
        pendingMedia: const [],
        clearPendingLocation: true,
        messagesStatus: ChatSectionStatus.loading,
      ),
    );
  }

  void _deleteReplacedGroupImage(String? newImage) {
    final previous = _replacedGroupImageKey;
    _replacedGroupImageKey = null;
    final current = (previous ?? '').trim();
    if (current.isEmpty || current == (newImage ?? '').trim()) return;
    final thumbnail = thumbnailUrlFor(current);
    unawaited(
      _amazonRepository.deleteUploadedFiles([current, if (thumbnail != null && thumbnail != current) thumbnail]),
    );
  }

  void _deleteUnsentUploads(List<PendingChatMedia> items) {
    final keys = <String>{
      for (final item in items) ...[
        if ((item.uploadedPath ?? '').trim().isNotEmpty) item.uploadedPath!.trim(),
        if ((item.thumbnail ?? '').trim().isNotEmpty) item.thumbnail!.trim(),
      ],
    };
    if (keys.isEmpty) return;
    unawaited(_amazonRepository.deleteUploadedFiles(keys.toList()));
  }

  void _leaveActive() {
    final commonId = state.activeCommonId;
    if (commonId == null || commonId.isEmpty) return;
    _bus.emit(ChatSocketEvent.leave, {'commonId': commonId});
  }

  void _armTimeout(Timer? current, void Function(Timer timer) store, VoidCallback onFire) {
    current?.cancel();
    store(Timer(const Duration(seconds: 12), onFire));
  }

  void _toast(String message) {
    _safeEmit(state.copyWith(toastMessage: message, toastTick: state.toastTick + 1));
  }

  void openCreateGroup() {
    if (!canCreateGroup) return;
    groupNameController.clear();
    groupDescriptionController.clear();
    _safeEmit(
      state.copyWith(
        pane: ChatPane.createGroup,
        eligibleQuery: '',
        eligibleContacts: const [],
        eligibleStatus: ChatSectionStatus.loading,
        eligiblePage: 1,
        eligibleHasMore: true,
        selectedMemberIds: const [],
        submittingGroup: false,
        clearGroupNameError: true,
        clearGroupMembersError: true,
      ),
    );
    loadEligibleContacts('');
  }

  void onEligibleSearchChanged(String value) {
    _contactSearchDebounce?.cancel();
    _contactSearchDebounce = Timer(const Duration(milliseconds: 350), () => loadEligibleContacts(value));
  }

  void loadEligibleContacts([String? search]) {
    final query = search ?? state.eligibleQuery;
    final generation = ++_eligibleGeneration;
    _eligibleRequests.add((generation: generation, page: 1, query: query.trim()));
    _safeEmit(
      state.copyWith(
        eligibleQuery: query,
        eligibleStatus: ChatSectionStatus.loading,
        eligibleContacts: const [],
        eligiblePage: 1,
        eligibleHasMore: true,
        eligibleLoadingMore: false,
      ),
    );
    _requestEligible(page: 1, query: query);
  }

  void loadMoreEligibleContacts() {
    if (state.eligibleLoadingMore || !state.eligibleHasMore || state.eligibleStatus != ChatSectionStatus.ready) return;
    if (_eligibleRequests.isNotEmpty) return;
    final page = state.eligiblePage + 1;
    _eligibleRequests.add((generation: _eligibleGeneration, page: page, query: state.eligibleQuery.trim()));
    _safeEmit(state.copyWith(eligibleLoadingMore: true));
    _requestEligible(page: page, query: state.eligibleQuery);
  }

  void toggleMember(String id) {
    if (id.isEmpty) return;
    final selected = [...state.selectedMemberIds];
    if (!selected.remove(id)) selected.add(id);
    _safeEmit(state.copyWith(selectedMemberIds: selected, clearGroupMembersError: true));
  }

  void submitCreateGroup() {
    final name = groupNameController.text.trim();
    final description = groupDescriptionController.text.trim();
    var nameError = _groupNameError(name);
    String? membersError;
    if (state.selectedMemberIds.isEmpty) membersError = 'group_min_members';
    if (description.length > groupDescriptionMax) nameError ??= 'group_description_max';
    if (nameError != null || membersError != null) {
      _safeEmit(
        state.copyWith(
          groupNameError: nameError,
          clearGroupNameError: nameError == null,
          groupMembersError: membersError,
          clearGroupMembersError: membersError == null,
        ),
      );
      return;
    }
    _safeEmit(state.copyWith(submittingGroup: true, clearGroupNameError: true, clearGroupMembersError: true));
    _bus.emit(ChatSocketEvent.createGroup, {
      'name': name,
      if (description.isNotEmpty) 'description': description,
      'memberIds': state.selectedMemberIds,
    });
  }

  void openGroupMembers() {
    final commonId = state.activeCommonId;
    if (commonId == null || !state.isGroupChat) return;
    _safeEmit(state.copyWith(pane: ChatPane.groupMembers, groupMembersStatus: ChatSectionStatus.loading));
    _requestGroupMembers(commonId);
  }

  void openAddMembers() {
    if (!state.isGroupAdmin) return;
    _safeEmit(
      state.copyWith(
        pane: ChatPane.addMembers,
        eligibleQuery: '',
        eligibleContacts: const [],
        eligibleStatus: ChatSectionStatus.loading,
        selectedMemberIds: const [],
        submittingGroup: false,
        clearGroupMembersError: true,
      ),
    );
    loadEligibleContacts('');
  }

  void submitAddMembers() {
    final commonId = state.activeCommonId;
    if (commonId == null || state.selectedMemberIds.isEmpty) {
      _safeEmit(state.copyWith(groupMembersError: 'group_min_members'));
      return;
    }
    _safeEmit(state.copyWith(submittingGroup: true, clearGroupMembersError: true));
    _bus.emit(ChatSocketEvent.addGroupMembers, {'commonId': commonId, 'memberIds': state.selectedMemberIds});
  }

  void removeGroupMember(String memberId) {
    final commonId = state.activeCommonId;
    if (commonId == null || memberId.isEmpty || !state.isGroupAdmin) return;
    _bus.emit(ChatSocketEvent.removeGroupMember, {'commonId': commonId, 'memberId': memberId});
  }

  void leaveGroup() {
    final commonId = state.activeCommonId;
    if (commonId == null || state.isGroupAdmin) return;
    _bus.emit(ChatSocketEvent.leaveGroup, {'commonId': commonId});
  }

  void deleteGroup() {
    final commonId = state.activeCommonId;
    if (commonId == null || !state.isGroupAdmin) return;
    _bus.emit(ChatSocketEvent.deleteGroup, {'commonId': commonId});
  }

  void openEditGroup() {
    final group = state.activeGroup;
    if (group == null || !state.isGroupAdmin) return;
    groupNameController.text = group.name;
    groupDescriptionController.text = group.description ?? '';
    _safeEmit(
      state.copyWith(
        pane: ChatPane.editGroup,
        groupImagePath: group.image,
        clearGroupImage: group.image == null,
        clearGroupImageLocal: true,
        submittingGroup: false,
        clearGroupNameError: true,
      ),
    );
  }

  Future<void> pickGroupImage() async {
    final file = await ImagePicker().pickImage(source: ImageSource.gallery, imageQuality: 85);
    if (file == null) return;
    final size = await file.length();
    if (size > maxImageBytes) {
      _toast('too_large:${(maxImageBytes / (1024 * 1024)).round()}');
      return;
    }
    _safeEmit(state.copyWith(groupImageLocalPath: file.path));
  }

  void clearGroupImage() {
    _safeEmit(state.copyWith(clearGroupImage: true, clearGroupImageLocal: true));
  }

  Future<void> submitEditGroup() async {
    final commonId = state.activeCommonId;
    if (commonId == null) return;
    final name = groupNameController.text.trim();
    final description = groupDescriptionController.text.trim();
    final nameError =
        _groupNameError(name) ?? (description.length > groupDescriptionMax ? 'group_description_max' : null);
    if (nameError != null) {
      _safeEmit(state.copyWith(groupNameError: nameError));
      return;
    }
    _safeEmit(state.copyWith(submittingGroup: true, clearGroupNameError: true));
    var image = state.groupImagePath;
    final local = state.groupImageLocalPath;
    if (local != null && local.isNotEmpty) {
      try {
        final uploaded = await _amazonRepository.uploadUserFilesToS3(
          files: [XFile(local, name: local.split('/').last)],
          folderType: 'profile',
        );
        if (uploaded.isEmpty) {
          _toast('upload_failed');
          _safeEmit(state.copyWith(submittingGroup: false));
          return;
        }
        image = uploaded.first.filename;
      } catch (_) {
        _toast('upload_failed');
        _safeEmit(state.copyWith(submittingGroup: false));
        return;
      }
    }
    final previousImage = (state.activeGroup?.image ?? '').trim();
    final nextImage = (image ?? '').trim();
    if (previousImage.isNotEmpty && previousImage != nextImage) {
      _replacedGroupImageKey = previousImage;
    }
    _bus.emit(ChatSocketEvent.updateGroup, {
      'commonId': commonId,
      'name': name,
      'description': description,
      'image': image ?? '',
    });
  }

  List<ChatContact> visibleEligibleContacts() {
    final currentIds = state.groupMembers.map((member) => member.id).toSet();
    final hideCurrent = state.pane == ChatPane.addMembers;
    return [
      for (final contact in state.eligibleContacts)
        if (contact.id.isNotEmpty && contact.id != myId && (!hideCurrent || !currentIds.contains(contact.id))) contact,
    ];
  }

  void _requestEligible({required int page, required String query}) {
    _armTimeout(_eligibleTimeout, (timer) => _eligibleTimeout = timer, () {
      final request = _eligibleRequests.isEmpty ? null : _eligibleRequests.removeAt(0);
      if (request != null && request.generation != _eligibleGeneration) return;
      _safeEmit(
        state.copyWith(
          eligibleStatus: state.eligibleContacts.isEmpty ? ChatSectionStatus.error : state.eligibleStatus,
          eligibleLoadingMore: false,
        ),
      );
    });
    final trimmed = query.trim();
    _bus.emit(ChatSocketEvent.getGroupEligibleContacts, {
      if (trimmed.isNotEmpty) 'search': trimmed,
      'page': page,
      'limit': _eligiblePageSize,
    });
  }

  void _requestGroupMembers(String commonId) {
    _armTimeout(_membersTimeout, (timer) => _membersTimeout = timer, () {
      if (state.groupMembersStatus == ChatSectionStatus.loading) {
        _safeEmit(state.copyWith(groupMembersStatus: ChatSectionStatus.error));
      }
    });
    _bus.emit(ChatSocketEvent.getGroupMembers, {'commonId': commonId});
  }

  void _onGroupEligible(Map<String, dynamic> payload) {
    _eligibleTimeout?.cancel();
    final request = _eligibleRequests.isEmpty ? null : _eligibleRequests.removeAt(0);
    final incomingSearch = payload['search']?.toString().trim() ?? '';
    if (request != null && (request.generation != _eligibleGeneration || request.query != incomingSearch)) return;
    final page = request?.page ?? 1;
    final rows = payload['data'];
    final incoming = rows is List
        ? rows.map(ChatContact.fromDynamic).where((contact) => contact.id.isNotEmpty).toList()
        : <ChatContact>[];
    final meta = asStringKeyMap(payload['meta']);
    final total = int.tryParse('${meta['total']}') ?? incoming.length;
    final limit = int.tryParse('${meta['limit']}') ?? _eligiblePageSize;
    final contacts = page <= 1
        ? incoming
        : [
            ...state.eligibleContacts,
            for (final contact in incoming)
              if (!state.eligibleContacts.any((item) => item.id == contact.id)) contact,
          ];
    _safeEmit(
      state.copyWith(
        eligibleContacts: contacts,
        eligibleStatus: ChatSectionStatus.ready,
        eligiblePage: page,
        eligibleHasMore: incoming.isNotEmpty && page * limit < total,
        eligibleLoadingMore: false,
      ),
    );
  }

  void _onGroupMembers(Map<String, dynamic> payload) {
    _membersTimeout?.cancel();
    final groupRaw = payload['group'];
    final group = groupRaw == null ? state.activeGroup : ChatGroup.fromDynamic(groupRaw);
    final rows = payload['members'];
    final members = rows is List
        ? rows.map(ChatContact.fromDynamic).where((contact) => contact.id.isNotEmpty).toList()
        : <ChatContact>[];
    _safeEmit(
      state.copyWith(
        activeGroup: group,
        isGroupAdmin: payload['isGroupAdmin'] == true || group?.createdBy == myId,
        groupMembers: members,
        groupMembersStatus: ChatSectionStatus.ready,
        threads: _patchGroup(payload['commonId']?.toString() ?? group?.commonId, group),
      ),
    );
  }

  void _onGroupCreated(Map<String, dynamic> payload) {
    groupNameController.clear();
    groupDescriptionController.clear();
    _safeEmit(
      state.copyWith(
        pane: ChatPane.inbox,
        submittingGroup: false,
        selectedMemberIds: const [],
        clearGroupNameError: true,
        clearGroupMembersError: true,
      ),
    );
    _toast('group_created');
    loadInbox();
  }

  void _onGroupUpdated(Map<String, dynamic> payload) {
    final groupRaw = payload['group'];
    if (groupRaw == null) return;
    final group = ChatGroup.fromDynamic(groupRaw);
    final commonId = payload['commonId']?.toString() ?? group.commonId;
    final active = state.activeCommonId == commonId;
    if (payload['saved'] == true) {
      _safeEmit(
        state.copyWith(
          pane: active && state.pane == ChatPane.editGroup ? ChatPane.thread : state.pane,
          submittingGroup: false,
          activeGroup: active ? group : state.activeGroup,
          clearGroupNameError: true,
          threads: _patchGroup(commonId, group),
        ),
      );
      _toast('group_updated');
      _deleteReplacedGroupImage(group.image);
      return;
    }
    _safeEmit(state.copyWith(activeGroup: active ? group : state.activeGroup, threads: _patchGroup(commonId, group)));
  }

  void _onGroupDeleted(Map<String, dynamic> payload) {
    _closeRemovedGroup(payload['commonId']?.toString());
  }

  void _onGroupRemoved(Map<String, dynamic> payload) {
    _closeRemovedGroup(payload['commonId']?.toString());
    if (payload['left'] == true) _toast('group_left');
  }

  void _onGroupMembersUpdated(Map<String, dynamic> payload) {
    final commonId = payload['commonId']?.toString();
    final groupRaw = payload['group'];
    final group = groupRaw == null ? null : ChatGroup.fromDynamic(groupRaw);
    if (group != null) {
      _safeEmit(
        state.copyWith(
          activeGroup: commonId != null && commonId == state.activeCommonId ? group : state.activeGroup,
          threads: _patchGroup(commonId, group),
          submittingGroup: false,
        ),
      );
    } else {
      _safeEmit(state.copyWith(submittingGroup: false));
    }
    if (state.pane == ChatPane.addMembers && commonId != null && commonId == state.activeCommonId) {
      _safeEmit(state.copyWith(pane: ChatPane.groupMembers, selectedMemberIds: const []));
      _requestGroupMembers(commonId);
    } else if (state.pane == ChatPane.groupMembers && commonId != null && commonId == state.activeCommonId) {
      _requestGroupMembers(commonId);
    }
  }

  List<ChatThread> _patchGroup(String? commonId, ChatGroup? group) {
    if (commonId == null || commonId.isEmpty || group == null) return state.threads;
    return [
      for (final row in state.threads)
        if (row.commonId == commonId) row.copyWith(group: group, isGroupAdmin: group.createdBy == myId) else row,
    ];
  }

  void _closeRemovedGroup(String? commonId) {
    if (commonId == null || commonId.isEmpty) return;
    final viewing = state.activeCommonId == commonId;
    if (viewing) {
      messageController.clear();
      _deleteUnsentUploads(state.pendingMedia);
      _safeEmit(
        state.copyWith(
          pane: ChatPane.inbox,
          clearCommonId: true,
          clearPeer: true,
          clearGroup: true,
          isGroupAdmin: false,
          messages: const [],
          groupMembers: const [],
          clearEditing: true,
          clearReply: true,
          pendingMedia: const [],
          submittingGroup: false,
          threads: state.threads.where((row) => row.commonId != commonId).toList(),
        ),
      );
      return;
    }
    _safeEmit(state.copyWith(threads: state.threads.where((row) => row.commonId != commonId).toList()));
  }

  String? _groupNameError(String name) {
    if (name.isEmpty) return 'group_name_required';
    if (name.length < groupNameMin) return 'group_name_min';
    if (name.length > groupNameMax) return 'group_name_max';
    return null;
  }

  void _safeEmit(ChatState next) {
    if (!isClosed) emit(next);
  }

  Future<XFile?> _shrinkImage(XFile image) async {
    XFile? current = image;
    for (final quality in [60, 40, 25]) {
      final compressed = await _amazonRepository.convertImageToWebp(
        current ?? image,
        quality: quality,
        minWidth: 1600,
        minHeight: 1600,
      );
      if (compressed == null) return current;
      current = compressed;
      if (await compressed.length() <= maxImageBytes) return compressed;
    }
    return current;
  }

  String? _detectKind(String path, {String? name}) {
    final named = (name ?? '').trim();
    final probe = named.contains('.') ? named : path;
    final mime = lookupMimeType(probe) ?? lookupMimeType(path) ?? '';
    if (mime.startsWith('image/')) return 'image';
    if (mime.startsWith('video/')) return 'video';
    if (mime.startsWith('audio/')) return 'audio';
    if (mime == 'application/pdf') return 'pdf';
    if (mime == 'application/msword' ||
        mime == 'application/vnd.openxmlformats-officedocument.wordprocessingml.document') {
      return 'doc';
    }
    final ext = _extensionOf(probe);
    if (['jpg', 'jpeg', 'png', 'gif', 'webp', 'bmp'].contains(ext)) return 'image';
    if (_videoExtensions.contains(ext)) return 'video';
    if (['mp3', 'wav', 'ogg', 'm4a', 'aac'].contains(ext)) return 'audio';
    if (_pdfExtensions.contains(ext)) return 'pdf';
    if (_documentExtensions.contains(ext)) return 'doc';
    return null;
  }

  String _extensionOf(String value) {
    final clean = value.split('?').first;
    final dot = clean.lastIndexOf('.');
    if (dot < 0 || dot == clean.length - 1) return '';
    return clean.substring(dot + 1).toLowerCase();
  }
}
