import 'package:equatable/equatable.dart';
import 'package:security_saas/src/utils/enum.dart';

class AssetPhotoModel extends Equatable {
  const AssetPhotoModel({required this.name, this.fileUrl, this.fileType, this.fileSize, this.thumbnail});

  final String name;
  final String? fileUrl;
  final String? fileType;
  final int? fileSize;
  final String? thumbnail;

  String? get path => fileUrl;

  factory AssetPhotoModel.fromJson(Map<String, dynamic> json) {
    return AssetPhotoModel(
      name: (json['name'] as String?)?.trim() ?? '',
      fileUrl: json['fileUrl'] as String? ?? json['path'] as String?,
      fileType: json['fileType'] as String? ?? json['type'] as String?,
      fileSize: _parseInt(json['fileSize'] ?? json['size']),
      thumbnail: json['thumbnail'] as String?,
    );
  }

  Map<String, dynamic> toJson() {
    return {
      'name': name,
      'fileUrl': fileUrl,
      'fileType': fileType,
      'fileSize': fileSize,
      if (thumbnail != null) 'thumbnail': thumbnail,
    };
  }

  @override
  List<Object?> get props => [name, fileUrl, fileType, fileSize, thumbnail];

  static int? _parseInt(dynamic value) {
    if (value is int) return value;
    if (value is num) return value.toInt();
    if (value is String) return int.tryParse(value);
    return null;
  }
}

class AssetHistoryModel extends Equatable {
  const AssetHistoryModel({
    required this.id,
    this.action,
    this.createdAt,
    this.actorName,
    this.fromGuardName,
    this.fromSupervisorName,
    this.fromSiteName,
    this.toGuardName,
    this.toSupervisorName,
    this.toSiteName,
    this.fromStatus,
    this.toStatus,
    this.notes,
  });

  final String id;
  final String? action;
  final DateTime? createdAt;
  final String? actorName;
  final String? fromGuardName;
  final String? fromSupervisorName;
  final String? fromSiteName;
  final String? toGuardName;
  final String? toSupervisorName;
  final String? toSiteName;
  final int? fromStatus;
  final int? toStatus;
  final String? notes;

  String get fromParty => _partyName(fromGuardName, fromSupervisorName, fromSiteName);

  String get toParty => _partyName(toGuardName, toSupervisorName, toSiteName);

  /// Holder change, matching the web timeline: "From → To", or whichever side exists.
  String get movement {
    final fromName = fromParty;
    final toName = toParty;
    if (fromName.isNotEmpty && toName.isNotEmpty) return '$fromName → $toName';
    if (toName.isNotEmpty) return toName;
    return fromName;
  }

  factory AssetHistoryModel.fromJson(Map<String, dynamic> json) {
    return AssetHistoryModel(
      id: (json['_id'] ?? json['id'] ?? '').toString(),
      action: _historyText(json['action']),
      createdAt: _parseDateTime(json['createdAt']),
      actorName: _historyText(json['actorName']) ?? _historyText(json['actorId']),
      fromGuardName: _historyText(json['fromGuardName']) ?? _historyText(json['fromGuardId']),
      fromSupervisorName: _historyText(json['fromSupervisorName']) ?? _historyText(json['fromSupervisorId']),
      fromSiteName: _historyText(json['fromSiteName']) ?? _historyText(json['fromSiteId']),
      toGuardName: _historyText(json['toGuardName']) ?? _historyText(json['toGuardId']),
      toSupervisorName: _historyText(json['toSupervisorName']) ?? _historyText(json['toSupervisorId']),
      toSiteName: _historyText(json['toSiteName']) ?? _historyText(json['toSiteId']),
      fromStatus: _parseHistoryStatus(json['fromStatus']),
      toStatus: _parseHistoryStatus(json['toStatus']),
      notes: _historyText(json['notes']),
    );
  }

  static String? _historyText(dynamic value) {
    if (value == null) return null;
    if (value is String) {
      final text = value.trim();
      return text.isEmpty ? null : text;
    }
    if (value is Map) {
      return _historyText(value['name'] ?? value['title']);
    }
    return null;
  }

  static String _partyName(String? guard, String? supervisor, String? site) {
    final guardName = guard?.trim() ?? '';
    if (guardName.isNotEmpty) return guardName;
    final supervisorName = supervisor?.trim() ?? '';
    if (supervisorName.isNotEmpty) return supervisorName;
    return site?.trim() ?? '';
  }

  static int? _parseHistoryStatus(dynamic value) {
    if (value is int) return value;
    if (value is num) return value.toInt();
    if (value is String) return int.tryParse(value);
    return null;
  }

  @override
  List<Object?> get props => [
    id,
    action,
    createdAt,
    actorName,
    fromGuardName,
    fromSupervisorName,
    fromSiteName,
    toGuardName,
    toSupervisorName,
    toSiteName,
    fromStatus,
    toStatus,
    notes,
  ];
}

DateTime? _parseDateTime(dynamic value) {
  if (value is DateTime) return value;
  if (value is String && value.isNotEmpty) return DateTime.tryParse(value);
  return null;
}

