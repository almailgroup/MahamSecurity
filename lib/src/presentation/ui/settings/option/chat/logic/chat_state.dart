import 'package:equatable/equatable.dart';
import 'package:security_saas/src/presentation/ui/settings/option/chat/chat_models.dart';

enum ChatPane { inbox, contacts, thread, createGroup, groupMembers, addMembers, editGroup }

enum ChatSectionStatus { loading, ready, error }

enum ChatInboxFilter { all, unread, groups, employee, supervisor, management, admin, subAdmin }

class ChatState extends Equatable {
  const ChatState({
    this.pane = ChatPane.inbox,
    this.inboxStatus = ChatSectionStatus.loading,
    this.contactsStatus = ChatSectionStatus.loading,
    this.messagesStatus = ChatSectionStatus.loading,
    this.threads = const [],
    this.inboxPage = 1,
    this.inboxHasMore = true,
    this.inboxLoadingMore = false,
    this.contacts = const [],
    this.contactsPage = 1,
    this.contactsHasMore = true,
    this.contactsLoadingMore = false,
    this.messages = const [],
    this.filter = ChatInboxFilter.all,
    this.inboxQuery = '',
    this.contactQuery = '',
    this.activeCommonId,
    this.activePeer,
    this.activeGroup,
    this.isGroupAdmin = false,
    this.isStopped = false,
    this.stopReason,
    this.editWindowMinutes = 15,
    this.editingId,
    this.replyTo,
    this.pendingMedia = const [],
    this.pendingLocation,
    this.uploading = false,
    this.connected = false,
    this.highlightedMessageId,
    this.scrollToMessageId,
    this.scrollTick = 0,
    this.toastMessage,
    this.toastTick = 0,
    this.eligibleContacts = const [],
    this.eligibleStatus = ChatSectionStatus.loading,
    this.eligibleQuery = '',
    this.eligiblePage = 1,
    this.eligibleHasMore = true,
    this.eligibleLoadingMore = false,
    this.selectedMemberIds = const [],
    this.groupMembers = const [],
    this.groupMembersStatus = ChatSectionStatus.loading,
    this.submittingGroup = false,
    this.groupNameError,
    this.groupMembersError,
    this.groupImagePath,
    this.groupImageLocalPath,
  });

  final ChatPane pane;
  final ChatSectionStatus inboxStatus;
  final ChatSectionStatus contactsStatus;
  final ChatSectionStatus messagesStatus;
  final List<ChatThread> threads;
  final int inboxPage;
  final bool inboxHasMore;
  final bool inboxLoadingMore;
  final List<ChatContact> contacts;
  final int contactsPage;
  final bool contactsHasMore;
  final bool contactsLoadingMore;
  final List<ChatMessage> messages;
  final ChatInboxFilter filter;
  final String inboxQuery;
  final String contactQuery;
  final String? activeCommonId;
  final ChatContact? activePeer;
  final ChatGroup? activeGroup;
  final bool isGroupAdmin;
  final bool isStopped;
  final String? stopReason;
  final int editWindowMinutes;
  final String? editingId;
  final ChatMessage? replyTo;
  final List<PendingChatMedia> pendingMedia;
  final ChatPendingLocation? pendingLocation;
  final bool uploading;
  final bool connected;
  final String? highlightedMessageId;
  final String? scrollToMessageId;
  final int scrollTick;
  final String? toastMessage;
  final int toastTick;
  final List<ChatContact> eligibleContacts;
  final ChatSectionStatus eligibleStatus;
  final String eligibleQuery;
  final int eligiblePage;
  final bool eligibleHasMore;
  final bool eligibleLoadingMore;
  final List<String> selectedMemberIds;
  final List<ChatContact> groupMembers;
  final ChatSectionStatus groupMembersStatus;
  final bool submittingGroup;
  final String? groupNameError;
  final String? groupMembersError;
  final String? groupImagePath;
  final String? groupImageLocalPath;

  bool get isGroupChat => activeGroup != null || chatIsGroupCommonId(activeCommonId);

  int get unreadTotal => threads.fold(0, (sum, thread) => sum + thread.unreadCount);

