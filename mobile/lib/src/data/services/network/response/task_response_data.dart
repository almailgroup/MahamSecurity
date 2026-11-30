import 'package:equatable/equatable.dart';
import 'package:security_saas/src/data/json_fields.dart';
import 'package:security_saas/src/data/model/site_list_model.dart';
import 'package:security_saas/src/data/services/network/response/document_response_model.dart';
import 'package:security_saas/src/utils/enum.dart';

import 'guard_response_data.dart';

class TaskScheduleObj extends Equatable {
  const TaskScheduleObj({
    this.id,
    this.isDeleted,
    this.isCancel,
    this.fromDate,
    this.toDate,
    this.siteName,
  });

  final String? id;
  final int? isDeleted;
  final int? isCancel;
  final DateTime? fromDate;
  final DateTime? toDate;
  final String? siteName;

  factory TaskScheduleObj.fromJson(Map<String, dynamic> json) {
    return TaskScheduleObj(
      id: json['_id'] as String?,
      isDeleted: TaskResponseData._intFromJson(json['isDeleted']),
      isCancel: TaskResponseData._intFromJson(json['isCancel']),
      fromDate: TaskResponseData._dateFromJson(json['fromDate']),
      toDate: TaskResponseData._dateFromJson(json['toDate']),
      siteName: _siteNameFromJson(json['siteInfo']),
    );
  }

  static String? _siteNameFromJson(dynamic value) {
    if (value is Map) {
      final name = value['name'];
      if (name is String && name.trim().isNotEmpty) {
        return name.trim();
      }
    }
    return null;
  }

  Map<String, dynamic> toJson() {
    return {
      '_id': id,
      'isDeleted': isDeleted,
      'isCancel': isCancel,
      'fromDate': fromDate?.toIso8601String(),
      'toDate': toDate?.toIso8601String(),
      'siteInfo': siteName == null ? null : {'name': siteName},
    };
  }

  @override
  List<Object?> get props => [id, isDeleted, isCancel, fromDate, toDate, siteName];
}

class TaskCreatedBy extends Equatable {
  const TaskCreatedBy({
    this.id,
    this.name,
  });

  final String? id;
  final String? name;

  factory TaskCreatedBy.fromJson(Map<String, dynamic> json) {
    return TaskCreatedBy(
      id: json['_id'] as String?,
      name: json['name'] as String?,
    );
  }

  Map<String, dynamic> toJson() {
    return {
      '_id': id,
      'name': name,
    };
  }

  @override
  List<Object?> get props => [id, name];
}

class TaskResponseData extends Equatable {
  const TaskResponseData({
    this.id,
    this.title,
    this.description,
    this.moduleType,
    this.startDate,
    this.endDate,
    this.type,
    this.userType,
    this.guardId,
    this.siteId,
    this.scheduleId,
    this.scheduleLabel,
    this.scheduleObj,
    this.createdBy,
    this.guard,
    this.site,
    this.taskDocument,
    this.isActive,
    this.isApproved,
    this.priority,
    this.status,
    this.scheduleStatus,
    this.isScheduleCancelled,
    this.hasStartedScheduledTasks,
    this.scheduledTaskCount,
    this.pendingApprovalCount,
  });

  final String? id;
  final String? title;
  final String? description;
  final String? moduleType;
  final DateTime? startDate;
  final DateTime? endDate;
  final TaskType? type;
  final int? userType;
  final String? guardId;
  final String? siteId;
  final String? scheduleId;
  final String? scheduleLabel;
  final TaskScheduleObj? scheduleObj;
  final TaskCreatedBy? createdBy;
  final GuardResponseData? guard;
  final SiteData? site;
  final List<DocumentResponseModel>? taskDocument;
  final int? isActive;
  final TaskApprovalStatus? isApproved;
  final TaskPriority? priority;
  final ActiveStatus? status;
  final TasksStatus? scheduleStatus;
  final bool? isScheduleCancelled;
  final bool? hasStartedScheduledTasks;
  final int? scheduledTaskCount;
  final int? pendingApprovalCount;

  bool get isSiteAssignee {
    if (userType == TaskAssigneeType.site.userType) {
      return true;
    }
    if (userType == TaskAssigneeType.employee.userType) {
      return false;
    }
    final hasSiteId = siteId != null && siteId!.isNotEmpty;
    final hasGuardId = guardId != null && guardId!.isNotEmpty;
    if (hasSiteId && !hasGuardId) {
      return true;
    }
    return site != null;
  }

  TaskAssigneeType get resolvedAssigneeType => isSiteAssignee ? TaskAssigneeType.site : TaskAssigneeType.employee;

  String get resolvedAssigneeName {
    if (isSiteAssignee) {
      return guard?.name ?? site?.name ?? '';
    }
    return guard?.name ?? '';
  }