class AssetActiveAssignmentModel extends Equatable {
  const AssetActiveAssignmentModel({required this.batchId, this.lineId, this.level, this.batchStatus});

  final String batchId;
  final String? lineId;
  final int? level;
  final int? batchStatus;

  bool get isReturnable {
    if (batchId.isEmpty) return false;
    final status = AssetAssignmentBatchStatus.fromValue(batchStatus);
    return status?.isReturnable ?? true;
  }

  factory AssetActiveAssignmentModel.fromJson(Map<String, dynamic> json) {
    return AssetActiveAssignmentModel(
      batchId: _parseId(json['batchId']),
      lineId: _parseId(json['lineId']).isEmpty ? null : _parseId(json['lineId']),
      level: json['level'] is int ? json['level'] as int : int.tryParse('${json['level'] ?? ''}'),
      batchStatus: json['batchStatus'] is int
          ? json['batchStatus'] as int
          : int.tryParse('${json['batchStatus'] ?? ''}'),
    );
  }

  @override
  List<Object?> get props => [batchId, lineId, level, batchStatus];
}

String _parseId(dynamic value) {
  if (value == null) return '';
  if (value is String) return value;
  if (value is Map) return (value['_id'] ?? value['id'] ?? '').toString();
  return value.toString();
}

String? _optionalId(dynamic value) {
  final id = _parseId(value).trim();
  if (id.isEmpty || id == 'null') return null;
  return id;
}

String? _siteIdFromJson(Map<String, dynamic> json) {
  final direct = _optionalId(json['currentSiteId']);
  if (direct != null) return direct;
  final sites = json['currentSiteIds'];
  if (sites is List && sites.isNotEmpty) return _optionalId(sites.first);
  return null;
}

class AssetModel extends Equatable {
  const AssetModel({
    required this.id,
    this.name,
    this.serialNumber,
    this.categoryId,
    this.categoryName,
    this.condition,
    this.description,
    this.photos = const [],
    this.status,
    this.currentGuardId,
    this.currentGuardName,
    this.currentSupervisorId,
    this.currentSupervisorName,
    this.currentSiteId,
    this.currentSiteName,
    this.isActive,
    this.addedByName,
    this.createdAt,
    this.activeAssignment,
    this.activeAssignmentLevel,
    this.history = const [],
    this.apiCanReturn,
  });

  final String id;
  final String? name;
  final String? serialNumber;
  final String? categoryId;
  final String? categoryName;
  final int? condition;
  final String? description;
  final List<AssetPhotoModel> photos;
  final int? status;
  final String? currentGuardId;
  final String? currentGuardName;
  final String? currentSupervisorId;
  final String? currentSupervisorName;
  final String? currentSiteId;
  final String? currentSiteName;
  final int? isActive;
  final String? addedByName;
  final DateTime? createdAt;
  final AssetActiveAssignmentModel? activeAssignment;
  final int? activeAssignmentLevel;
  final List<AssetHistoryModel> history;
  final bool? apiCanReturn;

  bool get isActiveStatus => isActive == 1;

  bool get isAvailable => status == 1;

  bool get isWithSite => status == 3;

  bool get isWithEmployee => status == 4;

  /// Company can reassign an asset held by a site supervisor or an employee.
  /// A site supervisor can reassign only an asset held by an employee.
  /// Guards keep the employee-to-employee handover.
  bool showsReassign({required bool isSiteActor, required bool isCompanyActor}) {
    if (!isActiveStatus) return false;
    if (isSiteActor) return isWithEmployee;
    if (isCompanyActor) return isWithSite || isWithEmployee;
    return isWithEmployee;
  }

  bool get canReturn {
    if (apiCanReturn != null) return apiCanReturn!;
    if (isWithSite) {
      if (activeAssignment?.isReturnable == true) {
        return activeAssignment?.level == AssetAssignmentLevel.companyToSite.value;
      }
      return currentSiteId != null && currentSiteId!.trim().isNotEmpty;
    }
    if (isWithEmployee) {
      return activeAssignment?.isReturnable == true &&
          activeAssignment?.level == AssetAssignmentLevel.siteToGuard.value;
    }
    return false;
  }

  String get displayName {
    final value = name?.trim() ?? '';
    return value.isEmpty ? '—' : value;
  }

  String get displaySerial {
    final value = serialNumber?.trim() ?? '';
    return value.isEmpty ? '—' : value;
  }

  String get displayCategory {
    final value = categoryName?.trim() ?? '';
    return value.isEmpty ? '—' : value;
  }

  String currentHolder({required String companyPoolLabel}) {
    final guard = currentGuardName?.trim() ?? '';
    if (guard.isNotEmpty) return guard;
    final supervisor = currentSupervisorName?.trim() ?? '';
    if (supervisor.isNotEmpty) return supervisor;
    final site = currentSiteName?.trim() ?? '';
    if (site.isNotEmpty) return site;
    return companyPoolLabel;
  }

