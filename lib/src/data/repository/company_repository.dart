import 'package:security_saas/src/core/core.dart';
import 'package:security_saas/src/data/data.dart';
import 'package:security_saas/src/data/services/network/request/common.dart';
import 'package:security_saas/src/utils/constants.dart';

import '../model/site_list_model.dart';

final class CompanyRepository extends BaseRepository {
  CompanyRepository({
    required LocalStorageService localStorageService,
    required ApiClientService apiClientService,
    required FirebaseService firebaseService,
    required AppEnvironment environment,
  }) : _localStorageService = localStorageService,
       _apiClientService = apiClientService,
       _firebaseService = firebaseService;

  final LocalStorageService _localStorageService;
  final ApiClientService _apiClientService;
  final FirebaseService _firebaseService;

  Future<bool> createSite({
    required String name,
    required String email,
    required String password,
    required String mobile,
    required String street,
    required String city,
    required String state,
    required String country,
    required String zipcode,
    required String countryId,
    required List<double> coordinates,
    required String address,
  }) async {
    try {
      await _apiClientService.createSite(
        AddSiteRequest(
          name: name,
          email: email,
          password: password,
          mobile: mobile,
          street: street,
          city: city,
          state: state,
          country: country,
          zipcode: zipcode,
          countryId: countryId,
          coordinates: coordinates,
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
    required String street,
    required String city,
    required String state,
    required String country,
    required String zipcode,
    required String countryId,
    required List<double> coordinates,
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
          street: street,
          city: city,
          state: state,
          country: country,
          zipcode: zipcode,
          countryId: countryId,
          coordinates: coordinates,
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
