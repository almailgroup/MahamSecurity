import 'dart:async';
import 'package:security_saas/src/core/core.dart';
import 'package:security_saas/src/data/data.dart';
import 'package:security_saas/src/data/services/network/request/request.dart';

final class AttendanceRepository extends BaseRepository {
  AttendanceRepository({required ApiClientService apiClientService}) : _apiClientService = apiClientService;
  final ApiClientService _apiClientService;

  Future<Attendance> createManualAttendance({required AttendanceRequest request}) async {
    try {
      return await _apiClientService.createManualAttendance(request);
    } catch (error, stackTrace) {
      throw transformError(error, stackTrace);
    }
  }

  Future<List<AttendanceResponse>> companyAttendanceList({required CommonQueryParams request}) async {
    try {
      return await _apiClientService.companyAttendanceList(request);
    } catch (error, stackTrace) {
      throw transformError(error, stackTrace);
    }
  }

  Future<Attendance> updateManualAttendance({required UpdateAttendanceRequest request}) async {
    try {
      return await _apiClientService.updateManualAttendance(request);
    } catch (error, stackTrace) {
      throw transformError(error, stackTrace);
    }
  }

  Future<bool> deleteManualAttendance({required String id}) async {
    try {
      await _apiClientService.deleteManualAttendance(id);
      return true;
    } catch (error, stackTrace) {
      throw transformError(error, stackTrace);
    }
  }
}