  String get displaySite {
    final value = currentSiteName?.trim() ?? '';
    return value.isEmpty ? '-' : value;
  }

  String get displayAddedBy {
    final value = addedByName?.trim() ?? '';
    return value.isEmpty ? '—' : value;
  }

  String get displayDescription {
    final value = description?.trim() ?? '';
    return value.isEmpty ? '—' : value;
  }

  factory AssetModel.fromJson(Map<String, dynamic> json) {
    String? categoryId;
    String? categoryName = json['categoryName'] as String?;
    final rawCategory = json['category'];
    if (rawCategory is String) {
      categoryId = rawCategory;
    } else if (rawCategory is Map) {
      categoryId = (rawCategory['_id'] ?? rawCategory['id'])?.toString();
      categoryName ??= rawCategory['title'] as String?;
    }

    final photos = <AssetPhotoModel>[];
    final rawPhotos = json['photos'];
    if (rawPhotos is List) {
      for (final item in rawPhotos) {
        if (item is Map) {
          photos.add(AssetPhotoModel.fromJson(Map<String, dynamic>.from(item)));
        }
      }
    }

    final history = <AssetHistoryModel>[];
    final rawHistory = json['history'];
    if (rawHistory is List) {
      for (final item in rawHistory) {
        if (item is Map) {
          history.add(AssetHistoryModel.fromJson(Map<String, dynamic>.from(item)));
        }
      }
    }

    AssetActiveAssignmentModel? assignment;
    final rawAssignment = json['activeAssignment'];
    if (rawAssignment is Map) {
      assignment = AssetActiveAssignmentModel.fromJson(Map<String, dynamic>.from(rawAssignment));
    }

    return AssetModel(
      id: (json['_id'] ?? json['id'] ?? '').toString(),
      name: json['name'] as String?,
      serialNumber: json['serialNumber'] as String?,
      categoryId: categoryId,
      categoryName: categoryName,
      condition: json['condition'] as int?,
      description: json['description'] as String?,
      photos: photos,
      status: json['status'] as int?,
      currentGuardId: _optionalId(json['currentGuardId']),
      currentGuardName: json['currentGuardName'] as String?,
      currentSupervisorId: _optionalId(json['currentSupervisorId']),
      currentSupervisorName: json['currentSupervisorName'] as String?,
      currentSiteId: _siteIdFromJson(json),
      currentSiteName: json['currentSiteName'] as String?,
      isActive: json['isActive'] as int?,
      addedByName: json['addedByName'] as String?,
      createdAt: _parseDateTime(json['createdAt']),
      activeAssignment: assignment,
      activeAssignmentLevel: assignment?.level,
      history: history,
      apiCanReturn: json['canReturn'] as bool?,
    );
  }

  AssetModel copyWith({
    String? id,
    String? name,
    String? serialNumber,
    String? categoryId,
    String? categoryName,
    int? condition,
    String? description,
    List<AssetPhotoModel>? photos,
    int? status,
    String? currentGuardId,
    String? currentGuardName,
    String? currentSupervisorId,
    String? currentSupervisorName,
    String? currentSiteId,
    String? currentSiteName,
    int? isActive,
    String? addedByName,
    DateTime? createdAt,
    AssetActiveAssignmentModel? activeAssignment,
    int? activeAssignmentLevel,
    List<AssetHistoryModel>? history,
    bool? apiCanReturn,
  }) {
    return AssetModel(
      id: id ?? this.id,
      name: name ?? this.name,
      serialNumber: serialNumber ?? this.serialNumber,
      categoryId: categoryId ?? this.categoryId,
      categoryName: categoryName ?? this.categoryName,
      condition: condition ?? this.condition,
      description: description ?? this.description,
      photos: photos ?? this.photos,
      status: status ?? this.status,
      currentGuardId: currentGuardId ?? this.currentGuardId,
      currentGuardName: currentGuardName ?? this.currentGuardName,
      currentSupervisorId: currentSupervisorId ?? this.currentSupervisorId,
      currentSupervisorName: currentSupervisorName ?? this.currentSupervisorName,
      currentSiteId: currentSiteId ?? this.currentSiteId,
      currentSiteName: currentSiteName ?? this.currentSiteName,
      isActive: isActive ?? this.isActive,
      addedByName: addedByName ?? this.addedByName,
      createdAt: createdAt ?? this.createdAt,
      activeAssignment: activeAssignment ?? this.activeAssignment,
      activeAssignmentLevel: activeAssignmentLevel ?? this.activeAssignmentLevel,
      history: history ?? this.history,
      apiCanReturn: apiCanReturn ?? this.apiCanReturn,
    );
  }

  @override
  List<Object?> get props => [
    id,
    name,
    serialNumber,
    categoryId,
    categoryName,
    condition,
    description,
    photos,
    status,
    currentGuardId,
    currentGuardName,
    currentSupervisorId,
    currentSupervisorName,
    currentSiteId,
    currentSiteName,
    isActive,
    addedByName,
    createdAt,
    activeAssignment,
    activeAssignmentLevel,
    history,
    apiCanReturn,
  ];
}
