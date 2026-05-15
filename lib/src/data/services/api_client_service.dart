import 'dart:async';
import 'dart:convert';

import 'package:dio/dio.dart';
import 'package:flutter/foundation.dart';
import 'package:security_saas/src/data/data.dart';
import 'package:security_saas/src/data/model/city_list_model.dart';
import 'package:security_saas/src/data/model/country_list_model.dart';
import 'package:security_saas/src/data/model/guard_attendance_model.dart';
import 'package:security_saas/src/data/model/guard_shift_model.dart';
import 'package:security_saas/src/data/model/monthly_payroll_summary_model.dart';
import 'package:security_saas/src/data/model/notification_model.dart';
import 'package:security_saas/src/data/model/shifting_model.dart';
import 'package:security_saas/src/data/model/site_list_model.dart';
import 'package:security_saas/src/data/model/state_list_model.dart';
import 'package:security_saas/src/data/model/update_attendance_setting_model.dart';
import 'package:security_saas/src/data/model/visitor_model.dart';
import 'package:security_saas/src/data/services/network/request/complaint_request.dart';
import 'package:security_saas/src/data/services/network/request/leave_approve_request.dart';
import 'package:security_saas/src/data/services/network/request/legal_data_request.dart';
import 'package:security_saas/src/data/services/network/request/payroll_request.dart';
import 'package:security_saas/src/data/services/network/request/payslips_release_request.dart';
import 'package:security_saas/src/data/services/network/request/schedule_task_request.dart';
import 'package:security_saas/src/data/services/network/request/schedule_task_update_request.dart';
import 'package:security_saas/src/data/services/network/request/supervisor_request.dart';
import 'package:security_saas/src/data/services/network/request/task_request.dart';
import 'package:security_saas/src/data/services/network/response/complaint_details_response.dart';
import 'package:security_saas/src/data/services/network/response/complaint_response_data.dart';
import 'package:security_saas/src/data/services/network/response/dashboard_data_model.dart';
import 'package:security_saas/src/data/services/network/response/manage_payslips_response.dart';
import 'package:security_saas/src/data/services/network/response/payroll_response_data.dart';
import 'package:security_saas/src/data/services/network/response/schedule_response.dart';
import 'package:security_saas/src/data/services/network/response/schedule_task_response.dart';
import 'package:security_saas/src/data/services/network/response/supervisor_response_data.dart';
import 'package:security_saas/src/data/services/network/response/task_response_data.dart';
import 'package:security_saas/src/utils/log.dart';

import '../model/slips_details_model.dart';
import 'network/request/request.dart';
import 'network/request/support_ticket_model.dart';
import 'network/response/bank_bonus_overtime.dart';
import 'network/response/response.dart' hide Attendance;

List<T> _parseList<T>(dynamic value, T Function(Map<String, dynamic> json) parser) {
  if (value is String && value.isNotEmpty) {
    try {
      value = jsonDecode(value);
    } catch (error) {
      Log.error('_parseList => $error');
    }
  }
  if (value is! Iterable) return [];

  final List<T> list = <T>[];
  for (final element in value) {
    try {
      list.add(parser(element as Map<String, dynamic>));
    } catch (error, stackTrace) {
      Log.error('_parseList => $error');
      Log.error('_parseList => $stackTrace');
    }
  }
  return list;
}

class ApiClientService {
  ApiClientService(this._dioClient);

  final Dio _dioClient;

  FutureOr<T> _parseResponseData<T>(Response<dynamic> response, T Function(dynamic responseData) parser) {
    return compute((message) => message['data'] != null ? parser(message['data']) : parser(message), response.data);
  }

  Future<void> deletePreviousProfilePicture(RemoveProfilePictureRequest request) async {
    await _dioClient.delete<dynamic>('/user/remove-file', data: request.toJson());
  }

  //region ---------------------------------------- Auth ----------------------------------------

  Future<AuthSuccessResponse> userLogin(LoginRequest request) async {
    final response = await _dioClient.post<dynamic>('/user/auth/login', data: request.toJson());
    return _parseResponseData(
      response,
      (responseData) => AuthSuccessResponse.fromJson(responseData as Map<String, dynamic>),
    );
  }

  Future<void> userLogout(Map<String, dynamic> request) async {
    await _dioClient.patch<dynamic>('/user/auth/log-out', queryParameters: request);
  }

  Future<void> deActiveAccount() async {
    await _dioClient.delete<dynamic>('/user/delete-account');
  }

  ///forgot-password
  Future<ForgotPasswordResponse> forgotPassword(Map<String, dynamic> request) async {
    final response = await _dioClient.post<dynamic>('/user/auth/forgot-password', data: request);
    return _parseResponseData(response, (responseData) {
      return ForgotPasswordResponse.fromJson(responseData as Map<String, dynamic>);
    });
  }

  Future<ForgotPasswordResponse> listCountry(Map<String, dynamic> request) async {
    final response = await _dioClient.post<dynamic>('/countries/list-countries', data: request);
    return _parseResponseData(response, (responseData) {
      return ForgotPasswordResponse.fromJson(responseData as Map<String, dynamic>);
    });
  }

