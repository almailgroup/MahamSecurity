import 'dart:io';
import 'package:device_info_plus/device_info_plus.dart';
import 'package:flutter/foundation.dart';

abstract interface class AppConstants {
  static final emailPatternRegExp = RegExp(r'^[A-Z0-9._%+-]+@[A-Z0-9.-]+\.(com|co|in)$', caseSensitive: false);
  /// Letters from any script, including vowel signs such as the one in રમેશ, plus spaces and dots.
  /// Digits and other special characters are rejected.
  static final namePatternRegExp = RegExp(r'^(?=.*\p{L})[\p{L}\p{M}\s.]+$', unicode: true);
  static final numbersOnlyRegExp = RegExp(r'^\d+$');
  static final alphabetsOnlyRegExp = RegExp(r'[\p{L}\p{M}\s]', unicode: true);
  static final dayLeaveRegex = RegExp(r'^\d+(\.[05])?$');
  static final containsAtLeastOneLetter = RegExp(r'\p{L}', unicode: true);

  static final passwordPatternRegExp = RegExp(
    r'^.*(?=.{8,255})((?=.*[!@#$%^&*_,.?’:;"]))(?=.*\d)((?=.*[A-Z]))((?=.*[a-z])).*$',
  );
  static final emojiPatternRegExp = RegExp(
    r'(\u00a9|\u00ae|[\u2000-\u3300]|\ud83c[\ud000-\udfff]|\ud83d[\ud000-\udfff]|\ud83e[\ud000-\udfff])',
  );
  static final isOnlyDigits = RegExp(r'^-?[0-9]+$');

  static const pageSize = 10;

  static const validOtpLength = 6;

  static const googleAuthenticatorPlayStore =
      'https://play.google.com/store/apps/details?id=com.google.android.apps.authenticator2';
  static const googleAuthenticatorAppStore = 'https://apps.apple.com/us/app/google-authenticator/id388497605';

  static const localDateFormat = 'dd/MM/yyyy';
  static const localTimeFormat = 'hh:mm a';
  static const localDateTimeFormat = '$localDateFormat $localTimeFormat';
  static const dateOfBirthFormat = 'yyyy/MM/dd';
  static const transactionsDateFormat = 'MMM dd, yyyy';
  static const supportDateFormat = 'MMM dd, yyyy';

  static const String playStoreUniversalLink = '';
  static const String appStoreUniversalLink = '';

  static const String playStoreDeepLink = '';
  static const String appStoreDeepLink = '';

  static Future<String?> get getDeviceUniqueName async {
    String? deviceIdentifier = '';
    DeviceInfoPlugin deviceInfo = DeviceInfoPlugin();

    if (kIsWeb) {
      WebBrowserInfo webInfo = await deviceInfo.webBrowserInfo;
      deviceIdentifier = '${webInfo.browserName.name} - ${webInfo.userAgent}';
    } else {
      if (Platform.isAndroid) {
        AndroidDeviceInfo androidInfo = await deviceInfo.androidInfo;
        deviceIdentifier = '${androidInfo.manufacturer}${androidInfo.model}';
      } else if (Platform.isIOS) {
        IosDeviceInfo iosInfo = await deviceInfo.iosInfo;
        deviceIdentifier = '${iosInfo.name}${iosInfo.model}';
      }
    }
    return deviceIdentifier;
  }

  static String googleMapKey = 'AIzaSyAA_DTZQIpCwUwf3nG6Q6VphUX7re0FuJk';
}

abstract class SupportTicketEvent {
  static const String supportSendMsg = 'supportSendMessage';
  static const String closeTicket = 'closeTicket';
  static const String joinSupportChat = 'joinSupportChat';
  static const String leaveSupportChat = 'leaveSupportChat';
}

abstract class SocketEvent {
  static const String forceLogout = 'forceLogout';
  static const String notificationCount = 'notificationCount';
  static const String notification = 'notification';
  static const String roleUpdated = 'roleUpdated';
  static const String getActiveSosAlerts = 'getActiveSosAlerts';
}

abstract class SocketOnEvent {
  static const String sosAlert = 'sosAlert';
}

abstract class ChatSocketEvent {
  static const String getInbox = 'chatGetInbox';
  static const String getContacts = 'chatGetContacts';
  static const String openConversation = 'chatOpenConversation';
  static const String join = 'joinChat';
  static const String leave = 'leaveChat';
  static const String getMessages = 'chatGetMessages';
  static const String read = 'chatRead';
  static const String send = 'chatSend';
  static const String reply = 'chatReply';
  static const String edit = 'chatEdit';
  static const String deleteMessage = 'chatDeleteMessage';
  static const String clear = 'chatClear';
  static const String deleteConversation = 'chatDeleteConversation';
  static const String getGroupEligibleContacts = 'chatGroupEligibleContacts';
  static const String createGroup = 'chatCreateGroup';
  static const String getGroupMembers = 'chatGetGroupMembers';
  static const String updateGroup = 'chatUpdateGroup';
  static const String addGroupMembers = 'chatAddGroupMembers';
  static const String removeGroupMember = 'chatRemoveGroupMember';
  static const String leaveGroup = 'chatLeaveGroup';
  static const String deleteGroup = 'chatDeleteGroup';

  static const String inbox = 'chatInbox';
  static const String contacts = 'chatContacts';
  static const String conversationOpened = 'chatConversationOpened';
  static const String messages = 'chatMessages';
  static const String message = 'chatMessage';
  static const String messageEdited = 'chatMessageEdited';
  static const String messageDeleted = 'chatMessageDeleted';
  static const String inboxUpdated = 'chatInboxUpdated';
  static const String conversationStopped = 'chatConversationStopped';
  static const String conversationResumed = 'chatConversationResumed';
  static const String readDone = 'chatReadDone';
  static const String error = 'chatError';
  static const String cleared = 'chatCleared';
  static const String conversationDeleted = 'chatConversationDeleted';
  static const String groupEligibleContacts = 'chatGroupEligibleContacts';
  static const String groupMembers = 'chatGroupMembers';
  static const String groupCreated = 'chatGroupCreated';
  static const String groupUpdated = 'chatGroupUpdated';
  static const String groupDeleted = 'chatGroupDeleted';
  static const String groupRemoved = 'chatGroupRemoved';
  static const String groupMembersUpdated = 'chatGroupMembersUpdated';

  static const List<String> incoming = [
    inbox,
    contacts,
    conversationOpened,
    messages,
    message,
    messageEdited,
    messageDeleted,
    inboxUpdated,
    conversationStopped,
    conversationResumed,
    readDone,
    error,
    cleared,
    conversationDeleted,
    groupEligibleContacts,
    groupMembers,
    groupCreated,
    groupUpdated,
    groupDeleted,
    groupRemoved,
    groupMembersUpdated,
  ];
}
