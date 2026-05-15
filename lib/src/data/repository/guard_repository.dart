import 'dart:async';

import 'package:security_saas/src/core/core.dart';
import 'package:security_saas/src/data/data.dart';
import 'package:security_saas/src/data/model/guard_attendance_model.dart';
import 'package:security_saas/src/data/model/guard_shift_model.dart';
import 'package:security_saas/src/data/model/visitor_model.dart';
import 'package:security_saas/src/data/services/network/request/request.dart';
import 'package:security_saas/src/data/services/network/response/response.dart';
import 'package:security_saas/src/utils/constants.dart';

final class GuardRepository extends BaseRepository {
  GuardRepository({required ApiClientService apiClientService}) : _apiClientService = apiClientService;
  final ApiClientService _apiClientService;

  Future<List<GuardResponseData>> getGuardList({
    int page = 1,
    int limit = AppConstants.pageSize,
    String? search,
    int? isActive,
    String? siteId,
    String? guardTypeId,
  }) async {
    try {
      final response = await _apiClientService.getGuardsList(
        CommonQueryParams(
          page: page,
          limit: limit,
          search: search,
          isActive: isActive,
          siteId: siteId,
          guardTypeId: guardTypeId,
        ),
      );
      return response;
    } catch (error, stackTrace) {
      throw transformError(error, stackTrace);
    }
  }

  Future<List<GuardType>> getGuardType({
    int page = 1,
    int limit = AppConstants.pageSize,
    String? search,
    int? isActive,
  }) async {
    try {
      final response = await _apiClientService.getGuardType(
        CommonQueryParams(page: page, limit: limit, search: search, isActive: isActive),
        isPermission: true,
      );
      return response;
    } catch (error, stackTrace) {
      throw transformError(error, stackTrace);
    }
  }

  Future<void> deleteGuard({required String guardId}) async {
    try {
      await _apiClientService.deleteGuard(DeleteGuard(guardId: guardId));
    } catch (error, stackTrace) {
      throw transformError(error, stackTrace);
    }
  }

  Future<bool> activeInactiveGuard({String guardId = ''}) async {
    try {
      await _apiClientService.activeInactiveGuard(DeleteGuard(guardId: guardId));
      return true;
    } catch (error, stackTrace) {
      throw transformError(error, stackTrace);
    }
  }

