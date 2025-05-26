import 'package:flutter/cupertino.dart';
import 'package:security_saas/src/core/base/loading_handler.dart';
import 'package:security_saas/src/core/core.dart';
import 'package:security_saas/src/data/model/guard_response_data.dart';
import 'package:security_saas/src/data/repository/guard_repository.dart';

base class GuardListBloc extends PaginationListBloc<GuardResponseData> {
  GuardListBloc(super.initialState, {required this.guardRepository, required this.loadingHandler});

  final GuardRepository guardRepository;
  final LoadingHandler loadingHandler;

  Future<void> onDeleteGuard({required String guardId}) async {
    try {
      await processRequest(() {
        return guardRepository.deleteGuard(guardId: guardId).then((value) => RefreshIndicatorMode.refresh);
      }, loadingHandler: loadingHandler.handleLoading);
    } catch (error, stackTrace) {
      handleError(error, stackTrace);
    }
  }

  @override
  Future<List<GuardResponseData>> fetchListData(int page) async {
    return await guardRepository.getGuardList(limit: pageSize, page: page);
  }

  Future<void> activeInactiveGuard({required String guardId}) async {
    try {
      await processRequest(() {
        return guardRepository.activeInactiveGuard(guardId: guardId);
      }, loadingHandler: loadingHandler.handleLoading);
    } catch (error, stackTrace) {
      handleError(error, stackTrace);
    }
  }
}