  ///forgot-verify-otp
  Future<ForgotPasswordVerifyResponse> verifyForgotPasswordOtp(VerifyOtpRequest request) async {
    final response = await _dioClient.post<dynamic>('/user/auth/verify-otp', data: request.toJson());
    return _parseResponseData(
      response,
      (responseData) => ForgotPasswordVerifyResponse.fromJson(responseData as Map<String, dynamic>),
    );
  }

  Future<ForgotPasswordVerifyResponse> resendOtp(VerifyOtpRequest request) async {
    final response = await _dioClient.post<dynamic>('/user/auth/resend-otp', data: request.toJson());
    return _parseResponseData(
      response,
      (responseData) => ForgotPasswordVerifyResponse.fromJson(responseData as Map<String, dynamic>),
    );
  }

  Future<void> resetPassword(ResetPasswordRequest request) async {
    await _dioClient.post<dynamic>('/user/auth/reset-password', data: request.toJson());
  }

  //endregion ---------------------------------------- Auth ----------------------------------------

  //region ---------------------------------------- User ----------------------------------------

  Future<UserData> getUserProfile() async {
    final response = await _dioClient.get<dynamic>('/user/get-profile?isPermission=true');
    return _parseResponseData(response, (responseData) => UserData.fromJson(responseData as Map<String, dynamic>));
  }

  Future<void> updateUserProfile(UpdateProfileRequest request) async {
    await _dioClient.put<dynamic>('/user/update-personal-profile', data: request.toJson());
  }

  Future<void> changeUserPassword(ChangePasswordRequest request) async {
    await _dioClient.post<dynamic>('/user/auth/change-password', data: request.toJson());
  }

  Future<List<UploadFileResponse>> uploadProfilePicture(FormData formData) async {
    final response = await _dioClient.post<dynamic>('/upload-file', data: formData);
    return _parseResponseData(response, (responseData) => _parseList(responseData, UploadFileResponse.fromJson));
  }

  //endregion ---------------------------------------- User ----------------------------------------

  //region ---------------------------------------- Dashboard ----------------------------------------

  Future<DashboardDataModel> getDashboardData() async {
    final response = await _dioClient.get<dynamic>('/dashboard/get-dashboard');
    return _parseResponseData(
      response,
      (responseData) => DashboardDataModel.fromJson(responseData as Map<String, dynamic>),
    );
  }

  //endregion ---------------------------------------- Dashboard ----------------------------------------

  // region ---------------------------------------- Guard ----------------------------------------

  Future<void> addGuard(GuardData request) async {
    await _dioClient.post<dynamic>('/gaurd/add-guard', data: request.toJson());
  }

  Future<void> addGuardType({required Map<String, dynamic> request}) async {
    await _dioClient.post<dynamic>('/gaurd/add-guard-type', data: request);
  }

  Future<List<GuardResponseData>> getGuardsList(PaginationRequest paginationRequest) async {
    final response = await _dioClient.get<dynamic>(
      '/gaurd/guard-list?isPermission=true',
      queryParameters: paginationRequest.limit != 0 && paginationRequest.page != 0 ? paginationRequest.toJson() : null,
    );
    return _parseResponseData(response, (responseData) => _parseList(responseData, GuardResponseData.fromJson));
  }

  Future<GuardResponseData> getGuardsOne(String guardId) async {
    final response = await _dioClient.get<dynamic>('/gaurd/get-guard', queryParameters: {'guardId': guardId});
    return _parseResponseData(
      response,
      (responseData) => GuardResponseData.fromJson(responseData as Map<String, dynamic>),
    );
  }

  Future<List<GuardType>> getGuardType(PaginationRequest paginationRequest, {required bool isPermission}) async {
    final response = await _dioClient.get<dynamic>(
      '/gaurd/get-guard-types?isPermission=$isPermission',
      queryParameters: paginationRequest.toJson(),
    );
    return _parseResponseData(response, (responseData) => _parseList(responseData, GuardType.fromJson));
  }

  Future<void> updateGuard(GuardData request) async {
    await _dioClient.put<dynamic>('/gaurd/update-guard', data: request.toJson());
  }

  Future<void> updateGuardType({required GuardType request}) async {
    await _dioClient.put<dynamic>('/gaurd/update-guard-type', data: request.toJson());
  }

  Future<void> deleteGuard(DeleteGuard request) async {
    await _dioClient.delete<dynamic>('/gaurd/delete-guard', queryParameters: request.toJson());
  }

  Future<dynamic> deleteGuardType(String id) async {
    await _dioClient.delete<dynamic>('/gaurd/delete-guard-type', data: {'_id': id});
  }

  Future<void> activeInactiveGuard(DeleteGuard request) async {
    await _dioClient.patch<dynamic>('/gaurd/guard-status', queryParameters: request.toJson());
  }

  Future<void> activeInactiveGuardType(String id) async {
    await _dioClient.patch<dynamic>('/gaurd/active-guard-types', queryParameters: {'guardTypeId': id});
  }

  //endregion ---------------------------------------- Guard ----------------------------------------

  // region ---------------------------------------- Guard check-in ----------------------------------------
  Future<GuardCheckInResponse> guardCheckIn(GuardCheckInRequest request) async {
    final response = await _dioClient.post<dynamic>('/attendance/check-in', data: request.toJson());
    return _parseResponseData(
      response,
      (responseData) => GuardCheckInResponse.fromJson(responseData as Map<String, dynamic>),
    );
  }