  ChatState copyWith({
    ChatPane? pane,
    ChatSectionStatus? inboxStatus,
    ChatSectionStatus? contactsStatus,
    ChatSectionStatus? messagesStatus,
    List<ChatThread>? threads,
    int? inboxPage,
    bool? inboxHasMore,
    bool? inboxLoadingMore,
    List<ChatContact>? contacts,
    int? contactsPage,
    bool? contactsHasMore,
    bool? contactsLoadingMore,
    List<ChatMessage>? messages,
    ChatInboxFilter? filter,
    String? inboxQuery,
    String? contactQuery,
    String? activeCommonId,
    bool clearCommonId = false,
    ChatContact? activePeer,
    bool clearPeer = false,
    ChatGroup? activeGroup,
    bool clearGroup = false,
    bool? isGroupAdmin,
    bool? isStopped,
    String? stopReason,
    bool clearStopReason = false,
    int? editWindowMinutes,
    String? editingId,
    bool clearEditing = false,
    ChatMessage? replyTo,
    bool clearReply = false,
    List<PendingChatMedia>? pendingMedia,
    ChatPendingLocation? pendingLocation,
    bool clearPendingLocation = false,
    bool? uploading,
    bool? connected,
    String? highlightedMessageId,
    bool clearHighlight = false,
    String? scrollToMessageId,
    bool clearScroll = false,
    int? scrollTick,
    String? toastMessage,
    int? toastTick,
    List<ChatContact>? eligibleContacts,
    ChatSectionStatus? eligibleStatus,
    String? eligibleQuery,
    int? eligiblePage,
    bool? eligibleHasMore,
    bool? eligibleLoadingMore,
    List<String>? selectedMemberIds,
    List<ChatContact>? groupMembers,
    ChatSectionStatus? groupMembersStatus,
    bool? submittingGroup,
    String? groupNameError,
    bool clearGroupNameError = false,
    String? groupMembersError,
    bool clearGroupMembersError = false,
    String? groupImagePath,
    bool clearGroupImage = false,
    String? groupImageLocalPath,
    bool clearGroupImageLocal = false,
  }) {
    return ChatState(
      pane: pane ?? this.pane,
      inboxStatus: inboxStatus ?? this.inboxStatus,
      contactsStatus: contactsStatus ?? this.contactsStatus,
      messagesStatus: messagesStatus ?? this.messagesStatus,
      threads: threads ?? this.threads,
      inboxPage: inboxPage ?? this.inboxPage,
      inboxHasMore: inboxHasMore ?? this.inboxHasMore,
      inboxLoadingMore: inboxLoadingMore ?? this.inboxLoadingMore,
      contacts: contacts ?? this.contacts,
      contactsPage: contactsPage ?? this.contactsPage,
      contactsHasMore: contactsHasMore ?? this.contactsHasMore,
      contactsLoadingMore: contactsLoadingMore ?? this.contactsLoadingMore,
      messages: messages ?? this.messages,
      filter: filter ?? this.filter,
      inboxQuery: inboxQuery ?? this.inboxQuery,
      contactQuery: contactQuery ?? this.contactQuery,
      activeCommonId: clearCommonId ? null : (activeCommonId ?? this.activeCommonId),
      activePeer: clearPeer ? null : (activePeer ?? this.activePeer),
      activeGroup: clearGroup ? null : (activeGroup ?? this.activeGroup),
      isGroupAdmin: isGroupAdmin ?? this.isGroupAdmin,
      isStopped: isStopped ?? this.isStopped,
      stopReason: clearStopReason ? null : (stopReason ?? this.stopReason),
      editWindowMinutes: editWindowMinutes ?? this.editWindowMinutes,
      editingId: clearEditing ? null : (editingId ?? this.editingId),
      replyTo: clearReply ? null : (replyTo ?? this.replyTo),
      pendingMedia: pendingMedia ?? this.pendingMedia,
      pendingLocation: clearPendingLocation ? null : (pendingLocation ?? this.pendingLocation),
      uploading: uploading ?? this.uploading,
      connected: connected ?? this.connected,
      highlightedMessageId: clearHighlight ? null : (highlightedMessageId ?? this.highlightedMessageId),
      scrollToMessageId: clearScroll ? null : (scrollToMessageId ?? this.scrollToMessageId),
      scrollTick: scrollTick ?? this.scrollTick,
      toastMessage: toastMessage ?? this.toastMessage,
      toastTick: toastTick ?? this.toastTick,
      eligibleContacts: eligibleContacts ?? this.eligibleContacts,
      eligibleStatus: eligibleStatus ?? this.eligibleStatus,
      eligibleQuery: eligibleQuery ?? this.eligibleQuery,
      eligiblePage: eligiblePage ?? this.eligiblePage,
      eligibleHasMore: eligibleHasMore ?? this.eligibleHasMore,
      eligibleLoadingMore: eligibleLoadingMore ?? this.eligibleLoadingMore,
      selectedMemberIds: selectedMemberIds ?? this.selectedMemberIds,
      groupMembers: groupMembers ?? this.groupMembers,
      groupMembersStatus: groupMembersStatus ?? this.groupMembersStatus,
      submittingGroup: submittingGroup ?? this.submittingGroup,
      groupNameError: clearGroupNameError ? null : (groupNameError ?? this.groupNameError),
      groupMembersError: clearGroupMembersError ? null : (groupMembersError ?? this.groupMembersError),
      groupImagePath: clearGroupImage ? null : (groupImagePath ?? this.groupImagePath),
      groupImageLocalPath: clearGroupImageLocal ? null : (groupImageLocalPath ?? this.groupImageLocalPath),
    );
  }

  @override
  List<Object?> get props => [
    pane,
    inboxStatus,
    contactsStatus,
    messagesStatus,
    threads,
    inboxPage,
    inboxHasMore,
    inboxLoadingMore,
    contacts,
    contactsPage,
    contactsHasMore,
    contactsLoadingMore,
    messages,
    filter,
    inboxQuery,
    contactQuery,
    activeCommonId,
    activePeer,
    activeGroup,
    isGroupAdmin,
    isStopped,
    stopReason,
    editWindowMinutes,
    editingId,
    replyTo,
    pendingMedia,
    pendingLocation,
    uploading,
    connected,
    highlightedMessageId,
    scrollToMessageId,
    scrollTick,
    toastMessage,
    toastTick,
    eligibleContacts,
    eligibleStatus,
    eligibleQuery,
    eligiblePage,
    eligibleHasMore,
    eligibleLoadingMore,
    selectedMemberIds,
    groupMembers,
    groupMembersStatus,
    submittingGroup,
    groupNameError,
    groupMembersError,
    groupImagePath,
    groupImageLocalPath,
  ];
}
