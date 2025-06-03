import 'package:security_saas/src/core/base/loading_handler.dart';
import 'package:security_saas/src/core/core.dart';
import 'package:security_saas/src/data/repository/leave_repository.dart';
import 'package:security_saas/src/data/services/network/response/leave_response.dart';

base class LeaveHistoryBloc extends PaginationListBloc<LeaveResponseData> {
  LeaveHistoryBloc(super.initialState, {required this.leaveRepository, required this.loadingHandler});

  final LeaveRepository leaveRepository;
  final LoadingHandler loadingHandler;

  @override
  Future<List<LeaveResponseData>> fetchListData(int page) async {
    return await leaveRepository.getLeaveList(page: page);
  }
}