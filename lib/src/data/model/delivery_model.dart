import 'package:equatable/equatable.dart';

enum DeliveryOrigin {
  walkIn(1),
  expected(2);

  const DeliveryOrigin(this.value);

  final int value;

  static DeliveryOrigin? fromValue(int? value) {
    for (final item in DeliveryOrigin.values) {
      if (item.value == value) return item;
    }
    return null;
  }
}

enum DeliveryStatus {
  waitingForGuard(1),
  expected(2),
  received(3),
  approved(4),
  completed(5);

  const DeliveryStatus(this.value);

  final int value;

  static DeliveryStatus? fromValue(int? value) {
    for (final item in DeliveryStatus.values) {
      if (item.value == value) return item;
    }
    return null;
  }
}

enum DeliveryActivityAction {
  created(1),
  accepted(2),
  reminded(3),
  received(4),
  approved(5),
  completed(6),
  assigned(7);

  const DeliveryActivityAction(this.value);

  final int value;

  static DeliveryActivityAction? fromValue(int? value) {
    for (final item in DeliveryActivityAction.values) {
      if (item.value == value) return item;
    }
    return null;
  }
}

class DeliveryDocument extends Equatable {
  const DeliveryDocument({
    required this.fileUrl,
    this.name = '',
    this.description = '',
    this.type = '',
    this.size = 0,
  });

  final String name;
  final String description;
  final String type;
  final String fileUrl;
  final int size;

  bool get isImage => RegExp(r'\.(png|jpe?g|webp|gif)$', caseSensitive: false).hasMatch('$name $fileUrl');

  factory DeliveryDocument.fromJson(Map<String, dynamic> json) {
    return DeliveryDocument(
      name: json['name']?.toString() ?? '',
      description: json['description']?.toString() ?? '',
      type: json['type']?.toString() ?? '',
      fileUrl: (json['fileUrl'] ?? json['url'] ?? json['path'] ?? '').toString(),
      size: _asInt(json['size']),
    );
  }

  Map<String, dynamic> toJson() => {
    'name': name,
    'description': description,
    'type': type,
    'fileUrl': fileUrl,
    'size': size,
  };

  @override
  List<Object?> get props => [name, description, type, fileUrl, size];
}

class DeliveryPerson extends Equatable {
  const DeliveryPerson({required this.id, this.name = ''});

  final String id;
  final String name;

  factory DeliveryPerson.fromJson(Map<String, dynamic> json) {
    return DeliveryPerson(
      id: (json['_id'] ?? json['id'] ?? '').toString(),
      name: json['name']?.toString() ?? '',
    );
  }

  @override
  List<Object?> get props => [id, name];
}

class DeliveryTypeModel extends Equatable {
  const DeliveryTypeModel({required this.id, required this.title, this.isActive = 1});

  final String id;
  final Map<String, String> title;
  final int isActive;

  bool get isActiveStatus => isActive == 1;

  String titleFor(String languageCode) {
    final direct = title[languageCode] ?? title[languageCode.toLowerCase()];
    if (direct != null && direct.trim().isNotEmpty) return direct.trim();
    final english = title['en'];
    if (english != null && english.trim().isNotEmpty) return english.trim();
    for (final value in title.values) {
      if (value.trim().isNotEmpty) return value.trim();
    }
    return '';
  }

  factory DeliveryTypeModel.fromJson(Map<String, dynamic> json) {
    return DeliveryTypeModel(
      id: json['_id']?.toString() ?? '',
      title: _titleMap(json['title']),
      isActive: _asInt(json['isActive']),
    );
  }

  DeliveryTypeModel copyWith({String? id, Map<String, String>? title, int? isActive}) {
    return DeliveryTypeModel(
      id: id ?? this.id,
      title: title ?? this.title,
      isActive: isActive ?? this.isActive,
    );
  }

  @override
  List<Object?> get props => [id, title, isActive];
}

class DeliveryActivity extends Equatable {
  const DeliveryActivity({
    required this.action,
    this.comment = '',
    this.documents = const [],
    this.createdAt,
    this.actorType,
    this.actor,
  });

  final int action;
  final String comment;
  final List<DeliveryDocument> documents;
  final DateTime? createdAt;
  final int? actorType;
  final DeliveryPerson? actor;