  bool isCreatedByUser(String? userId) {
    if (userId == null || userId.isEmpty) return false;
    final creatorId = createdBy?.id;
    return creatorId != null && creatorId.isNotEmpty && creatorId == userId;
  }

  /// Web task list edit/delete: `!createdBy?._id || createdBy._id === currentUser`.
  /// A task a site supervisor created for a guard stays closed to the company.
  bool canManageAsCreator(String? userId) {
    final creatorId = createdBy?.id;
    if (creatorId == null || creatorId.isEmpty) return true;
    return userId != null && userId.isNotEmpty && creatorId == userId;
  }

  factory TaskResponseData.fromJson(Map<String, dynamic> json) {
    TaskApprovalStatus? parsedApprovalStatus;
    if (json['isApproved'] != null) {
      for (final status in TaskApprovalStatus.values) {
        if (status.value == json['isApproved']) {
          parsedApprovalStatus = status;
          break;
        }
      }
    }

    TasksStatus? parsedScheduleStatus;
    bool? isScheduleCancelled;
    if (json['scheduleObj'] != null) {
      if (json['scheduleObj']['status'] != null) {
        final statusVal = _intFromJson(json['scheduleObj']['status']);
        for (final s in TasksStatus.values) {
          if (s.value == statusVal) {
            parsedScheduleStatus = s;
            break;
          }
        }
      }
      if (json['scheduleObj']['isCancel'] != null) {
        isScheduleCancelled = _intFromJson(json['scheduleObj']['isCancel']) == 1;
      }
    }

    return TaskResponseData(
      id: json['_id'] as String?,
      title: json['title'] as String?,
      description: json['description'] as String?,
      moduleType: json['moduleType'] as String?,
      startDate: json['startDate'] == null ? null : DateTime.parse(json['startDate'] as String),
      endDate: json['endDate'] == null ? null : DateTime.parse(json['endDate'] as String),
      type: _taskTypeFromJson(json['type']),
      userType: _intFromJson(json['userType']),
      guardId: json['guardId'] as String?,
      siteId: readApiId(json['siteSupervisorId'] ?? json['siteManagementId'] ?? json['siteId']),
      scheduleId: json['scheduleId'] as String?,
      scheduleLabel: json['scheduleLabel'] as String?,
      scheduleObj: json['scheduleObj'] == null
          ? null
          : TaskScheduleObj.fromJson(json['scheduleObj'] as Map<String, dynamic>),
      createdBy: _createdByFromJson(json['createdBy']),
      guard: _assigneeFromJson(json),
      site: json['site'] == null ? null : SiteData.fromJson(json['site'] as Map<String, dynamic>),
      taskDocument: (json['taskDocument'] as List<dynamic>?)
          ?.map((e) => DocumentResponseModel.fromJson(e as Map<String, dynamic>))
          .toList(),
      isActive: json['isActive'] as int?,
      isApproved: parsedApprovalStatus,
      priority: _taskPriorityFromJson(json['priority']),
      status: _activeStatusFromJson(json['status']),
      scheduleStatus: parsedScheduleStatus,
      isScheduleCancelled: isScheduleCancelled,
      hasStartedScheduledTasks: json['hasStartedScheduledTasks'] as bool?,
      scheduledTaskCount: _intFromJson(json['scheduledTaskCount']),
      pendingApprovalCount: _intFromJson(json['pendingApprovalCount']),
    );
  }

  Map<String, dynamic> toJson() {
    return {
      '_id': id,
      'title': title,
      'description': description,
      'moduleType': moduleType,
      'startDate': startDate?.toIso8601String(),
      'endDate': endDate?.toIso8601String(),
      'type': type?.value,
      'userType': userType,
      'guardId': guardId,
      'siteSupervisorId': siteId,
      'scheduleId': scheduleId,
      'scheduleLabel': scheduleLabel,
      'scheduleObj': scheduleObj?.toJson(),
      'createdBy': createdBy?.toJson(),
      'guard': guard?.toJson(),
      'site': site?.toJson(),
      'taskDocument': taskDocument?.map((e) => e.toJson()).toList(),
      'isActive': isActive,
      'isApproved': isApproved?.value,
      'priority': priority?.value,
      'status': status?.value,
      'scheduleStatus': scheduleStatus?.value,
      'isScheduleCancelled': isScheduleCancelled,
      'hasStartedScheduledTasks': hasStartedScheduledTasks,
      'scheduledTaskCount': scheduledTaskCount,
      'pendingApprovalCount': pendingApprovalCount,
    };
  }

