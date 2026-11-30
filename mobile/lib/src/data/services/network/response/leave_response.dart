import 'package:json_annotation/json_annotation.dart';
import 'package:security_saas/src/data/services/network/request/leave_request.dart';
import 'package:security_saas/src/data/services/network/response/document_response_model.dart';
import 'package:security_saas/src/utils/enum.dart';

part 'leave_response.g.dart';

@JsonSerializable()
class LeaveResponseData {
  LeaveResponseData({
    this.id,
    this.userId,
    this.leaveType,
    this.leaveDate,
    this.totalDays,
    this.reason,
    this.moduleType,
    this.status,
    this.siteStatus,
    this.companyStatus,
    this.appliedByType,
    this.siteActionBy,
    this.siteActionAt,
    this.siteRejectionReason,
    this.approvedBy,
    this.approvedAt,
    this.rejectionReason,
    this.leaveName,
    this.leaveCode,
    this.companyLeaveTypeId,
    this.companyRejectionReason,
    this.appliedBy,
    this.companyActionBy,
    this.companyActionAt,
    this.isCancelled,
    this.isPolicyChanged,
    this.isSalaryReleased,
    this.isDeleted,
    this.createdAt,
    this.updatedAt,
    this.document,
    this.documents,
    this.v,
    this.assigneeUserType,
    this.personalLeave = false,
    this.siteName,
  });

  @JsonKey(name: '_id')
  final String? id;
  final CommonUserData? userId;
  final LeaveRequestType? leaveType;
  final List<LeaveDate>? leaveDate;
  final double? totalDays;
  final String? reason;
  final String? moduleType;

  /// Client-only. Defaults apply-leave to the workforce tab that was open.
  final int? assigneeUserType;

  /// Client-only. Site supervisor applying or editing their own leave, same as a guard.
  @JsonKey(includeFromJson: false, includeToJson: false)
  final bool personalLeave;
  final LeaveRequestStatus? status;
  final LeaveRequestStatus? siteStatus;
  final LeaveRequestStatus? companyStatus;
  final int? appliedByType;
  final CommonUserData? siteActionBy;
  final String? siteActionAt;
  final String? siteRejectionReason;
  final CommonUserData? approvedBy;
  final String? approvedAt;
  final String? rejectionReason;
  final String? leaveName;
  final String? leaveCode;
  final String? companyLeaveTypeId;
  final String? companyRejectionReason;
  final CommonUserData? appliedBy;
  final CommonUserData? companyActionBy;
  final bool? isCancelled;
  final bool? isPolicyChanged;
  final bool? isSalaryReleased;
  final String? companyActionAt;
  final int? isDeleted;
  final DateTime? createdAt;
  final DateTime? updatedAt;
  final List<DocumentResponseModel>? document;
  final List<DocumentResponseModel>? documents;

  /// Details returns `document`; the list returns `documents`.
  List<DocumentResponseModel> get attachments {
    final fromDetails = document;
    if (fromDetails != null && fromDetails.isNotEmpty) return fromDetails;
    return documents ?? const [];
  }

  /// Site supervisor leave is approved by the company only.
  bool get isSiteSupervisorSubject => userId?.userType == UserType.siteSupervisor.value;

  /// Schedule site, or the employee's assigned site when no schedule matches.
  final String? siteName;

  @JsonKey(name: '__v')
  final int? v;

  factory LeaveResponseData.fromJson(Map<String, dynamic> json) => _$LeaveResponseDataFromJson(json);

  Map<String, dynamic> toJson() => _$LeaveResponseDataToJson(this);

