import 'package:security_saas/src/core/base/loading_handler.dart';
import 'package:security_saas/src/data/repository/leave_repository.dart';
import 'package:security_saas/src/data/services/network/response/leave_response.dart';
import 'package:security_saas/src/presentation/presentation.dart';

import '../../../../../../../../../core/core.dart';

base class LeaveSummaryBloc extends PaginationListBloc<LeaveResponseData> {
  LeaveSummaryBloc(
    super.initialState, {
    required this.leaveRepository,
    required this.loadingHandler,
    required this.args,
  });

  final LeaveRepository leaveRepository;
  final LoadingHandler loadingHandler;
  final LeaveSummaryArgs? args;

  @override
  Future<List<LeaveResponseData>> fetchListData(int page) async {
    return await leaveRepository.getLeaveList(page: page, startDate: args?.startDate, endDate: args?.endDate);
  }
}
