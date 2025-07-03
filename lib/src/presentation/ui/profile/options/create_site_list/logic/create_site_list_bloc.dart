import 'dart:async';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:security_saas/src/core/base/loading_handler.dart';
import 'package:security_saas/src/core/core.dart';
import 'package:security_saas/src/data/model/site_list_model.dart';
import 'package:security_saas/src/data/repository/company_repository.dart';
import 'package:security_saas/src/utils/enum.dart';
import 'create_site_list_event.dart';

base class CreateSiteListBloc extends PaginationListBloc<SiteData> {
  CreateSiteListBloc(
    super.initialState, {
    required this.companyRepository,
    required this.loadingHandler,
  }) {
    on<DeleteSiteList>(_deleteSiteList);
    on<ActiveDeActiveSiteList>(_activeInactiveSite);
  }

  final CompanyRepository companyRepository;
  final LoadingHandler loadingHandler;

  @override
  Future<List<SiteData>> fetchListData(int page) async {
    return await companyRepository.getSiteList(limit: pageSize, page: page);
  }

  Future<void> _activeInactiveSite(ActiveDeActiveSiteList event, Emitter<PaginationListState<SiteData>> emit) async {
    try {
      await processRequest(
        () => companyRepository.activeInactiveSite(siteId: event.id),
        loadingHandler: loadingHandler.handleLoading,
        throwOnError: true,
      );
      activeDeActiveSite(emit, event.id, event.index);
    } catch (error, stackTrace) {
      handleError(error, stackTrace);
    }
  }

  Future<void> _deleteSiteList(DeleteSiteList event, Emitter<PaginationListState<SiteData>> emit) async {
    try {
      await processRequest(
        () => companyRepository.deleteSites(siteId: event.id),
        loadingHandler: loadingHandler.handleLoading,
        throwOnError: true,
      );
      deleteData(emit, event.id);
      event.callback();
    } catch (error, stackTrace) {
      handleError(error, stackTrace);
    }
  }

  void deleteData(Emitter<PaginationListState> emit, String id) {
    final List<SiteData> list = List.from(state.data);
    list.removeWhere((element) => element.id == id);
    emit(state.copyWith(data: list));
  }

  void activeDeActiveSite(Emitter<PaginationListState> emit, String id, int index) {
    final List<SiteData> list = List.from(state.data);
    list[index] = list[index].copyWith(
      isActive:
          list[index].isActive == ActiveStatus.active.value ? ActiveStatus.inactive.value : ActiveStatus.active.value,
    );
    emit(state.copyWith(data: list));
  }
}
