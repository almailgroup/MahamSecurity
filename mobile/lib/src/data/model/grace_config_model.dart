import 'package:equatable/equatable.dart';

abstract final class GraceScope {
  static const company = 'COMPANY';
  static const site = 'SITE';
  static const group = 'GROUP';
  static const guard = 'GUARD';
}

int graceReadInt(dynamic value, [int fallback = 0]) {
  if (value is int) return value;
  if (value is num) return value.toInt();
  if (value is String) return int.tryParse(value) ?? fallback;
  return fallback;
}

bool graceReadBool(dynamic value) {
  if (value is bool) return value;
  if (value is num) return value != 0;
  if (value is String) {
    final normalized = value.trim().toLowerCase();
    return normalized == 'true' || normalized == '1';
  }
  return false;
}

String? graceReadId(dynamic value) {
  if (value == null) return null;
  if (value is String && value.isNotEmpty) return value;
  if (value is Map) {
    final raw = value['_id'] ?? value['id'];
    if (raw == null) return null;
    final id = raw.toString();
    return id.isEmpty ? null : id;
  }
  return null;
}

String? graceReadName(dynamic value) {
  if (value is Map) {
    final name = value['name']?.toString().trim();
    if (name != null && name.isNotEmpty) return name;
  }
  return null;
}

class GracePage<T> {
  const GracePage({required this.items, required this.total});

  final List<T> items;
  final int total;
}

class GraceNamedOption extends Equatable {
  const GraceNamedOption({required this.id, required this.name, this.subtitle});

  final String id;
  final String name;
  final String? subtitle;

  @override
  List<Object?> get props => [id, name, subtitle];
}

class GraceOptionPage {
  const GraceOptionPage({required this.items, required this.hasMore});

  final List<GraceNamedOption> items;
  final bool hasMore;
}

class GraceConfigItem extends Equatable {
  const GraceConfigItem({
    required this.id,
    required this.scopeType,
    required this.lateCheckInTime,
    required this.earlyCheckOutTime,
    this.guardId,
    this.guardGroupId,
    this.siteManagmentId,
  });

  factory GraceConfigItem.fromJson(Map<String, dynamic> json) {
    return GraceConfigItem(
      id: graceReadId(json['_id'] ?? json['id']) ?? '',
      scopeType: json['scopeType']?.toString() ?? '',
      lateCheckInTime: graceReadInt(json['lateCheckInTime']),
      earlyCheckOutTime: graceReadInt(json['earlyCheckOutTime']),
      guardId: graceReadId(json['guardId']),
      guardGroupId: graceReadId(json['guardGroupId']),
      siteManagmentId: graceReadId(json['siteManagmentId'] ?? json['siteId']),
    );
  }

  final String id;
  final String scopeType;
  final int lateCheckInTime;
  final int earlyCheckOutTime;
  final String? guardId;
  final String? guardGroupId;
  final String? siteManagmentId;

  @override
  List<Object?> get props => [id, scopeType, lateCheckInTime, earlyCheckOutTime, guardId, guardGroupId, siteManagmentId];
}

class CompanyGraceBaseline extends Equatable {
  const CompanyGraceBaseline({
    required this.lateCheckInTime,
    required this.earlyCheckOutTime,
    required this.sourceType,
    this.configId,
  });

  factory CompanyGraceBaseline.fromJson(Map<String, dynamic> json) {
    return CompanyGraceBaseline(
      configId: graceReadId(json['configId']),
      lateCheckInTime: graceReadInt(json['lateCheckInTime'], 15),
      earlyCheckOutTime: graceReadInt(json['earlyCheckOutTime'], 15),
      sourceType: json['sourceType']?.toString() ?? '',
    );
  }

  final String? configId;
  final int lateCheckInTime;
  final int earlyCheckOutTime;
  final String sourceType;

  bool get isLegacy => sourceType == 'LEGACY_SETTING';

  @override
  List<Object?> get props => [configId, lateCheckInTime, earlyCheckOutTime, sourceType];
}

class ResolvedGracePreview extends Equatable {
  const ResolvedGracePreview({
    required this.lateCheckInTime,
    required this.earlyCheckOutTime,
    required this.sourceType,
    required this.inherited,
    this.sourceId,
    this.sourceName,
    this.guardName,
    this.siteName,
    this.groupName,
    this.siteSource,
  });