  LeaveResponseData copyWith({
    String? id,
    CommonUserData? userId,
    LeaveRequestType? leaveType,
    List<LeaveDate>? leaveDate,
    double? totalDays,
    String? reason,
    String? moduleType,
    int? assigneeUserType,
    bool? personalLeave,
    LeaveRequestStatus? status,
    CommonUserData? approvedBy,
    String? approvedAt,
    String? rejectionReason,
    String? leaveName,
    String? leaveCode,
    String? companyLeaveTypeId,
    String? companyRejectionReason,
    CommonUserData? appliedBy,
    CommonUserData? companyActionBy,
    LeaveRequestStatus? siteStatus,
    LeaveRequestStatus? companyStatus,
    CommonUserData? siteActionBy,
    String? siteRejectionReason,
    bool? isCancelled,
    bool? isPolicyChanged,
    bool? isSalaryReleased,
    int? isDeleted,
    DateTime? createdAt,
    DateTime? updatedAt,
    List<DocumentResponseModel>? document,
    List<DocumentResponseModel>? documents,
    int? v,
    String? siteName,
  }) {
    return LeaveResponseData(
      id: id ?? this.id,
      userId: userId ?? this.userId,
      leaveType: leaveType ?? this.leaveType,
      leaveDate: leaveDate ?? this.leaveDate,
      totalDays: totalDays ?? this.totalDays,
      reason: reason ?? this.reason,
      moduleType: moduleType ?? this.moduleType,
      assigneeUserType: assigneeUserType ?? this.assigneeUserType,
      personalLeave: personalLeave ?? this.personalLeave,
      status: status ?? this.status,
      approvedBy: approvedBy ?? this.approvedBy,
      approvedAt: approvedAt ?? this.approvedAt,
      rejectionReason: rejectionReason ?? this.rejectionReason,
      leaveName: leaveName ?? this.leaveName,
      leaveCode: leaveCode ?? this.leaveCode,
      companyLeaveTypeId: companyLeaveTypeId ?? this.companyLeaveTypeId,
      companyRejectionReason: companyRejectionReason ?? this.companyRejectionReason,
      appliedBy: appliedBy ?? this.appliedBy,
      companyActionBy: companyActionBy ?? this.companyActionBy,
      siteStatus: siteStatus ?? this.siteStatus,
      companyStatus: companyStatus ?? this.companyStatus,
      siteActionBy: siteActionBy ?? this.siteActionBy,
      siteRejectionReason: siteRejectionReason ?? this.siteRejectionReason,
      isCancelled: isCancelled ?? this.isCancelled,
      isPolicyChanged: isPolicyChanged ?? this.isPolicyChanged,
      isSalaryReleased: isSalaryReleased ?? this.isSalaryReleased,
      isDeleted: isDeleted ?? this.isDeleted,
      createdAt: createdAt ?? this.createdAt,
      updatedAt: updatedAt ?? this.updatedAt,
      document: document ?? this.document,
      documents: documents ?? this.documents,
      v: v ?? this.v,
      siteName: siteName ?? this.siteName,
    );
  }
}

@JsonSerializable()
class CommonUserData {
  CommonUserData({
    required this.id,
    required this.name,
    required this.email,
    required this.companyId,
    this.profileImage,
    this.userType,
  });

  @JsonKey(name: '_id')
  final String? id;
  final String? name;
  final String? email;
  final String? companyId;
  final String? profileImage;
  final int? userType;

  factory CommonUserData.fromJson(Map<String, dynamic> json) => _$CommonUserDataFromJson(json);

  Map<String, dynamic> toJson() => _$CommonUserDataToJson(this);

  CommonUserData copyWith({
    String? id,
    String? name,
    String? email,
    String? companyId,
    String? profileImage,
    int? userType,
  }) {
    return CommonUserData(
      id: id ?? this.id,
      name: name ?? this.name,
      email: email ?? this.email,
      companyId: companyId ?? this.companyId,
      profileImage: profileImage ?? this.profileImage,
      userType: userType ?? this.userType,
    );
  }
}

/// Site supervisor leave for themselves uses the guard apply/edit flow.
bool isPersonalSiteSupervisorLeave({
  required int? userType,
  required String? currentUserId,
  LeaveResponseData? leave,
}) {
  if (userType != UserType.siteSupervisor.value) return false;
  if (leave?.personalLeave == true) return true;
  final subjectId = leave?.userId?.id?.trim();
  final selfId = currentUserId?.trim();
  return subjectId != null && subjectId.isNotEmpty && subjectId == selfId;
}
