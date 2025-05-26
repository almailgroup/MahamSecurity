import 'package:security_saas/src/core/core.dart';
import 'package:security_saas/src/data/data.dart';
import 'package:security_saas/src/data/services/network/request/common.dart';
import 'package:security_saas/src/utils/constants.dart';

import '../model/site_list_model.dart';

final class CompanyRepository extends BaseRepository {
  CompanyRepository({required ApiClientService apiClientService, required AppEnvironment environment})
    : _apiClientService = apiClientService;

  final ApiClientService _apiClientService;

  Future<bool> createSite({
    required String name,
    required String email,
    required String password,
    required String mobile,
    required String cityId,
    required String city,
    required String state,
    required String country,
    required String stateId,
    required String countryId,
    required String address,
  }) async {
    try {
      await _apiClientService.createSite(
        AddSiteRequest(
          cityId: cityId,
          stateId: stateId,
          name: name,
          email: email,
          password: password,
          mobile: mobile,
          city: city,
          state: state,
          country: country,
          countryId: countryId,
          address: address,
        ),
      );
      return true;
    } catch (error, stackTrace) {
      throw transformError(error, stackTrace);
    }
  }

  Future<bool> updateSite({
    required String siteId,
    required String name,
    required String email,
    required String password,
    required String mobile,
    required String cityId,
    required String city,
    required String state,
    required String country,
    required String stateId,
    required String countryId,
    required String address,
  }) async {
    try {
      await _apiClientService.updateSite(
        AddSiteRequest(
          siteId: siteId,
          name: name,
          email: email,
          password: password,
          mobile: mobile,
          cityId: cityId,
          city: city,
          state: state,
          country: country,
          stateId: stateId,
          countryId: countryId,
          address: address,
        ),
      );
      return true;
    } catch (error, stackTrace) {
      throw transformError(error, stackTrace);
    }
  }

  Future<void> deleteSites({required String siteId}) async {
    try {
      await _apiClientService.deleteSite(DeleteSite(siteId: siteId));
    } catch (error, stackTrace) {
      throw transformError(error, stackTrace);
    }
  }

  Future<List<SiteData>> getSiteList({int page = 1, int limit = AppConstants.pageSize}) async {
    try {
      final response = await _apiClientService.getSitesList(PaginationRequest(page: page, limit: limit));
      return response;
    } catch (error, stackTrace) {
      throw transformError(error, stackTrace);
    }
  }

  Future<bool> activeInactiveSite({String siteId = ''}) async {
    try {
      await _apiClientService.activeInactiveSite(DeleteSite(siteId: siteId));
      return true;
    } catch (error, stackTrace) {
      throw transformError(error, stackTrace);
    }
  }
}
