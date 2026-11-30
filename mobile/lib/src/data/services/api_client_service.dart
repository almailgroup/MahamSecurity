import 'dart:async';
import 'dart:convert';

import 'package:dio/dio.dart';
import 'package:security_saas/src/data/data.dart';
import 'package:security_saas/src/data/model/account_delete_request_model.dart';
import 'package:security_saas/src/data/model/attendance_approval_model.dart';
import 'package:security_saas/src/data/model/aws_media_model.dart';
import 'package:security_saas/src/data/model/city_list_model.dart';
import 'package:security_saas/src/data/model/country_list_model.dart';
import 'package:security_saas/src/data/model/dashboard_summary_model.dart';
import 'package:security_saas/src/data/model/employee_note_model.dart';
import 'package:security_saas/src/data/model/grace_config_model.dart';
import 'package:security_saas/src/data/model/guard_attendance_model.dart';
import 'package:security_saas/src/data/model/guard_shift_model.dart';
import 'package:security_saas/src/data/model/incomplete_task_penalty_model.dart';
import 'package:security_saas/src/data/model/monthly_payroll_summary_model.dart';
import 'package:security_saas/src/data/model/notification_model.dart';
import 'package:security_saas/src/data/model/peer_verification_model.dart';
import 'package:security_saas/src/data/model/penalty_model.dart';
import 'package:security_saas/src/data/model/profile_update_request_model.dart';
import 'package:security_saas/src/data/model/selfie_reminder_setting_model.dart';
import 'package:security_saas/src/data/model/send_notification_role_data.dart';
import 'package:security_saas/src/data/model/shifting_model.dart';
import 'package:security_saas/src/data/model/state_list_model.dart';
import 'package:security_saas/src/data/model/update_attendance_setting_model.dart';
import 'package:security_saas/src/data/model/visitor_model.dart';
import 'package:security_saas/src/data/model/visitor_scan_history_model.dart';
import 'package:security_saas/src/data/services/network/request/asset_request.dart';
import 'package:security_saas/src/data/services/network/request/company_incident_response_request.dart';
import 'package:security_saas/src/data/services/network/request/complaint_request.dart';
import 'package:security_saas/src/data/services/network/request/incident_report_request.dart';
import 'package:security_saas/src/data/services/network/request/leave_approve_request.dart';
import 'package:security_saas/src/data/services/network/request/legal_data_request.dart';
import 'package:security_saas/src/data/services/network/request/payroll_request.dart';
import 'package:security_saas/src/data/services/network/request/payslips_release_request.dart';
import 'package:security_saas/src/data/services/network/request/penalty_request.dart';
import 'package:security_saas/src/data/services/network/request/schedule_task_request.dart';
import 'package:security_saas/src/data/services/network/request/schedule_task_update_request.dart';
import 'package:security_saas/src/data/services/network/request/supervisor_request.dart';
import 'package:security_saas/src/data/services/network/request/task_request.dart';
import 'package:security_saas/src/data/services/network/response/complaint_response_data.dart';
import 'package:security_saas/src/data/services/network/response/dashboard_data_model.dart';
import 'package:security_saas/src/data/services/network/response/incident_assignment_history.dart';
import 'package:security_saas/src/data/services/network/response/incident_report_response_data.dart';
import 'package:security_saas/src/data/services/network/response/manage_payslips_response.dart';
import 'package:security_saas/src/data/services/network/response/payroll_response_data.dart';
import 'package:security_saas/src/data/services/network/response/schedule_response.dart';
import 'package:security_saas/src/data/services/network/response/site_supervisor_response.dart';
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
    } catch (e) {
      return [];
    }
  }
  if (value is! Iterable) return [];

  final List<T> list = <T>[];
  for (final element in value) {
    try {
      list.add(parser(Map<String, dynamic>.from(element as Map)));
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
    final message = response.data;
    return message['data'] != null ? parser(message['data']) : parser(message);
  }

  int _readMetaTotal(Response<dynamic> response) {
    final body = response.data;
    final payload = body is Map ? Map<String, dynamic>.from(body) : <String, dynamic>{};
    final meta = payload['meta'];
    if (meta is Map && meta['total'] is num) return (meta['total'] as num).toInt();
    return 0;
  }

  Future<void> deletePreviousProfilePicture(RemoveProfilePictureRequest request) async {
    await _dioClient.delete<dynamic>('/user/remove-file', data: request.toJson());
  }

  Future<void> addFeedback(FeedbackRequest request) async {
    await _dioClient.post<dynamic>(
      '/feedback/add-feedback',
      data: request.toJson(),
      options: Options(headers: {'env': 'test'}),
    );
  }

  //region ---------------------------------------- Auth ----------------------------------------

  Future<AuthSuccessResponse> userLogin(LoginRequest request) async {
    final response = await _dioClient.post<dynamic>('/user/auth/login', data: request.toJson());
    return _parseResponseData(
      response,
      (responseData) => AuthSuccessResponse.fromJson(responseData as Map<String, dynamic>),
    );
  }

  Future<AuthSuccessResponse> google2faLogin(LoginRequest request) async {
    final response = await _dioClient.post<dynamic>('/user/auth/google2fa-login', data: request.toJson());
    return _parseResponseData(
      response,
      (responseData) => AuthSuccessResponse.fromJson(responseData as Map<String, dynamic>),
    );
  }

  Future<void> userLogout(Map<String, dynamic> request) async {
    await _dioClient.patch<dynamic>('/user/auth/log-out', queryParameters: request);
  }

  Future<void> requestAccountDelete() async {
    await _dioClient.post<dynamic>('/user/account-delete-request', data: <String, dynamic>{});
  }

  Future<List<AccountDeleteRequestModel>> getAccountDeleteRequestList({
    int page = 1,
    int limit = 10,
    String? search,
    int? requesterUserType,
  }) async {
    final Map<String, dynamic> queryParams = {'page': page, 'limit': limit};
    if (search != null && search.isNotEmpty) queryParams['search'] = search;
    if (requesterUserType != null) queryParams['requesterUserType'] = requesterUserType;

    final response = await _dioClient.get<dynamic>('/user/account-delete-request-list', queryParameters: queryParams);
    return _parseResponseData(response, (responseData) => _parseList(responseData, AccountDeleteRequestModel.fromJson));
  }

  Future<void> accountDeleteRequestApprovalReject({required AccountDeleteRequestApprovalRejectRequest request}) async {
    await _dioClient.post<dynamic>('/user/account-delete-request-approval-reject', data: request.toJson());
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

  /// Send OTP to old (current) credential before changing it.
  /// [type]: 1 = Mobile, 2 = Email
  Future<ForgotPasswordVerifyResponse> sendOtpToOldCredential(int type) async {
    final response = await _dioClient.post<dynamic>('/user/send-otp-old-cred', data: {'type': type});
    return _parseResponseData(
      response,
      (responseData) => ForgotPasswordVerifyResponse.fromJson(responseData as Map<String, dynamic>),
    );
  }

  /// Change credential (email or mobile) after old-cred OTP is verified.
  /// [type]: 1 = Mobile, 2 = Email
  Future<ForgotPasswordVerifyResponse> changeCredential({
    required int type,
    required String token,
    String? mobile,
    String? email,
  }) async {
    final Map<String, dynamic> data = {'type': type, 'token': token};
    if (mobile != null) data['mobile'] = mobile;
    if (email != null) data['email'] = email;
    final response = await _dioClient.post<dynamic>('/user/change-credential', data: data);
    return _parseResponseData(
      response,
      (responseData) => ForgotPasswordVerifyResponse.fromJson(responseData as Map<String, dynamic>),
    );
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

  Future<List<EmployeeNoteData>> getEmployeeNotes(CommonQueryParams paginationRequest) async {
    final response = await _dioClient.get<dynamic>(
      '/note/company-get-notes',
      queryParameters: paginationRequest.limit != 0 && paginationRequest.page != 0 ? paginationRequest.toJson() : null,
    );
    return _parseResponseData(
      response,
      (responseData) => _parseList<EmployeeNoteData>(responseData, EmployeeNoteData.fromJson),
    );
  }

  // region ---------------------------------------- Notes ----------------------------------------

  /// Get notes list — supports userType (1=Guard, 2=Site, 3=Company), siteId, guardId, search, pagination
  Future<List<EmployeeNoteData>> getCompanyNotesList({
    required int page,
    required int limit,
    String? search,
    int? userType,
    String? siteId,
    String? guardId,
  }) async {
    final Map<String, dynamic> params = {'page': page, 'limit': limit};
    if (search != null && search.isNotEmpty) params['search'] = search;
    if (userType != null) params['userType'] = userType;
    if (siteId != null && siteId.isNotEmpty) params['siteId'] = siteId;
    if (guardId != null && guardId.isNotEmpty) params['guardId'] = guardId;
    final response = await _dioClient.get<dynamic>('/note/get-notes', queryParameters: params);
    return _parseResponseData(
      response,
      (responseData) => _parseList<EmployeeNoteData>(responseData, EmployeeNoteData.fromJson),
    );
  }

  // endregion ---------------------------------------- Notes ----------------------------------------

  // region ---------------------------------------- Guard ----------------------------------------

  Future<void> addGuard(GuardData request) async {
    await _dioClient.post<dynamic>('/gaurd/add-guard', data: request.toJson());
  }

  Future<void> addGuardType({required Map<String, dynamic> request}) async {
    await _dioClient.post<dynamic>('/gaurd/add-guard-type', data: request);
  }

  Future<List<GuardResponseData>> getGuardsList(PaginationRequest paginationRequest) async {
    final params = paginationRequest.toJson();
    // The API paginates only when both page and limit are set. page 0 or limit 0
    // returns the full filtered set, so search, status, and site stay applied.
    if (paginationRequest.page == 0 || paginationRequest.limit == 0) {
      params.remove('page');
      params.remove('limit');
    }
    final response = await _dioClient.get<dynamic>(
      '/gaurd/guard-list?isPermission=true',
      queryParameters: params.isEmpty ? null : params,
    );
    return _parseResponseData(response, (responseData) => _parseList(responseData, GuardResponseData.fromJson));
  }

  Future<GuardResponseData> getGuardsOne(String guardId, {bool isPermission = false}) async {
    final params = <String, dynamic>{'guardId': guardId};
    if (isPermission) params['isPermission'] = 'true';
    final response = await _dioClient.get<dynamic>('/gaurd/get-guard', queryParameters: params);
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

  Future<CanChangeLeavePolicyResponse> canChangeLeavePolicy({required String guardId}) async {
    final response = await _dioClient.get<dynamic>('/gaurd/$guardId/leave-policy/can-change');
    return _parseResponseData(
      response,
      (responseData) => CanChangeLeavePolicyResponse.fromJson(responseData as Map<String, dynamic>),
    );
  }

  Future<ChangeLeavePolicyPreviewResponse> changeLeavePolicyPreview({
    required String guardId,
    required String newPolicyId,
  }) async {
    final response = await _dioClient.put<dynamic>(
      '/gaurd/$guardId/leave-policy/change',
      data: {'newPolicyId': newPolicyId},
    );
    return _parseResponseData(
      response,
      (responseData) => ChangeLeavePolicyPreviewResponse.fromJson(responseData as Map<String, dynamic>),
    );
  }

  Future<void> confirmLeavePolicyChange({required String guardId, required ConfirmLeavePolicyRequest request}) async {
    await _dioClient.post<dynamic>('/gaurd/$guardId/leave-policy/confirm', data: request.toJson());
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

  Future<void> sendSelfieReminder({
    String? guardId,
    int? targetType,
    String? targetId,
    List<String>? siteIds,
    List<String>? guardIds,
  }) async {
    await _dioClient.post<dynamic>(
      '/selfie-reminders/send',
      data: {
        if (guardId != null && guardId.isNotEmpty) 'guardId': guardId,
        'targetType': ?targetType,
        if (targetId != null && targetId.isNotEmpty) 'targetId': targetId,
        if (siteIds != null && siteIds.isNotEmpty) 'siteIds': siteIds,
        if (guardIds != null && guardIds.isNotEmpty) 'guardIds': guardIds,
      },
    );
  }

  Future<List<CheckedInGuardOption>> getCheckedInGuardsForSelfieReminder() async {
    final response = await _dioClient.get<dynamic>('/selfie-reminders/checked-in-guards');
    return _parseResponseData(response, (responseData) {
      if (responseData is! List) return <CheckedInGuardOption>[];
      return responseData
          .whereType<Map<dynamic, dynamic>>()
          .map((item) => CheckedInGuardOption.fromJson(Map<String, dynamic>.from(item)))
          .where((guard) => guard.id.isNotEmpty)
          .toList();
    });
  }

  Future<void> sendManualNotification({required String guardId}) async {
    await _dioClient.post<dynamic>('/gaurd/send-manual-notification', data: {'guardId': guardId});
  }

  Future<void> uploadSelfieReminder({
    required String selfieReminderId,
    String? selfieImage,
    required double longitude,
    required double latitude,
    String? reason,
  }) async {
    final image = selfieImage?.trim() ?? '';
    await _dioClient.post<dynamic>(
      '/selfie-reminders/upload',
      data: {
        'selfieReminderId': selfieReminderId,
        if (image.isNotEmpty) 'selfieImage': image,
        'coordinates': [longitude, latitude],
        if (reason != null && reason.trim().isNotEmpty) 'reason': reason.trim(),
      },
    );
  }

  Future<SelfieReminderDetailPayload> getSelfieReminderActionHistory(String id) async {
    final response = await _dioClient.get<dynamic>('/selfie-reminders/$id/action-history');
    return _parseResponseData(response, (responseData) {
      if (responseData is Map) {
        return SelfieReminderDetailPayload.fromJson(Map<String, dynamic>.from(responseData));
      }
      return const SelfieReminderDetailPayload();
    });
  }

  Future<void> revokeSelfieReminder({
    required String id,
    required String revokeReason,
    String? attendanceAction,
  }) async {
    await _dioClient.post<dynamic>(
      '/selfie-reminders/$id/revoke',
      data: {
        'revokeReason': revokeReason,
        if (attendanceAction != null && attendanceAction.isNotEmpty) 'attendanceAction': attendanceAction,
      },
    );
  }

  Future<void> reviewSelfieReminder({
    required String id,
    required int decision,
    int? reviewAction,
    String? reviewNotes,
    String? penaltyOptionId,
    double? penaltyAmount,
  }) async {
    await _dioClient.post<dynamic>(
      '/selfie-reminders/$id/review',
      data: {
        'decision': decision,
        'reviewAction': ?reviewAction,
        if (reviewNotes != null && reviewNotes.trim().isNotEmpty) 'reviewNotes': reviewNotes.trim(),
        if (penaltyOptionId != null && penaltyOptionId.isNotEmpty) 'penaltyOptionId': penaltyOptionId,
        'penaltyAmount': ?penaltyAmount,
      },
    );
  }

  //endregion ---------------------------------------- Guard check-in ----------------------------------------

  // region ---------------------------------------- Guard Attendance ----------------------------------------
  /// Use this api for get guard and site supervisor attendance
  Future<List<GuardAttendanceData>> getGuardAttendance(GuardAttendanceRequest request) async {
    final response = await _dioClient.get<dynamic>(
      '/attendance/daily-attendance/user-list',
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
  Future<List<TicketListModel>> getTicketList(SupportTicketListRequest request) async {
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

  Future<List<SupportRoleModel>> getSupportRolesList({required String module}) async {
    final response = await _dioClient.get<dynamic>('/common/roles-list', queryParameters: {'module': module});
    return _parseResponseData(response, (responseData) => _parseList(responseData, SupportRoleModel.fromJson));
  }

  Future<List<SupportRoleUserModel>> getRoleUser({required String roleId, required String module}) async {
    final response = await _dioClient.get<dynamic>(
      '/common/role-users',
      queryParameters: {'roleId': roleId, 'module': module},
    );
    return _parseResponseData(response, (responseData) => _parseList(responseData, SupportRoleUserModel.fromJson));
  }

  Future<void> approveTicket(ApproveTicketRequest request) async {
    await _dioClient.post<dynamic>('/support/approve-ticket', data: request.toJson());
  }

  Future<void> assignTicket(ApproveTicketRequest request) async {
    await _dioClient.post<dynamic>('/support/assign-ticket', data: request.toJson());
  }

  Future<GuardDefaultSiteModel> getGuardDefaultSite(String ticketId) async {
    final response = await _dioClient.get<dynamic>(
      '/common/guard-default-site',
      queryParameters: {'ticketId': ticketId},
    );
    return _parseResponseData(
      response,
      (responseData) => GuardDefaultSiteModel.fromJson(responseData as Map<String, dynamic>),
    );
  }

  Future<List<TicketEscalationHistoryItem>> getEscalationHistory(String ticketId) async {
    final response = await _dioClient.get<dynamic>(
      '/support/escalation-history',
      queryParameters: {'ticketId': ticketId},
    );
    return _parseResponseData(
      response,
      (responseData) => _parseList(responseData, TicketEscalationHistoryItem.fromJson),
    );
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
    await _dioClient.delete<dynamic>('/visitor/delete-visitor/${request.visitorId}');
  }

  Future<VisitorData> scanVisitor(VisitorScanRequest request) async {
    final response = await _dioClient.post<dynamic>('/visitor/scan', data: request.toJson());
    return _parseResponseData(response, (responseData) {
      // Response shape: { data: { visitor: {...}, scanHistory: {...}, movementHistory: [...] } }
      // The visitor object from scan API has guard/site as String IDs (not populated objects),
      // and documentImage as an object. Normalize before parsing.
      final raw = Map<String, dynamic>.from((responseData as Map<String, dynamic>)['visitor'] as Map);
      // guard and site come as plain string IDs — set to null so model doesn't crash
      if (raw['guard'] is String) raw['guard'] = null;
      if (raw['site'] is String) raw['site'] = null;
      // documentImage comes as an object or list of objects — extract fileUrl string(s)
      final docImage = raw['documentImage'];
      if (docImage is List) {
        raw['documentImage'] = docImage.map((e) => e is Map ? e['fileUrl'] as String? : e).whereType<String>().toList();
      } else if (docImage is Map) {
        raw['documentImage'] = docImage['fileUrl'] as String?;
      }
      return VisitorData.fromJson(raw);
    });
  }

  Future<List<VisitorScanHistoryData>> getVisitorScanHistory(String visitorId) async {
    final response = await _dioClient.get<dynamic>('/visitor/scan-history/$visitorId');
    // Response shape: { data: { visitor: {...}, movementHistory: [...] } }
    final raw = response.data;
    final data = raw is Map ? raw['data'] : null;
    final movementHistory = data is Map ? data['movementHistory'] : null;
    return _parseList(movementHistory, VisitorScanHistoryData.fromJson);
  }

  Future<VisitorData?> getVisitorFromScanHistory(String visitorId) async {
    final response = await _dioClient.get<dynamic>('/visitor/scan-history/$visitorId');
    final raw = response.data;
    final data = raw is Map ? raw['data'] : null;
    final visitor = data is Map ? data['visitor'] : null;
    if (visitor is Map<String, dynamic>) {
      // Normalize documentImage: API returns { _id, fileUrl } object, model expects a string
      final normalized = Map<String, dynamic>.from(visitor);
      final docImage = normalized['documentImage'];
      if (docImage is List) {
        normalized['documentImage'] = docImage
            .map((e) => e is Map ? e['fileUrl'] as String? : e)
            .whereType<String>()
            .toList();
      } else if (docImage is Map) {
        normalized['documentImage'] = docImage['fileUrl'] as String?;
      }
      // Normalize vehicles: vehicleImage is also a nested object
      final vehicles = normalized['vehicles'];
      if (vehicles is List) {
        normalized['vehicles'] = vehicles.map((v) {
          if (v is Map<String, dynamic>) {
            final vNorm = Map<String, dynamic>.from(v);
            final vImg = vNorm['vehicleImage'];
            if (vImg is Map) {
              vNorm['vehicleImage'] = vImg['fileUrl'] as String?;
            }
            return vNorm;
          }
          return v;
        }).toList();
      }
      return VisitorData.fromJson(normalized);
    }
    return null;
  }

  //endregion ---------------------------------------- Visitor ----------------------------------------

  // region ---------------------------------------- Selfie Reminders ----------------------------------------

  Future<List<MissedSelfieActionModel>> getMissedSelfieReminders(CommonQueryParams params, {String? listType}) async {
    final response = await _dioClient.get<dynamic>(
      '/selfie-reminders/missed',
      queryParameters: _missedSelfieQuery(params, listType: listType),
    );
    return _parseResponseData(response, (responseData) => _parseList(responseData, MissedSelfieActionModel.fromJson));
  }

  /// First page plus `meta.total`, so a badge can match the Selfie table without loading every row.
  Future<({int total, List<MissedSelfieActionModel> rows})> getMissedSelfieReminderPage(
    CommonQueryParams params, {
    String? listType,
  }) async {
    final response = await _dioClient.get<dynamic>(
      '/selfie-reminders/missed',
      queryParameters: _missedSelfieQuery(params, listType: listType),
    );
    final rows = await _parseResponseData(
      response,
      (responseData) => _parseList(responseData, MissedSelfieActionModel.fromJson),
    );
    return (total: _readMetaTotal(response), rows: rows);
  }

  Map<String, dynamic> _missedSelfieQuery(CommonQueryParams params, {String? listType}) {
    final queryParameters = Map<String, dynamic>.from(params.toJson());
    if (listType != null && listType.isNotEmpty) queryParameters['listType'] = listType;
    return queryParameters;
  }

  // endregion ---------------------------------------- Selfie Reminders ----------------------------------------

  // region ---------------------------------------- Sites ----------------------------------------

  Future<void> createSite(AddSiteRequest request) async {
    await _dioClient.post<dynamic>('/site/add-site', data: request.toJson());
  }

  Future<void> updateSite(AddSiteRequest request) async {
    await _dioClient.put<dynamic>('/site/update-site', data: request.toJson());
  }

  Future<List<SiteData>> getSitesList(PaginationRequest paginationRequest) async {
    final params = paginationRequest.toJson();
    // page 0 or limit 0 means the full filtered set. Drop paging, keep filters such as isActive.
    if (paginationRequest.page == 0 || paginationRequest.limit == 0) {
      params.remove('page');
      params.remove('limit');
    }
    final response = await _dioClient.get<dynamic>(
      '/site/site-list?isPermission=true',
      queryParameters: params.isEmpty ? null : params,
    );
    return _parseResponseData(response, (responseData) => _parseList(responseData, SiteData.fromJson));
  }

  Future<void> deleteSite(DeleteSiteRequest request) async {
    await _dioClient.delete<dynamic>('/site/delete-site', queryParameters: request.toJson());
  }

  Future<void> activeInactiveSite(DeleteSiteRequest request) async {
    await _dioClient.patch<dynamic>('/site/site-status', queryParameters: request.toJson());
  }

  Future<({String? qrKey, String? generatedAt})?> getSiteQrCode(String siteId) async {
    final response = await _dioClient.get<dynamic>(
      '/site/get-site',
      queryParameters: {'siteId': siteId, 'isPermission': 'true'},
    );
    return _parseResponseData(response, (responseData) {
      if (responseData is! Map) return null;
      final generatedAt = responseData['qrGeneratedAt'];
      return (qrKey: responseData['qrKey'] as String?, generatedAt: generatedAt?.toString());
    });
  }

  Future<RegenerateSiteQrData?> getMySiteQr(DeleteSiteRequest request) async {
    final response = await _dioClient.post<dynamic>('/site/my-qr', data: request.toJson());
    return _parseResponseData(
      response,
      (responseData) => responseData is Map<String, dynamic> ? RegenerateSiteQrData.fromJson(responseData) : null,
    );
  }

  Future<RegenerateSiteQrData?> regenerateSiteQrCode(DeleteSiteRequest request) async {
    final response = await _dioClient.post<dynamic>('/site/regenerate-qr', data: request.toJson());
    return _parseResponseData(
      response,
      (responseData) => responseData is Map<String, dynamic> ? RegenerateSiteQrData.fromJson(responseData) : null,
    );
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

  Future<void> changeSchedulePeriod(Map<String, dynamic> body) async {
    await _dioClient.post<dynamic>('/scheduling/change-period', data: body);
  }

  Future<List<ScheduleResponseData>> getScheduleList(
    PaginationRequest paginationRequest, {
    String? guardId,
    int? assigneeUserType,
    bool assignedSchedules = false,
  }) async {
    // Start with the base query parameters from paginationRequest
    final Map<String, dynamic> queryParams = paginationRequest.limit != 0 && paginationRequest.page != 0
        ? paginationRequest.toJson()
        : <String, dynamic>{}; // Use an empty map if pagination is not set

    // Add guardId to the query parameters if it's not null or empty
    if (guardId != null && guardId.isNotEmpty) {
      queryParams['assigneeId'] = guardId;
    }
    if (assigneeUserType != null) {
      queryParams['assigneeUserType'] = assigneeUserType;
    }

    final response = await _dioClient.get<dynamic>(
      assignedSchedules ? '/scheduling/assigned-schedules' : '/scheduling/scheduling-list?isPermission=true',
      queryParameters: queryParams.isNotEmpty ? queryParams : null, // Send null if queryParams is empty
    );
    return _parseResponseData(response, (responseData) => _parseList(responseData, ScheduleResponseData.fromJson));
  }

  // endregion ---------------------------------------- Scheduling ----------------------------------------

  Future<List<EmployeeAvailabilityResponse>> getEmployeeAvailability(EmployeeAvailabilityRequest request) async {
    final response = await _dioClient.get<dynamic>(
      '/scheduling/employee-availability',
      queryParameters: request.toJson(),
    );
    return _parseResponseData(
      response,
      (responseData) => _parseList(responseData, EmployeeAvailabilityResponse.fromJson),
    );
  }

  Future<List<SiteWithoutGuard>> getSitesWithoutAssignedGuard({
    required int page,
    required int limit,
    String? search,
  }) async {
    final response = await _dioClient.get<dynamic>(
      '/dashboard/sites-without-assigned-guard',
      queryParameters: {'page': page, 'limit': limit, if (search != null && search.isNotEmpty) 'search': search},
    );
    return _parseResponseData(response, (responseData) => _parseList(responseData, SiteWithoutGuard.fromJson));
  }

  /// Active site managements with no site supervisor. The API returns the full list.
  Future<List<SiteWithoutGuard>> getUnassignedSiteManagements() async {
    final response = await _dioClient.get<dynamic>('/dashboard/unassigned-site-managements');
    return _parseResponseData(response, (responseData) => _parseList(responseData, SiteWithoutGuard.fromJson));
  }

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

  // region ---------------------------------------- Send Notification ----------------------------------------

  Future<List<SendNotificationData>> getSendNotificationList(CommonQueryParams queryParams) async {
    final response = await _dioClient.get<dynamic>('/send-notification/list', queryParameters: queryParams.toJson());
    return _parseResponseData(response, (responseData) => _parseList(responseData, SendNotificationData.fromJson));
  }

  Future<List<SendNotificationRoleData>> getSendNotificationRoles() async {
    final response = await _dioClient.get<dynamic>('/send-notification/roles');
    return _parseResponseData(response, (responseData) => _parseList(responseData, SendNotificationRoleData.fromJson));
  }

  Future<List<SiteData>> getActiveSitesList() async {
    final response = await _dioClient.get<dynamic>(
      '/site/site-list',
      queryParameters: <String, dynamic>{'isPermission': true, 'isActive': 1},
    );
    return _parseResponseData(response, (responseData) => _parseList(responseData, SiteData.fromJson));
  }

  Future<void> sendNotification(SendNotificationRequest request) async {
    await _dioClient.post<dynamic>('/send-notification/send', data: request.toJson());
  }

  Future<void> resendNotification(String notificationId) async {
    await _dioClient.post<dynamic>('/send-notification/resend', data: {'notificationId': notificationId});
  }

  // endregion ---------------------------------------- Send Notification ----------------------------------------

  // region ---------------------------------------- Send Email ----------------------------------------

  Future<List<SendEmailData>> getSendEmailList(CommonQueryParams queryParams) async {
    final response = await _dioClient.get<dynamic>('/send-email/list', queryParameters: queryParams.toJson());
    return _parseResponseData(response, (responseData) => _parseList(responseData, SendEmailData.fromJson));
  }

  Future<void> sendEmail(SendEmailRequest request) async {
    await _dioClient.post<dynamic>('/send-email/send', data: request.toJson());
  }

  // endregion ---------------------------------------- Send Email ----------------------------------------

  // region ---------------------------------------- News & Announcement ----------------------------------------

  Future<List<NewsData>> getNewsList(NewsListQueryParams queryParams) async {
    final response = await _dioClient.get<dynamic>('/news/get-news', queryParameters: queryParams.toJson());
    return _parseResponseData(response, (responseData) => _parseList(responseData, NewsData.fromJson));
  }

  Future<void> addOrUpdateNews(NewsRequest request) async {
    await _dioClient.post<dynamic>('/news/add-update-news', data: request.toJson());
  }

  Future<void> changeNewsStatus(String newsId) async {
    await _dioClient.patch<dynamic>('/news/news-status', queryParameters: {'newsId': newsId});
  }

  Future<void> deleteNews(String newsId) async {
    await _dioClient.delete<dynamic>('/news/delete-news', queryParameters: {'newsId': newsId});
  }

  Future<List<NewsData>> getAnnouncementList(AnnouncementListQueryParams queryParams) async {
    final response = await _dioClient.get<dynamic>(
      '/announcements/get-announcements',
      queryParameters: queryParams.toJson(),
    );
    return _parseResponseData(response, (responseData) => _parseList(responseData, NewsData.fromJson));
  }

  Future<void> addOrUpdateAnnouncement(AnnouncementRequest request) async {
    await _dioClient.post<dynamic>('/announcements/add-update-announcement', data: request.toJson());
  }

  Future<void> changeAnnouncementStatus(String announcementId) async {
    await _dioClient.patch<dynamic>(
      '/announcements/announcement-status',
      queryParameters: {'announcementId': announcementId},
    );
  }

  Future<void> deleteAnnouncement(String announcementId) async {
    await _dioClient.delete<dynamic>(
      '/announcements/delete-announcement',
      queryParameters: {'announcementId': announcementId},
    );
  }

  /// Roles used to target a news item at, fetched when adding/editing a news item.
  Future<List<SendNotificationRoleData>> getRoleTemplates() async {
    final response = await _dioClient.get<dynamic>('/role/role-templates');
    return _parseResponseData(response, (responseData) => _parseList(responseData, SendNotificationRoleData.fromJson));
  }

  /*// endregion ---------------------------------------- News & Announcement ----------------------------------------

  Future<List<NewsData>> getAnnouncementList(AnnouncementListQueryParams queryParams) async {
    final response = await _dioClient.get<dynamic>('/announcements/get-announcements', queryParameters: queryParams.toJson());
    return _parseResponseData(response, (responseData) => _parseList(responseData, NewsData.fromJson));
  }

  Future<void> addOrUpdateAnnouncement(AnnouncementRequest request) async {
    await _dioClient.post<dynamic>('/announcements/add-update-announcement', data: request.toJson());
  }

  Future<void> changeAnnouncementStatus(String announcementId) async {
    await _dioClient.patch<dynamic>('/announcements/announcement-status', queryParameters: {'announcementId': announcementId});
  }

  Future<void> deleteAnnouncement(String announcementId) async {
    await _dioClient.delete<dynamic>('/announcements/delete-announcement', queryParameters: {'announcementId': announcementId});
  }

  // endregion ---------------------------------------- Announcement ----------------------------------------
*/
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

  // region ---------------------------------------- Policy ----------------------------------------

  Future<List<PolicyResponse>> getPolicies(PolicyQueryParams params) async {
    final response = await _dioClient.get<dynamic>('/policies/get-policies', queryParameters: params.toJson());
    return _parseResponseData(response, (responseData) => _parseList(responseData, PolicyResponse.fromJson));
  }

  Future<List<PolicyTemplateResponse>> getPolicyTemplates(PolicyQueryParams params) async {
    final response = await _dioClient.get<dynamic>('/policy-templates/get-policies', queryParameters: params.toJson());
    return _parseResponseData(response, (responseData) => _parseList(responseData, PolicyTemplateResponse.fromJson));
  }

  Future<void> addUpdatePolicy(PolicyRequest request) async {
    await _dioClient.post<dynamic>('/policies/add-update-policy', data: request.toJson());
  }

  Future<void> deletePolicy(DeletePolicyRequest request) async {
    await _dioClient.delete<dynamic>('/policies/delete-policy', queryParameters: request.toJson());
  }

  Future<void> changePolicyStatus(String policyId) async {
    await _dioClient.patch<dynamic>('/policies/policy-status', queryParameters: {'policyId': policyId});
  }

  // endregion ---------------------------------------- Policy ----------------------------------------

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

  Future<LeaveData> getLeaveBalances({required String guardId, bool isPermission = false}) async {
    final response = await _dioClient.get<dynamic>(
      '/gaurd/$guardId/leave-balances',
      queryParameters: isPermission ? {'isPermission': 'true'} : null,
    );
    return _parseResponseData(
      response,
      (responseData) => LeaveData.fromBalancesMap(responseData as Map<String, dynamic>),
    );
  }

  Future<void> updateAttendanceSetting(UpdateAttendanceSettingRequest request) async {
    await _dioClient.post<dynamic>('/setting/add-update-setting', data: request.toJson());
  }

  Future<UpdateAttendanceSettingModel> getAttendanceSetting() async {
    final response = await _dioClient.get<dynamic>('/setting/v2/get-setting');
    return _parseResponseData(
      response,
      (responseData) => UpdateAttendanceSettingModel.fromJson(responseData as Map<String, dynamic>),
    );
  }

  // endregion ---------------------------------------- Setting ----------------------------------------

  // region ---------------------------------------- Selfie Reminder Setting ----------------------------------------

  Future<SelfieReminderSettingModel> getSelfieReminderSetting({bool isPermission = false}) async {
    final response = await _dioClient.get<dynamic>(
      '/setting/selfie-reminder',
      queryParameters: isPermission ? {'isPermission': 'true'} : null,
    );
    return _parseResponseData(response, (responseData) {
      final data = responseData as Map<String, dynamic>;
      final defaults = data['companyDefaults'] as Map<String, dynamic>? ?? {};
      final flatData = {...defaults, 'siteOverrides': data['siteOverrides']};
      return SelfieReminderSettingModel.fromJson(flatData);
    });
  }

  Future<void> updateSelfieReminderSetting(SelfieReminderSettingModel request) async {
    final data = request.toJson();
    if (request.siteOverrides != null && request.siteOverrides!.isEmpty) {
      data.remove('siteOverrides');
    }
    await _dioClient.put<dynamic>('/setting/selfie-reminder', data: data);
  }

  // endregion ---------------------------------------- Selfie Reminder Setting ----------------------------------------

  // region ---------------------------------------- Leave Policy ----------------------------------------

  Future<List<LeavePolicyData>> getLeavePolicies(GetLeavePoliciesRequest request) async {
    final response = await _dioClient.get<dynamic>(
      '/company-leave-policy/company-get-leave-policies',
      queryParameters: request.limit != 0 && request.page != 0 ? request.toJson() : null,
    );
    return _parseResponseData(response, (responseData) => _parseList(responseData, LeavePolicyData.fromJson));
  }

  Future<void> addLeavePolicy(AddLeavePolicyRequest request) async {
    await _dioClient.post<dynamic>('/company-leave-policy/company-add-leave-policy', data: request.toJson());
  }

  Future<void> addLeaveType(String policyId, LeaveTypeRequest request) async {
    await _dioClient.post<dynamic>(
      '/company-leave-policy/company-add-leave-type',
      queryParameters: {'policyId': policyId},
      data: request.toJson(),
    );
  }

  Future<List<LeaveTypeData>> getLeaveTypes(
    String policyId, {
    String? assigneeId,
    bool isPermission = false,
  }) async {
    final response = await _dioClient.get<dynamic>(
      '/company-leave-policy/company-get-leave-types',
      queryParameters: {
        'policyId': policyId,
        if (assigneeId != null && assigneeId.isNotEmpty) 'assigneeId': assigneeId,
        if (isPermission) 'isPermission': 'true',
      },
    );
    return _parseResponseData(response, (responseData) => _parseList(responseData, LeaveTypeData.fromJson));
  }

  Future<void> updateLeaveTypeStatus(String leaveTypeId) async {
    await _dioClient.patch<dynamic>('/company-leave-policy/company-update-leave-type-status?leaveTypeId=$leaveTypeId');
  }

  Future<void> updateLeaveType(String leaveTypeId, LeaveTypeRequest request) async {
    await _dioClient.put<dynamic>(
      '/company-leave-policy/company-update-leave-type',
      queryParameters: {'leaveTypeId': leaveTypeId},
      data: request.toJson(),
    );
  }

  Future<bool> checkLeaveYearType(int leaveYearType, {required int applicableFor}) async {
    try {
      final response = await _dioClient.get<dynamic>(
        '/company-leave-policy/company-check-leave-year-type',
        queryParameters: {'leaveYearType': leaveYearType, 'applicableFor': applicableFor},
      );
      if (response.statusCode == 200 && response.data != null) {
        final data = response.data;
        if (data is Map<String, dynamic>) {
          final inner = data['data'];
          if (inner is Map<String, dynamic> && inner.containsKey('exists')) {
            final exists = inner['exists'] == true;
            return !exists;
          }
          if (inner is bool) return !inner;
          if (data.containsKey('success')) return data['success'] == true;
        } else if (data is bool) {
          return !data;
        }
      }
      return response.statusCode == 200;
    } on DioException catch (e) {
      if (e.response?.statusCode == 400) return true;
      return false;
    } catch (_) {
      return false;
    }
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

  Future<List<HolidayResponseData>> getHoliday(
    PaginationRequest paginationRequest, {
    bool isPermission = false,
  }) async {
    final params = paginationRequest.toJson();
    if (isPermission) params['isPermission'] = 'true';
    final response = await _dioClient.get<dynamic>(
      '/holiday-setting/get-holiday-setting',
      queryParameters: params,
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

  Future<List<LeaveResponseData>> getSiteLeaveList(PaginationRequest paginationRequest) async {
    final response = await _dioClient.get<dynamic>(
      '/leave/get-site-leave-list',
      queryParameters: paginationRequest.toJson(),
    );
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

  Future<void> bulkUpdateLeaveStatus(List<BulkLeaveStatusItem> leaves) async {
    await _dioClient.post<dynamic>(
      '/leave/bulk-update-leave-status',
      data: {'leaves': leaves.map((leave) => leave.toJson()).toList()},
    );
  }

  Future<void> cancelLeave({required String leaveId}) async {
    await _dioClient.put<dynamic>('/leave/$leaveId/cancel');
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

  Future<ScheduleTaskResponse> getScheduleTaskDetails({required String scheduledTaskId}) async {
    final response = await _dioClient.get<dynamic>(
      '/task/schedule-task-details',
      queryParameters: {'scheduledTaskId': scheduledTaskId},
    );
    return _parseResponseData(
      response,
      (responseData) => ScheduleTaskResponse.fromJson(responseData as Map<String, dynamic>),
    );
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

  Future<void> approveScheduledTask({
    required String scheduledTaskId,
    required int isApproved,
    String? rescheduleReason,
    String? rescheduleDate,
  }) async {
    await _dioClient.put<dynamic>(
      '/task/approve-scheduled-task',
      data: {
        'scheduledTaskId': scheduledTaskId,
        'isApproved': isApproved,
        if (rescheduleReason != null && rescheduleReason.isNotEmpty) 'rescheduleReason': rescheduleReason,
        if (rescheduleDate != null && rescheduleDate.isNotEmpty) 'rescheduleDate': rescheduleDate,
      },
    );
  }

  Future<void> cancelSkippedScheduledTask({required String scheduledTaskId}) async {
    await _dioClient.put<dynamic>(
      '/task/approve-scheduled-task',
      data: {
        'scheduledTaskId': scheduledTaskId,
        'cancelSkipped': true,
      },
    );
  }

  Future<void> rescheduleScheduledTask({
    required String scheduledTaskId,
    required String rescheduleReason,
    required String rescheduleDate,
  }) async {
    await approveScheduledTask(
      scheduledTaskId: scheduledTaskId,
      isApproved: 0,
      rescheduleReason: rescheduleReason,
      rescheduleDate: rescheduleDate,
    );
  }

  Future<List<ActiveScheduleResponse>> getActiveSchedules({required String guardId}) async {
    final response = await _dioClient.get<dynamic>('/task/active-schedules', queryParameters: {'guardId': guardId});
    return _parseResponseData(response, (responseData) => _parseList(responseData, ActiveScheduleResponse.fromJson));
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

  Future<ComplaintResponseData> getComplaintDetails({required String complainId}) async {
    final response = await _dioClient.get<dynamic>(
      '/complain/get-complain-one-details',
      queryParameters: {'complainId': complainId},
    );
    return _parseResponseData(
      response,
      (responseData) => ComplaintResponseData.fromJson(responseData as Map<String, dynamic>),
    );
  }

  Future<void> approveComplain(ApproveComplaintRequest request) async {
    await _dioClient.put<dynamic>('/complain/approve-complain', data: request.toJson());
  }

  Future<void> reassignComplain(ApproveComplaintRequest request) async {
    await _dioClient.put<dynamic>('/complain/reassign-complain', data: request.toJson());
  }

  Future<GuardDefaultSiteModel> getGuardDefaultSiteForComplain(String complainId) async {
    final response = await _dioClient.get<dynamic>(
      '/common/guard-default-site',
      queryParameters: {'complainId': complainId},
    );
    return _parseResponseData(
      response,
      (responseData) => GuardDefaultSiteModel.fromJson(responseData as Map<String, dynamic>),
    );
  }

  // endregion ---------------------------------------- Complaint ----------------------------------------

  // region ---------------------------------------- Incident Report ----------------------------------------

  Future<List<IncidentReportResponseData>> getIncidentReportList(
    PaginationRequest paginationRequest, {
    int? reportType,
    String? search,
    String? status,
    String? siteId,
    String? guardId,
    String? fromDate,
    String? toDate,
  }) async {
    final queryParameters = paginationRequest.toJson();
    if (reportType != null) {
      queryParameters['reportType'] = reportType;
    }
    if (search != null && search.isNotEmpty) {
      queryParameters['search'] = search;
    }
    if (status != null && status.isNotEmpty) {
      queryParameters['status'] = status;
    }
    if (siteId != null && siteId.isNotEmpty) {
      queryParameters['siteId'] = siteId;
    }
    if (guardId != null && guardId.isNotEmpty) {
      queryParameters['guardId'] = guardId;
    }
    if (fromDate != null && fromDate.isNotEmpty) {
      queryParameters['fromDate'] = fromDate;
    }
    if (toDate != null && toDate.isNotEmpty) {
      queryParameters['toDate'] = toDate;
    }
    final response = await _dioClient.get<dynamic>(
      '/incident-report/list-incident-reports',
      queryParameters: queryParameters,
    );
    return _parseResponseData(
      response,
      (responseData) => _parseList(responseData, IncidentReportResponseData.fromJson),
    );
  }

  Future<IncidentReportResponseData> getIncidentReportDetails(String incidentReportId) async {
    final response = await _dioClient.get<dynamic>(
      '/incident-report/get-incident-report-details',
      queryParameters: {'incidentReportId': incidentReportId},
    );
    return _parseResponseData(
      response,
      (responseData) => IncidentReportResponseData.fromJson(responseData as Map<String, dynamic>),
    );
  }

  Future<List<IncidentTypeModel>> getActiveIncidentTypes() async {
    final response = await _dioClient.get<dynamic>('/incident-types/active');
    return _parseResponseData(response, (responseData) => _parseList(responseData, IncidentTypeModel.fromJson));
  }

  Future<void> addIncidentReport(IncidentReportRequest request) async {
    await _dioClient.post<dynamic>('/incident-report/add-incident-report', data: request.toJson());
  }

  Future<void> updateIncidentReport(IncidentReportRequest request) async {
    await _dioClient.put<dynamic>('/incident-report/update-incident-report', data: request.toJson());
  }

  Future<void> deleteIncidentReport(IncidentReportRequest request) async {
    await _dioClient.delete<dynamic>('/incident-report/delete-incident-report', data: request.toJson());
  }

  Future<void> addCompanyIncidentResponse(CompanyIncidentResponseRequest request) async {
    await _dioClient.post<dynamic>('/incident-report/add-company-incident-response', data: request.toJson());
  }

  Future<void> addSiteIncidentResponse(CompanyIncidentResponseRequest request) async {
    await _dioClient.post<dynamic>('/incident-report/add-site-incident-response', data: request.toJson());
  }

  Future<void> assignIncidentReport({
    required String incidentReportId,
    required int assignType,
    String? roleCode,
    String? assignToRoleId,
    List<String>? assignToUserIds,
    String? assignToSiteManagementId,
    String? assignmentNotes,
  }) async {
    await _dioClient.post<dynamic>(
      '/incident-report/assign-incident-report',
      data: <String, dynamic>{
        'incidentReportId': incidentReportId,
        'assignType': assignType,
        if (roleCode != null && roleCode.isNotEmpty) 'roleCode': roleCode,
        if (assignToRoleId != null && assignToRoleId.isNotEmpty) 'assignToRoleId': assignToRoleId,
        if (assignToUserIds != null && assignToUserIds.isNotEmpty) 'assignToUserIds': assignToUserIds,
        if (assignToSiteManagementId != null && assignToSiteManagementId.isNotEmpty)
          'assignToSiteManagementId': assignToSiteManagementId,
        if (assignmentNotes != null && assignmentNotes.isNotEmpty) 'assignmentNotes': assignmentNotes,
      },
      options: Options(headers: {'env': 'test'}),
    );
  }

  Future<List<IncidentAssignmentHistory>> getIncidentAssignmentHistory({required String incidentReportId}) async {
    final response = await _dioClient.get<dynamic>(
      '/incident-report/incident-assignment-history',
      queryParameters: {'incidentReportId': incidentReportId},
    );
    return _parseResponseData(response, (responseData) => _parseList(responseData, IncidentAssignmentHistory.fromJson));
  }

  // endregion ---------------------------------------- Incident Report ----------------------------------------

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

  // region ---------------------------------------- Site Supervisor ----------------------------------------

  Future<List<SiteSupervisorListItem>> getSiteSupervisorList(
    PaginationRequest paginationRequest, {
    bool isPermission = false,
  }) async {
    final params = paginationRequest.toJson();
    if (isPermission) params['isPermission'] = 'true';
    final response = await _dioClient.get<dynamic>(
      '/site-supervisor/list',
      queryParameters: params,
    );
    return _parseResponseData(response, (responseData) => _parseList(responseData, SiteSupervisorListItem.fromJson));
  }

  Future<SiteSupervisorDetails> getSiteSupervisor(String siteSupervisorId, {bool isPermission = false}) async {
    final params = <String, dynamic>{'siteSupervisorId': siteSupervisorId};
    if (isPermission) params['isPermission'] = 'true';
    final response = await _dioClient.get<dynamic>(
      '/site-supervisor/get',
      queryParameters: params,
    );
    return _parseResponseData(
      response,
      (responseData) => SiteSupervisorDetails.fromJson(responseData as Map<String, dynamic>),
    );
  }

  Future<void> addSiteSupervisor(Map<String, dynamic> body) async {
    await _dioClient.post<dynamic>('/site-supervisor/add', data: body);
  }

  Future<void> updateSiteSupervisor(Map<String, dynamic> body) async {
    await _dioClient.put<dynamic>('/site-supervisor/update', data: body);
  }

  Future<void> deleteSiteSupervisor(String siteSupervisorId) async {
    await _dioClient.delete<dynamic>(
      '/site-supervisor/delete',
      queryParameters: {'siteSupervisorId': siteSupervisorId},
    );
  }

  Future<void> updateSiteSupervisorStatus(String siteSupervisorId) async {
    await _dioClient.patch<dynamic>('/site-supervisor/status', queryParameters: {'siteSupervisorId': siteSupervisorId});
  }

  /// Site supervisors use leave policies that apply to sites, including policies marked for both.
  Future<List<LeavePolicyData>> getSiteLeavePolicies() async {
    final response = await _dioClient.get<dynamic>(
      '/company-leave-policy/company-get-leave-policies',
      queryParameters: {'page': 1, 'limit': 500, 'usableFor': 2, 'isPermission': true},
    );
    return _parseResponseData(response, (responseData) => _parseList(responseData, LeavePolicyData.fromJson));
  }

  // endregion ---------------------------------------- Site Supervisor ----------------------------------------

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

  Future<PayrollSettingHistoryResponse> getPayrollSettingHistory({required String guardId}) async {
    final response = await _dioClient.get<dynamic>(
      '/payroll/payroll-setting/history',
      queryParameters: {'guardId': guardId},
    );
    return _parseResponseData(
      response,
      (responseData) => PayrollSettingHistoryResponse.fromJson(responseData as Map<String, dynamic>),
    );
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

  Future<List<Map<String, dynamic>>> updateSalary(UpdateSalaryRequest request) async {
    final response = await _dioClient.post<dynamic>('/payroll/calculate-salary', data: request.toJson());
    return _parseResponseData(response, (responseData) {
      if (responseData is! List) return <Map<String, dynamic>>[];
      return responseData.whereType<Map<dynamic, dynamic>>().map(Map<String, dynamic>.from).toList();
    });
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

  Future<List<BankBonusOvertimeResponse>> bankDetailsAndBonusAndOvertime(
    MonthlyPayrollRequest request, {
    String? search,
  }) async {
    final query = Map<String, dynamic>.from(request.toJson());
    final trimmedSearch = search?.trim();
    if (trimmedSearch != null && trimmedSearch.isNotEmpty) {
      query['search'] = trimmedSearch;
    }
    final response = await _dioClient.get<dynamic>('/payroll/guard-list', queryParameters: query);
    return _parseResponseData(response, (responseData) => _parseList(responseData, BankBonusOvertimeResponse.fromJson));
  }

  Future<void> updateBonusOvertime(UpdateBonusOvertimeRequest request) async {
    await _dioClient.post<dynamic>('/payroll/update-overtime-bonus', data: request.toJson());
  }

  Future<void> updateMultipleBankDetails(UpdateMultipleBankDetailsRequest request) async {
    await _dioClient.put<dynamic>('/payroll/payroll-setting/update-multiple-bank-details', data: request.toJson());
  }

  Future<Response<dynamic>> releaseBulkPayslips(PayslipsReleaseRequest request) async {
    return await _dioClient.post<dynamic>('/payroll/release-bulk', data: request.toJson());
  }

  Future<List<IncompleteTaskPenaltyModel>> getIncompleteTaskPenalties(
    int month,
    int year,
    List<String> guardIds,
  ) async {
    final response = await _dioClient.get<dynamic>(
      '/payroll/incomplete-task-penalties',
      queryParameters: {'month': month, 'year': year, 'guardIds': guardIds.join(',')},
    );
    return _parseResponseData(
      response,
      (responseData) => _parseList(responseData, IncompleteTaskPenaltyModel.fromJson),
    );
  }

  Future<Response<dynamic>> decideIncompleteTaskPenalties(IncompleteTaskPenaltyDecisionPayload payload) async {
    return await _dioClient.post<dynamic>('/payroll/incomplete-task-penalties/decide', data: payload.toJson());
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

  Future<ManualShiftContextData> getManualShiftContext(String guardId, String schedulingId, String date) async {
    final response = await _dioClient.get<dynamic>(
      '/attendance/manual/shift-context',
      queryParameters: {'guardId': guardId, 'schedulingId': schedulingId, 'date': date},
    );
    return _parseResponseData(
      response,
      (responseData) => ManualShiftContextData.fromJson(responseData as Map<String, dynamic>),
    );
  }

  Future<String> createManualAttendance(AttendanceRequest request) async {
    final response = await _dioClient.post<dynamic>('/attendance/manual/create', data: request.toJson());
    return _parseResponseData(response, (responseData) => responseData['attendanceId'] as String? ?? '');
  }

  Future<String> createManualAttendanceTimes(AttendanceRequest request) async {
    final response = await _dioClient.post<dynamic>('/attendance/manual/times', data: request.toJson());
    return _parseResponseData(response, (responseData) {
      if (responseData is Map) {
        return responseData['attendanceId'] as String? ?? '';
      }
      return '';
    });
  }

  Future<List<AttendanceResponse>> companyAttendanceList(PaginationRequest request) async {
    final response = await _dioClient.get<dynamic>(
      '/attendance/daily-attendance/list',
      queryParameters: request.toJson(),
    );
    return _parseResponseData(response, (responseData) => _parseList(responseData, AttendanceResponse.fromJson));
  }

  Future<AttendanceResponse> companyAttendanceGetOne(String attendanceId) async {
    final response = await _dioClient.get<dynamic>(
      '/attendance/daily-attendance/get-one',
      queryParameters: {'attendanceId': attendanceId},
    );
    return _parseResponseData(
      response,
      (responseData) => AttendanceResponse.fromJson(responseData as Map<String, dynamic>),
    );
  }

  Future<String> updateManualAttendance(UpdateAttendanceRequest request) async {
    final response = await _dioClient.post<dynamic>('/attendance/manual/update', data: request.toJson());
    return _parseResponseData(response, (responseData) => responseData['attendanceId'] as String? ?? '');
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

  Future<List<SosHistoryResponse>> getSosHistory(PaginationRequest paginationRequest) async {
    final response = await _dioClient.get<dynamic>(
      '/sos/history',
      queryParameters: paginationRequest.limit != 0 && paginationRequest.page != 0 ? paginationRequest.toJson() : null,
    );
    return _parseResponseData(response, (responseData) => _parseList(responseData, SosHistoryResponse.fromJson));
  }

  Future<SosHistoryResponse> getSosDetails({required String sosId}) async {
    final encoded = Uri.encodeComponent(sosId.trim());
    final response = await _dioClient.get<dynamic>('/sos/details/$encoded');
    return _parseResponseData(
      response,
      (responseData) => SosHistoryResponse.fromJson(responseData as Map<String, dynamic>),
    );
  }

  /// Sends a responder message for an SOS entry. Parses a returned reply when present; otherwise callers may optimistic-append.
  Future<AlertResponse?> postSosResponse({required String sosId, required String message}) async {
    final response = await _dioClient.post<dynamic>(
      '/sos/response',
      data: <String, dynamic>{'sosId': sosId, 'message': message},
    );
    return _parseOptionalAlertResponse(replyData: response.data);
  }

  AlertResponse? _parseOptionalAlertResponse({required dynamic replyData}) {
    if (replyData == null) return null;
    try {
      dynamic root = replyData;
      if (root is Map<String, dynamic> && root['data'] != null) {
        root = root['data'];
      }
      if (root is! Map) return null;

      AlertResponse? fromMap(Map<String, dynamic> m) {
        try {
          if (m.containsKey('message') || m.containsKey('userId') || m.containsKey('_id')) {
            return AlertResponse.fromJson(m);
          }
        } catch (error, stackTrace) {
          Log.error('_parseOptionalAlertResponse => $error');
          Log.error('_parseOptionalAlertResponse => $stackTrace');
        }
        return null;
      }

      final map = Map<String, dynamic>.from(root);
      final direct = fromMap(map);
      if (direct != null) return direct;

      for (final key in <String>['response', 'reply', 'item', 'data']) {
        final nested = map[key];
        if (nested is Map) {
          final parsed = fromMap(Map<String, dynamic>.from(nested));
          if (parsed != null) return parsed;
        }
      }
    } catch (error, stackTrace) {
      Log.error('_parseOptionalAlertResponse => $error');
      Log.error('_parseOptionalAlertResponse => $stackTrace');
    }
    return null;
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

  //endregion---------------------------------------- Company ----------------------------------------

  //region ---------------------------------------- Google auth ----------------------------------------

  Future<GenerateAuthModel> generateGoogle2FA() async {
    final response = await _dioClient.put<dynamic>('/user/auth/generate-google-2fa');
    return _parseResponseData(
      response,
      (responseData) => GenerateAuthModel.fromJson(responseData as Map<String, dynamic>),
    );
  }

  Future<dynamic> check2FAVerification({required String otp}) async {
    final response = await _dioClient.put<dynamic>('/user/auth/google-2fa-check', data: {'otp': otp});
    return response;
  }

  /// Confirms the current session with a TOTP (used before sensitive actions).
  Future<void> verifyGoogleTwoFactorOtp({required String otp}) async {
    await _dioClient.post<dynamic>('/user/auth/google-2fa-verify', data: {'otp': otp});
  }

  Future<void> resetUserPassword(ResetUserPasswordRequest request) async {
    await _dioClient.post<dynamic>('/user/auth/reset-user-password', data: request.toJson());
  }

  //endregion---------------------------------------- Google auth ----------------------------------------

  //region---------------------------------------- aws ----------------------------------------

  Future<List<Files>> getUploadSignedUrl(List<Map<String, String>> filesPayload) async {
    final response = await _dioClient.post<dynamic>('/upload/get-upload-signed-url', data: {'files': filesPayload});
    return _parseResponseData(response, (responseData) => _parseList(responseData, Files.fromJson));
  }

  Future<String?> generateS3Thumbnail(String fileKey) async {
    final response = await _dioClient.post<dynamic>('/upload/generate-s3-thumbnail', data: {'s3Key': fileKey});
    return _parseResponseData(response, (responseData) {
      if (responseData is! Map) return null;
      final thumbnail = responseData['thumbnail'];
      if (thumbnail is! Map) return null;
      final key = thumbnail['s3Key']?.toString();
      if (key == null || key.isEmpty) return null;
      return key;
    });
  }

  Future<void> deleteFile(List<String> fileList) async {
    await _dioClient.post<dynamic>('/upload/delete-s3-file', data: {'fileKey': fileList});
  }

  //endregion---------------------------------------- aws ----------------------------------------

  //region ---------------------------------------- Attendance Approval ----------------------------------------

  Future<List<AttendanceApprovalModel>> getAttendanceApprovalList({
    int page = 1,
    int limit = 10,
    int? type,
    int? status,
    String? statuses,
    int? siteStatus,
    int? companyStatus,
    String? search,
    String? fromDate,
    String? toDate,
    bool? hasPenalty,
    int? assigneeUserType,
  }) async {
    final response = await _dioClient.get<dynamic>(
      '/attendance/approval/list',
      queryParameters: _attendanceListQuery(
        page: page,
        limit: limit,
        type: type,
        status: status,
        statuses: statuses,
        siteStatus: siteStatus,
        companyStatus: companyStatus,
        search: search,
        fromDate: fromDate,
        toDate: toDate,
        hasPenalty: hasPenalty,
        assigneeUserType: assigneeUserType,
      ),
    );
    return _parseResponseData(response, (responseData) => _parseList(responseData, AttendanceApprovalModel.fromJson));
  }

  Future<int> getAttendanceApprovalCount({
    int? type,
    int? status,
    int? siteStatus,
    int? companyStatus,
    String? search,
    String? fromDate,
    String? toDate,
    bool? hasPenalty,
    int? assigneeUserType,
  }) async {
    final response = await _dioClient.get<dynamic>(
      '/attendance/approval/list',
      queryParameters: _attendanceListQuery(
        page: 1,
        limit: 1,
        type: type,
        status: status,
        siteStatus: siteStatus,
        companyStatus: companyStatus,
        search: search,
        fromDate: fromDate,
        toDate: toDate,
        hasPenalty: hasPenalty,
        assigneeUserType: assigneeUserType,
      ),
    );
    return _readMetaTotal(response);
  }

  Map<String, dynamic> _attendanceListQuery({
    required int page,
    required int limit,
    int? type,
    int? status,
    String? statuses,
    int? siteStatus,
    int? companyStatus,
    String? search,
    String? fromDate,
    String? toDate,
    bool? hasPenalty,
    int? assigneeUserType,
  }) {
    final Map<String, dynamic> queryParams = {'page': page, 'limit': limit};
    if (type != null) queryParams['type'] = type;
    if (statuses != null && statuses.isNotEmpty) {
      queryParams['status'] = statuses;
    } else if (status != null) {
      queryParams['status'] = status;
    }
    if (siteStatus != null) queryParams['siteStatus'] = siteStatus;
    if (companyStatus != null) queryParams['companyStatus'] = companyStatus;
    if (search != null && search.isNotEmpty) queryParams['search'] = search;
    if (fromDate != null && fromDate.isNotEmpty) queryParams['fromDate'] = fromDate;
    if (toDate != null && toDate.isNotEmpty) queryParams['toDate'] = toDate;
    if (hasPenalty == true) queryParams['hasPenalty'] = true;
    if (assigneeUserType != null) queryParams['assigneeUserType'] = assigneeUserType;
    return queryParams;
  }

  Future<List<AttendanceApprovalModel>> getManualEntryList({
    int page = 1,
    int limit = 10,
    int? type,
    int? status,
    String? statuses,
    int? siteStatus,
    int? companyStatus,
    String? search,
    String? fromDate,
    String? toDate,
    bool? hasPenalty,
    int? assigneeUserType,
  }) async {
    final response = await _dioClient.get<dynamic>(
      '/attendance/manual/list',
      queryParameters: _manualEntryListQuery(
        page: page,
        limit: limit,
        type: type,
        status: status,
        statuses: statuses,
        siteStatus: siteStatus,
        companyStatus: companyStatus,
        search: search,
        fromDate: fromDate,
        toDate: toDate,
        hasPenalty: hasPenalty,
        assigneeUserType: assigneeUserType,
      ),
    );
    return _parseResponseData(response, (responseData) => _parseList(responseData, AttendanceApprovalModel.fromJson));
  }

  Future<int> getManualEntryCount({
    int? type,
    int? status,
    int? siteStatus,
    int? companyStatus,
    String? search,
    String? fromDate,
    String? toDate,
    bool? hasPenalty,
    int? assigneeUserType,
  }) async {
    final response = await _dioClient.get<dynamic>(
      '/attendance/manual/list',
      queryParameters: _manualEntryListQuery(
        page: 1,
        limit: 1,
        type: type,
        status: status,
        siteStatus: siteStatus,
        companyStatus: companyStatus,
        search: search,
        fromDate: fromDate,
        toDate: toDate,
        hasPenalty: hasPenalty,
        assigneeUserType: assigneeUserType,
      ),
    );
    return _readMetaTotal(response);
  }

  Map<String, dynamic> _manualEntryListQuery({
    required int page,
    required int limit,
    int? type,
    int? status,
    String? statuses,
    int? siteStatus,
    int? companyStatus,
    String? search,
    String? fromDate,
    String? toDate,
    bool? hasPenalty,
    int? assigneeUserType,
  }) {
    final Map<String, dynamic> queryParams = {'page': page, 'limit': limit};
    if (type != null) queryParams['type'] = type;
    if (statuses != null && statuses.isNotEmpty) {
      queryParams['status'] = statuses;
    } else if (status != null) {
      queryParams['status'] = status;
    }
    if (siteStatus != null) queryParams['siteStatus'] = siteStatus;
    if (companyStatus != null) queryParams['companyStatus'] = companyStatus;
    if (search != null && search.isNotEmpty) queryParams['search'] = search;
    if (fromDate != null && fromDate.isNotEmpty) queryParams['fromDate'] = fromDate;
    if (toDate != null && toDate.isNotEmpty) queryParams['toDate'] = toDate;
    if (hasPenalty == true) queryParams['hasPenalty'] = true;
    if (assigneeUserType != null) queryParams['assigneeUserType'] = assigneeUserType;
    return queryParams;
  }

  Future<AttendanceApprovalModel> getAttendanceApprovalDetail({required String approvalRequestId}) async {
    final response = await _dioClient.get<dynamic>(
      '/attendance/approval/detail',
      queryParameters: {'approvalRequestId': approvalRequestId},
    );
    return _parseResponseData(
      response,
      (responseData) => AttendanceApprovalModel.fromJson(responseData as Map<String, dynamic>),
    );
  }

  Future<void> approveAttendanceApproval({required ApproveAttendanceApprovalRequest request}) async {
    await _dioClient.post<dynamic>('/attendance/approval/approve', data: request.toJson());
  }

  Future<void> rejectAttendanceApproval({required RejectAttendanceApprovalRequest request}) async {
    await _dioClient.post<dynamic>('/attendance/approval/reject', data: request.toJson());
  }

  Future<void> approveManualEntry({required ApproveManualEntryRequest request}) async {
    await _dioClient.post<dynamic>('/attendance/manual/approve', data: request.toJson());
  }

  Future<void> rejectManualEntry({required RejectManualEntryRequest request}) async {
    await _dioClient.post<dynamic>('/attendance/manual/reject', data: request.toJson());
  }

  Future<void> cancelManualEntry({required CancelManualEntryRequest request}) async {
    await _dioClient.post<dynamic>('/attendance/manual/cancel', data: request.toJson());
  }

  Future<void> revokeAttendancePenalty({required RevokeAttendancePenaltyRequest request}) async {
    await _dioClient.post<dynamic>('/attendance/approval/revoke-penalty', data: request.toJson());
  }

  Future<void> revokeManualEntryPenalty({required RevokeManualEntryPenaltyRequest request}) async {
    await _dioClient.post<dynamic>('/attendance/manual/revoke-penalty', data: request.toJson());
  }

  Future<AttendanceApprovalModel> getManualEntryDetail({required String id}) async {
    final response = await _dioClient.get<dynamic>('/attendance/manual/detail', queryParameters: {'id': id});
    return _parseResponseData(
      response,
      (responseData) => AttendanceApprovalModel.fromJson(responseData as Map<String, dynamic>),
    );
  }

  //endregion ---------------------------------------- Attendance Approval ----------------------------------------

  //region ---------------------------------------- Penalties ----------------------------------------

  Future<List<PenaltyModel>> getPenaltyList({
    int page = 1,
    int limit = 10,
    int? status,
    String? statuses,
    String? search,
    String? fromDate,
    String? toDate,
    String? siteId,
    String? siteSupervisorId,
    String? source,
    int? assigneeUserType,
  }) async {
    final Map<String, dynamic> queryParams = {'page': page, 'limit': limit};
    if (statuses != null && statuses.isNotEmpty) {
      queryParams['status'] = statuses;
    } else if (status != null) {
      queryParams['status'] = status;
    }
    if (search != null && search.isNotEmpty) queryParams['search'] = search;
    if (fromDate != null && fromDate.isNotEmpty) queryParams['fromDate'] = fromDate;
    if (toDate != null && toDate.isNotEmpty) queryParams['toDate'] = toDate;
    if (siteId != null && siteId.isNotEmpty) queryParams['siteId'] = siteId;
    if (siteSupervisorId != null && siteSupervisorId.isNotEmpty) queryParams['siteSupervisorId'] = siteSupervisorId;
    if (source != null && source.isNotEmpty) queryParams['source'] = source;
    if (assigneeUserType != null) queryParams['assigneeUserType'] = assigneeUserType;

    final response = await _dioClient.get<dynamic>('/penalties', queryParameters: queryParams);
    return _parseResponseData(response, (responseData) => _parseList(responseData, PenaltyModel.fromJson));
  }

  Future<int> getPenaltyCount({
    int? status,
    String? statuses,
    String? fromDate,
    String? toDate,
    String? source,
    int? assigneeUserType,
  }) async {
    final Map<String, dynamic> queryParams = {'page': 1, 'limit': 1};
    if (statuses != null && statuses.isNotEmpty) {
      queryParams['status'] = statuses;
    } else if (status != null) {
      queryParams['status'] = status;
    }
    if (fromDate != null && fromDate.isNotEmpty) queryParams['fromDate'] = fromDate;
    if (toDate != null && toDate.isNotEmpty) queryParams['toDate'] = toDate;
    if (source != null && source.isNotEmpty) queryParams['source'] = source;
    if (assigneeUserType != null) queryParams['assigneeUserType'] = assigneeUserType;

    final response = await _dioClient.get<dynamic>('/penalties', queryParameters: queryParams);
    return _readMetaTotal(response);
  }

  Future<PenaltyModel> getPenaltyDetail({required String id}) async {
    final response = await _dioClient.get<dynamic>('/penalties/$id');
    return _parseResponseData(response, (responseData) => PenaltyModel.fromJson(responseData as Map<String, dynamic>));
  }

  Future<void> createPenalty({required CreatePenaltyRequest request}) async {
    await _dioClient.post<dynamic>('/penalties', data: request.toJson());
  }

  Future<void> reviewPenalty({required String id, required ReviewPenaltyRequest request}) async {
    await _dioClient.patch<dynamic>('/penalties/$id/review', data: request.toJson());
  }

  Future<void> revokePenalty({required String id, required RevokePenaltyRequest request}) async {
    await _dioClient.patch<dynamic>('/penalties/$id/revoke', data: request.toJson());
  }

  Future<void> revokeTaskPenalty({required RevokeTaskPenaltyRequest request}) async {
    await _dioClient.post<dynamic>('/task/incomplete-task-penalties/revoke', data: request.toJson());
  }

  Future<List<TaskPenaltyModel>> getTaskPenalties({
    int page = 1,
    int limit = 10,
    int? decision,
    String? startDate,
    String? endDate,
    String? search,
    int? assigneeUserType,
  }) async {
    final Map<String, dynamic> queryParams = {'page': page, 'limit': limit};
    if (decision != null) queryParams['decision'] = decision;
    if (startDate != null && startDate.isNotEmpty) queryParams['startDate'] = startDate;
    if (endDate != null && endDate.isNotEmpty) queryParams['endDate'] = endDate;
    if (search != null && search.isNotEmpty) queryParams['search'] = search;
    if (assigneeUserType != null) queryParams['assigneeUserType'] = assigneeUserType;

    final response = await _dioClient.get<dynamic>('/task/incomplete-task-penalties', queryParameters: queryParams);
    return _parseResponseData(response, (responseData) => _parseList(responseData, TaskPenaltyModel.fromJson));
  }

  Future<List<PenaltyOptionModel>> getPenaltyOptionList({
    int page = 1,
    int limit = 10,
    String? search,
    int? isActive,
  }) async {
    final Map<String, dynamic> queryParams = {'page': page, 'limit': limit};
    if (search != null && search.isNotEmpty) queryParams['search'] = search;
    if (isActive != null) queryParams['isActive'] = isActive;

    final response = await _dioClient.get<dynamic>('/penalty-options', queryParameters: queryParams);
    return _parseResponseData(response, (responseData) => _parseList(responseData, PenaltyOptionModel.fromJson));
  }

  Future<List<PenaltyOptionModel>> getActivePenaltyOptions({bool isPermission = false}) async {
    final response = await _dioClient.get<dynamic>(
      '/penalty-options/active',
      queryParameters: isPermission ? {'isPermission': 'true'} : null,
    );
    return _parseResponseData(response, (responseData) => _parseList(responseData, PenaltyOptionModel.fromJson));
  }

  Future<void> createPenaltyOption({required CreatePenaltyOptionRequest request}) async {
    await _dioClient.post<dynamic>('/penalty-options', data: request.toJson());
  }

  Future<void> updatePenaltyOption({required CreatePenaltyOptionRequest request}) async {
    await _dioClient.put<dynamic>('/penalty-options', data: request.toJson());
  }

  Future<void> deletePenaltyOption({required String id}) async {
    await _dioClient.delete<dynamic>('/penalty-options/$id');
  }

  Future<void> togglePenaltyOptionStatus({required String id}) async {
    await _dioClient.patch<dynamic>('/penalty-options/status', queryParameters: {'optionId': id});
  }

  //endregion ---------------------------------------- Penalties ----------------------------------------

  //region ---------------------------------------- Assets ----------------------------------------

  Future<List<AssetCategoryModel>> getAssetCategoryList({
    int page = 1,
    int limit = 10,
    String? search,
    int? isActive,
  }) async {
    final Map<String, dynamic> queryParams = {'page': page, 'limit': limit};
    if (search != null && search.isNotEmpty) queryParams['search'] = search;
    if (isActive != null) queryParams['isActive'] = isActive;

    final response = await _dioClient.get<dynamic>('/assets/categories', queryParameters: queryParams);
    return _parseResponseData(response, (responseData) => _parseList(responseData, AssetCategoryModel.fromJson));
  }

  Future<void> createAssetCategory({required CreateAssetCategoryRequest request}) async {
    await _dioClient.post<dynamic>('/assets/categories', data: request.toJson());
  }

  Future<void> updateAssetCategory({required CreateAssetCategoryRequest request}) async {
    await _dioClient.put<dynamic>('/assets/categories', data: request.toJson());
  }

  Future<void> toggleAssetCategoryStatus({required String id}) async {
    await _dioClient.patch<dynamic>('/assets/categories/status', queryParameters: {'categoryId': id});
  }

  Future<List<AssetModel>> getAssetList({
    int? page,
    int? limit,
    String? search,
    int? status,
    String? category,
    int? condition,
    String? siteId,
    int? isActive,
  }) async {
    final Map<String, dynamic> queryParams = {};
    if (page != null) queryParams['page'] = page;
    if (limit != null) queryParams['limit'] = limit;
    if (search != null && search.isNotEmpty) queryParams['search'] = search;
    if (status != null) queryParams['status'] = status;
    if (category != null && category.isNotEmpty) queryParams['category'] = category;
    if (condition != null) queryParams['condition'] = condition;
    if (siteId != null && siteId.isNotEmpty) queryParams['siteId'] = siteId;
    if (isActive != null) queryParams['isActive'] = isActive;

    final response = await _dioClient.get<dynamic>('/assets', queryParameters: queryParams);
    return _parseResponseData(response, (responseData) => _parseList(responseData, AssetModel.fromJson));
  }

  Future<List<AssetModel>> getGuardAssignedAssets({int? page, int? limit, String? search}) async {
    final Map<String, dynamic> queryParams = {};
    if (page != null) queryParams['page'] = page;
    if (limit != null) queryParams['limit'] = limit;
    if (search != null && search.isNotEmpty) queryParams['search'] = search;

    final response = await _dioClient.get<dynamic>('/gaurd/assets', queryParameters: queryParams);
    return _parseResponseData(response, (responseData) => _parseList(responseData, AssetModel.fromJson));
  }

  Future<void> createAsset({required CreateAssetRequest request}) async {
    await _dioClient.post<dynamic>('/assets', data: request.toJson());
  }

  Future<void> updateAsset({required String id, required CreateAssetRequest request}) async {
    await _dioClient.put<dynamic>('/assets/$id', data: request.toJson());
  }

  Future<void> updateAssetStatus({required String id, required int isActive}) async {
    await _dioClient.patch<dynamic>('/assets/$id/status', data: {'isActive': isActive});
  }

  Future<void> assignAssets({required AssignAssetsRequest request}) async {
    await _dioClient.post<dynamic>('/assets/assignments', data: request.toJson());
  }

  Future<void> returnAssetById({required String id, required ReturnAssetByIdRequest request}) async {
    await _dioClient.post<dynamic>('/assets/$id/return', data: request.toJson());
  }

  Future<void> reassignAsset({required String id, required ReassignAssetRequest request}) async {
    await _dioClient.post<dynamic>('/assets/$id/reassign-guard', data: request.toJson());
  }

  Future<List<GuardResponseData>> getHandoverGuards() async {
    final response = await _dioClient.get<dynamic>('/assets/handover-guards');
    return _parseResponseData(response, (responseData) => _parseList(responseData, GuardResponseData.fromJson));
  }

  Future<AssetModel> getAssetById({required String id}) async {
    final response = await _dioClient.get<dynamic>('/assets/$id');
    return _parseResponseData(response, (responseData) => AssetModel.fromJson(responseData as Map<String, dynamic>));
  }

  Future<void> deleteAsset({required String id}) async {
    await _dioClient.delete<dynamic>('/assets/$id');
  }

  //endregion ---------------------------------------- Assets ----------------------------------------

  //region ---------------------------------------- Delivery ----------------------------------------

  Future<List<DeliveryTypeModel>> getDeliveryTypes({
    int page = 1,
    int limit = 200,
    int? isActive,
    String? search,
  }) async {
    final Map<String, dynamic> queryParams = {'page': page, 'limit': limit};
    if (isActive != null) queryParams['isActive'] = isActive;
    if (search != null && search.isNotEmpty) queryParams['search'] = search;
    final response = await _dioClient.get<dynamic>('/delivery/types', queryParameters: queryParams);
    return _parseResponseData(response, (responseData) => _parseList(responseData, DeliveryTypeModel.fromJson));
  }

  Future<void> createDeliveryType({required Map<String, String> title}) async {
    await _dioClient.post<dynamic>('/delivery/types', data: {'title': title});
  }

  Future<void> updateDeliveryType({required String id, required Map<String, String> title}) async {
    await _dioClient.put<dynamic>('/delivery/types', data: {'_id': id, 'title': title});
  }

  Future<void> toggleDeliveryTypeStatus({required String id}) async {
    await _dioClient.patch<dynamic>('/delivery/types/status', queryParameters: {'typeId': id});
  }

  Future<List<DeliveryRecord>> getDeliveries({
    int? page,
    int? limit,
    String? search,
    int? status,
    String? deliveryType,
    String? siteManagementId,
    String? fromDate,
    String? toDate,
  }) async {
    final Map<String, dynamic> queryParams = {};
    if (page != null) queryParams['page'] = page;
    if (limit != null) queryParams['limit'] = limit;
    if (search != null && search.isNotEmpty) queryParams['search'] = search;
    if (status != null) queryParams['status'] = status;
    if (deliveryType != null && deliveryType.isNotEmpty) queryParams['deliveryType'] = deliveryType;
    if (siteManagementId != null && siteManagementId.isNotEmpty) queryParams['siteManagementId'] = siteManagementId;
    if (fromDate != null && fromDate.isNotEmpty) queryParams['fromDate'] = fromDate;
    if (toDate != null && toDate.isNotEmpty) queryParams['toDate'] = toDate;
    final response = await _dioClient.get<dynamic>('/delivery/list', queryParameters: queryParams);
    return _parseResponseData(response, (responseData) => _parseList(responseData, DeliveryRecord.fromJson));
  }

  Future<DeliveryRecord> getDeliveryDetails({required String deliveryId}) async {
    final response = await _dioClient.get<dynamic>('/delivery/details', queryParameters: {'deliveryId': deliveryId});
    return _parseResponseData(
      response,
      (responseData) => DeliveryRecord.fromJson(responseData as Map<String, dynamic>),
    );
  }

  Future<DeliveryRecord> createDelivery({
    required String deliveryType,
    String? comment,
    DateTime? expectedAt,
    List<DeliveryDocument> documents = const [],
  }) async {
    final response = await _dioClient.post<dynamic>(
      '/delivery/create',
      data: {
        'deliveryType': deliveryType,
        'comment': comment ?? '',
        if (expectedAt != null) 'expectedAt': expectedAt.toUtc().toIso8601String(),
        'documents': documents.map((document) => document.toJson()).toList(),
      },
    );
    return _parseResponseData(
      response,
      (responseData) => DeliveryRecord.fromJson(responseData as Map<String, dynamic>),
    );
  }

  Future<DeliveryRecord> acceptDelivery({required String deliveryId, String? comment}) async {
    final response = await _dioClient.post<dynamic>(
      '/delivery/accept',
      data: {'deliveryId': deliveryId, 'comment': comment ?? ''},
    );
    return _parseResponseData(
      response,
      (responseData) => DeliveryRecord.fromJson(responseData as Map<String, dynamic>),
    );
  }

  Future<DeliveryRecord> markDeliveryReceived({
    required String deliveryId,
    required String comment,
    required List<DeliveryDocument> documents,
  }) async {
    final response = await _dioClient.post<dynamic>(
      '/delivery/received',
      data: {
        'deliveryId': deliveryId,
        'comment': comment,
        'documents': documents.map((document) => document.toJson()).toList(),
      },
    );
    return _parseResponseData(
      response,
      (responseData) => DeliveryRecord.fromJson(responseData as Map<String, dynamic>),
    );
  }

  Future<DeliveryRecord> reviewDelivery({required String deliveryId, required String comment}) async {
    final response = await _dioClient.post<dynamic>(
      '/delivery/review',
      data: {'deliveryId': deliveryId, 'action': 'approve', 'comment': comment},
    );
    return _parseResponseData(
      response,
      (responseData) => DeliveryRecord.fromJson(responseData as Map<String, dynamic>),
    );
  }

  Future<List<DeliveryPerson>> getAssignableGuards({required String deliveryId}) async {
    final response = await _dioClient.get<dynamic>(
      '/delivery/assignable-guards',
      queryParameters: {'deliveryId': deliveryId},
    );
    return _parseResponseData(response, (responseData) => _parseList(responseData, DeliveryPerson.fromJson));
  }

  Future<DeliveryRecord> assignDelivery({
    required String deliveryId,
    required String toGuardId,
    String comment = '',
  }) async {
    final trimmed = comment.trim();
    final response = await _dioClient.post<dynamic>(
      '/delivery/assign',
      data: {
        'deliveryId': deliveryId,
        'toGuardId': toGuardId,
        if (trimmed.isNotEmpty) 'comment': trimmed,
      },
    );
    return _parseResponseData(
      response,
      (responseData) => DeliveryRecord.fromJson(responseData as Map<String, dynamic>),
    );
  }

  Future<DeliveryRecord> closeDelivery({required String deliveryId, String comment = ''}) async {
    final trimmed = comment.trim();
    final response = await _dioClient.post<dynamic>(
      '/delivery/close',
      data: {'deliveryId': deliveryId, if (trimmed.isNotEmpty) 'comment': trimmed},
    );
    return _parseResponseData(
      response,
      (responseData) => DeliveryRecord.fromJson(responseData as Map<String, dynamic>),
    );
  }

  //endregion ---------------------------------------- Delivery ----------------------------------------

  //region ---------------------------------------- Profile Update Requests ----------------------------------------

  /// Fetches the list of profile-update requests.
  /// [status] overall request status (0=Pending, 1=Approved, 2=Rejected).
  /// [companyStatus] company-side status filter (0=Pending, 1=Approved, 2=Rejected).
  Future<List<ProfileUpdateRequestModel>> getProfileUpdateRequests({
    int? status,
    int? companyStatus,
    int? siteStatus,
    String? siteId,
    String? search,
    String? fromDate,
    String? toDate,
    int page = 1,
    int limit = 10,
  }) async {
    final Map<String, dynamic> queryParams = {'page': page, 'limit': limit};
    if (status != null) queryParams['status'] = status;
    if (companyStatus != null) queryParams['companyStatus'] = companyStatus;
    if (siteStatus != null) queryParams['siteStatus'] = siteStatus;
    if (siteId != null && siteId.isNotEmpty) queryParams['siteId'] = siteId;
    if (search != null && search.isNotEmpty) queryParams['search'] = search;
    if (fromDate != null && fromDate.isNotEmpty) queryParams['fromDate'] = fromDate;
    if (toDate != null && toDate.isNotEmpty) queryParams['toDate'] = toDate;

    final response = await _dioClient.get<dynamic>('/profile-update-requests', queryParameters: queryParams);
    return _parseResponseData(response, (responseData) => _parseList(responseData, ProfileUpdateRequestModel.fromJson));
  }

  /// Company/site takes action on a profile-update request.
  /// [action]: 1 = Approve, 2 = Reject.
  Future<void> actionProfileUpdateRequest({
    required String requestId,
    required int action,
    String? rejectionReason,
  }) async {
    await _dioClient.put<dynamic>(
      '/profile-update-requests/$requestId/action',
      data: {'action': action, 'rejectionReason': ?rejectionReason},
    );
  }

  Future<void> createProfileUpdateRequest(Map<String, dynamic> body) async {
    await _dioClient.post<dynamic>('/profile-update-requests', data: body);
  }

  Future<ProfileUpdateRequestModel> getProfileUpdateRequestById({required String requestId}) async {
    try {
      final response = await _dioClient.get<dynamic>('/profile-update-requests/$requestId');

      final body = response.data;

      dynamic raw = body is Map ? body['data'] ?? body : body;

      if (raw is List) {
        if (raw.isEmpty) throw Exception('No data returned for requestId=$requestId');
        raw = raw.first;
      }

      final mappedRaw = Map<String, dynamic>.from(raw as Map);

      final model = ProfileUpdateRequestModel.fromJson(mappedRaw);
      return model;
    } catch (e) {
      rethrow;
    }
  }

  //region ---------------------------------------- Dashboard ----------------------------------------
  Future<DashboardSummaryModel> getTodayAttendanceSummary() async {
    final response = await _dioClient.get<dynamic>('/dashboard/today-attendance-summary');
    return _parseResponseData(
      response,
      (responseData) => DashboardSummaryModel.fromJson(responseData as Map<String, dynamic>),
    );
  }

  // region ---------------------------------------- Attendance Grace ----------------------------------------

  GracePage<T> _parseGracePage<T>(Response<dynamic> response, T Function(Map<String, dynamic> json) parser) {
    final message = response.data;
    final payload = message is Map ? Map<String, dynamic>.from(message) : <String, dynamic>{};
    final meta = payload['meta'];
    final total = meta is Map ? graceReadInt(meta['total']) : 0;
    return GracePage(items: _parseList(payload['data'], parser), total: total);
  }

  Future<CompanyGraceBaseline> getCompanyGraceBaseline({required int assigneeUserType}) async {
    final response = await _dioClient.get<dynamic>(
      '/grace-config/baseline',
      queryParameters: {'assigneeUserType': assigneeUserType},
    );
    return _parseResponseData(
      response,
      (responseData) => CompanyGraceBaseline.fromJson(responseData as Map<String, dynamic>),
    );
  }

  Future<List<GraceConfigItem>> getGraceConfigs({
    String? siteManagmentIds,
    String? guardIds,
    int limit = 10,
    required int assigneeUserType,
  }) async {
    final response = await _dioClient.get<dynamic>(
      '/grace-config',
      queryParameters: {
        if (siteManagmentIds != null && siteManagmentIds.isNotEmpty) 'siteManagmentIds': siteManagmentIds,
        if (guardIds != null && guardIds.isNotEmpty) 'guardIds': guardIds,
        'limit': limit,
        'assigneeUserType': assigneeUserType,
      },
    );
    return _parseResponseData(response, (responseData) => _parseList(responseData, GraceConfigItem.fromJson));
  }

  Future<void> createGraceConfig({
    required String scopeType,
    required int lateCheckInTime,
    required int earlyCheckOutTime,
    required int assigneeUserType,
    String? siteManagmentId,
    String? guardGroupId,
    String? guardId,
  }) async {
    await _dioClient.post<dynamic>(
      '/grace-config',
      data: {
        'scopeType': scopeType,
        'lateCheckInTime': lateCheckInTime,
        'earlyCheckOutTime': earlyCheckOutTime,
        'assigneeUserType': assigneeUserType,
        'siteManagmentId': ?siteManagmentId,
        'guardGroupId': ?guardGroupId,
        'guardId': ?guardId,
      },
    );
  }

  Future<void> updateGraceConfig({
    required String id,
    required int lateCheckInTime,
    required int earlyCheckOutTime,
  }) async {
    await _dioClient.put<dynamic>(
      '/grace-config/$id',
      data: {'lateCheckInTime': lateCheckInTime, 'earlyCheckOutTime': earlyCheckOutTime},
    );
  }

  Future<void> deleteGraceConfig(String id) async {
    await _dioClient.delete<dynamic>('/grace-config/$id');
  }

  Future<ResolvedGracePreview> previewGraceConfig(String guardId) async {
    final response = await _dioClient.get<dynamic>('/grace-config/resolve/$guardId');
    return _parseResponseData(
      response,
      (responseData) => ResolvedGracePreview.fromJson(responseData as Map<String, dynamic>),
    );
  }

  Future<GracePage<GuardGroupItem>> getGuardGroups({
    required int page,
    required int limit,
    required int assigneeUserType,
    String? search,
  }) async {
    final response = await _dioClient.get<dynamic>(
      '/guard-groups',
      queryParameters: {
        'page': page,
        'limit': limit,
        'assigneeUserType': assigneeUserType,
        if (search != null && search.isNotEmpty) 'search': search,
      },
    );
    return _parseGracePage(response, GuardGroupItem.fromJson);
  }

  Future<GuardGroupDetail> getGuardGroup(String id) async {
    final response = await _dioClient.get<dynamic>('/guard-groups/$id');
    return _parseResponseData(response, (responseData) {
      final map = Map<String, dynamic>.from(responseData as Map);
      final members = <GroupMemberOption>[];
      final rawMembers = map['members'];
      if (rawMembers is List) {
        for (final item in rawMembers) {
          if (item is Map) {
            members.add(GroupMemberOption.fromJson(Map<String, dynamic>.from(item)));
          } else {
            final memberId = graceReadId(item);
            if (memberId != null) members.add(GroupMemberOption(id: memberId, name: ''));
          }
        }
      }
      return GuardGroupDetail(group: GuardGroupItem.fromJson(map), members: members);
    });
  }

  Future<List<GroupAssignment>> getGroupAssignments() async {
    final response = await _dioClient.get<dynamic>('/guard-groups/assignments');
    return _parseResponseData(response, (responseData) => _parseList(responseData, GroupAssignment.fromJson));
  }

  Future<void> createGuardGroup({required String name, required int assigneeUserType, String? description}) async {
    await _dioClient.post<dynamic>(
      '/guard-groups',
      data: {'name': name, 'description': description ?? '', 'assigneeUserType': assigneeUserType},
    );
  }

  Future<void> updateGuardGroup({required String id, required String name, String? description}) async {
    await _dioClient.put<dynamic>('/guard-groups/$id', data: {'name': name, 'description': description ?? ''});
  }

  Future<void> deleteGuardGroup(String id) async {
    await _dioClient.delete<dynamic>('/guard-groups/$id');
  }

  Future<void> updateGuardGroupMembers({required String id, required List<String> guardIds}) async {
    await _dioClient.put<dynamic>('/guard-groups/$id/members', data: {'guardIds': guardIds});
  }

  // endregion ---------------------------------------- Attendance Grace ----------------------------------------

  //region ---------------------------------------- Peer Verification ----------------------------------------

  Future<List<PeerVerificationModel>> getPeerVerifications({
    int page = 1,
    int limit = 10,
    String? search,
    String? siteId,
    int? status,
    String? fromDate,
    String? toDate,
  }) async {
    final queryParams = <String, dynamic>{'page': page, 'limit': limit};
    if (search != null && search.isNotEmpty) queryParams['search'] = search;
    if (siteId != null && siteId.isNotEmpty) queryParams['siteId'] = siteId;
    if (status != null) queryParams['status'] = status;
    if (fromDate != null && fromDate.isNotEmpty) queryParams['fromDate'] = fromDate;
    if (toDate != null && toDate.isNotEmpty) queryParams['toDate'] = toDate;

    final response = await _dioClient.get<dynamic>('/peer-verifications', queryParameters: queryParams);
    return _parseResponseData(response, (responseData) => _parseList(responseData, PeerVerificationModel.fromJson));
  }

  Future<List<PeerPerson>> getPeerVerificationSites() async {
    final response = await _dioClient.get<dynamic>('/peer-verifications/sites');
    return _parseResponseData(response, (responseData) => _parseList(responseData, PeerPerson.fromJson));
  }

  Future<List<PeerPerson>> getPeerVerificationCheckedInGuards(String siteId) async {
    final response = await _dioClient.get<dynamic>(
      '/peer-verifications/checked-in-guards',
      queryParameters: {'siteId': siteId},
    );
    return _parseResponseData(response, (responseData) => _parseList(responseData, PeerPerson.fromJson));
  }

  Future<PeerColleagueLookup> getPeerVerificationColleagues({
    required String guardId,
    String? peerVerificationId,
    String? siteId,
  }) async {
    final queryParams = <String, dynamic>{'guardId': guardId};
    if (peerVerificationId != null && peerVerificationId.isNotEmpty) {
      queryParams['peerVerificationId'] = peerVerificationId;
    }
    if (siteId != null && siteId.isNotEmpty) queryParams['siteId'] = siteId;

    final response = await _dioClient.get<dynamic>('/peer-verifications/colleagues', queryParameters: queryParams);
    return _parseResponseData(response, (responseData) {
      if (responseData is Map<String, dynamic>) return PeerColleagueLookup.fromJson(responseData);
      if (responseData is Map) return PeerColleagueLookup.fromJson(Map<String, dynamic>.from(responseData));
      return const PeerColleagueLookup(siteId: '', colleagues: []);
    });
  }

  Future<void> assignPeerVerification({
    required String siteId,
    required String guardId,
    required List<String> colleagueIds,
    required int deadlineMinutes,
  }) async {
    await _dioClient.post<dynamic>(
      '/peer-verifications',
      data: {'siteId': siteId, 'guardId': guardId, 'colleagueIds': colleagueIds, 'deadlineMinutes': deadlineMinutes},
    );
  }

  Future<void> reassignPeerVerification({
    required String id,
    required List<String> colleagueIds,
    required int deadlineMinutes,
  }) async {
    await _dioClient.post<dynamic>(
      '/peer-verifications/$id/reassign',
      data: {'colleagueIds': colleagueIds, 'deadlineMinutes': deadlineMinutes},
    );
  }

  Future<void> closePeerVerification({required String id, String? reviewNote}) async {
    await _dioClient.post<dynamic>(
      '/peer-verifications/$id/close',
      data: {if (reviewNote != null && reviewNote.isNotEmpty) 'reviewNote': reviewNote},
    );
  }

  Future<List<PeerVerificationModel>> getAssignedPeerVerifications() async {
    final response = await _dioClient.get<dynamic>('/peer-verifications/assigned');
    return _parseResponseData(response, (responseData) => _parseList(responseData, PeerVerificationModel.fromJson));
  }

  Future<void> submitPeerVerification({
    required String id,
    String? photo,
    String? note,
    required double latitude,
    required double longitude,
  }) async {
    await _dioClient.post<dynamic>(
      '/peer-verifications/submit',
      data: {
        'peerVerificationId': id,
        if (photo != null && photo.isNotEmpty) 'photo': photo,
        if (note != null && note.isNotEmpty) 'note': note,
        'coordinates': [longitude, latitude],
      },
    );
  }

  //endregion ---------------------------------------- Peer Verification ----------------------------------------
}
