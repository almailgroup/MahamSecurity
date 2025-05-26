import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:security_saas/src/core/base/loading_handler.dart';
import 'package:security_saas/src/core/core.dart';
import 'package:security_saas/src/data/model/site_list_model.dart';
import 'package:security_saas/src/data/repository/company_repository.dart';

import 'create_site_list_event.dart';

base class CreateSiteListBloc extends PaginationListBloc<SiteData> {
  CreateSiteListBloc(super.initialState, {required this.companyRepository, required this.loadingHandler});

  final CompanyRepository companyRepository;
  final LoadingHandler loadingHandler;

  Future<void> onDeleteSites({required String siteId}) async {
    try {
      await processRequest(() {
        companyRepository.deleteSites(siteId: siteId);
        return RefreshSiteList();
      }, loadingHandler: loadingHandler.handleLoading);
    } catch (error, stackTrace) {
      handleError(error, stackTrace);
    }
  }

  void deleteData(Emitter<PaginationListState> emit, int index) {
    final List<SiteData> tempList = List.from(state.data);
    tempList.removeAt(index);
    emit(state.copyWith(data: tempList));
  }

  @override
  Future<List<SiteData>> fetchListData(int page) async {
    return await companyRepository.getSiteList(limit: pageSize, page: page);
  }

  Future<void> activeInactiveSite({required String siteId}) async {
    try {
      await processRequest(() {
        return companyRepository.activeInactiveSite(siteId: siteId);
      }, loadingHandler: loadingHandler.handleLoading);
    } catch (error, stackTrace) {
      handleError(error, stackTrace);
    }
  }
}