  Future<void> guardCheckOut(GuardCheckInRequest request) async {
    await _dioClient.post<dynamic>('/attendance/check-out', data: request.toJson());
  }

  Future<void> selfieVerification({
    required String attendanceId,
    required String selfieImage,
    required double longitude,
    required double latitude,
  }) async {
    await _dioClient.post<dynamic>(
      '/attendance/selfie-verification',
      data: {'attendanceId': attendanceId, 'selfieImage': selfieImage, 'longitude': longitude, 'latitude': latitude},
    );
  }

  //endregion ---------------------------------------- Guard check-in ----------------------------------------

  // region ---------------------------------------- Guard Attendance ----------------------------------------
  Future<List<GuardAttendanceData>> getGuardAttendance(GuardAttendanceRequest request) async {
    final response = await _dioClient.get<dynamic>(
      '/attendance/daily-attendance/guard/list',
      queryParameters: request.toJson(),
    );
    return _parseResponseData(response, (responseData) => _parseList(responseData, GuardAttendanceData.fromJson));
  }

  Future<GuardAttendanceData> getOneGuardAttendance(GuardAttendanceRequest request) async {
    final response = await _dioClient.get<dynamic>(
      '/attendance/daily-attendance/get-one',
      queryParameters: request.toJson(),
    );
    return _parseResponseData(
      response,
      (responseData) => GuardAttendanceData.fromJson(responseData as Map<String, dynamic>),
    );
  }

  // endregion ---------------------------------------- Guard Attendance ----------------------------------------

  // region ---------------------------------------- Support Ticket ----------------------------------------
  Future<List<TicketListModel>> getTicketList(PaginationRequest request) async {
    final response = await _dioClient.get<dynamic>(
      '/support/list-ticket',
      queryParameters: request.limit != 0 && request.page != 0 ? request.toJson() : null,
    );
    return _parseResponseData(response, (responseData) => _parseList(responseData, TicketListModel.fromJson));
  }

  Future<List<TicketListModel>> getChatListTicket(ChatListRequest request) async {
    final response = await _dioClient.get<dynamic>(
      '/support/chat-list',
      queryParameters: request.limit != 0 && request.page != 0 ? request.toJson() : null,
    );
    return _parseResponseData(response, (responseData) => _parseList(responseData, TicketListModel.fromJson));
  }

  Future<TicketListModel> getTicketDetails(String id) async {
    final response = await _dioClient.get<dynamic>('/support/ticket-details', queryParameters: {'id': id});
    return _parseResponseData(
      response,
      (responseData) => TicketListModel.fromJson(responseData as Map<String, dynamic>),
    );
  }

  Future<void> createTicket(CreateTicketRequest request) async {
    await _dioClient.post<dynamic>('/support/create-ticket', data: request.toJson());
  }

  Future<void> sendMessage(ChatListDataRequest request) async {
    await _dioClient.post<dynamic>('/support/send-message', data: request.toJson());
  }

  Future<void> closeTicket(String ticketId) async {
    await _dioClient.delete<dynamic>('/support/close-ticket', queryParameters: {'ticketId': ticketId});
  }

  // endregion ---------------------------------------- Support Ticket ----------------------------------------

  // region ---------------------------------------- Guard Shift ----------------------------------------
  Future<List<GuardShiftData>> getGuardShift(CommonQueryParams guardShiftRequest) async {
    final response = await _dioClient.get<dynamic>(
      '/scheduling/assigned-schedules',
      queryParameters: guardShiftRequest.limit != 0 && guardShiftRequest.page != 0 ? guardShiftRequest.toJson() : null,
    );
    return _parseResponseData(response, (responseData) => _parseList(responseData, GuardShiftData.fromJson));
  }

  // endregion ---------------------------------------- Guard Shift ----------------------------------------

  // region ---------------------------------------- Visitor ----------------------------------------

  Future<List<VisitorData>> getVisitorList(PaginationRequest paginationRequest) async {
    final response = await _dioClient.get<dynamic>(
      '/visitor/get-visitors',
      queryParameters: paginationRequest.limit != 0 && paginationRequest.page != 0 ? paginationRequest.toJson() : null,
    );
    return _parseResponseData(response, (responseData) => _parseList(responseData, VisitorData.fromJson));
  }

  Future<void> addVisitor(VisitorRequest request) async {
    await _dioClient.post<dynamic>('/visitor/add-visitor', data: request.toJson());
  }

  Future<void> updateVisitor(VisitorRequest request) async {
    await _dioClient.put<dynamic>('/visitor/update-visitor', data: request.toJson());
  }

  Future<VisitorRunningScheduleData> getRunningSchedule() async {
    final response = await _dioClient.get<dynamic>('/scheduling/running-schedule');
    return _parseResponseData(
      response,
      (responseData) => VisitorRunningScheduleData.fromJson(responseData as Map<String, dynamic>),
    );
  }

  Future<void> deleteVisitor(DeleteVisitorRequest request) async {
    await _dioClient.delete<dynamic>('/visitor/delete-visitor', queryParameters: request.toJson());
  }

