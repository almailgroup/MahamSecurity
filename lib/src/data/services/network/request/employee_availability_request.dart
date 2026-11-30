import 'package:equatable/equatable.dart';
import 'package:json_annotation/json_annotation.dart';

part 'employee_availability_request.g.dart';

@JsonSerializable(includeIfNull: false)
class EmployeeAvailabilityRequest extends Equatable {
  const EmployeeAvailabilityRequest({
    required this.page,
    required this.limit,
    this.search,
    this.daysLeft,
    this.exactMatch = false,
    this.assigneeUserType,
  });

  final int page;
  final int limit;
  final String? search;
  final String? daysLeft;
  final bool exactMatch;
  final int? assigneeUserType;

  factory EmployeeAvailabilityRequest.fromJson(Map<String, dynamic> json) =>
      _$EmployeeAvailabilityRequestFromJson(json);

  Map<String, dynamic> toJson() => _$EmployeeAvailabilityRequestToJson(this);

  @override
  List<Object?> get props => [page, limit, search, daysLeft, exactMatch, assigneeUserType];
}
