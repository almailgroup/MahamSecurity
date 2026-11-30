import 'package:security_saas/src/core/core.dart';
import 'package:security_saas/src/data/data.dart';
import 'package:security_saas/src/data/model/employee_note_model.dart';
import 'package:security_saas/src/data/services/network/request/common.dart';
import 'package:security_saas/src/data/services/network/request/company.dart';
import 'package:security_saas/src/data/services/network/request/employee_availability_request.dart';
import 'package:security_saas/src/data/services/network/request/holiday.dart';
import 'package:security_saas/src/data/services/network/request/leave_policy_request.dart';
import 'package:security_saas/src/data/services/network/request/legal_data_request.dart';
import 'package:security_saas/src/data/services/network/request/notes.dart';
import 'package:security_saas/src/data/services/network/request/scheduling.dart';
import 'package:security_saas/src/data/services/network/response/response.dart';
import 'package:security_saas/src/data/services/network/response/schedule_response.dart';
import 'package:security_saas/src/utils/constants.dart';
import 'package:security_saas/src/utils/enum.dart';

import '../model/shifting_model.dart';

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
    String? displayAddress,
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
          displayAddress: displayAddress,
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
    String? displayAddress,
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
          displayAddress: displayAddress,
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
    String? siteId,
  }) async {
    try {
      final response = await _apiClientService.getShiftingList(
        CommonQueryParams(page: page, limit: limit, search: search, isActive: isActive, siteId: siteId),
      );
      return response;
    } catch (error, stackTrace) {
      throw transformError(error, stackTrace);
    }
  }

  Future<List<EmployeeNoteData>> getEmployeeNotes({
    int page = 1,
    int limit = AppConstants.pageSize,
    String? guardId,
    String? search,
  }) async {
    try {
      final response = await _apiClientService.getEmployeeNotes(
        CommonQueryParams(page: page, limit: limit, search: search, guardId: guardId),
      );
      return response;
    } catch (error, stackTrace) {
      throw transformError(error, stackTrace);
    }
  }

  // region -------------------- Notes (Guard / Site / Company) --------------------

  Future<List<EmployeeNoteData>> getNotes({
    int page = 1,
    int limit = AppConstants.pageSize,
    String? search,
    int? userType,
    String? siteId,
    String? guardId,
  }) async {
    try {
      return await _apiClientService.getCompanyNotesList(
        page: page,
        limit: limit,
        search: search,
        userType: userType,
        siteId: siteId,
        guardId: guardId,
      );
    } catch (error, stackTrace) {
      throw transformError(error, stackTrace);
    }
  }

  Future<void> addUpdateNote({
    String? noteId,
    required String title,
    required String description,
    required String date,
    List<UploadFileResponse>? document,
  }) async {
    try {
      await _apiClientService.noteAddUpdate(
        NotesRequest(noteId: noteId, title: title, description: description, date: date, document: document),
      );
    } catch (error, stackTrace) {
      throw transformError(error, stackTrace);
    }
  }

  Future<void> deleteNote(String noteId) async {
    try {
      await _apiClientService.deleteNote(noteId);
    } catch (error, stackTrace) {
      throw transformError(error, stackTrace);
    }
  }

  // endregion -------------------- Notes --------------------

  Future<bool> activeInactiveSite({String siteId = ''}) async {
    try {
      await _apiClientService.activeInactiveSite(DeleteSiteRequest(siteId: siteId));
      return true;
    } catch (error, stackTrace) {
      throw transformError(error, stackTrace);
    }
  }

  Future<({String? qrKey, String? generatedAt})?> getSiteQrCode({required String siteId}) async {
    try {
      return await _apiClientService.getSiteQrCode(siteId);
    } catch (error, stackTrace) {
      throw transformError(error, stackTrace);
    }
  }

  Future<RegenerateSiteQrData?> regenerateSiteQrCode({required String siteId, required UserType userType}) async {
    try {
      final request = DeleteSiteRequest(siteId: siteId);
      return userType == UserType.siteSupervisor
          ? await _apiClientService.getMySiteQr(request)
          : await _apiClientService.regenerateSiteQrCode(request);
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
    required String assigneeId,
    required int assigneeUserType,
    required String fromDate,
    required String toDate,
    required List<String>? instructions,
  }) async {
    try {
      await _apiClientService.addSchedule(
        SchedulingRequest(
          assigneeId: assigneeId,
          assigneeUserType: assigneeUserType,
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
    required String assigneeId,
    required int assigneeUserType,
    required String fromDate,
    required String toDate,
    required List<String>? instructions,
  }) async {
    try {
      await _apiClientService.updateSchedule(
        SchedulingRequest(
          schedulingId: schedulingId,
          assigneeId: assigneeId,
          assigneeUserType: assigneeUserType,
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
    int? assigneeUserType,
    bool assignedSchedules = false,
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
        assigneeUserType: assigneeUserType,
        assignedSchedules: assignedSchedules,
      );
      return response;
    } catch (error, stackTrace) {
      throw transformError(error, stackTrace);
    }
  }

  Future<void> changeSchedulePeriod({
    required List<String> assigneeIds,
    String? schedulingId,
    String? siteId,
    required int assigneeUserType,
    required String fromDate,
    required String toDate,
    required String startTime,
    required String endTime,
    String? shiftName,
  }) async {
    try {
      await _apiClientService.changeSchedulePeriod({
        'assigneeIds': assigneeIds,
        if (schedulingId != null && schedulingId.isNotEmpty) 'schedulingId': schedulingId,
        if (siteId != null && siteId.isNotEmpty) 'siteId': siteId,
        'assigneeUserType': assigneeUserType,
        'fromDate': fromDate,
        'toDate': toDate,
        'startTime': startTime,
        'endTime': endTime,
        if (shiftName != null && shiftName.isNotEmpty) 'shiftName': shiftName,
      });
    } catch (error, stackTrace) {
      throw transformError(error, stackTrace);
    }
  }

  Future<List<EmployeeAvailabilityResponse>> getEmployeeAvailability({
    int page = 1,
    int limit = AppConstants.pageSize,
    String? search,
    String? daysLeft,
    bool exactMatch = false,
    int? assigneeUserType,
  }) async {
    try {
      final response = await _apiClientService.getEmployeeAvailability(
        EmployeeAvailabilityRequest(
          page: page,
          limit: limit,
          search: search,
          daysLeft: daysLeft,
          exactMatch: exactMatch,
          assigneeUserType: assigneeUserType,
        ),
      );
      return response;
    } catch (error, stackTrace) {
      throw transformError(error, stackTrace);
    }
  }

  Future<List<SiteWithoutGuard>> getSitesWithoutAssignedGuard({
    int page = 1,
    int limit = AppConstants.pageSize,
    String? search,
  }) async {
    try {
      return await _apiClientService.getSitesWithoutAssignedGuard(page: page, limit: limit, search: search);
    } catch (error, stackTrace) {
      throw transformError(error, stackTrace);
    }
  }

  Future<List<SiteWithoutGuard>> getUnassignedSiteManagements() async {
    try {
      return await _apiClientService.getUnassignedSiteManagements();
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

  Future<List<HolidayResponseData>> getHolidayList({
    int page = 1,
    int limit = AppConstants.pageSize,
    bool isPermission = false,
  }) async {
    try {
      final response = await _apiClientService.getHoliday(
        PaginationRequest(page: page, limit: limit),
        isPermission: isPermission,
      );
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

  Future<List<LeavePolicyData>> getLeavePolicies({
    int page = 1,
    int limit = AppConstants.pageSize,
    String? policyId,
    String? search,
    String? leaveYearType,
  }) async {
    try {
      final response = await _apiClientService.getLeavePolicies(
        GetLeavePoliciesRequest(
          page: page,
          limit: limit,
          policyId: policyId,
          search: search,
          leaveYearType: leaveYearType,
        ),
      );
      return response;
    } catch (error, stackTrace) {
      throw transformError(error, stackTrace);
    }
  }

  Future<bool> addLeavePolicy(AddLeavePolicyRequest request) async {
    try {
      await _apiClientService.addLeavePolicy(request);
      return true;
    } catch (error, stackTrace) {
      throw transformError(error, stackTrace);
    }
  }

  Future<bool> addLeaveType(String policyId, LeaveTypeRequest request) async {
    try {
      await _apiClientService.addLeaveType(policyId, request);
      return true;
    } catch (error, stackTrace) {
      throw transformError(error, stackTrace);
    }
  }

  Future<List<LeaveTypeData>> getLeaveTypes(String policyId) async {
    try {
      final response = await _apiClientService.getLeaveTypes(policyId);
      return response;
    } catch (error, stackTrace) {
      throw transformError(error, stackTrace);
    }
  }

  Future<bool> updateLeaveTypeStatus(String leaveTypeId) async {
    try {
      await _apiClientService.updateLeaveTypeStatus(leaveTypeId);
      return true;
    } catch (error, stackTrace) {
      throw transformError(error, stackTrace);
    }
  }

  Future<bool> updateLeaveType(String leaveTypeId, LeaveTypeRequest request) async {
    try {
      await _apiClientService.updateLeaveType(leaveTypeId, request);
      return true;
    } catch (error, stackTrace) {
      throw transformError(error, stackTrace);
    }
  }

  Future<bool> checkLeaveYearType(int leaveYearType, {required int applicableFor}) async {
    try {
      final response = await _apiClientService.checkLeaveYearType(leaveYearType, applicableFor: applicableFor);
      return response;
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
}
