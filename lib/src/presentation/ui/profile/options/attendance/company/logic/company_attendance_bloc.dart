import 'package:security_saas/src/core/base/loading_handler.dart';
import 'package:security_saas/src/core/logic/pagination_list.dart';
import 'package:security_saas/src/data/repository/attendance_repository.dart';
import 'package:security_saas/src/data/repository/company_repository.dart';
import 'package:security_saas/src/data/services/network/request/common.dart';
import 'package:security_saas/src/data/services/network/response/attendance_response.dart';

base class CompanyAttendanceBloc extends PaginationListBloc<AttendanceResponse> {
  CompanyAttendanceBloc(
    super.initialState, {
    required this.attendanceRepository,
    required this.companyRepository,
    required this.loadingHandler,
  });

  final CompanyRepository companyRepository;
  final AttendanceRepository attendanceRepository;
  final LoadingHandler loadingHandler;

  /// fetch attendance  list
  @override
  Future<List<AttendanceResponse>> fetchListData(int page) =>
      attendanceRepository.companyAttendanceList(request: PaginationRequest(limit: pageSize, page: page));
}
