import 'package:equatable/equatable.dart';
import 'package:json_annotation/json_annotation.dart';
import 'package:security_saas/src/utils/constants.dart';

part 'common.g.dart';

@JsonSerializable(includeIfNull: false)
class PaginationRequest extends Equatable {
  const PaginationRequest({required this.page, this.limit = AppConstants.pageSize, this.startDate, this.endDate});

  factory PaginationRequest.fromJson(Map<String, dynamic> json) => _$PaginationRequestFromJson(json);

  final int page;
  final int limit;
  final String? startDate;
  final String? endDate;

  @override
  List<Object?> get props => [page, limit, startDate, endDate];

  Map<String, dynamic> toJson() => _$PaginationRequestToJson(this);
}

@JsonSerializable(includeIfNull: false)
class CommonQueryParams extends PaginationRequest {
  const CommonQueryParams({
    required super.page,
    super.limit = AppConstants.pageSize,
    super.startDate,
    super.endDate,
    this.search,
    this.companyId,
    this.siteId,
    this.guardId,
    this.isActive,
    this.isCancel,
    this.status,
    this.fromDate,
    this.toDate,
    this.leaveType,
    this.type,
    this.guardTypeId,
    this.complainType,
  });

  factory CommonQueryParams.fromJson(Map<String, dynamic> json) => _$CommonQueryParamsFromJson(json);

  final String? search;
  final String? companyId;
  final String? siteId;
  final int? isCancel;
  final int? isActive;
  final int? status;
  final int? leaveType;
  final int? type;
  final String? fromDate;
  final String? toDate;
  final String? guardId;
  final String? guardTypeId;
  final int? complainType;

  @override
  List<Object?> get props =>
      super.props +
      [
        search,
        companyId,
        siteId,
        isActive,
        status,
        fromDate,
        toDate,
        isCancel,
        guardId,
        leaveType,
        type,
        guardTypeId,
        complainType,
      ];

  @override
  Map<String, dynamic> toJson() => _$CommonQueryParamsToJson(this);
}