  static GuardResponseData? _assigneeFromJson(Map<String, dynamic> json) {
    final raw = json['guard'] ?? json['siteSupervisor'];
    if (raw is Map<String, dynamic>) {
      return GuardResponseData.fromJson(raw);
    }
    if (raw is Map) {
      return GuardResponseData.fromJson(Map<String, dynamic>.from(raw));
    }
    return null;
  }

  static TaskCreatedBy? _createdByFromJson(dynamic value) {
    if (value == null) return null;
    if (value is String) {
      return value.isEmpty ? null : TaskCreatedBy(id: value);
    }
    if (value is Map<String, dynamic>) {
      return TaskCreatedBy.fromJson(value);
    }
    if (value is Map) {
      return TaskCreatedBy.fromJson(Map<String, dynamic>.from(value));
    }
    return null;
  }

  static DateTime? _dateFromJson(dynamic value) {
    if (value == null) return null;
    if (value is DateTime) return value;
    if (value is String && value.isNotEmpty) return DateTime.tryParse(value);
    return null;
  }

  static int? _intFromJson(dynamic value) {
    if (value == null) return null;
    if (value is int) return value;
    if (value is num) return value.toInt();
    return int.tryParse(value.toString());
  }

  static TaskType? _taskTypeFromJson(dynamic value) {
    if (value == null) return null;
    final intValue = _intFromJson(value);
    if (intValue == null) return null;
    for (final type in TaskType.values) {
      if (type.value == intValue) {
        return type;
      }
    }
    return null;
  }

  static TaskPriority? _taskPriorityFromJson(dynamic value) {
    if (value == null) return null;
    final intValue = _intFromJson(value);
    if (intValue == null) return null;
    for (final p in TaskPriority.values) {
      if (p.value == intValue) {
        return p;
      }
    }
    return null;
  }

  static ActiveStatus? _activeStatusFromJson(dynamic value) {
    if (value == null) return null;
    final intValue = _intFromJson(value);
    if (intValue == null) return null;
    for (final s in ActiveStatus.values) {
      if (s.value == intValue) {
        return s;
      }
    }
    return null;
  }

  @override
  List<Object?> get props => [
    id,
    title,
    description,
    startDate,
    endDate,
    type,
    userType,
    guardId,
    siteId,
    scheduleId,
    scheduleLabel,
    scheduleObj,
    createdBy,
    guard,
    site,
    taskDocument,
    moduleType,
    isActive,
    isApproved,
    priority,
    status,
    scheduleStatus,
    isScheduleCancelled,
    hasStartedScheduledTasks,
    scheduledTaskCount,
    pendingApprovalCount,
  ];

  TaskResponseData copyWith({
    String? id,
    String? title,
    String? description,
    String? moduleType,
    DateTime? startDate,
    DateTime? endDate,
    TaskType? type,
    int? userType,
    String? guardId,
    String? siteId,
    String? scheduleId,
    String? scheduleLabel,
    TaskScheduleObj? scheduleObj,
    TaskCreatedBy? createdBy,
    GuardResponseData? guard,
    SiteData? site,
    List<DocumentResponseModel>? taskDocument,
    int? isActive,
    TaskApprovalStatus? isApproved,
    TaskPriority? priority,
    ActiveStatus? status,
    TasksStatus? scheduleStatus,
    bool? isScheduleCancelled,
    bool? hasStartedScheduledTasks,
    int? scheduledTaskCount,
    int? pendingApprovalCount,
  }) {
    return TaskResponseData(
      id: id ?? this.id,
      title: title ?? this.title,
      description: description ?? this.description,
      moduleType: moduleType ?? this.moduleType,
      startDate: startDate ?? this.startDate,
      endDate: endDate ?? this.endDate,
      type: type ?? this.type,
      userType: userType ?? this.userType,
      guardId: guardId ?? this.guardId,
      siteId: siteId ?? this.siteId,
      scheduleId: scheduleId ?? this.scheduleId,
      scheduleLabel: scheduleLabel ?? this.scheduleLabel,
      scheduleObj: scheduleObj ?? this.scheduleObj,
      createdBy: createdBy ?? this.createdBy,
      guard: guard ?? this.guard,
      site: site ?? this.site,
      taskDocument: taskDocument ?? this.taskDocument,
      isActive: isActive ?? this.isActive,
      isApproved: isApproved ?? this.isApproved,
      priority: priority ?? this.priority,
      status: status ?? this.status,
      scheduleStatus: scheduleStatus ?? this.scheduleStatus,
      isScheduleCancelled: isScheduleCancelled ?? this.isScheduleCancelled,
      hasStartedScheduledTasks: hasStartedScheduledTasks ?? this.hasStartedScheduledTasks,
      scheduledTaskCount: scheduledTaskCount ?? this.scheduledTaskCount,
      pendingApprovalCount: pendingApprovalCount ?? this.pendingApprovalCount,
    );
  }
}
