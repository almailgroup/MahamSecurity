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

  Future<List<GuardResponseData>> getGuardList({int page = 1, int limit = AppConstants.pageSize}) async {
    try {
      final response = await _apiClientService.getGuardsList(PaginationRequest(page: page, limit: limit));
      return response;
    } catch (error, stackTrace) {
      throw transformError(error, stackTrace);
    }
  }

  Future<List<GuardType>> getGuardType({int page = 1, int limit = AppConstants.pageSize}) async {
    try {
      final response = await _apiClientService.getGuardType(PaginationRequest(page: page, limit: limit));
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
    required String street,
    required String city,
    required String state,
    required String country,
    required String zipcode,
    required String address,
    required String countryId,
    required String stateID,
    required String cityId,
    required List<double> coordinates,
    required String notes,
    required List<UploadFileResponse> guardDocument,
  }) async {
    try {
      await _apiClientService.addGuard(
        GuardData(
          id: '',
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
    required String street,
    required String city,
    required String state,
    required String country,
    required String zipcode,
    required String address,
    required String countryId,
    required String stateID,
    required String cityId,
    required List<double> coordinates,
    required String notes,
    required List<UploadFileResponse> guardDocument,
    required List<dynamic> removeSelectedIds,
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
  }) async {
    try {
      await _apiClientService.addVisitor(
        VisitorRequest(name: name, mobile: mobile, vehicleNo: vehicleNo, purpose: purpose, notes: notes, site: site),
      );
      return true;
    } catch (error, stackTrace) {
      throw transformError(error, stackTrace);
    }
  }

  Future<List<VisitorData>> getVisitorList({int page = 1, int limit = AppConstants.pageSize}) async {
    try {
      final response = await _apiClientService.getVisitorList(PaginationRequest(page: page, limit: limit));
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
    required String checkOut,
    required String notes,
    required int purpose,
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
    required String countryId,
    required String country,
    required String street,
    required List<double> coordinates,
    required String zipcode,
    String? city,
    String? state,
    String? cityId,
    String? stateId,
  }) async {
    try {
      final result = await _apiClientService.guardCheckIn(
        GuardCheckInRequest(
          countryId: countryId,
          country: country,
          address: address,
          street: street,
          coordinates: coordinates,
          zipcode: zipcode,
          deviceInfo: deviceInfo,
          schedulingId: schedulingId,
          city: city,
          state: state,
          cityId: cityId,
          stateId: stateId,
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
    required String countryId,
    required String country,
    required String street,
    required List<double> coordinates,
    required String zipcode,
    String? city,
    String? state,
    String? cityId,
    String? stateId,
  }) async {
    try {
      await _apiClientService.guardCheckOut(
        GuardCheckInRequest(
          countryId: countryId,
          country: country,
          address: address,
          street: street,
          coordinates: coordinates,
          zipcode: zipcode,
          deviceInfo: deviceInfo,
          attendanceId: attendanceId,
          city: city,
          state: state,
          cityId: cityId,
          stateId: stateId,
        ),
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

  Future<List<GuardShiftData>> getGuardShift({int page = 1, int limit = AppConstants.pageSize}) async {
    try {
      final response = await _apiClientService.getGuardShift(PaginationRequest(page: page, limit: limit));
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
