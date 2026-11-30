// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'leave_policy_request.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

AddLeavePolicyRequest _$AddLeavePolicyRequestFromJson(
  Map<String, dynamic> json,
) => AddLeavePolicyRequest(
  policyId: json['policyId'] as String?,
  policyName: json['policyName'] as String,
  leaveYearType: (json['leaveYearType'] as num).toInt(),
  applicableFor: (json['applicableFor'] as num).toInt(),
  financialYearStart: json['financialYearStart'] as String?,
  leaveTypes: (json['leaveTypes'] as List<dynamic>)
      .map((e) => LeaveTypeRequest.fromJson(e as Map<String, dynamic>))
      .toList(),
);

Map<String, dynamic> _$AddLeavePolicyRequestToJson(
  AddLeavePolicyRequest instance,
) => <String, dynamic>{
  'policyId': ?instance.policyId,
  'policyName': instance.policyName,
  'leaveYearType': instance.leaveYearType,
  'applicableFor': instance.applicableFor,
  'financialYearStart': ?instance.financialYearStart,
  'leaveTypes': instance.leaveTypes,
};

LeaveTypeRequest _$LeaveTypeRequestFromJson(Map<String, dynamic> json) =>
    LeaveTypeRequest(
      id: json['_id'] as String?,
      leaveName: json['leaveName'] as String,
      leaveCode: json['leaveCode'] as String,
      leaveType: (json['leaveType'] as num).toInt(),
      eligibleAfterDays: (json['eligibleAfterDays'] as num).toInt(),
      numberOfDaysPerYear: (json['numberOfDaysPerYear'] as num).toInt(),
      carryForwardDays: (json['carryForwardDays'] as num?)?.toInt() ?? 0,
      medicalDocumentRequired: json['medicalDocumentRequired'] as bool,
      advanceNoticeRequired: json['advanceNoticeRequired'] as bool,
      advanceNoticeDays:
          (json['advanceNoticeDays'] as List<dynamic>?)
              ?.map(
                (e) => AdvanceNoticeDaysRequest.fromJson(
                  e as Map<String, dynamic>,
                ),
              )
              .toList() ??
          const [],
    );

Map<String, dynamic> _$LeaveTypeRequestToJson(LeaveTypeRequest instance) =>
    <String, dynamic>{
      '_id': ?instance.id,
      'leaveName': instance.leaveName,
      'leaveCode': instance.leaveCode,
      'leaveType': instance.leaveType,
      'eligibleAfterDays': instance.eligibleAfterDays,
      'numberOfDaysPerYear': instance.numberOfDaysPerYear,
      'carryForwardDays': instance.carryForwardDays,
      'medicalDocumentRequired': instance.medicalDocumentRequired,
      'advanceNoticeRequired': instance.advanceNoticeRequired,
      'advanceNoticeDays': instance.advanceNoticeDays,
    };

AdvanceNoticeDaysRequest _$AdvanceNoticeDaysRequestFromJson(
  Map<String, dynamic> json,
) => AdvanceNoticeDaysRequest(
  leaveDays: (json['leaveDays'] as num).toInt(),
  applyBeforeDays: (json['applyBeforeDays'] as num).toInt(),
);

Map<String, dynamic> _$AdvanceNoticeDaysRequestToJson(
  AdvanceNoticeDaysRequest instance,
) => <String, dynamic>{
  'leaveDays': instance.leaveDays,
  'applyBeforeDays': instance.applyBeforeDays,
};

LeavePolicyRequest _$LeavePolicyRequestFromJson(Map<String, dynamic> json) =>
    LeavePolicyRequest(
      leaveType: (json['leaveType'] as num?)?.toInt(),
      description: json['description'] as String?,
      lang: json['lang'] as String?,
    );

Map<String, dynamic> _$LeavePolicyRequestToJson(LeavePolicyRequest instance) =>
    <String, dynamic>{
      'leaveType': ?instance.leaveType,
      'description': ?instance.description,
      'lang': ?instance.lang,
    };

GetLeavePoliciesRequest _$GetLeavePoliciesRequestFromJson(
  Map<String, dynamic> json,
) => GetLeavePoliciesRequest(
  page: (json['page'] as num).toInt(),
  limit: (json['limit'] as num?)?.toInt() ?? AppConstants.pageSize,
  policyId: json['policyId'] as String?,
  search: json['search'] as String?,
  leaveYearType: json['leaveYearType'] as String?,
);

Map<String, dynamic> _$GetLeavePoliciesRequestToJson(
  GetLeavePoliciesRequest instance,
) => <String, dynamic>{
  'page': instance.page,
  'limit': instance.limit,
  'policyId': ?instance.policyId,
  'search': ?instance.search,
  'leaveYearType': ?instance.leaveYearType,
};