  //endregion ---------------------------------------- Visitor ----------------------------------------

  // region ---------------------------------------- Sites ----------------------------------------

  Future<void> createSite(AddSiteRequest request) async {
    await _dioClient.post<dynamic>('/site/add-site', data: request.toJson());
  }

  Future<void> updateSite(AddSiteRequest request) async {
    await _dioClient.put<dynamic>('/site/update-site', data: request.toJson());
  }

  Future<List<SiteData>> getSitesList(PaginationRequest paginationRequest) async {
    final response = await _dioClient.get<dynamic>(
      '/site/site-list?isPermission=true',
      queryParameters: paginationRequest.limit != 0 && paginationRequest.page != 0 ? paginationRequest.toJson() : null,
    );
    return _parseResponseData(response, (responseData) => _parseList(responseData, SiteData.fromJson));
  }

  Future<void> deleteSite(DeleteSiteRequest request) async {
    await _dioClient.delete<dynamic>('/site/delete-site', queryParameters: request.toJson());
  }

  Future<void> activeInactiveSite(DeleteSiteRequest request) async {
    await _dioClient.patch<dynamic>('/site/site-status', queryParameters: request.toJson());
  }

  // endregion ---------------------------------------- Sites ----------------------------------------

  // region ---------------------------------------- Scheduling ----------------------------------------

  Future<void> addSchedule(SchedulingRequest request) async {
    await _dioClient.post<dynamic>('/scheduling/add-scheduling', data: request.toJson());
  }

  Future<void> updateSchedule(SchedulingRequest request) async {
    await _dioClient.put<dynamic>('/scheduling/update-scheduling', data: request.toJson());
  }

  Future<void> cancelSchedule(SchedulingRequest request) async {
    await _dioClient.patch<dynamic>('/scheduling/cancel-scheduling', queryParameters: request.toJson());
  }

  Future<dynamic> deleteSchedule(SchedulingRequest request) async {
    await _dioClient.delete<dynamic>('/scheduling/delete-scheduling', queryParameters: request.toJson());
  }

  Future<List<ScheduleResponseData>> getScheduleList(PaginationRequest paginationRequest, {String? guardId}) async {
    // Start with the base query parameters from paginationRequest
    final Map<String, dynamic> queryParams = paginationRequest.limit != 0 && paginationRequest.page != 0
        ? paginationRequest.toJson()
        : <String, dynamic>{}; // Use an empty map if pagination is not set

    // Add guardId to the query parameters if it's not null or empty
    if (guardId != null && guardId.isNotEmpty) {
      queryParams['guardId'] = guardId;
    }

    final response = await _dioClient.get<dynamic>(
      '/scheduling/scheduling-list?isPermission=true',
      queryParameters: queryParams.isNotEmpty ? queryParams : null, // Send null if queryParams is empty
    );
    return _parseResponseData(response, (responseData) => _parseList(responseData, ScheduleResponseData.fromJson));
  }

  // endregion ---------------------------------------- Scheduling ----------------------------------------

  // region ---------------------------------------- Shifting ----------------------------------------

  Future<List<ShiftingModel>> getShiftingList(PaginationRequest paginationRequest) async {
    final response = await _dioClient.get<dynamic>(
      '/shifting/shift-list?isPermission=true',
      queryParameters: paginationRequest.toJson(),
    );
    return _parseResponseData(response, (responseData) => _parseList(responseData, ShiftingModel.fromJson));
  }

  Future<void> deleteShifting(DeleteShiftingRequest request) async {
    await _dioClient.delete<dynamic>('/shifting/delete-shifting', queryParameters: request.toJson());
  }

  Future<void> addShifting(ShiftingRequest request) async {
    await _dioClient.post<dynamic>('/shifting/add-shifting', data: request.toJson());
  }

  Future<void> updateShifting(ShiftingRequest request) async {
    await _dioClient.put<dynamic>('/shifting/update-shifting', data: request.toJson());
  }

  Future<void> activeInactiveShifting(DeleteShiftingRequest request) async {
    await _dioClient.patch<dynamic>('/shifting/shifting-status', queryParameters: request.toJson());
  }

  // endregion ---------------------------------------- Shifting ----------------------------------------

  // region ---------------------------------------- Notification ----------------------------------------
  Future<List<NotificationData>> getNotification(PaginationRequest paginationRequest) async {
    final response = await _dioClient.get<dynamic>(
      '/notification/list',
      queryParameters: paginationRequest.limit != 0 && paginationRequest.page != 0 ? paginationRequest.toJson() : null,
    );
    return _parseResponseData(response, (responseData) => _parseList(responseData, NotificationData.fromJson));
  }

  Future<void> readSingleNotification(String notificationId) async {
    await _dioClient.put<dynamic>('/notification/read', queryParameters: {'notificationId': notificationId});
  }

  Future<void> readAllNotification() async {
    await _dioClient.put<dynamic>('/notification/read-all');
  }

  Future<void> deleteSingleNotification(String notificationId) async {
    await _dioClient.delete<dynamic>('/notification/delete', queryParameters: {'notificationId': notificationId});
  }

  Future<void> deleteAllNotification() async {
    await _dioClient.delete<dynamic>('/notification/delete-all');
  }

