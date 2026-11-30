import 'package:intl/intl.dart';
import 'package:security_saas/src/localization/localization.dart';
import 'package:security_saas/src/presentation/ui/settings/option/chat/chat_models.dart';
import 'package:security_saas/src/utils/enum.dart';

const chatContactGroupOrder = <UserType>[
  UserType.guard,
  UserType.siteSupervisor,
  UserType.siteManagement,
  UserType.company,
  UserType.companyRole,
  UserType.admin,
  UserType.subAdmin,
];

String chatRoleLabel(int? userType, AppLocalizations l10n) {
  switch (UserType.fromValue(userType)) {
    case UserType.guard:
      return l10n.employee;
    case UserType.siteSupervisor:
      return l10n.siteSupervisor;
    case UserType.siteManagement:
      return l10n.sitesManagement;
    case UserType.company:
      return l10n.chatCompany;
    case UserType.companyRole:
      return l10n.companyRole;
    case UserType.admin:
      return l10n.admin;
    case UserType.subAdmin:
      return l10n.subAdmin;
    case null:
      return '';
  }
}

String chatGroupTitle(UserType type, AppLocalizations l10n) {
  switch (type) {
    case UserType.guard:
      return l10n.chatGuards;
    case UserType.siteSupervisor:
      return l10n.chatSiteSupervisors;
    case UserType.siteManagement:
      return l10n.sitesManagement;
    case UserType.company:
      return l10n.chatCompany;
    case UserType.companyRole:
      return l10n.chatCompanyRoles;
    case UserType.admin:
      return l10n.admin;
    case UserType.subAdmin:
      return l10n.subAdmin;
  }
}

String chatStoppedMessage({
  required String? stopReason,
  required int? myUserType,
  required int? peerUserType,
  required AppLocalizations l10n,
}) {
  final reason = stopReason ?? 'GUARD_SITE_CHANGED';
  if (reason == 'SITE_SUPERVISOR_UNASSIGNED') {
    if (myUserType == UserType.siteSupervisor.value) return l10n.chatStopSupervisorSelf;
    return l10n.chatStopSupervisor;
  }
  if (reason == 'USER_DEACTIVATED') return l10n.chatStopDeactivated;
  if (reason == 'USER_DELETED') return l10n.chatStopDeleted;
  if (myUserType == UserType.guard.value) return l10n.chatStopGuardSelf;
  return l10n.chatStopGuard;
}

String chatSystemEventText(ChatSystemEvent? event, String fallback, String myId, AppLocalizations l10n) {
  if (event == null || event.kind.isEmpty) return fallback;
  final you = l10n.chatYou;
  final actorName = event.actorName.trim();
  final actor = event.actorId == myId ? you : (actorName.isEmpty ? you : actorName);
  final targets = <String>[];
  for (var i = 0; i < event.targetNames.length; i++) {
    final id = i < event.targetIds.length ? event.targetIds[i] : null;
    if (id != null && id == myId) {
      targets.add(you);
      continue;
    }
    final name = event.targetNames[i].trim();
    targets.add(name.isEmpty ? you : name);
  }
  if (event.kind == 'member_added') return l10n.chatSystemMemberAdded(actor, targets.join(', '));
  if (event.kind == 'member_removed') return l10n.chatSystemMemberRemoved(actor, targets.isEmpty ? '' : targets.first);
  return l10n.chatSystemMemberLeft(actor);
}

String chatThreadPreview(ChatThread thread, int? myUserType, String myId, AppLocalizations l10n) {
  if (thread.isStopped && !thread.isGroup) {
    return chatStoppedMessage(
      stopReason: thread.stopReason,
      myUserType: myUserType,
      peerUserType: thread.peer?.userType,
      l10n: l10n,
    );
  }
  final last = thread.lastMessage;
  final text = last?.text.trim() ?? '';
  if (last != null && (last.isSystem || last.msgType == ChatMessageType.system)) {
    return chatSystemEventText(last.systemEvent, text, myId, l10n);
  }
  if (last?.msgType == ChatMessageType.location || parseChatLocation(text) != null) {
    final location = parseChatLocation(text);
    if (location != null && location.address.isNotEmpty) return location.address;
    if (text.isNotEmpty && location == null) return text;
    return l10n.location;
  }
  if (text.isNotEmpty) return text;
  switch (last?.msgType) {
    case ChatMessageType.pdf:
      return l10n.chatPdf;
    case ChatMessageType.document:
      return l10n.chatDocument;
    case ChatMessageType.video:
      return l10n.chatVideo;
    case ChatMessageType.audio:
      return l10n.chatAudio;
    case ChatMessageType.image:
      return l10n.chatPhoto;
    case ChatMessageType.multiple:
      return l10n.chatMedia;
    default:
      break;
  }
  if ((last?.media.length ?? 0) > 0) return l10n.chatMedia;
  if (thread.isGroup) return thread.group?.description?.trim() ?? '';
  return thread.peer?.email ?? '';
}

String chatTimeLabel(DateTime? value, AppLocalizations l10n) {
  if (value == null) return '';
  final local = value.toLocal();
  final now = DateTime.now();
  final today = DateTime(now.year, now.month, now.day);
  final day = DateTime(local.year, local.month, local.day);
  if (day == today) return DateFormat('h:mm a').format(local);
  if (day == today.subtract(const Duration(days: 1))) return l10n.yesterday;
  if (local.year == now.year) return DateFormat('MMM d').format(local);
  return DateFormat('MMM d, yyyy').format(local);
}

String chatDateChip(DateTime? value, AppLocalizations l10n) {
  if (value == null) return '';
  final local = value.toLocal();
  final now = DateTime.now();
  final today = DateTime(now.year, now.month, now.day);
  final day = DateTime(local.year, local.month, local.day);
  if (day == today) return l10n.today;
  if (day == today.subtract(const Duration(days: 1))) return l10n.yesterday;
  return DateFormat('MMM d, yyyy').format(local);
}

String chatMessageClock(DateTime? value) {
  if (value == null) return '';
  return DateFormat('h:mm a').format(value.toLocal());
}

String chatReplyLabel(ChatReplyPreview? reply, AppLocalizations l10n) {
  if (reply == null) return '';
  if (reply.msgType == ChatMessageType.location) {
    final location = parseChatLocation(reply.text);
    if (location != null && location.address.isNotEmpty) return location.address;
    final place = reply.text.trim();
    if (place.isNotEmpty && location == null) return place;
    return l10n.location;
  }
  final text = reply.text.trim();
  if (text.isNotEmpty) return text;
  final media = reply.media.isEmpty ? null : reply.media.first;
  if (media == null) return '';
  final name = media.name.isNotEmpty ? media.name : media.media;
  if (chatIsImagePath(name, reply.msgType)) return l10n.chatPhoto;
  if (chatIsVideoPath(name, reply.msgType)) return l10n.chatVideo;
  if (chatIsAudioPath(name, reply.msgType)) return l10n.chatAudio;
  if (chatIsPdfPath(name, reply.msgType)) return media.name.isNotEmpty ? media.name : l10n.chatPdf;
  if (chatIsDocPath(name, reply.msgType)) return media.name.isNotEmpty ? media.name : l10n.chatDocument;
  return l10n.chatMedia;
}
