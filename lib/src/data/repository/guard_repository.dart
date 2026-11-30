import 'dart:async';

import 'package:security_saas/src/core/core.dart';
import 'package:security_saas/src/data/data.dart';
import 'package:security_saas/src/data/model/guard_attendance_model.dart';
import 'package:security_saas/src/data/model/guard_shift_model.dart';
import 'package:security_saas/src/data/model/visitor_model.dart';
import 'package:security_saas/src/data/model/visitor_scan_history_model.dart';
import 'package:security_saas/src/data/services/network/request/request.dart';
import 'package:security_saas/src/data/services/network/response/response.dart';
import 'package:security_saas/src/utils/constants.dart';

final class GuardRepository extends BaseRepository {
  GuardRepository({required ApiClientService apiClientService}) : _apiClientService = apiClientService;
  final ApiClientService _apiClientService;

  /// Pass [page] `0` to load every matching employee. [search], [isActive], [siteId],
  /// [guardTypeId], and [isExpire] still apply.
  Future<List<GuardResponseData>> getGuardList({
    int page = 1,
    int limit = AppConstants.pageSize,
    String? search,
    int? isActive,
    String? siteId,
    String? guardTypeId,
    int? isExpire,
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
          isExpire: isExpire,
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

  Future<GuardResponseData> getGuardOne({required String guardId, bool isPermission = false}) async {
    try {
      final result = await _apiClientService.getGuardsOne(guardId, isPermission: isPermission);
      return result;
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
    List<int>? weekOffDays,
    required String passportNumber,
    required String passportExpiryDate,
    String? drivingLicence,
    String? drivingLicenceExpiryDate,
    String? qualification,
    int? experience,
    String? siteId,
    String? nationalityId,
    String? civilId,
    String? civilIdExpiryDate,
    int? selfieReminderInterval,
    PresentAddress? presentAddress,
    String? presentAddressCountryId,
    String? presentAddressStateId,
    String? presentAddressCityId,
    String? leavePolicyId,
    bool? assetReturnEnabled,
    String? profileImage,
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
          guardNumber: employeeId,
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
          weekOffDays: weekOffDays,
          passportNumber: passportNumber,
          passportExpiryDate: passportExpiryDate,
          drivingLicence: drivingLicence,
          drivingLicenceExpiryDate: drivingLicenceExpiryDate,
          qualification: qualification,
          experience: experience,
          siteId: siteId,
          nationality: nationalityId,
          civilId: civilId,
          civilIdExpiryDate: civilIdExpiryDate,
          selfieReminderInterval: selfieReminderInterval,
          presentAddress: presentAddress,
          presentAddressCountryId: presentAddressCountryId,
          presentAddressStateId: presentAddressStateId,
          presentAddressCityId: presentAddressCityId,
          leavePolicyId: leavePolicyId,
          assetReturnEnabled: assetReturnEnabled,
          profileImage: profileImage,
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
    List<int>? weekOffDays,
    required String passportNumber,
    required String passportExpiryDate,
    String? drivingLicenceNumber,
    String? drivingLicenceExpiryDate,
    String? qualification,
    int? experience,
    String? siteId,
    String? nationalityId,
    String? civilId,
    String? civilIdExpiryDate,
    int? selfieReminderInterval,
    PresentAddress? presentAddress,
    String? presentAddressCountryId,
    String? presentAddressStateId,
    String? presentAddressCityId,
    String? leavePolicyId,
    bool? assetReturnEnabled,
    String? profileImage,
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
          guardType: guardType,
          joinDate: joinDate,
          guardNumber: employeeId,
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
          weekOffDays: weekOffDays,
          passportNumber: passportNumber,
          passportExpiryDate: passportExpiryDate,
          drivingLicence: drivingLicenceNumber,
          drivingLicenceExpiryDate: drivingLicenceExpiryDate,
          qualification: qualification,
          experience: experience,
          siteId: siteId,
          nationality: nationalityId,
          civilId: civilId,
          civilIdExpiryDate: civilIdExpiryDate,
          selfieReminderInterval: selfieReminderInterval,
          presentAddress: presentAddress,
          presentAddressCountryId: presentAddressCountryId,
          presentAddressStateId: presentAddressStateId,
          presentAddressCityId: presentAddressCityId,
          leavePolicyId: leavePolicyId,
          assetReturnEnabled: assetReturnEnabled,
          profileImage: profileImage,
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
    String? email,
    required String vehicleNo,
    required int purpose,
    String? reason,
    String? notes,
    required String site,
    required String civilId,
    required String passportNumber,
    bool hasVehicle = false,
    List<VehicleEntry>? vehicles,
    List<VisitorFileData>? documentImage,
    List<VisitorFileData>? passportImages,
    List<VisitorFileData>? civilIdImages,
  }) async {
    try {
      await _apiClientService.addVisitor(
        VisitorRequest(
          name: name,
          mobile: mobile.isNotEmpty ? mobile : null,
          email: email?.isNotEmpty == true ? email : null,
          vehicleNo: vehicleNo.isNotEmpty ? vehicleNo : null,
          purpose: purpose,
          reason: reason?.isNotEmpty == true ? reason : null,
          notes: notes,
          site: site,
          civilId: civilId.isNotEmpty ? civilId : null,
          passportNumber: passportNumber.isNotEmpty ? passportNumber : null,
          hasVehicle: hasVehicle,
          vehicles: vehicles?.isNotEmpty == true ? vehicles : null,
          documentImage: documentImage,
          passportImages: passportImages,
          civilIdImages: civilIdImages,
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
    String? notes,
    required int purpose,
    String? reason,
    String? civilId,
    String? passportNumber,
    String? email,
    bool? hasVehicle,
    List<VehicleEntry>? vehicles,
    List<String>? removeVehicles,
    List<VisitorFileData>? documentImage,
    List<VisitorFileData>? passportImages,
    List<VisitorFileData>? civilIdImages,
  }) async {
    try {
      await _apiClientService.updateVisitor(
        VisitorRequest(
          visitorId: visitorId,
          name: name,
          vehicleNo: vehicleNo.isNotEmpty ? vehicleNo : null,
          mobile: mobile.isNotEmpty ? mobile : null,
          email: email?.isNotEmpty == true ? email : null,
          checkIn: checkIn,
          checkOut: checkOut,
          notes: notes ?? '',
          purpose: purpose,
          reason: reason?.isNotEmpty == true ? reason : null,
          civilId: civilId,
          passportNumber: passportNumber,
          hasVehicle: hasVehicle,
          vehicles: vehicles?.isNotEmpty == true ? vehicles : null,
          removeVehicles: removeVehicles?.isNotEmpty == true ? removeVehicles : null,
          documentImage: documentImage,
          passportImages: passportImages,
          civilIdImages: civilIdImages,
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

  Future<VisitorData?> scanVisitor({required String visitorId, required String location}) async {
    try {
      return await _apiClientService.scanVisitor(VisitorScanRequest(visitorId: visitorId, location: location));
    } catch (error, stackTrace) {
      throw transformError(error, stackTrace);
    }
  }

  Future<List<VisitorScanHistoryData>> getVisitorScanHistory({required String visitorId}) async {
    try {
      return await _apiClientService.getVisitorScanHistory(visitorId);
    } catch (error, stackTrace) {
      throw transformError(error, stackTrace);
    }
  }

  Future<VisitorData?> getVisitorFromScanHistory({required String visitorId}) async {
    try {
      return await _apiClientService.getVisitorFromScanHistory(visitorId);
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
    String? qrKey,
    String? checkInImage,
    double? latitude,
    double? longitude,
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
          checkInImage: checkInImage,
          latitude: latitude,
          longitude: longitude,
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
    String? qrKey,
    String? checkOutImage,
    double? latitude,
    double? longitude,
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
          checkOutImage: checkOutImage,
          latitude: latitude,
          longitude: longitude,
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

  Future<bool> sendSelfieReminder({required String guardId}) async {
    try {
      await _apiClientService.sendSelfieReminder(guardId: guardId);
      return true;
    } catch (error, stackTrace) {
      throw transformError(error, stackTrace);
    }
  }

  Future<bool> sendSelfieReminderToTarget({
    required int targetType,
    String? targetId,
    List<String>? siteIds,
    List<String>? guardIds,
  }) async {
    try {
      await _apiClientService.sendSelfieReminder(
        targetType: targetType,
        targetId: targetId,
        siteIds: siteIds,
        guardIds: guardIds,
      );
      return true;
    } catch (error, stackTrace) {
      throw transformError(error, stackTrace);
    }
  }

  Future<List<CheckedInGuardOption>> getCheckedInGuardsForSelfieReminder() async {
    try {
      return await _apiClientService.getCheckedInGuardsForSelfieReminder();
    } catch (error, stackTrace) {
      throw transformError(error, stackTrace);
    }
  }

  Future<bool> sendManualNotification({required String guardId}) async {
    try {
      await _apiClientService.sendManualNotification(guardId: guardId);
      return true;
    } catch (error, stackTrace) {
      throw transformError(error, stackTrace);
    }
  }

  Future<bool> uploadSelfieReminder({
    required String selfieReminderId,
    String? selfieImage,
    required double longitude,
    required double latitude,
    String? reason,
  }) async {
    try {
      await _apiClientService.uploadSelfieReminder(
        selfieReminderId: selfieReminderId,
        selfieImage: selfieImage,
        longitude: longitude,
        latitude: latitude,
        reason: reason,
      );
      return true;
    } catch (error, stackTrace) {
      throw transformError(error, stackTrace);
    }
  }

  Future<SelfieReminderDetailPayload> getSelfieReminderActionHistory(String id) async {
    try {
      return await _apiClientService.getSelfieReminderActionHistory(id);
    } catch (error, stackTrace) {
      throw transformError(error, stackTrace);
    }
  }

  Future<bool> reviewSelfieReminder({
    required String id,
    required int decision,
    int? reviewAction,
    String? reviewNotes,
    String? penaltyOptionId,
    double? penaltyAmount,
  }) async {
    try {
      await _apiClientService.reviewSelfieReminder(
        id: id,
        decision: decision,
        reviewAction: reviewAction,
        reviewNotes: reviewNotes,
        penaltyOptionId: penaltyOptionId,
        penaltyAmount: penaltyAmount,
      );
      return true;
    } catch (error, stackTrace) {
      throw transformError(error, stackTrace);
    }
  }

  Future<bool> revokeSelfieReminder({
    required String id,
    required String revokeReason,
    String? attendanceAction,
  }) async {
    try {
      await _apiClientService.revokeSelfieReminder(
        id: id,
        revokeReason: revokeReason,
        attendanceAction: attendanceAction,
      );
      return true;
    } catch (error, stackTrace) {
      throw transformError(error, stackTrace);
    }
  }

  Future<({int total, List<MissedSelfieActionModel> rows})> getMissedSelfieReminderPage({
    int page = 1,
    int limit = 1,
    String? fromDate,
    String? toDate,
    String? listType,
    int? assigneeUserType,
  }) async {
    try {
      return await _apiClientService.getMissedSelfieReminderPage(
        CommonQueryParams(
          page: page,
          limit: limit,
          startDate: fromDate,
          endDate: toDate,
          fromDate: fromDate,
          toDate: toDate,
          assigneeUserType: assigneeUserType,
        ),
        listType: listType,
      );
    } catch (error, stackTrace) {
      throw transformError(error, stackTrace);
    }
  }

  Future<List<MissedSelfieActionModel>> getMissedSelfieReminders({
    int page = 1,
    int limit = 10,
    String? search,
    String? siteId,
    String? guardId,
    String? startDate,
    String? endDate,
    String? fromDate,
    String? toDate,
    String? listType,
  }) async {
    try {
      return await _apiClientService.getMissedSelfieReminders(
        CommonQueryParams(
          page: page,
          limit: limit,
          search: search,
          siteId: siteId,
          guardId: guardId,
          startDate: startDate ?? fromDate,
          endDate: endDate ?? toDate,
          fromDate: fromDate ?? startDate,
          toDate: toDate ?? endDate,
        ),
        listType: listType,
      );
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
    String? siteId,
    int? assigneeUserType,
  }) async {
    try {
      final response = await _apiClientService.getGuardShift(
        CommonQueryParams(
          page: page,
          limit: limit,
          toDate: toDate,
          fromDate: fromDate,
          search: search,
          siteId: siteId,
          assigneeUserType: assigneeUserType,
        ),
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

  Future<List<SosHistoryResponse>> getSosHistory({
    required int page,
    int limit = AppConstants.pageSize,
    String? startDate,
    String? endDate,
  }) async {
    try {
      final response = await _apiClientService.getSosHistory(
        CommonQueryParams(page: page, limit: limit, startDate: startDate, endDate: endDate),
      );
      return response;
    } catch (error, stackTrace) {
      throw transformError(error, stackTrace);
    }
  }

  Future<SosHistoryResponse> getSosDetails({required String sosId}) async {
    try {
      final trimmed = sosId.trim();
      return await _apiClientService.getSosDetails(sosId: trimmed);
    } catch (error, stackTrace) {
      throw transformError(error, stackTrace);
    }
  }

  Future<AlertResponse?> submitSosResponse({required String sosId, required String message}) async {
    try {
      final trimmed = message.trim();
      return await _apiClientService.postSosResponse(sosId: sosId, message: trimmed);
    } catch (error, stackTrace) {
      throw transformError(error, stackTrace);
    }
  }

  Future<CanChangeLeavePolicyResponse> canChangeLeavePolicy({required String guardId}) async {
    try {
      return await _apiClientService.canChangeLeavePolicy(guardId: guardId);
    } catch (error, stackTrace) {
      throw transformError(error, stackTrace);
    }
  }

  Future<ChangeLeavePolicyPreviewResponse> changeLeavePolicyPreview({
    required String guardId,
    required String newPolicyId,
  }) async {
    try {
      return await _apiClientService.changeLeavePolicyPreview(
        guardId: guardId,
        newPolicyId: newPolicyId,
      );
    } catch (error, stackTrace) {
      throw transformError(error, stackTrace);
    }
  }

  Future<bool> confirmLeavePolicyChange({
    required String guardId,
    required ConfirmLeavePolicyRequest request,
  }) async {
    try {
      await _apiClientService.confirmLeavePolicyChange(
        guardId: guardId,
        request: request,
      );
      return true;
    } catch (error, stackTrace) {
      throw transformError(error, stackTrace);
    }
  }
}