  // endregion ---------------------------------------- Notification ----------------------------------------

  // region ---------------------------------------- Instruction ----------------------------------------

  Future<List<InstructionResponse>> getInstruction(PaginationRequest paginationRequest) async {
    final response = await _dioClient.get<dynamic>(
      '/instruction/get-instruction?isPermission=true',
      queryParameters: paginationRequest.toJson(),
    );
    return _parseResponseData(response, (responseData) => _parseList(responseData, InstructionResponse.fromJson));
  }

  Future<void> createInstruction(InstructionRequest request) async {
    await _dioClient.post<dynamic>('/instruction/create-instruction', data: request.toJson());
  }

  Future<void> deleteInstruction(DeleteInstructionRequest request) async {
    await _dioClient.delete<dynamic>('/instruction/delete-instruction', queryParameters: request.toJson());
  }

  Future<void> updateInstruction(InstructionRequest request) async {
    await _dioClient.put<dynamic>('/instruction/update-instruction', data: request.toJson());
  }

  // endregion ---------------------------------------- Instruction ----------------------------------------

  // region ---------------------------------------- Setting ----------------------------------------

  Future<void> leaveSetting(LeaveSettingRequest request) async {
    await _dioClient.post<dynamic>('/leave-setting/add-leave-setting', data: request.toJson());
  }

  Future<LeaveData> getLeaveSetting({LeaveRequest? request}) async {
    final response = await _dioClient.get<dynamic>(
      '/leave-setting/get-leave-setting?isPermission=true',
      queryParameters: request?.toJson(),
    );

    return _parseResponseData(response, (responseData) => LeaveData.fromJson(responseData as Map<String, dynamic>));
  }

  Future<void> updateAttendanceSetting(UpdateAttendanceSettingRequest request) async {
    await _dioClient.post<dynamic>('/setting/add-update-setting', data: request.toJson());
  }

  Future<List<UpdateAttendanceSettingModel>> getAttendanceSetting() async {
    final response = await _dioClient.get<dynamic>('/setting/get-setting');
    return _parseResponseData(
      response,
      (responseData) => _parseList(responseData, UpdateAttendanceSettingModel.fromJson),
    );
  }

  // endregion ---------------------------------------- Setting ----------------------------------------

  // region ---------------------------------------- Leave Policy ----------------------------------------

  Future<LeavePolicyResponseData> getLeavePolicy(LeavePolicyRequest leaveRequest) async {
    final response = await _dioClient.get<dynamic>(
      '/leave-policy/get-leave-policy',
      queryParameters: leaveRequest.toJson(),
    );
    return _parseResponseData(
      response,
      (responseData) => LeavePolicyResponseData.fromJson(responseData as Map<String, dynamic>),
    );
  }

  Future<void> addLeavePolicy(LeavePolicyRequest request) async {
    await _dioClient.post<dynamic>('/leave-policy/add-leave-policy', data: request.toJson());
  }

  // endregion ---------------------------------------- Leave Policy ----------------------------------------

  // region ---------------------------------------- Leave Policy ----------------------------------------

  Future<LeavePolicyResponseData> getLegalData(LegalDataRequest leaveRequest) async {
    final response = await _dioClient.get<dynamic>('/cms/get-cms', queryParameters: leaveRequest.toJson());
    return _parseResponseData(
      response,
      (responseData) => LeavePolicyResponseData.fromJson(responseData as Map<String, dynamic>),
    );
  }

  Future<void> addLegalData(LegalDataRequest request) async {
    await _dioClient.post<dynamic>('/cms/add-cms', data: request.toJson());
  }

  // endregion ---------------------------------------- Leave Policy ----------------------------------------

  // region ---------------------------------------- Holiday Setting ----------------------------------------

  Future<List<HolidayResponseData>> getHoliday(PaginationRequest paginationRequest) async {
    final response = await _dioClient.get<dynamic>(
      '/holiday-setting/get-holiday-setting',
      queryParameters: paginationRequest.toJson(),
    );
    return _parseResponseData(response, (responseData) => _parseList(responseData, HolidayResponseData.fromJson));
  }

  Future<void> createHoliday(HolidayRequest request) async {
    await _dioClient.post<dynamic>('/holiday-setting/add-holiday-setting', data: request.toJson());
  }

  // endregion ---------------------------------------- Holiday Setting ----------------------------------------

  // region ---------------------------------------- Leave ----------------------------------------

  Future<void> applyLeave(LeaveRequest request) async {
    await _dioClient.post<dynamic>('/leave/apply-leave', data: request.toJson());
  }

  Future<List<LeaveResponseData>> getLeaveList(PaginationRequest paginationRequest) async {
    final response = await _dioClient.get<dynamic>('/leave/leave-list', queryParameters: paginationRequest.toJson());
    return _parseResponseData(response, (responseData) => _parseList(responseData, LeaveResponseData.fromJson));
  }

  Future<LeaveResponseData> getLeaveDetails({required String leaveId}) async {
    final response = await _dioClient.get<dynamic>('/leave/leave-details/$leaveId');
    return _parseResponseData(
      response,
      (responseData) => LeaveResponseData.fromJson(responseData as Map<String, dynamic>),
    );
  }

