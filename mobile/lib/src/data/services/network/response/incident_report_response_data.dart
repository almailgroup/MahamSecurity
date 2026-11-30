import 'package:equatable/equatable.dart';
import 'package:json_annotation/json_annotation.dart';
import 'package:security_saas/src/data/data.dart';
import 'package:security_saas/src/data/json_fields.dart';
import 'package:security_saas/src/data/services/network/response/incident_report_location.dart';
import 'package:security_saas/src/data/services/network/response/incident_report_response_entry.dart';
import 'package:security_saas/src/utils/enum.dart';

part 'incident_report_response_data.g.dart';

UserData? incidentLinkedUser(dynamic value) {
  if (value is Map<String, dynamic>) return UserData.fromJson(value);
  if (value is Map) return UserData.fromJson(Map<String, dynamic>.from(value));
  return null;
}

int? incidentAssignTypeFromJson(dynamic value) {
  if (value is int) return value;
  if (value is num) return value.toInt();
  if (value is String) return int.tryParse(value.trim());
  return null;
}

String? incidentAssignedRoleNameFromJson(dynamic value) {
  if (value is! Map) return null;
  final name = value['roleName'];
  if (name is! String) return null;
  final trimmed = name.trim();
  return trimmed.isEmpty ? null : trimmed;
}

List<String> incidentAssignedUserNamesFromJson(dynamic value) {
  if (value is! List) return const [];
  return value
      .map((item) {
        if (item is! Map) return '';
        final name = item['name'];
        return name is String ? name.trim() : '';
      })
      .where((name) => name.isNotEmpty)
      .toList();
}

List<String> incidentAssignedUserIdsFromJson(dynamic value) {
  if (value is! List) return const [];
  return value.map(readApiId).whereType<String>().where((id) => id.isNotEmpty).toList();
}

@JsonSerializable()
class IncidentReportResponseData extends Equatable {
  const IncidentReportResponseData({
    this.id,
    this.incidentType,
    this.subject,
    this.description,
    this.incidentDate,
    this.status,
    this.siteStatus,
    this.companyStatus,
    this.createdAt,
    this.updatedAt,
    this.document,
    this.address,
    this.location,
    this.latitude,
    this.longitude,
    this.siteId,
    this.companyId,
    this.guardId,
    this.siteSupervisors,
    this.siteResponse,
    this.companyResponse,
    this.assignType,
    this.createdByType,
    this.assignedRoleName,
    this.assignedUserNames = const [],
    this.assignedToUserIds = const [],
    this.assignedToRoleId,
  });

  @JsonKey(name: '_id')
  final String? id;
  @JsonKey(name: 'incidentTypeId', fromJson: IncidentTypeModel.fromJsonAny, toJson: IncidentTypeModel.toJsonAny)
  final IncidentTypeModel? incidentType;
  final String? subject;
  final String? description;
  final DateTime? incidentDate;
  final String? status;
  final String? siteStatus;
  final String? companyStatus;
  final DateTime? createdAt;
  final DateTime? updatedAt;
  final List<DocumentResponseModel>? document;
  final Address? address;
  final IncidentReportLocation? location;
  final String? latitude;
  final String? longitude;
  final UserData? siteId;
  final UserData? companyId;
  final UserData? guardId;
  final List<UserData>? siteSupervisors;
  final List<IncidentReportResponseEntry>? siteResponse;
  final List<IncidentReportResponseEntry>? companyResponse;
  @JsonKey(fromJson: incidentAssignTypeFromJson)
  final int? assignType;
  @JsonKey(fromJson: incidentAssignTypeFromJson)
  final int? createdByType;
  @JsonKey(name: 'assignedToRoleData', fromJson: incidentAssignedRoleNameFromJson)
  final String? assignedRoleName;
  @JsonKey(name: 'assignedToUsers', fromJson: incidentAssignedUserNamesFromJson)
  final List<String> assignedUserNames;
  @JsonKey(name: 'assignedTo', fromJson: incidentAssignedUserIdsFromJson)
  final List<String> assignedToUserIds;
  @JsonKey(fromJson: readApiId)
  final String? assignedToRoleId;

  bool get isClosed {
    final statusNorm = (status ?? '').replaceAll(RegExp(r'[\s_-]'), '').toLowerCase();
    final companyStatusNorm = (companyStatus ?? '').replaceAll(RegExp(r'[\s_-]'), '').toLowerCase();
    final siteStatusNorm = (siteStatus ?? '').replaceAll(RegExp(r'[\s_-]'), '').toLowerCase();
    return statusNorm == 'close' ||
        statusNorm == 'closed' ||
        companyStatusNorm == 'close' ||
        companyStatusNorm == 'closed' ||
        siteStatusNorm == 'close' ||
        siteStatusNorm == 'closed';
  }

  int get attachmentCount => document?.length ?? 0;

  String? get resolvedLatitude => location?.latitude?.toString() ?? latitude;

