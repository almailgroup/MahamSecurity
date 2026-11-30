import 'package:security_saas/src/utils/enum.dart';

class ChatMediaItem {
  const ChatMediaItem({required this.media, required this.name, this.thumbnail, this.caption});

  final String media;
  final String name;
  final String? thumbnail;
  final String? caption;

  factory ChatMediaItem.fromDynamic(dynamic raw) {
    final map = asStringKeyMap(raw);
    return ChatMediaItem(
      media: map['media']?.toString() ?? '',
      name: map['name']?.toString() ?? '',
      thumbnail: map['thumbnail']?.toString(),
      caption: map['caption']?.toString(),
    );
  }

  Map<String, dynamic> toPayload() => {
    'media': media,
    'name': name,
    'thumbnail': thumbnail,
    'caption': caption ?? '',
  };
}

class ChatReplyPreview {
  const ChatReplyPreview({this.id, this.from, this.text = '', this.msgType = ChatMessageType.text, this.media = const []});

  final String? id;
  final String? from;
  final String text;
  final ChatMessageType msgType;
  final List<ChatMediaItem> media;

  factory ChatReplyPreview.fromDynamic(dynamic raw) {
    final map = asStringKeyMap(raw);
    final data = asStringKeyMap(map['messageData']);
    return ChatReplyPreview(
      id: map['_id']?.toString(),
      from: map['from']?.toString(),
      text: data['msg']?.toString() ?? '',
      msgType: ChatMessageType.fromValue(_intValue(data['msgType'])),
      media: _mediaList(data['media']),
    );
  }
}

class ChatSystemEvent {
  const ChatSystemEvent({
    required this.kind,
    required this.actorId,
    this.actorName = '',
    this.targetIds = const [],
    this.targetNames = const [],
  });

  final String kind;
  final String actorId;
  final String actorName;
  final List<String> targetIds;
  final List<String> targetNames;

  factory ChatSystemEvent.fromDynamic(dynamic raw) {
    final map = asStringKeyMap(raw);
    return ChatSystemEvent(
      kind: map['kind']?.toString() ?? '',
      actorId: map['actorId']?.toString() ?? '',
      actorName: map['actorName']?.toString() ?? '',
      targetIds: _stringList(map['targetIds']),
      targetNames: _stringList(map['targetNames']),
    );
  }
}

class ChatMessage {
  const ChatMessage({
    required this.id,
    required this.from,
    required this.to,
    required this.commonId,
    this.fromName = '',
    this.fromProfileImage,
    this.text = '',
    this.msgType = ChatMessageType.text,
    this.media = const [],
    this.latitude,
    this.longitude,
    this.isDeleted = false,
    this.createdAt,
    this.editAt,
    this.canEdit,
    this.replyMsgId,
    this.reply,
    this.systemEvent,
  });

  final String id;
  final String from;
  final String to;
  final String commonId;
  final String fromName;
  final String? fromProfileImage;
  final String text;
  final ChatMessageType msgType;
  final List<ChatMediaItem> media;
  final double? latitude;
  final double? longitude;
  final bool isDeleted;
  final DateTime? createdAt;
  final DateTime? editAt;
  final bool? canEdit;
  final String? replyMsgId;
  final ChatReplyPreview? reply;
  final ChatSystemEvent? systemEvent;

  bool get isSystem => msgType == ChatMessageType.system || systemEvent != null;