  factory ResolvedGracePreview.fromJson(Map<String, dynamic> json) {
    return ResolvedGracePreview(
      lateCheckInTime: graceReadInt(json['lateCheckInTime']),
      earlyCheckOutTime: graceReadInt(json['earlyCheckOutTime']),
      sourceType: json['sourceType']?.toString() ?? '',
      sourceId: graceReadId(json['sourceId']) ?? json['sourceId']?.toString(),
      inherited: graceReadBool(json['inherited']),
      sourceName: json['sourceName']?.toString(),
      guardName: json['guardName']?.toString(),
      siteName: json['siteName']?.toString(),
      groupName: json['groupName']?.toString(),
      siteSource: json['siteSource']?.toString(),
    );
  }

  final int lateCheckInTime;
  final int earlyCheckOutTime;
  final String sourceType;
  final String? sourceId;
  final bool inherited;
  final String? sourceName;
  final String? guardName;
  final String? siteName;
  final String? groupName;
  final String? siteSource;

  @override
  List<Object?> get props => [
    lateCheckInTime,
    earlyCheckOutTime,
    sourceType,
    sourceId,
    inherited,
    sourceName,
    guardName,
    siteName,
    groupName,
    siteSource,
  ];
}

class GuardGroupItem extends Equatable {
  const GuardGroupItem({
    required this.id,
    required this.name,
    required this.memberCount,
    this.description,
    this.guardIds = const [],
    this.graceConfig,
  });

  factory GuardGroupItem.fromJson(Map<String, dynamic> json) {
    final grace = json['graceConfig'];
    final rawIds = json['guardIds'];
    return GuardGroupItem(
      id: graceReadId(json['_id'] ?? json['id']) ?? '',
      name: json['name']?.toString() ?? '',
      description: json['description']?.toString(),
      memberCount: graceReadInt(json['memberCount']),
      guardIds: rawIds is List ? rawIds.map(graceReadId).whereType<String>().toList() : const [],
      graceConfig: grace is Map ? GraceConfigItem.fromJson(Map<String, dynamic>.from(grace)) : null,
    );
  }

  final String id;
  final String name;
  final String? description;
  final int memberCount;
  final List<String> guardIds;
  final GraceConfigItem? graceConfig;

  @override
  List<Object?> get props => [id, name, description, memberCount, guardIds, graceConfig];
}

class GroupAssignment extends Equatable {
  const GroupAssignment({required this.guardId, required this.groupId, required this.groupName});

  factory GroupAssignment.fromJson(Map<String, dynamic> json) {
    return GroupAssignment(
      guardId: graceReadId(json['guardId']) ?? '',
      groupId: graceReadId(json['groupId']) ?? '',
      groupName: json['groupName']?.toString() ?? '',
    );
  }

  final String guardId;
  final String groupId;
  final String groupName;

  @override
  List<Object?> get props => [guardId, groupId, groupName];
}

class GroupMemberOption extends Equatable {
  const GroupMemberOption({required this.id, required this.name, this.email, this.guardNumber});

  factory GroupMemberOption.fromJson(Map<String, dynamic> json) {
    return GroupMemberOption(
      id: graceReadId(json['_id'] ?? json['id']) ?? '',
      name: json['name']?.toString() ?? '',
      email: json['email']?.toString(),
      guardNumber: json['guardNumber']?.toString(),
    );
  }

  final String id;
  final String name;
  final String? email;
  final String? guardNumber;

  GraceNamedOption toOption() {
    final badge = guardNumber?.trim();
    final mail = email?.trim();
    final subtitle = [
      if (badge != null && badge.isNotEmpty) '#$badge',
      if (mail != null && mail.isNotEmpty) mail,
    ].join(' · ');
    return GraceNamedOption(id: id, name: name, subtitle: subtitle.isEmpty ? null : subtitle);
  }

  @override
  List<Object?> get props => [id, name, email, guardNumber];
}

class GuardGroupDetail extends Equatable {
  const GuardGroupDetail({required this.group, required this.members});

  final GuardGroupItem group;
  final List<GroupMemberOption> members;

  @override
  List<Object?> get props => [group, members];
}

class GroupMembersDraft {
  const GroupMembersDraft({required this.selectedIds, required this.pinned, required this.assignments});

  final List<String> selectedIds;
  final List<GraceNamedOption> pinned;
  final Map<String, GroupAssignment> assignments;
}

class SiteGraceRow extends Equatable {
  const SiteGraceRow({required this.id, required this.name, this.email, this.grace});

  final String id;
  final String name;
  final String? email;
  final GraceConfigItem? grace;

  @override
  List<Object?> get props => [id, name, email, grace];
}

class GuardGraceRow extends Equatable {
  const GuardGraceRow({required this.id, required this.name, this.email, this.guardNumber, this.grace});

  final String id;
  final String name;
  final String? email;
  final String? guardNumber;
  final GraceConfigItem? grace;

  @override
  List<Object?> get props => [id, name, email, guardNumber, grace];
}
