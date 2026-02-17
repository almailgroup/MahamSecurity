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
    this.approvedBy,
    this.approvedAt,
    this.rejectionReason,
    this.isDeleted,
    this.createdAt,
    this.updatedAt,
    this.document,
    this.documents,
    this.v,
  });

  @JsonKey(name: '_id')
  final String? id;
  final CommonUserData? userId;
  final LeaveRequestType? leaveType;
  final List<LeaveDate>? leaveDate;
  final double? totalDays;
  final String? reason;
  final String? moduleType;
  final LeaveRequestStatus? status;
  final CommonUserData? approvedBy;
  final String? approvedAt;
  final String? rejectionReason;
  final int? isDeleted;
  final DateTime? createdAt;
  final DateTime? updatedAt;
  final List<DocumentResponseModel>? document;
  final List<DocumentResponseModel>? documents;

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
    LeaveRequestStatus? status,
    CommonUserData? approvedBy,
    String? approvedAt,
    String? rejectionReason,
    int? isDeleted,
    DateTime? createdAt,
    DateTime? updatedAt,
    List<DocumentResponseModel>? document,
    List<DocumentResponseModel>? documents,
    int? v,
  }) {
    return LeaveResponseData(
      id: id ?? this.id,
      userId: userId ?? this.userId,
      leaveType: leaveType ?? this.leaveType,
      leaveDate: leaveDate ?? this.leaveDate,
      totalDays: totalDays ?? this.totalDays,
      reason: reason ?? this.reason,
      moduleType: moduleType ?? this.moduleType,
      status: status ?? this.status,
      approvedBy: approvedBy ?? this.approvedBy,
      approvedAt: approvedAt ?? this.approvedAt,
      rejectionReason: rejectionReason ?? this.rejectionReason,
      isDeleted: isDeleted ?? this.isDeleted,
      createdAt: createdAt ?? this.createdAt,
      updatedAt: updatedAt ?? this.updatedAt,
      document: document ?? this.document,
      documents: documents ?? this.documents,
      v: v ?? this.v,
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
  });

  @JsonKey(name: '_id')
  final String? id;
  final String? name;
  final String? email;
  final String? companyId;
  final String? profileImage;

  factory CommonUserData.fromJson(Map<String, dynamic> json) => _$CommonUserDataFromJson(json);

  Map<String, dynamic> toJson() => _$CommonUserDataToJson(this);

  CommonUserData copyWith({String? id, String? name, String? email, String? companyId, String? profileImage}) {
    return CommonUserData(
      id: id ?? this.id,
      name: name ?? this.name,
      email: email ?? this.email,
      companyId: companyId ?? this.companyId,
      profileImage: profileImage ?? this.profileImage,
    );
  }
}
