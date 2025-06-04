import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:security_saas/src/core/base/loading_handler.dart';
import 'package:security_saas/src/core/core.dart';
import 'package:security_saas/src/data/repository/leave_repository.dart';
import 'package:security_saas/src/data/services/network/response/leave_response.dart';
import 'package:security_saas/src/presentation/ui/profile/options/leave/company/logic/company_leave_list_event.dart';
import 'package:security_saas/src/utils/enum.dart';

base class CompanyLeaveHistoryBloc extends PaginationListBloc<LeaveResponseData> {
  CompanyLeaveHistoryBloc(super.initialState, {required this.leaveRepository, required this.loadingHandler}) {
    on<ApproveLeave>(_approveLeave);
    on<RejectLeave>(_rejectLeave);
  }

  final LeaveRepository leaveRepository;
  final LoadingHandler loadingHandler;

  @override
  Future<List<LeaveResponseData>> fetchListData(int page) async {
    return await leaveRepository.getLeaveList(page: page);
  }

  Future<void> _approveLeave(ApproveLeave event, Emitter<PaginationListState<LeaveResponseData>> emit) async {
    try {
      await processRequest(
        () => leaveRepository.approveLeave(leaveId: event.id),
        loadingHandler: loadingHandler.handleLoading,
      );
      updateLeaveStatus(emit, event.id, LeaveRequestStatus.approved);
    } catch (error, stackTrace) {
      handleError(error, stackTrace);
    }
  }

  Future<void> _rejectLeave(RejectLeave event, Emitter<PaginationListState<LeaveResponseData>> emit) async {
    try {
      await processRequest(
        () => leaveRepository.rejectLeave(leaveId: event.id, rejectionReason: event.reason),
        loadingHandler: loadingHandler.handleLoading,
      );
      updateLeaveStatus(emit, event.id, LeaveRequestStatus.rejected);
    } catch (error, stackTrace) {
      handleError(error, stackTrace);
    }
  }

  void updateLeaveStatus(Emitter<PaginationListState<LeaveResponseData>> emit, String id, LeaveRequestStatus status) {
    final List<LeaveResponseData> list = List.from(state.data);

    final index = list.indexWhere((element) => element.id == id);
    if (index != -1) {
      final updatedItem = list[index].copyWith(status: status);
      list[index] = updatedItem;
      emit(state.copyWith(data: list));
    }
  }
}