  String? get resolvedLongitude => location?.longitude?.toString() ?? longitude;

  List<IncidentReportResponseEntry> get visibleSiteResponses => _visibleResponses(siteResponse);

  List<IncidentReportResponseEntry> get visibleCompanyResponses => _visibleResponses(companyResponse);

  bool get isAssignedToSiteManagement => assignType == UserType.siteManagement.value;

  /// Site status applies to employee and site-supervisor reports. Site management creates the incident itself.
  bool get isCreatedBySiteManagement => createdByType == UserType.siteManagement.value;

  bool get showsSiteStatus => !isCreatedBySiteManagement;

  bool get isAlreadyAssigned => assignedToUserIds.isNotEmpty || (assignedToRoleId?.trim().isNotEmpty ?? false);

  bool isAssignedToCurrentUser({String? userId, String? roleId}) {
    final currentUserId = userId?.trim() ?? '';
    if (currentUserId.isNotEmpty && assignedToUserIds.contains(currentUserId)) return true;

    final currentRoleId = roleId?.trim() ?? '';
    final assignedRoleId = assignedToRoleId?.trim() ?? '';
    return assignedToUserIds.isEmpty && currentRoleId.isNotEmpty && assignedRoleId.isNotEmpty && currentRoleId == assignedRoleId;
  }

  bool get isCompanyResponseClosed {
    final companyAction = _statusKey(_lastEntry(companyResponse)?.action);
    return companyAction == IncidentActionStatus.close.value || _statusKey(status) == IncidentActionStatus.close.value;
  }

  bool get isSiteResponseClosed {
    final siteAction = _statusKey(_lastEntry(siteResponse)?.action);
    return siteAction == IncidentActionStatus.close.value || _statusKey(siteStatus) == IncidentActionStatus.close.value;
  }

  /// Site users cannot reply once the company has closed the incident or left a blocking reply.
  bool get hasCompanyTakenAction {
    final lastResponse = _lastEntry(companyResponse);
    if (lastResponse != null) {
      final companyAction = _statusKey(lastResponse.action);
      if (companyAction == IncidentActionStatus.close.value) return true;
      if (companyAction == IncidentActionStatus.underInvestigation.value.toLowerCase()) return false;

      final isBlockingStatus =
          companyAction.isNotEmpty &&
          companyAction != IncidentActionStatus.pending.value &&
          companyAction != 'open' &&
          companyAction != IncidentActionStatus.underInvestigation.value.toLowerCase();
      final hasResponseContent =
          (lastResponse.response?.trim().isNotEmpty ?? false) || (lastResponse.document?.isNotEmpty ?? false);
      if (isBlockingStatus || hasResponseContent) return true;
    }

    final reportStatus = _statusKey(status);
    if (reportStatus == IncidentActionStatus.close.value) return true;
    if (reportStatus == IncidentActionStatus.underInvestigation.value.toLowerCase()) return false;
    return reportStatus.isNotEmpty && reportStatus != IncidentActionStatus.pending.value && reportStatus != 'open';
  }

  bool get hasLatestCompanyResponse => _hasResponseContent(_latestEntry(companyResponse));

  bool get hasLatestSiteResponse => _hasResponseContent(_latestEntry(siteResponse));

  /// Latest site reply, then the stored site status. Empty values stay pending.
  String get resolvedSiteStatus => _latestResponseAction(siteResponse) ?? _nonEmpty(siteStatus) ?? IncidentActionStatus.pending.value;

  /// Company status stays on the company reply. After assignment to site management,
  /// their reply is shown until the company responds.
  String get resolvedCompanyStatus {
    final companyAction = _latestResponseAction(companyResponse);
    if (companyAction != null) return companyAction;

    if (isAssignedToSiteManagement) {
      final siteAction = _latestResponseAction(siteResponse) ?? _nonEmpty(siteStatus);
      if (siteAction != null && siteAction.toLowerCase() != IncidentActionStatus.pending.value) {
        return siteAction;
      }
    }

    return _nonEmpty(status) ?? IncidentActionStatus.pending.value;
  }

  String assignedToLabel(String siteManagementLabel) {
    final userNames = assignedUserNames.join(', ');
    if (isAssignedToSiteManagement) {
      if (userNames.isNotEmpty) return '$siteManagementLabel - $userNames';
      return siteManagementLabel;
    }
    final roleName = assignedRoleName?.trim() ?? '';
    if (roleName.isNotEmpty && userNames.isNotEmpty) return '$roleName - $userNames';
    if (roleName.isNotEmpty) return roleName;
    if (userNames.isNotEmpty) return userNames;
    return '-';
  }

  IncidentReportResponseEntry? _lastEntry(List<IncidentReportResponseEntry>? entries) {
    if (entries == null || entries.isEmpty) return null;
    return entries.last;
  }