  Future<void> approveLeave(LeaveApproveRequest request) async {
    await _dioClient.post<dynamic>('/leave/update-leave-status', data: request.toJson());
  }

  Future<void> cancelLeave(LeaveApproveRequest request) async {
    await _dioClient.patch<dynamic>('/leave/close-leave', queryParameters: request.toJson());
  }

  // endregion ---------------------------------------- Leave ----------------------------------------

  // region ---------------------------------------- Task ----------------------------------------

  Future<List<TaskResponseData>> getTaskList(PaginationRequest paginationRequest) async {
    final response = await _dioClient.get<dynamic>('/task/get-task', queryParameters: paginationRequest.toJson());
    return _parseResponseData(response, (responseData) => _parseList(responseData, TaskResponseData.fromJson));
  }

  Future<List<ScheduleTaskResponse>> getScheduledTaskList(ScheduleTaskRequest paginationRequest) async {
    final response = await _dioClient.get<dynamic>(
      '/task/get-scheduled-task',
      queryParameters: paginationRequest.toJson(),
    );
    return _parseResponseData(response, (responseData) => _parseList(responseData, ScheduleTaskResponse.fromJson));
  }

  Future<List<ScheduleTaskResponse>> getTaskDetailsList(ScheduleTaskRequest paginationRequest) async {
    final response = await _dioClient.get<dynamic>(
      '/task/get-task-details',
      queryParameters: paginationRequest.toJson(),
    );
    return _parseResponseData(response, (responseData) => _parseList(responseData, ScheduleTaskResponse.fromJson));
  }

  Future<void> deleteTask(TaskRequest request) async {
    await _dioClient.delete<dynamic>('/task/delete-task?_id=${request.taskId}');
  }

  Future<void> deleteScheduleTask(TaskRequest request) async {
    await _dioClient.delete<dynamic>('/task/delete-scheduled-task?_id=${request.taskId}');
  }

  Future<void> addUpdateTask(TaskRequest request) async {
    await _dioClient.post<dynamic>('/task/task-add-update', data: request.toJson());
  }

  Future<void> updateScheduleTask(ScheduleTaskUpdateRequest request) async {
    await _dioClient.put<dynamic>('/task/guard/update-task', data: request.toJson());
  }

  // endregion ---------------------------------------- Task ----------------------------------------

  // region ---------------------------------------- Complaint ----------------------------------------

  Future<List<ComplaintResponseData>> getComplaintList(PaginationRequest paginationRequest) async {
    final response = await _dioClient.get<dynamic>(
      '/complain/get-complain',
      queryParameters: paginationRequest.toJson(),
    );
    return _parseResponseData(response, (responseData) => _parseList(responseData, ComplaintResponseData.fromJson));
  }

  Future<void> updateComplaint(ComplaintRequest request) async {
    await _dioClient.put<dynamic>('/complain/update-complain-status', data: request.toJson());
  }

  Future<void> addComplaint(ComplaintRequest request) async {
    await _dioClient.post<dynamic>('/complain/add-complain', data: request.toJson());
  }

  Future<void> updateComplaintData(ComplaintRequest request) async {
    await _dioClient.put<dynamic>('/complain/update-complain', data: request.toJson());
  }

  Future<void> deleteComplain(ComplaintRequest request) async {
    await _dioClient.delete<dynamic>('/complain/delete-complain?complainId=${request.complainId}');
  }

  Future<ComplaintDetailsResponse> getComplaintDetails({required String complainId}) async {
    final response = await _dioClient.get<dynamic>(
      '/complain/get-complain-one-details',
      queryParameters: {'complainId': complainId},
    );
    return _parseResponseData(
      response,
      (responseData) => ComplaintDetailsResponse.fromJson(responseData as Map<String, dynamic>),
    );
  }

  // endregion ---------------------------------------- Complaint ----------------------------------------

  // region ---------------------------------------- Supervisor ----------------------------------------

  Future<List<SupervisorResponseData>> getSupervisorList(PaginationRequest paginationRequest) async {
    final response = await _dioClient.get<dynamic>('/role/get-sub-admin', queryParameters: paginationRequest.toJson());
    return _parseResponseData(response, (responseData) => _parseList(responseData, SupervisorResponseData.fromJson));
  }

  Future<void> deleteSupervisor(SupervisorRequest request) async {
    await _dioClient.delete<dynamic>('/role/delete-sub-admin', queryParameters: request.toJson());
  }

  Future<void> activeInactiveSupervisor(SupervisorRequest request) async {
    await _dioClient.patch<dynamic>('/role/update-sub-admin-status?', queryParameters: request.toJson());
  }

  Future<void> addSupervisor(SupervisorRequest request) async {
    await _dioClient.post<dynamic>('/role/add-sub-admin', data: request.toJson());
  }

  Future<void> updateSupervisor(SupervisorRequest request) async {
    await _dioClient.put<dynamic>('/role/update-sub-admin', data: request.toJson());
  }

  // endregion ---------------------------------------- Supervisor ----------------------------------------

  // region ---------------------------------------- Payroll ----------------------------------------