  factory ChatMessage.fromDynamic(dynamic raw) {
    final map = asStringKeyMap(raw);
    final data = asStringKeyMap(map['messageData']);
    final replyRaw = map['replyMsg'];
    final systemRaw = data['systemEvent'];
    return ChatMessage(
      id: map['_id']?.toString() ?? '',
      from: map['from']?.toString() ?? '',
      to: map['to']?.toString() ?? '',
      commonId: map['commonId']?.toString() ?? '',
      fromName: map['fromName']?.toString() ?? '',
      fromProfileImage: _cleanMediaPath(map['fromProfileImage']),
      text: data['msg']?.toString() ?? '',
      msgType: ChatMessageType.fromValue(_intValue(data['msgType'])),
      media: _mediaList(data['media']),
      latitude: _coordinate(data['latitude']),
      longitude: _coordinate(data['longitude']),
      isDeleted: map['isDeleted'] == true,
      createdAt: DateTime.tryParse(map['createdAt']?.toString() ?? ''),
      editAt: DateTime.tryParse(map['editAt']?.toString() ?? ''),
      canEdit: map['canEdit'] is bool ? map['canEdit'] as bool : null,
      replyMsgId: map['replyMsgId']?.toString(),
      reply: replyRaw == null ? null : ChatReplyPreview.fromDynamic(replyRaw),
      systemEvent: systemRaw == null ? null : ChatSystemEvent.fromDynamic(systemRaw),
    );
  }
}

class ChatPendingLocation {
  const ChatPendingLocation({
    required this.latitude,
    required this.longitude,
    required this.address,
    this.accuracy,
  });

  final double latitude;
  final double longitude;
  final String address;
  final double? accuracy;

  String get messageText {
    final link = 'https://maps.google.com/?q=$latitude,$longitude';
    final place = address.trim();
    if (place.isEmpty) return link;
    return '$link\n$place';
  }

  @override
  bool operator ==(Object other) {
    return other is ChatPendingLocation &&
        other.latitude == latitude &&
        other.longitude == longitude &&
        other.address == address &&
        other.accuracy == accuracy;
  }

  @override
  int get hashCode => Object.hash(latitude, longitude, address, accuracy);
}

class ParsedChatLocation {
  const ParsedChatLocation({required this.latitude, required this.longitude, required this.address});

  final double latitude;
  final double longitude;
  final String address;
}

ParsedChatLocation? parseChatLocation(String text) {
  final match = RegExp(r'https://maps\.google\.com/\?q=(-?\d+(?:\.\d+)?),(-?\d+(?:\.\d+)?)').firstMatch(text);
  if (match == null) return null;
  final latitude = double.tryParse(match.group(1) ?? '');
  final longitude = double.tryParse(match.group(2) ?? '');
  if (latitude == null || longitude == null) return null;
  final address = text.replaceFirst(match.group(0)!, '').trim();
  return ParsedChatLocation(latitude: latitude, longitude: longitude, address: address);
}

class ChatContact {
  const ChatContact({
    required this.id,
    required this.name,
    this.email,
    this.mobile,
    this.profileImage,
    this.userType = 0,
    this.siteManagementName,
    this.isAdmin = false,
  });

  final String id;
  final String name;
  final String? email;
  final String? mobile;
  final String? profileImage;
  final int userType;
  final String? siteManagementName;
  final bool isAdmin;

  factory ChatContact.fromDynamic(dynamic raw) {
    final map = asStringKeyMap(raw);
    return ChatContact(
      id: map['_id']?.toString() ?? '',
      name: map['name']?.toString() ?? '',
      email: map['email']?.toString(),
      mobile: map['mobile']?.toString(),
      profileImage: _cleanMediaPath(map['profileImage']),
      userType: int.tryParse('${map['userType']}') ?? 0,
      siteManagementName: map['siteManagementName']?.toString(),
      isAdmin: map['isAdmin'] == true,
    );
  }
}

class ChatGroup {
  const ChatGroup({
    required this.id,
    required this.name,
    this.image,
    this.description,
    this.createdBy = '',
    this.companyId,
    this.commonId = '',
    this.memberCount = 0,
    this.memberIds = const [],
  });

  final String id;
  final String name;
  final String? image;
  final String? description;
  final String createdBy;
  final String? companyId;
  final String commonId;
  final int memberCount;
  final List<String> memberIds;

  ChatGroup copyWith({String? name, String? image, bool clearImage = false, String? description, bool clearDescription = false, int? memberCount}) {
    return ChatGroup(
      id: id,
      name: name ?? this.name,
      image: clearImage ? null : (image ?? this.image),
      description: clearDescription ? null : (description ?? this.description),
      createdBy: createdBy,
      companyId: companyId,
      commonId: commonId,
      memberCount: memberCount ?? this.memberCount,
      memberIds: memberIds,
    );
  }