  Future<GuardResponseData> getGuardOne({required String guardId}) async {
    try {
      final result = await _apiClientService.getGuardsOne(guardId);
      return result;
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

  Future<bool> addGuard({
    required String name,
    required String email,
    required String mobile,
    required String password,
    required String gender,
    required String dateOfBirth,
    required String height,
    required String weight,
    required String guardType,
    required String joinDate,
    String? employeeId,
    String? street,
    String? city,
    String? state,
    required String country,
    String? zipcode,
    required String address,
    required String countryId,
    String? stateID,
    String? cityId,
    required List<double> coordinates,
    required String notes,
    required List<UploadFileResponse> guardDocument,
    List<WeekOffDate>? weekOffDates,
  }) async {
    try {
      await _apiClientService.addGuard(
        GuardData(
          name: name,
          email: email,
          mobile: mobile,
          password: password,
          gender: gender,
          dateOfBirth: dateOfBirth,
          height: height,
          weight: weight,
          guardType: guardType,
          joinDate: joinDate,
          employeeId: employeeId,
          street: street,
          city: city,
          state: state,
          country: country,
          zipcode: zipcode,
          countryId: countryId,
          stateId: stateID,
          cityId: cityId,
          notes: notes,
          coordinates: coordinates,
          address: address,
          guardDocument: guardDocument,
          language: 'en',
          weekoffDates: weekOffDates,
        ),
      );
      return true;
    } catch (error, stackTrace) {
      throw transformError(error, stackTrace);
    }
  }

  Future<bool> updateGuard({
    required String name,
    required String id,
    required String email,
    required String mobile,
    required String gender,
    required String dateOfBirth,
    required String height,
    required String weight,
    required String language,
    required String guardType,
    required String joinDate,
    String? employeeId,
    String? street,
    String? city,
    String? state,
    required String country,
    String? zipcode,
    required String address,
    required String countryId,
    String? stateID,
    String? cityId,
    required List<double> coordinates,
    required String notes,
    required List<UploadFileResponse> guardDocument,
    required List<dynamic> removeSelectedIds,
    List<WeekOffDate>? weekOffDates,
  }) async {
    try {
      await _apiClientService.updateGuard(
        GuardData(
          guardId: id,
          name: name,
          email: email,
          mobile: mobile,
          gender: gender,
          dateOfBirth: dateOfBirth,
          height: height,
          weight: weight,
          language: language,
          guardType: guardType,
          joinDate: joinDate,
          employeeId: employeeId,
          street: street,
          city: city,
          state: state,
          country: country,
          zipcode: zipcode,
          countryId: countryId,
          stateId: stateID,
          cityId: cityId,
          notes: notes,
          coordinates: coordinates,
          address: address,
          guardDocument: guardDocument,
          removeDocument: removeSelectedIds,
          weekoffDates: weekOffDates,
        ),
      );
      return true;
    } catch (error, stackTrace) {
      throw transformError(error, stackTrace);
    }
  }

  Future<bool> createVisitor({
    required String name,
    required String mobile,
    required String vehicleNo,
    required int purpose,
    String? notes,
    required String site,
    required String civilId,
    required String passportNumber,
  }) async {
    try {
      await _apiClientService.addVisitor(
        VisitorRequest(
          name: name,
          mobile: mobile,
          vehicleNo: vehicleNo,
          purpose: purpose,
          notes: notes,
          site: site,
          civilId: civilId,
          passportNumber: passportNumber,
        ),
      );
      return true;
    } catch (error, stackTrace) {
      throw transformError(error, stackTrace);
    }
  }

  Future<List<VisitorData>> getVisitorList({
    int page = 1,
    int limit = AppConstants.pageSize,
    String? search,
    String? siteId,
    String? guardId,
    String? fromDate,
    String? toDate,
  }) async {
    try {
      final response = await _apiClientService.getVisitorList(
        CommonQueryParams(
          page: page,
          limit: limit,
          search: search,
          siteId: siteId,
          guardId: guardId,
          fromDate: fromDate,
          toDate: toDate,
        ),
      );
      return response;
    } catch (error, stackTrace) {
      throw transformError(error, stackTrace);
    }
  }

  Future<bool> updateVisitor({
    required String visitorId,
    required String name,
    required String vehicleNo,
    required String mobile,
    required String checkIn,
    String? checkOut,
    required String notes,
    required int purpose,
    String? civilId,
    String? passportNumber,
  }) async {
    try {
      await _apiClientService.updateVisitor(
        VisitorRequest(
          visitorId: visitorId,
          name: name,
          vehicleNo: vehicleNo,
          mobile: mobile,
          checkIn: checkIn,
          checkOut: checkOut,
          notes: notes,
          purpose: purpose,
          civilId: civilId,
          passportNumber: passportNumber,
        ),
      );
      return true;
    } catch (error, stackTrace) {
      throw transformError(error, stackTrace);
    }
  }

  Future<VisitorRunningScheduleData?> getRunningSchedule() async {
    try {
      final result = await _apiClientService.getRunningSchedule();
      return result;
    } catch (error, stackTrace) {
      throw transformError(error, stackTrace);
    }
  }

  Future<void> deleteVisitor({required String visitorId}) async {
    try {
      await _apiClientService.deleteVisitor(DeleteVisitorRequest(visitorId: visitorId));
    } catch (error, stackTrace) {
      throw transformError(error, stackTrace);
    }
  }

  Future<GuardCheckInResponse> guardCheckIn({
    required String schedulingId,
    required String deviceInfo,
    required String address,
    required String country,
    required String street,
    required List<double> coordinates,
    required String zipcode,
    String? city,
    String? state,
    required String qrKey,
  }) async {
    try {
      final result = await _apiClientService.guardCheckIn(
        GuardCheckInRequest(
          country: country,
          address: address,
          street: street,
          coordinates: coordinates,
          zipcode: zipcode,
          deviceInfo: deviceInfo,
          schedulingId: schedulingId,
          city: city,
          state: state,
          qrKey: qrKey,
        ),
      );
      return result;
    } catch (error, stackTrace) {
      throw transformError(error, stackTrace);
    }
  }

  Future<bool> guardCheckOut({
    required String attendanceId,
    required String deviceInfo,
    required String address,
    required String country,
    required String street,
    required List<double> coordinates,
    required String zipcode,
    String? city,
    String? state,
    required String qrKey,
  }) async {
    try {
      await _apiClientService.guardCheckOut(
        GuardCheckInRequest(
          country: country,
          address: address,
          street: street,
          coordinates: coordinates,
          zipcode: zipcode,
          deviceInfo: deviceInfo,
          attendanceId: attendanceId,
          city: city,
          state: state,
          qrKey: qrKey,
        ),
      );
      return true;
    } catch (error, stackTrace) {
      throw transformError(error, stackTrace);
    }
  }

  Future<bool> selfieVerification({
    required String attendanceId,
    required String selfieImage,
    required double longitude,
    required double latitude,
  }) async {
    try {
      await _apiClientService.selfieVerification(
        attendanceId: attendanceId,
        selfieImage: selfieImage,
        longitude: longitude,
        latitude: latitude,
      );
      return true;
    } catch (error, stackTrace) {
      throw transformError(error, stackTrace);
    }
  }

  Future<bool> noteAddUpdate({required NotesRequest request}) async {
    try {
      await _apiClientService.noteAddUpdate(request);
      return true;
    } catch (error, stackTrace) {
      throw transformError(error, stackTrace);
    }
  }

  Future<List<NoteResponse>> getNotes({int page = 1, int limit = AppConstants.pageSize}) async {
    try {
      final response = await _apiClientService.getNotes(PaginationRequest(page: page, limit: limit));
      return response;
    } catch (error, stackTrace) {
      throw transformError(error, stackTrace);
    }
  }

  Future<bool> deleteNote({required String id}) async {
    try {
      await _apiClientService.deleteNote(id);
      return true;
    } catch (error, stackTrace) {
      throw transformError(error, stackTrace);
    }
  }

  Future<List<GuardAttendanceData>> getGuardAttendance({String? toDate, String? fromDate}) async {
    try {
      final response = await _apiClientService.getGuardAttendance(
        GuardAttendanceRequest(toDate: toDate, fromDate: fromDate),
      );
      return response;
    } catch (error, stackTrace) {
      throw transformError(error, stackTrace);
    }
  }

  Future<GuardAttendanceData> getOneGuardAttendance({String? attendanceId}) async {
    try {
      final response = await _apiClientService.getOneGuardAttendance(
        GuardAttendanceRequest(attendanceId: attendanceId),
      );
      return response;
    } catch (error, stackTrace) {
      throw transformError(error, stackTrace);
    }
  }

  Future<List<GuardShiftData>> getGuardShift({
    int page = 1,
    int limit = AppConstants.pageSize,
    String? toDate,
    String? fromDate,
    String? search,
  }) async {
    try {
      final response = await _apiClientService.getGuardShift(
        CommonQueryParams(page: page, limit: limit, toDate: toDate, fromDate: fromDate, search: search),
      );
      return response;
    } catch (error, stackTrace) {
      throw transformError(error, stackTrace);
    }
  }

  Future<bool> sendSOSAlert({required SosAlertRequest request}) async {
    try {
      await _apiClientService.sendSOSAlert(request);
      return true;
    } catch (error, stackTrace) {
      throw transformError(error, stackTrace);
    }
  }
}
