import 'package:security_saas/src/core/base/loading_handler.dart';
import 'package:security_saas/src/core/core.dart';
import 'package:security_saas/src/data/model/guard_shift_model.dart';
import 'package:security_saas/src/data/repository/guard_repository.dart';

base class ShiftBloc extends PaginationListBloc<GuardShiftData> {
  ShiftBloc(super.initialState, {required this.guardRepository, required this.loadingHandler});

  final GuardRepository guardRepository;
  final LoadingHandler loadingHandler;

  @override
  Future<List<GuardShiftData>> fetchListData(int page) async {
    return await guardRepository.getGuardShift(limit: pageSize, page: page);
  }
}