  factory ChatGroup.fromDynamic(dynamic raw) {
    final map = asStringKeyMap(raw);
    final memberIds = _stringList(map['memberIds']);
    final parsedCount = int.tryParse('${map['memberCount']}');
    return ChatGroup(
      id: map['_id']?.toString() ?? '',
      name: map['name']?.toString() ?? '',
      image: _cleanMediaPath(map['image']),
      description: map['description']?.toString(),
      createdBy: map['createdBy']?.toString() ?? '',
      companyId: map['companyId']?.toString(),
      commonId: map['commonId']?.toString() ?? '',
      memberCount: parsedCount ?? memberIds.length,
      memberIds: memberIds,
    );
  }
}

class ChatThread {
  const ChatThread({
    required this.commonId,
    this.conversationType = 'direct',
    this.unreadCount = 0,
    this.isStopped = false,
    this.stopReason,
    this.peer,
    this.group,
    this.isGroupAdmin = false,
    this.lastMessage,
    this.updatedAt,
  });

  final String commonId;
  final String conversationType;
  final int unreadCount;
  final bool isStopped;
  final String? stopReason;
  final ChatContact? peer;
  final ChatGroup? group;
  final bool isGroupAdmin;
  final ChatMessage? lastMessage;
  final DateTime? updatedAt;

  bool get isGroup => conversationType == 'group' || group != null || commonId.startsWith('group_');

  bool get hasMessage {
    final last = lastMessage;
    if (last == null || last.isDeleted) return false;
    return last.text.trim().isNotEmpty || last.media.isNotEmpty || last.isSystem;
  }

  ChatThread copyWith({
    int? unreadCount,
    bool? isStopped,
    String? stopReason,
    bool clearStopReason = false,
    ChatMessage? lastMessage,
    DateTime? updatedAt,
    ChatGroup? group,
    bool clearGroup = false,
    bool? isGroupAdmin,
  }) {
    return ChatThread(
      commonId: commonId,
      conversationType: conversationType,
      unreadCount: unreadCount ?? this.unreadCount,
      isStopped: isStopped ?? this.isStopped,
      stopReason: clearStopReason ? null : (stopReason ?? this.stopReason),
      peer: peer,
      group: clearGroup ? null : (group ?? this.group),
      isGroupAdmin: isGroupAdmin ?? this.isGroupAdmin,
      lastMessage: lastMessage ?? this.lastMessage,
      updatedAt: updatedAt ?? this.updatedAt,
    );
  }

  factory ChatThread.fromDynamic(dynamic raw) {
    final map = asStringKeyMap(raw);
    final peerRaw = map['peer'];
    final groupRaw = map['group'];
    final lastRaw = map['lastMessage'];
    final commonId = map['commonId']?.toString() ?? '';
    return ChatThread(
      commonId: commonId,
      conversationType: map['conversationType']?.toString() ?? (commonId.startsWith('group_') ? 'group' : 'direct'),
      unreadCount: int.tryParse('${map['unreadCount']}') ?? 0,
      isStopped: map['isStopped'] == true,
      stopReason: map['stopReason']?.toString(),
      peer: peerRaw == null ? null : ChatContact.fromDynamic(peerRaw),
      group: groupRaw == null ? null : ChatGroup.fromDynamic(groupRaw),
      isGroupAdmin: map['isGroupAdmin'] == true,
      lastMessage: lastRaw == null ? null : ChatMessage.fromDynamic(lastRaw),
      updatedAt: DateTime.tryParse(map['updatedAt']?.toString() ?? ''),
    );
  }
}

class PendingChatMedia {
  const PendingChatMedia({
    required this.localPath,
    required this.name,
    required this.kind,
    this.uploadedPath,
    this.thumbnail,
  });

  final String localPath;
  final String name;
  final String kind;
  final String? uploadedPath;
  final String? thumbnail;

  PendingChatMedia copyWith({String? uploadedPath, String? thumbnail}) {
    return PendingChatMedia(
      localPath: localPath,
      name: name,
      kind: kind,
      uploadedPath: uploadedPath ?? this.uploadedPath,
      thumbnail: thumbnail ?? this.thumbnail,
    );
  }
}