  factory DeliveryActivity.fromJson(Map<String, dynamic> json) {
    return DeliveryActivity(
      action: _asInt(json['action']),
      comment: json['comment']?.toString() ?? '',
      documents: _documents(json['documents']),
      createdAt: DateTime.tryParse(json['createdAt']?.toString() ?? ''),
      actorType: json['actorType'] == null ? null : _asInt(json['actorType']),
      actor: _person(json['actorId']),
    );
  }

  @override
  List<Object?> get props => [action, comment, documents, createdAt, actorType, actor];
}

class DeliveryRecord extends Equatable {
  const DeliveryRecord({
    required this.id,
    required this.origin,
    required this.status,
    this.deliveryType,
    this.comment = '',
    this.expectedAt,
    this.createdAt,
    this.documents = const [],
    this.activities = const [],
    this.guard,
    this.site,
    this.createdBy,
    this.reminderCount = 0,
  });

  final String id;
  final int origin;
  final int status;
  final DeliveryTypeModel? deliveryType;
  final String comment;
  final DateTime? expectedAt;
  final DateTime? createdAt;
  final List<DeliveryDocument> documents;
  final List<DeliveryActivity> activities;
  final DeliveryPerson? guard;
  final DeliveryPerson? site;
  final DeliveryPerson? createdBy;
  final int reminderCount;

  bool get isWalkIn => origin == DeliveryOrigin.walkIn.value;

  factory DeliveryRecord.fromJson(Map<String, dynamic> json) {
    final typeValue = json['deliveryType'];
    DeliveryTypeModel? type;
    if (typeValue is Map<dynamic, dynamic>) {
      type = DeliveryTypeModel.fromJson(Map<String, dynamic>.from(typeValue));
    }
    return DeliveryRecord(
      id: json['_id']?.toString() ?? '',
      origin: _asInt(json['origin']),
      status: _asInt(json['status']),
      deliveryType: type,
      comment: json['comment']?.toString() ?? '',
      expectedAt: DateTime.tryParse(json['expectedAt']?.toString() ?? ''),
      createdAt: DateTime.tryParse(json['createdAt']?.toString() ?? ''),
      documents: _documents(json['documents']),
      activities: _activities(json['activities']),
      guard: _person(json['guardId']),
      site: _person(json['siteManagementId']),
      createdBy: _person(json['createdById']),
      reminderCount: _asInt(json['reminderCount']),
    );
  }

  @override
  List<Object?> get props => [
    id,
    origin,
    status,
    deliveryType,
    comment,
    expectedAt,
    createdAt,
    documents,
    activities,
    guard,
    site,
    createdBy,
    reminderCount,
  ];
}

int _asInt(dynamic value) {
  if (value is int) return value;
  if (value is num) return value.toInt();
  return int.tryParse(value?.toString() ?? '') ?? 0;
}

Map<String, String> _titleMap(dynamic value) {
  if (value is String && value.trim().isNotEmpty) return {'en': value.trim()};
  if (value is! Map<dynamic, dynamic>) return {};
  return value.map((key, item) => MapEntry(key.toString(), item?.toString() ?? ''));
}

DeliveryPerson? _person(dynamic value) {
  if (value is Map<dynamic, dynamic>) {
    final map = Map<String, dynamic>.from(value);
    return DeliveryPerson(id: map['_id']?.toString() ?? '', name: map['name']?.toString() ?? '');
  }
  final id = value?.toString() ?? '';
  if (id.isEmpty || id == 'null') return null;
  return DeliveryPerson(id: id);
}

List<DeliveryDocument> _documents(dynamic value) {
  if (value is! List) return const [];
  return value
      .whereType<Map<dynamic, dynamic>>()
      .map((item) => DeliveryDocument.fromJson(Map<String, dynamic>.from(item)))
      .where((item) => item.fileUrl.isNotEmpty)
      .toList();
}

List<DeliveryActivity> _activities(dynamic value) {
  if (value is! List) return const [];
  return value
      .whereType<Map<dynamic, dynamic>>()
      .map((item) => DeliveryActivity.fromJson(Map<String, dynamic>.from(item)))
      .toList();
}