  Future<List<PayrollResponseData>> getCompanyPayrollList(PaginationRequest paginationRequest) async {
    final response = await _dioClient.get<dynamic>(
      '/payroll/payroll-setting/list',
      queryParameters: paginationRequest.limit != 0 && paginationRequest.page != 0 ? paginationRequest.toJson() : null,
    );
    return _parseResponseData(response, (responseData) => _parseList(responseData, PayrollResponseData.fromJson));
  }

  Future<void> addPayroll(PayrollRequest request) async {
    await _dioClient.post<dynamic>('/payroll/payroll-setting/create', data: request.toJson());
  }

  Future<SlipsDetailsData> getOneSalary(MonthlyPayrollRequest request) async {
    final response = await _dioClient.get<dynamic>('/payroll', queryParameters: request.toJson());
    return _parseResponseData(
      response,
      (responseData) => SlipsDetailsData.fromJson(responseData as Map<String, dynamic>),
    );
  }

  Future<void> updatePayroll(PayrollRequest request) async {
    await _dioClient.put<dynamic>('/payroll/payroll-setting/update', data: request.toJson());
  }

  Future<MonthlyPayrollSummaryData> monthlyPayrollSummary(MonthlyPayrollRequest request) async {
    final response = await _dioClient.get<dynamic>('/payroll/monthly-summary', queryParameters: request.toJson());
    return _parseResponseData(
      response,
      (responseData) => MonthlyPayrollSummaryData.fromJson(responseData as Map<String, dynamic>),
    );
  }

  Future<List<MonthlyPayrollSummaryData>> bulkMonthlyPayrollSummary(BulkMonthlyPayrollRequest request) async {
    final response = await _dioClient.get<dynamic>('/payroll/bulk-monthly-summary', queryParameters: request.toJson());
    return _parseResponseData(response, (responseData) => _parseList(responseData, MonthlyPayrollSummaryData.fromJson));
  }

  Future<void> releasePayroll(ReleasePayrollRequest request) async {
    await _dioClient.post<dynamic>('/payroll/release', data: request.toJson());
  }

  Future<void> updateSalary(UpdateSalaryRequest request) async {
    await _dioClient.post<dynamic>('/payroll/update-salary', data: request.toJson());
  }

  Future<void> downloadPayrollSlip(MonthlyPayrollRequest request) async {
    await _dioClient.get<dynamic>('/payroll/download-salary-slip', data: request.toJson());
  }

  Future<List<MonthlyStatusResponse>> getMonthlyStatusResponse(MonthlyPayrollRequest request) async {
    final response = await _dioClient.get<dynamic>('/payroll/monthly-status', queryParameters: request.toJson());
    return _parseResponseData(response, (responseData) => _parseList(responseData, MonthlyStatusResponse.fromJson));
  }

  Future<DashboardSummaryResponse> getDashboardSummaryResponse(MonthlyPayrollRequest request) async {
    final response = await _dioClient.get<dynamic>('/payroll/dashboard-summary', queryParameters: request.toJson());
    return _parseResponseData(
      response,
      (responseData) => DashboardSummaryResponse.fromJson(responseData as Map<String, dynamic>),
    );
  }

  Future<List<BankBonusOvertimeResponse>> bankDetailsAndBonusAndOvertime(MonthlyPayrollRequest request) async {
    final response = await _dioClient.get<dynamic>('/payroll/guard-list', queryParameters: request.toJson());
    return _parseResponseData(response, (responseData) => _parseList(responseData, BankBonusOvertimeResponse.fromJson));
  }

  Future<Response<dynamic>> releaseBulkPayslips(PayslipsReleaseRequest request) async {
    return await _dioClient.post<dynamic>('/payroll/release-bulk', data: request.toJson());
  }

  Future<Response<dynamic>> sendPayslipByEmail(PayslipsReleaseRequest request) async {
    return await _dioClient.post<dynamic>('/payroll/send-payslip-email', data: request.toJson());
  }

  // endregion ---------------------------------------- Payroll ----------------------------------------

  // region ---------------------------------------- Common ----------------------------------------

  Future<AppVersionData> getVersionData(String platform) async {
    final response = await _dioClient.get<dynamic>('/user/auth/get-version', queryParameters: {'platform': platform});
    return _parseResponseData(
      response,
      (responseData) => AppVersionData.fromJson(responseData as Map<String, dynamic>),
    );
  }

  Future<List<CountryModel>> getCountryList() async {
    final response = await _dioClient.get<dynamic>('/countries/list-countries');
    return _parseResponseData(response, (responseData) => _parseList(responseData, CountryModel.fromJson));
  }

  Future<List<StateModel>> getStateList(StateListRequest request) async {
    final response = await _dioClient.get<dynamic>('/countries/list-states', queryParameters: request.toJson());
    return _parseResponseData(response, (responseData) => _parseList(responseData, StateModel.fromJson));
  }

  Future<List<CityModel>> getCityList(CityListRequest request) async {
    final response = await _dioClient.get<dynamic>('/countries/list-cities', queryParameters: request.toJson());
    return _parseResponseData(response, (responseData) => _parseList(responseData, CityModel.fromJson));
  }

  Future<void> removeFile(String path) async {
    await _dioClient.delete<dynamic>('/remove-file', data: path);
  }

  //endregion ---------------------------------------- Common ----------------------------------------