  IncidentReportResponseEntry? _latestEntry(List<IncidentReportResponseEntry>? entries) {
    if (entries == null || entries.isEmpty) return null;
    final sorted = [...entries]..sort((a, b) {
      final aDate = a.createdAt ?? DateTime.fromMillisecondsSinceEpoch(0);
      final bDate = b.createdAt ?? DateTime.fromMillisecondsSinceEpoch(0);
      return aDate.compareTo(bDate);
    });
    return sorted.last;
  }

  bool _hasResponseContent(IncidentReportResponseEntry? entry) {
    if (entry == null) return false;
    final action = _statusKey(entry.action);
    final hasAction = action.isNotEmpty && action != IncidentActionStatus.pending.value;
    return hasAction || (entry.response?.trim().isNotEmpty ?? false) || (entry.document?.isNotEmpty ?? false);
  }

  String _statusKey(String? value) => (value ?? '').trim().toLowerCase();

  String? _latestResponseAction(List<IncidentReportResponseEntry>? entries) {
    if (entries == null || entries.isEmpty) return null;
    final sorted = [...entries]..sort((a, b) {
      final aDate = a.createdAt ?? DateTime.fromMillisecondsSinceEpoch(0);
      final bDate = b.createdAt ?? DateTime.fromMillisecondsSinceEpoch(0);
      return aDate.compareTo(bDate);
    });
    return _nonEmpty(sorted.last.action);
  }

  String? _nonEmpty(String? value) {
    final trimmed = value?.trim() ?? '';
    return trimmed.isEmpty ? null : trimmed;
  }

  List<IncidentReportResponseEntry> _visibleResponses(List<IncidentReportResponseEntry>? entries) {
    final visible = (entries ?? const []).where((entry) => entry.hasVisibleContent).toList();
    visible.sort((a, b) {
      final aDate = a.createdAt ?? DateTime.fromMillisecondsSinceEpoch(0);
      final bDate = b.createdAt ?? DateTime.fromMillisecondsSinceEpoch(0);
      return bDate.compareTo(aDate);
    });
    return visible;
  }

  IncidentReportResponseData copyWith({
    String? id,
    IncidentTypeModel? incidentType,
    String? subject,
    String? description,
    DateTime? incidentDate,
    String? status,
    String? siteStatus,
    String? companyStatus,
    DateTime? createdAt,
    DateTime? updatedAt,
    List<DocumentResponseModel>? document,
    Address? address,
    IncidentReportLocation? location,
    String? latitude,
    String? longitude,
    UserData? siteId,
    UserData? companyId,
    UserData? guardId,
    List<UserData>? siteSupervisors,
    List<IncidentReportResponseEntry>? siteResponse,
    List<IncidentReportResponseEntry>? companyResponse,
    int? assignType,
    int? createdByType,
    String? assignedRoleName,
    List<String>? assignedUserNames,
    List<String>? assignedToUserIds,
    String? assignedToRoleId,
  }) {
    return IncidentReportResponseData(
      id: id ?? this.id,
      incidentType: incidentType ?? this.incidentType,
      subject: subject ?? this.subject,
      description: description ?? this.description,
      incidentDate: incidentDate ?? this.incidentDate,
      status: status ?? this.status,
      siteStatus: siteStatus ?? this.siteStatus,
      companyStatus: companyStatus ?? this.companyStatus,
      createdAt: createdAt ?? this.createdAt,
      updatedAt: updatedAt ?? this.updatedAt,
      document: document ?? this.document,
      address: address ?? this.address,
      location: location ?? this.location,
      latitude: latitude ?? this.latitude,
      longitude: longitude ?? this.longitude,
      siteId: siteId ?? this.siteId,
      companyId: companyId ?? this.companyId,
      guardId: guardId ?? this.guardId,
      siteSupervisors: siteSupervisors ?? this.siteSupervisors,
      siteResponse: siteResponse ?? this.siteResponse,
      companyResponse: companyResponse ?? this.companyResponse,
      assignType: assignType ?? this.assignType,
      createdByType: createdByType ?? this.createdByType,
      assignedRoleName: assignedRoleName ?? this.assignedRoleName,
      assignedUserNames: assignedUserNames ?? this.assignedUserNames,
      assignedToUserIds: assignedToUserIds ?? this.assignedToUserIds,
      assignedToRoleId: assignedToRoleId ?? this.assignedToRoleId,
    );
  }

  factory IncidentReportResponseData.fromJson(Map<String, dynamic> json) =>
      _$IncidentReportResponseDataFromJson(json);

  Map<String, dynamic> toJson() => _$IncidentReportResponseDataToJson(this);

  @override
  List<Object?> get props => [
    id,
    incidentType,
    subject,
    description,
    incidentDate,
    status,
    siteStatus,
    companyStatus,
    createdAt,
    updatedAt,
    document,
    address,
    location,
    latitude,
    longitude,
    siteId,
    companyId,
    guardId,
    siteSupervisors,
    siteResponse,
    companyResponse,
    assignType,
    createdByType,
    assignedRoleName,
    assignedUserNames,
    assignedToUserIds,
    assignedToRoleId,
  ];
}
