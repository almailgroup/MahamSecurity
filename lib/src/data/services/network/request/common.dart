import 'package:equatable/equatable.dart';
import 'package:json_annotation/json_annotation.dart';
import 'package:security_saas/src/utils/constants.dart';

part 'common.g.dart';

@JsonSerializable()
class PaginationRequest extends Equatable {
  const PaginationRequest({required this.page, this.limit = AppConstants.pageSize});

  factory PaginationRequest.fromJson(Map<String, dynamic> json) => _$PaginationRequestFromJson(json);

  final int page;
  final int limit;

  @override
  List<Object?> get props => [page, limit];

  Map<String, dynamic> toJson() => _$PaginationRequestToJson(this);
}

@JsonSerializable(includeIfNull: false)
class CommonQueryParams extends PaginationRequest {
  const CommonQueryParams({
    required super.page,
    super.limit = AppConstants.pageSize,
    this.search,
    this.companyId,
    this.siteId,
    this.isActive,
  });

  factory CommonQueryParams.fromJson(Map<String, dynamic> json) => _$CommonQueryParamsFromJson(json);

  final String? search;
  final String? companyId;
  final String? siteId;
  final int? isActive;

  @override
  List<Object?> get props => super.props + [search, companyId, siteId, isActive];

  @override
  Map<String, dynamic> toJson() => _$CommonQueryParamsToJson(this);
}
