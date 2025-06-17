import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:security_saas/src/core/base/loading_handler.dart';
import 'package:security_saas/src/core/core.dart';
import 'package:security_saas/src/data/repository/role_permission_repository.dart';
import 'package:security_saas/src/data/services/network/response/supervisor_response_data.dart';
import 'package:security_saas/src/presentation/ui/profile/options/role_permission/supervisor_list/logic/supervisor_list_event.dart';
import 'package:security_saas/src/utils/enum.dart';

base class SupervisorListBloc extends PaginationListBloc<SupervisorResponseData> {
  SupervisorListBloc(super.initialState, {required this.rolePermissionRepository, required this.loadingHandler}) {
    on<DeleteSupervisor>(onDeleteSupervisor);
    on<ActiveDeActiveSupervisor>(activeInactiveSupervisor);
  }

  final RolePermissionRepository rolePermissionRepository;
  final LoadingHandler loadingHandler;

  @override
  Future<List<SupervisorResponseData>> fetchListData(int page) async {
    return await rolePermissionRepository.getSupervisorList(page: page);
  }

  Future<void> onDeleteSupervisor(
    DeleteSupervisor event,
    Emitter<PaginationListState<SupervisorResponseData>> emit,
  ) async {
    try {
      final result = await processRequest(() {
        return rolePermissionRepository.deleteSupervisor(supervisorId: event.id);
      }, loadingHandler: loadingHandler.handleLoading);
      if (result ?? false) {
        deleteData(emit, event.id);
        event.callback();
      }
    } catch (error, stackTrace) {
      handleError(error, stackTrace);
    }
  }

  void deleteData(Emitter<PaginationListState> emit, String id) {
    final List<SupervisorResponseData> list = List.from(state.data);
    list.removeWhere((element) => element.id == id);
    emit(state.copyWith(data: list));
  }

  Future<void> activeInactiveSupervisor(
    ActiveDeActiveSupervisor event,
    Emitter<PaginationListState<SupervisorResponseData>> emit,
  ) async {
    try {
      await processRequest(() {
        return rolePermissionRepository.activeInactiveSupervisor(supervisorId: event.id);
      }, loadingHandler: loadingHandler.handleLoading);
      activeDeActiveGuard(emit, event.id, event.index);
    } catch (error, stackTrace) {
      handleError(error, stackTrace);
    }
  }

  void activeDeActiveGuard(Emitter<PaginationListState> emit, String id, int index) {
    final List<SupervisorResponseData> list = List.from(state.data);
    list[index] = list[index].copyWith(
      isActive: list[index].isActive == 1 ? ActiveStatus.inactive.value : ActiveStatus.active.value,
    );
    emit(state.copyWith(data: list));
  }
}
