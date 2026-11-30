import 'package:equatable/equatable.dart';
import 'package:security_saas/src/core/core.dart';
import 'package:security_saas/src/data/services/network/response/employee_availability_response.dart';
import 'package:security_saas/src/utils/constants.dart';

class EmployeeAvailabilityState extends Equatable {
  const EmployeeAvailabilityState({
    this.status = const ProgressStatusInitial(),
    this.data = const [],
    this.page = 1,
    this.limit = AppConstants.pageSize,
    this.search = '',
    this.daysLeft = 'All',
    this.assigneeUserType = 5,
    this.reachAtEnd = false,
  });

  final ProgressStatus<dynamic> status;
  final List<EmployeeAvailabilityResponse> data;
  final int page;
  final int limit;
  final String search;
  final String daysLeft;
  final int assigneeUserType;
  final bool reachAtEnd;

  EmployeeAvailabilityState copyWith({
    ProgressStatus<dynamic>? status,
    List<EmployeeAvailabilityResponse>? data,
    int? page,
    int? limit,
    String? search,
    String? daysLeft,
    int? assigneeUserType,
    bool? reachAtEnd,
  }) {
    return EmployeeAvailabilityState(
      status: status ?? this.status,
      data: data ?? this.data,
      page: page ?? this.page,
      limit: limit ?? this.limit,
      search: search ?? this.search,
      daysLeft: daysLeft ?? this.daysLeft,
      assigneeUserType: assigneeUserType ?? this.assigneeUserType,
      reachAtEnd: reachAtEnd ?? this.reachAtEnd,
    );
  }

  @override
  List<Object?> get props => [status, data, page, limit, search, daysLeft, assigneeUserType, reachAtEnd];
}