Map<String, dynamic> asStringKeyMap(dynamic raw) {
  if (raw is Map) {
    return raw.map((key, value) => MapEntry(key.toString(), value));
  }
  return <String, dynamic>{};
}

List<ChatMediaItem> _mediaList(dynamic raw) {
  if (raw is! List) return const [];
  return raw.map(ChatMediaItem.fromDynamic).where((item) => item.media.isNotEmpty).toList();
}

List<String> _stringList(dynamic raw) {
  if (raw is! List) return const [];
  return raw.map((item) => item.toString()).where((item) => item.isNotEmpty).toList();
}

String? _cleanMediaPath(dynamic raw) {
  final value = raw?.toString().trim() ?? '';
  if (value.isEmpty || value == 'null' || value == 'undefined') return null;
  return value;
}

int? _intValue(dynamic raw) {
  if (raw is int) return raw;
  if (raw is num) return raw.round();
  final text = raw?.toString().trim() ?? '';
  if (text.isEmpty || text == 'null') return null;
  return int.tryParse(text.split('.').first);
}

double? _coordinate(dynamic raw) {
  if (raw == null) return null;
  final value = raw is num ? raw.toDouble() : double.tryParse(raw.toString());
  if (value == null || !value.isFinite) return null;
  return value;
}

bool chatIsGroupCommonId(String? commonId) => commonId != null && commonId.startsWith('group_');

ChatMessageType chatMsgTypeFromKind(String kind) {
  if (kind == 'video') return ChatMessageType.video;
  if (kind == 'audio') return ChatMessageType.audio;
  if (kind == 'pdf') return ChatMessageType.pdf;
  if (kind == 'doc') return ChatMessageType.document;
  return ChatMessageType.image;
}

bool chatIsVideoPath(String? nameOrPath, ChatMessageType? msgType) {
  if (msgType == ChatMessageType.video) return true;
  return RegExp(r'\.(mp4|webm|mov|mkv)(\?|$)', caseSensitive: false).hasMatch(nameOrPath ?? '');
}

bool chatIsAudioPath(String? nameOrPath, ChatMessageType? msgType) {
  if (msgType == ChatMessageType.audio) return true;
  return RegExp(r'\.(mp3|wav|ogg|m4a|aac)(\?|$)', caseSensitive: false).hasMatch(nameOrPath ?? '');
}

bool chatIsPdfPath(String? nameOrPath, ChatMessageType? msgType) {
  if (msgType == ChatMessageType.pdf) return true;
  return RegExp(r'\.pdf(\?|$)', caseSensitive: false).hasMatch(nameOrPath ?? '');
}

bool chatIsDocPath(String? nameOrPath, ChatMessageType? msgType) {
  if (msgType == ChatMessageType.document) return true;
  return RegExp(r'\.docx?(\?|$)', caseSensitive: false).hasMatch(nameOrPath ?? '');
}

bool chatIsImagePath(String? nameOrPath, ChatMessageType? msgType) {
  if (msgType == ChatMessageType.pdf || msgType == ChatMessageType.document) return false;
  if (msgType == ChatMessageType.image) return true;
  if (msgType == ChatMessageType.location) return false;
  if (chatIsVideoPath(nameOrPath, msgType) ||
      chatIsAudioPath(nameOrPath, msgType) ||
      chatIsPdfPath(nameOrPath, null) ||
      chatIsDocPath(nameOrPath, null)) {
    return false;
  }
  return RegExp(r'\.(jpe?g|png|gif|webp|bmp)(\?|$)', caseSensitive: false).hasMatch(nameOrPath ?? '');
}

String chatMediaUrl(String base, String? path) {
  if (path == null || path.isEmpty) return '';
  if (path.startsWith('http://') || path.startsWith('https://') || path.startsWith('blob:')) return path;
  final root = base.endsWith('/') ? base.substring(0, base.length - 1) : base;
  final clean = path.startsWith('/') ? path.substring(1) : path;
  return '$root/$clean';
}