  //region ---------------------------------------- attendance----------------------------------------

  Future<Attendance> createManualAttendance(AttendanceRequest request) async {
    final response = await _dioClient.post<dynamic>('/attendance/manual/create', data: request.toJson());
    return _parseResponseData(response, (responseData) => Attendance.fromJson(responseData as Map<String, dynamic>));
  }

  Future<List<AttendanceResponse>> companyAttendanceList(PaginationRequest request) async {
    final response = await _dioClient.get<dynamic>(
      '/attendance/daily-attendance/list',
      queryParameters: request.toJson(),
    );
    return _parseResponseData(response, (responseData) => _parseList(responseData, AttendanceResponse.fromJson));
  }

  Future<Attendance> updateManualAttendance(UpdateAttendanceRequest request) async {
    final response = await _dioClient.post<dynamic>('/attendance/manual/update', data: request.toJson());
    return _parseResponseData(response, (responseData) => Attendance.fromJson(responseData as Map<String, dynamic>));
  }

  Future<void> deleteManualAttendance(String id) async {
    await _dioClient.delete<dynamic>('/attendance/delete_attendance', queryParameters: {'_id': id});
  }

  //endregion ---------------------------------------- attendance ----------------------------------------

  //region ---------------------------------------- notes ----------------------------------------

  Future<void> noteAddUpdate(NotesRequest request) async {
    await _dioClient.post<dynamic>('/note/note-add-update', data: request.toJson());
  }

  Future<List<NoteResponse>> getNotes(PaginationRequest request) async {
    final response = await _dioClient.get<dynamic>('/note/get-notes', queryParameters: request.toJson());
    return _parseResponseData(response, (responseData) => _parseList(responseData, NoteResponse.fromJson));
  }

  Future<void> deleteNote(String id) async {
    await _dioClient.delete<dynamic>('/note/delete-note', queryParameters: {'noteId': id});
  }

  //endregion ---------------------------------------- notes ----------------------------------------

  //region ---------------------------------------- SOS ----------------------------------------

  Future<void> sendSOSAlert(SosAlertRequest request) async {
    await _dioClient.post<dynamic>('/sos/send-alert', data: request.toJson());
  }

  //endregion ---------------------------------------- SOS ----------------------------------------

  //region ---------------------------------------- availability day ----------------------------------------

  Future<List<int>> getAvailabilityDays({required List<int> request}) async {
    final response = await _dioClient.get<dynamic>('/availability-setting/get-availability-setting');

    Log.info('availabilityDays --> $response');
    return _parseResponseData(response, (responseData) {
      final days = (responseData['days'] as List<dynamic>).cast<int>();
      return days;
    });
  }

  Future<void> senUpdateAvailabilityDays({required List<int> days}) async {
    await _dioClient.post<dynamic>('/availability-setting/set-availability-setting', data: {'days': days});
  }

  //endregion---------------------------------------- availability day ----------------------------------------

  //region---------------------------------------- Role & Permission ----------------------------------------

  Future<dynamic> permissionList() async {
    final response = await _dioClient.get<dynamic>('/permission/list');
    return response.data['data'];
  }

  Future<GetRoleDetails> roleDetails(String id) async {
    final response = await _dioClient.get<dynamic>('/role/details', queryParameters: {'id': id});
    final value = await _parseResponseData(
      response,
      (responseData) => GetRoleDetails.fromJson(responseData as Map<String, dynamic>),
    );
    return value;
  }

  Future<List<RoleListResponse>> getRoleList(PaginationRequest paginationRequest) async {
    final response = await _dioClient.get<dynamic>(
      '/role/list?isPermission=true',
      queryParameters: paginationRequest.toJson(),
    );
    return _parseResponseData(response, (responseData) => _parseList(responseData, RoleListResponse.fromJson));
  }

  Future<void> roleAdd(AddRoleRequest request) async {
    await _dioClient.post<dynamic>('/role/add', data: request.toJson());
  }

  Future<void> roleEdit(AddRoleRequest request) async {
    await _dioClient.put<dynamic>('/role/edit', data: request.toJson());
  }

  Future<void> updateRoleStatus(String id) async {
    await _dioClient.put<dynamic>('/role/update-status', queryParameters: {'id': id});
  }

  Future<void> deleteRole(String id) async {
    await _dioClient.delete<dynamic>('/role/delete', queryParameters: {'id': id});
  }

  Future<dynamic> getRolePermissionList() async {
    final response = await _dioClient.get<dynamic>('/role/permission-list');
    return _parseResponseData(response, (responseData) => responseData);
  }

  //endregion---------------------------------------- Role & Permission ----------------------------------------
  //region ---------------------------------------- Company ----------------------------------------
  Future<UserData?> getCompanyProfile() async {
    final response = await _dioClient.get<dynamic>('/company/get-company-settings');
    if (response.statusCode == 200 && response.data['message'] == 'Data not found.') return null;
    return _parseResponseData(response, (responseData) => UserData.fromJson(responseData as Map<String, dynamic>));
  }

  Future<void> createCompanyProfile(AddCompanyProfileRequest request) async {
    await _dioClient.post<dynamic>('/company/create-company-settings', data: request.toJson());
  }
}
