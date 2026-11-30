import 'package:freezed_annotation/freezed_annotation.dart';

part 'missed_selfie_action_model.g.dart';

String? selfieReminderIdFromJson(dynamic value) {
  if (value == null) return null;
  if (value is String) return value;
  if (value is Map) {
    final id = value['_id'] ?? value['id'];
    return id?.toString();
  }
  return value.toString();
}

@JsonSerializable(explicitToJson: true)
class MissedSelfieActionModel {
  @JsonKey(name: '_id')
  final String? id;
  final String? sentAt;
  final String? deadlineAt;
  final String? warningAt;
  final String? graceDeadlineAt;
  final String? guardReason;
  final String? selfieImageUrl;
  final String? reviewNotes;
  final String? siteReviewNotes;
  final String? reviewedAt;
  final int? source;
  final MissedSelfiePenaltyData? penalty;
  @JsonKey(fromJson: selfieReminderIdFromJson)
  final String? requestedBy;
  @JsonKey(fromJson: selfieReminderIdFromJson)
  final String? siteReviewedBy;
  @JsonKey(fromJson: selfieReminderIdFromJson)
  final String? companyReviewedBy;
  final int? reviewDecision;
  final int? reviewAction;
  final int? siteReviewDecision;
  final int? siteReviewAction;
  final int? siteStatus;
  final int? companyStatus;
  final int? requestedByUserType;
  final int? actionStatus;
  final MissedSelfieGuardData? guard;
  final SiteDataShort? site;
  final ShiftDataShort? shift;
  final MissedSelfieActorData? requestedByUser;
  final int? status;
  final bool? isDayFinalAttendanceAction;
  final bool? dayFinalRevoked;
  final String? dayFinalRevokeReason;
  final bool? hasPreviousDayFinalAction;
  final String? previousDayFinalActionLabel;
  final int? previousDayFinalRejectionActionType;
  final num? previousDayFinalPenaltyAmount;

  MissedSelfieActionModel({
    this.id,
    this.sentAt,
    this.deadlineAt,
    this.warningAt,
    this.graceDeadlineAt,
    this.guardReason,
    this.selfieImageUrl,
    this.reviewNotes,
    this.siteReviewNotes,
    this.reviewedAt,
    this.source,
    this.penalty,
    this.requestedBy,
    this.siteReviewedBy,
    this.companyReviewedBy,
    this.reviewDecision,
    this.reviewAction,
    this.siteReviewDecision,
    this.siteReviewAction,
    this.siteStatus,
    this.companyStatus,
    this.requestedByUserType,
    this.actionStatus,
    this.guard,
    this.site,
    this.shift,
    this.requestedByUser,
    this.status,
    this.isDayFinalAttendanceAction,
    this.dayFinalRevoked,
    this.dayFinalRevokeReason,
    this.hasPreviousDayFinalAction,
    this.previousDayFinalActionLabel,
    this.previousDayFinalRejectionActionType,
    this.previousDayFinalPenaltyAmount,
  });

  factory MissedSelfieActionModel.fromJson(Map<String, dynamic> json) =>
      _$MissedSelfieActionModelFromJson(json);

  Map<String, dynamic> toJson() => _$MissedSelfieActionModelToJson(this);
}

@JsonSerializable(explicitToJson: true)
class MissedSelfieGuardData {
  @JsonKey(name: '_id')
  final String? id;
  final String? name;
  final String? profileImage;

  MissedSelfieGuardData({this.id, this.name, this.profileImage});

  factory MissedSelfieGuardData.fromJson(Map<String, dynamic> json) => _$MissedSelfieGuardDataFromJson(json);
  Map<String, dynamic> toJson() => _$MissedSelfieGuardDataToJson(this);
}

@JsonSerializable(explicitToJson: true)
class SiteDataShort {
  @JsonKey(name: '_id')
  final String? id;
  final String? name;

  SiteDataShort({this.id, this.name});

  factory SiteDataShort.fromJson(Map<String, dynamic> json) =>
      _$SiteDataShortFromJson(json);
  Map<String, dynamic> toJson() => _$SiteDataShortToJson(this);
}

@JsonSerializable(explicitToJson: true)
class ShiftDataShort {
  final String? shiftName;
  final String? startTime;
  final String? endTime;

  ShiftDataShort({this.shiftName, this.startTime, this.endTime});

  factory ShiftDataShort.fromJson(Map<String, dynamic> json) =>
      _$ShiftDataShortFromJson(json);
  Map<String, dynamic> toJson() => _$ShiftDataShortToJson(this);
}

@JsonSerializable(explicitToJson: true)
class MissedSelfieActorData {
  final String? name;
  final int? userType;

  MissedSelfieActorData({this.name, this.userType});

  factory MissedSelfieActorData.fromJson(Map<String, dynamic> json) =>
      _$MissedSelfieActorDataFromJson(json);
  Map<String, dynamic> toJson() => _$MissedSelfieActorDataToJson(this);
}

@JsonSerializable(explicitToJson: true)
class MissedSelfiePenaltyData {
  final num? sitePenaltyAmount;
  final num? companyPenaltyAmount;

