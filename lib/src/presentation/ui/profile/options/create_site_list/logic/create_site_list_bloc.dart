import 'package:flutter/cupertino.dart';
import 'package:security_saas/src/core/base/loading_handler.dart';
import 'package:security_saas/src/core/core.dart';
import 'package:security_saas/src/data/model/site_list_model.dart';
import 'package:security_saas/src/data/repository/company_repository.dart';

base class CreateSiteListBloc extends PaginationListBloc<SiteData> {
  CreateSiteListBloc(super.initialState, {required this.companyRepository, required this.loadingHandler});

  final CompanyRepository companyRepository;
  final LoadingHandler loadingHandler;

  Future<void> onDeleteSites({required String siteId}) async {
    try {
      await processRequest(() {
        return companyRepository.deleteSites(siteId: siteId).then((value) => RefreshIndicatorMode.refresh);
      }, loadingHandler: loadingHandler.handleLoading);
    } catch (error, stackTrace) {
      handleError(error, stackTrace);
    }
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
