import 'package:equatable/equatable.dart';
import 'package:json_annotation/json_annotation.dart';

part 'account_delete_request_model.g.dart';

@JsonSerializable()
class AccountDeleteRequestModel extends Equatable {
  const AccountDeleteRequestModel({
    this.id,
    this.userId,
    this.name,
    this.requesterUserType,
    this.siteId,
    this.siteName,
    this.status,
    this.companyStatus,
    this.siteStatus,
    this.companyRejectReason,
    this.siteRejectReason,
    this.accountDeleteReason,
    this.createdAt,
  });

  @JsonKey(name: '_id')
  final String? id;
  final String? userId;
  final String? name;
  final int? requesterUserType;
  final String? siteId;
  final String? siteName;
  final int? status;
  final int? companyStatus;
  final int? siteStatus;
  final String? companyRejectReason;
  final String? siteRejectReason;
  final String? accountDeleteReason;
  final DateTime? createdAt;

  String? get trimmedAccountDeleteReason {
    final value = accountDeleteReason?.trim();
    return value != null && value.isNotEmpty ? value : null;
  }

  String? get trimmedSiteRejectReason {
    final value = siteRejectReason?.trim();
    return value != null && value.isNotEmpty ? value : null;
  }

  String? get trimmedCompanyRejectReason {
    final value = companyRejectReason?.trim();
    return value != null && value.isNotEmpty ? value : null;
  }

  bool get hasAnyReason =>
      trimmedAccountDeleteReason != null || trimmedSiteRejectReason != null || trimmedCompanyRejectReason != null;

  Map<String, dynamic> toJson() => _$AccountDeleteRequestModelToJson(this);

  factory AccountDeleteRequestModel.fromJson(Map<String, dynamic> json) => _$AccountDeleteRequestModelFromJson(json);

  @override
  List<Object?> get props => [id];
}