  MissedSelfiePenaltyData({this.sitePenaltyAmount, this.companyPenaltyAmount});

  factory MissedSelfiePenaltyData.fromJson(Map<String, dynamic> json) =>
      _$MissedSelfiePenaltyDataFromJson(json);
  Map<String, dynamic> toJson() => _$MissedSelfiePenaltyDataToJson(this);
}

class SelfieReminderHistoryEntry {
  const SelfieReminderHistoryEntry({
    this.id,
    this.eventType,
    this.newReviewAction,
    this.newPenaltyAmount,
    this.remark,
    this.performedByName,
    this.performedAt,
  });

  final String? id;
  final int? eventType;
  final int? newReviewAction;
  final num? newPenaltyAmount;
  final String? remark;
  final String? performedByName;
  final String? performedAt;

  factory SelfieReminderHistoryEntry.fromJson(Map<String, dynamic> json) {
    return SelfieReminderHistoryEntry(
      id: json['_id']?.toString(),
      eventType: (json['eventType'] as num?)?.toInt(),
      newReviewAction: (json['newReviewAction'] as num?)?.toInt(),
      newPenaltyAmount: json['newPenaltyAmount'] as num?,
      remark: json['remark'] as String?,
      performedByName: json['performedByName'] as String?,
      performedAt: json['performedAt']?.toString(),
    );
  }
}

class SelfieExistingAction {
  const SelfieExistingAction({
    this.requestNumber,
    this.requestLabel,
    this.type,
    this.scheduledTime,
    this.actualTime,
    this.actionLabel,
    this.rejectionActionType,
    this.penaltyAmount,
    this.status,
    this.companyStatus,
    this.siteStatus,
    this.performedByName,
    this.performedByUserType,
    this.performedAt,
    this.siteApprovedAt,
  });

  final int? requestNumber;
  final String? requestLabel;

  /// 1 = late check-in, 2 = early check-out, 3 = missed selfie.
  final int? type;
  final String? scheduledTime;
  final String? actualTime;
  final String? actionLabel;
  final int? rejectionActionType;
  final num? penaltyAmount;
  final int? status;
  final int? companyStatus;
  final int? siteStatus;
  final String? performedByName;
  final int? performedByUserType;
  final String? performedAt;
  final String? siteApprovedAt;

  factory SelfieExistingAction.fromJson(Map<String, dynamic> json) {
    return SelfieExistingAction(
      requestNumber: (json['requestNumber'] as num?)?.toInt(),
      requestLabel: json['requestLabel'] as String?,
      type: (json['type'] as num?)?.toInt(),
      scheduledTime: json['scheduledTime']?.toString(),
      actualTime: json['actualTime']?.toString(),
      actionLabel: json['actionLabel'] as String?,
      rejectionActionType: (json['rejectionActionType'] as num?)?.toInt(),
      penaltyAmount: json['penaltyAmount'] as num?,
      status: (json['status'] as num?)?.toInt(),
      companyStatus: (json['companyStatus'] as num?)?.toInt(),
      siteStatus: (json['siteStatus'] as num?)?.toInt(),
      performedByName: json['performedByName'] as String?,
      performedByUserType: (json['performedByUserType'] as num?)?.toInt(),
      performedAt: json['performedAt']?.toString(),
      siteApprovedAt: json['siteApprovedAt']?.toString(),
    );
  }
}

class SelfieReminderDetailPayload {
  const SelfieReminderDetailPayload({
    this.history = const [],
    this.existingActions = const [],
    this.warningMessageKey,
  });

  final List<SelfieReminderHistoryEntry> history;
  final List<SelfieExistingAction> existingActions;
  final String? warningMessageKey;

  factory SelfieReminderDetailPayload.fromJson(Map<String, dynamic> json) {
    final history = json['history'];
    final shiftContext = json['shiftContext'];
    final actions = shiftContext is Map ? shiftContext['displayableExistingActions'] : null;
    final parsedActions = actions is List
        ? [
            for (final item in actions)
              if (item is Map) SelfieExistingAction.fromJson(Map<String, dynamic>.from(item)),
          ]
        : <SelfieExistingAction>[];
    parsedActions.sort((a, b) => (a.requestNumber ?? 0).compareTo(b.requestNumber ?? 0));
    return SelfieReminderDetailPayload(
      history: history is List
          ? [
              for (final item in history)
                if (item is Map) SelfieReminderHistoryEntry.fromJson(Map<String, dynamic>.from(item)),
            ]
          : const [],
      existingActions: parsedActions,
      warningMessageKey: shiftContext is Map ? shiftContext['warningMessageKey'] as String? : null,
    );
  }
}

class CheckedInGuardOption {
  const CheckedInGuardOption({required this.id, required this.name});

  final String id;
  final String name;

  factory CheckedInGuardOption.fromJson(Map<String, dynamic> json) {
    return CheckedInGuardOption(
      id: (json['_id'] ?? json['id'] ?? '').toString(),
      name: (json['name'] ?? '').toString(),
    );
  }
}
