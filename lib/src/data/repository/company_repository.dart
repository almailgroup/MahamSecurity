import 'package:security_saas/src/core/core.dart';
import 'package:security_saas/src/data/data.dart';
import 'package:security_saas/src/data/services/network/request/common.dart';
import 'package:security_saas/src/data/services/network/request/company.dart';
import 'package:security_saas/src/data/services/network/request/holiday.dart';
import 'package:security_saas/src/data/services/network/request/leave_policy_request.dart';
import 'package:security_saas/src/data/services/network/request/legal_data_request.dart';
import 'package:security_saas/src/data/services/network/request/scheduling.dart';
import 'package:security_saas/src/data/services/network/response/response.dart';
import 'package:security_saas/src/data/services/network/response/schedule_response.dart';
import 'package:security_saas/src/utils/constants.dart';

import '../model/shifting_model.dart';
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
    String? cityId,
    String? city,
    String? state,
    required String country,
    String? stateId,
    required String countryId,
    required String address,
    double? radius,
    double? latitude,
    double? longitude,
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
          allowedRadius: radius,
          latitude: latitude,
          longitude: longitude,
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
    required String mobile,
    String? cityId,
    String? city,
    String? state,
    required String country,
    String? stateId,
    required String countryId,
    required String address,
    double? radius,
    double? latitude,
    double? longitude,
  }) async {
    try {
      await _apiClientService.updateSite(
        AddSiteRequest(
          siteId: siteId,
          name: name,
          email: email,
          mobile: mobile,
          cityId: cityId,
          city: city,
          state: state,
          country: country,
          stateId: stateId,
          countryId: countryId,
          address: address,
          allowedRadius: radius,
          latitude: latitude,
          longitude: longitude,
        ),
      );
      return true;
    } catch (error, stackTrace) {
      throw transformError(error, stackTrace);
    }
  }

  Future<void> deleteSites({required String siteId}) async {
    try {
      await _apiClientService.deleteSite(DeleteSiteRequest(siteId: siteId));
    } catch (error, stackTrace) {
      throw transformError(error, stackTrace);
    }
  }

  Future<bool> deleteShifting({required String shiftingId}) async {
    try {
      await _apiClientService.deleteShifting(DeleteShiftingRequest(shiftingId: shiftingId));
      return true;
    } catch (error, stackTrace) {
      throw transformError(error, stackTrace);
    }
  }

  Future<List<SiteData>> getSiteList({
    int page = 1,
    int limit = AppConstants.pageSize,
    String? search,
    int? isActive,
  }) async {
    try {
      final response = await _apiClientService.getSitesList(
        CommonQueryParams(page: page, limit: limit, search: search, isActive: isActive),
      );
      return response;
    } catch (error, stackTrace) {
      throw transformError(error, stackTrace);
    }
  }

  Future<List<ShiftingModel>> getShiftingList({
    int page = 1,
    int limit = AppConstants.pageSize,
    String? search,
    int? isActive,
  }) async {
    try {
      final response = await _apiClientService.getShiftingList(
        CommonQueryParams(page: page, limit: limit, search: search, isActive: isActive),
      );
      return response;
    } catch (error, stackTrace) {
      throw transformError(error, stackTrace);
    }
  }

  Future<bool> activeInactiveSite({String siteId = ''}) async {
    try {
      await _apiClientService.activeInactiveSite(DeleteSiteRequest(siteId: siteId));
      return true;
    } catch (error, stackTrace) {
      throw transformError(error, stackTrace);
    }
  }

  Future<bool> activeInactiveShifting({String shiftingId = ''}) async {
    try {
      await _apiClientService.activeInactiveShifting(DeleteShiftingRequest(shiftingId: shiftingId));
      return true;
    } catch (error, stackTrace) {
      throw transformError(error, stackTrace);
    }
  }

  Future<bool> addSchedule({
    required String siteId,
    required String shiftId,
    required String guardId,
    required String fromDate,
    required String toDate,
    required List<String>? instructions,
  }) async {
    try {
      await _apiClientService.addSchedule(
        SchedulingRequest(
          guardId: guardId,
          fromDate: fromDate,
          toDate: toDate,
          shiftId: shiftId,
          siteId: siteId,
          instructions: instructions,
        ),
      );
      return true;
    } catch (error, stackTrace) {
      throw transformError(error, stackTrace);
    }
  }

  Future<bool> updateSchedule({
    required String schedulingId,
    required String siteId,
    required String shiftId,
    required String guardId,
    required String fromDate,
    required String toDate,
    required List<String>? instructions,
  }) async {
    try {
      await _apiClientService.updateSchedule(
        SchedulingRequest(
          schedulingId: schedulingId,
          guardId: guardId,
          fromDate: fromDate,
          toDate: toDate,
          shiftId: shiftId,
          siteId: siteId,
          instructions: instructions,
        ),
      );
      return true;
    } catch (error, stackTrace) {
      throw transformError(error, stackTrace);
    }
  }

  Future<bool> createGuardType({required String guardType}) async {
    try {
      await _apiClientService.addGuardType(request: {'title': guardType});
      return true;
    } catch (error, stackTrace) {
      throw transformError(error, stackTrace);
    }
  }

  Future<bool> updateGuardType({required GuardType guardType}) async {
    try {
      await _apiClientService.updateGuardType(request: guardType);
      return true;
    } catch (error, stackTrace) {
      throw transformError(error, stackTrace);
    }
  }

  Future<bool> deleteGuardType({required String id}) async {
    try {
      await _apiClientService.deleteGuardType(id);
      return true;
    } catch (error, stackTrace) {
      throw transformError(error, stackTrace);
    }
  }

  Future<bool> activeInactiveGuardType({required String id}) async {
    try {
      await _apiClientService.activeInactiveGuardType(id);
      return true;
    } catch (error, stackTrace) {
      throw transformError(error, stackTrace);
    }
  }

  Future<List<ScheduleResponseData>> getScheduleList({
    int page = 1,
    int limit = AppConstants.pageSize,
    String? guardId,
    String? siteId,
    String? search,
    int? isCancel,
    String? fromDate,
    String? toDate,
  }) async {
    try {
      final response = await _apiClientService.getScheduleList(
        CommonQueryParams(
          page: page,
          limit: limit,
          search: search,
          isCancel: isCancel,
          siteId: siteId,
          fromDate: fromDate,
          toDate: toDate,
        ),
        guardId: guardId,
      );
      return response;
    } catch (error, stackTrace) {
      throw transformError(error, stackTrace);
    }
  }

  Future<dynamic> deleteSchedule({required String id}) async {
    try {
      await _apiClientService.deleteSchedule(SchedulingRequest(schedulingId: id));
    } catch (error, stackTrace) {
      throw transformError(error, stackTrace);
    }
  }

  Future<bool> cancelSchedule({required String id}) async {
    try {
      await _apiClientService.cancelSchedule(SchedulingRequest(schedulingId: id));
      return true;
    } catch (error, stackTrace) {
      throw transformError(error, stackTrace);
    }
  }

  Future<List<HolidayResponseData>> getHolidayList({int page = 1, int limit = AppConstants.pageSize}) async {
    try {
      final response = await _apiClientService.getHoliday(PaginationRequest(page: page, limit: limit));
      return response;
    } catch (error, stackTrace) {
      throw transformError(error, stackTrace);
    }
  }

  Future<bool> addHoliday({required List<HolidayRequest> holidaysList}) async {
    try {
      await _apiClientService.createHoliday(HolidayRequest(holidays: holidaysList));
      return true;
    } catch (error, stackTrace) {
      throw transformError(error, stackTrace);
    }
  }

  Future<bool> deleteHoliday({required String removeHolidays}) async {
    try {
      await _apiClientService.createHoliday(HolidayRequest(removeHolidays: [removeHolidays], holidays: []));
      return true;
    } catch (error, stackTrace) {
      throw transformError(error, stackTrace);
    }
  }

  Future<List<int>> getAvailabilityDays({required List<int> request}) async {
    try {
      final response = await _apiClientService.getAvailabilityDays(request: request);
      return response;
    } catch (error, stackTrace) {
      throw transformError(error, stackTrace);
    }
  }

  Future<bool> updateAvailabilityDays({required List<int> days}) async {
    try {
      await _apiClientService.senUpdateAvailabilityDays(days: days);
      return true;
    } catch (error, stackTrace) {
      throw transformError(error, stackTrace);
    }
  }

  Future<LeavePolicyResponseData> getLeavePolicy({required int leaveType, required String language}) async {
    try {
      final response = await _apiClientService.getLeavePolicy(LeavePolicyRequest(leaveType: leaveType, lang: language));
      return response;
    } catch (error, stackTrace) {
      throw transformError(error, stackTrace);
    }
  }

  Future<bool> addLeavePolicy({required int leaveType, required String leavePolicy, String? language}) async {
    try {
      await _apiClientService.addLeavePolicy(
        LeavePolicyRequest(leaveType: leaveType, description: leavePolicy, lang: language),
      );
      return true;
    } catch (error, stackTrace) {
      throw transformError(error, stackTrace);
    }
  }

  Future<LeavePolicyResponseData> getLegalData({required int type, required String language}) async {
    try {
      final response = await _apiClientService.getLegalData(LegalDataRequest(type: type, lang: language));
      return response;
    } catch (error, stackTrace) {
      throw transformError(error, stackTrace);
    }
  }

  Future<bool> addLegalData({required int type, required String description, required String language}) async {
    try {
      await _apiClientService.addLegalData(LegalDataRequest(type: type, description: description, lang: language));
      return true;
    } catch (error, stackTrace) {
      throw transformError(error, stackTrace);
    }
  }

  Future<UserData?> getCompanyProfile() async {
    try {
      final responseData = await _apiClientService.getCompanyProfile();
      return responseData;
    } catch (error, stackTrace) {
      throw transformError(error, stackTrace);
    }
  }

  Future<bool> createCompanyProfile({
    required String name,
    required String zipCode,
    String? cityId,
    String? city,
    String? state,
    required String country,
    String? stateId,
    required String countryId,
    required String address,
    String? attendanceTimezone,
    String? logo,
  }) async {
    try {
      await _apiClientService.createCompanyProfile(
        AddCompanyProfileRequest(
          cityId: cityId,
          stateId: stateId,
          companyName: name,
          city: city,
          state: state,
          country: country,
          countryId: countryId,
          address: address,
          zipcode: zipCode,
          attendanceTimezone: attendanceTimezone,
          logo: logo,
        ),
      );
      return true;
    } catch (error, stackTrace) {
      throw transformError(error, stackTrace);
    }
  }

  Future<bool> removeFile({String path = ''}) async {
    try {
      await _apiClientService.removeFile(path);
      return true;
    } catch (error, stackTrace) {
      throw transformError(error, stackTrace);
    }
  }
}
