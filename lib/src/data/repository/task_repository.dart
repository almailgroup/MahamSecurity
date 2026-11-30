import 'dart:async';

import 'package:security_saas/src/core/core.dart';
import 'package:security_saas/src/data/data.dart';
import 'package:security_saas/src/data/services/network/request/common.dart';
import 'package:security_saas/src/data/services/network/request/company_incident_response_request.dart';
import 'package:security_saas/src/data/services/network/request/complaint_request.dart';
import 'package:security_saas/src/data/services/network/request/incident_report_request.dart';
import 'package:security_saas/src/data/services/network/request/penalty_request.dart';
import 'package:security_saas/src/data/services/network/request/schedule_task_request.dart';
import 'package:security_saas/src/data/services/network/request/schedule_task_update_request.dart';
import 'package:security_saas/src/data/services/network/request/support_ticket_model.dart';
import 'package:security_saas/src/data/services/network/request/task_request.dart';
import 'package:security_saas/src/data/services/network/response/complaint_response_data.dart';
import 'package:security_saas/src/data/services/network/response/incident_assignment_history.dart';
import 'package:security_saas/src/data/services/network/response/incident_report_response_data.dart';
import 'package:security_saas/src/data/services/network/response/schedule_response.dart';
import 'package:security_saas/src/data/services/network/response/schedule_task_response.dart';
import 'package:security_saas/src/data/services/network/response/task_response_data.dart';
import 'package:security_saas/src/utils/constants.dart';
import 'package:security_saas/src/utils/enum.dart';

final class TaskRepository extends BaseRepository {
  TaskRepository({required ApiClientService apiClientService}) : _apiClientService = apiClientService;
  final ApiClientService _apiClientService;

  Future<List<TaskResponseData>> getTaskList({
    required int page,
    String? search,
    String? guardId,
    String? siteId,
    String? startDate,
    String? endDate,
    int? type,
    int? userType,
    int? isActive,
    int? pendingApproval,
  }) async {
    try {
      final response = await _apiClientService.getTaskList(
        CommonQueryParams(
          page: page,
          search: search,
          guardId: guardId,
          siteId: siteId,
          startDate: startDate,
          endDate: endDate,
          type: type,
          userType: userType,
          isActive: isActive,
          pendingApproval: pendingApproval,
        ),
      );
      return response;
    } catch (error, stackTrace) {
      throw transformError(error, stackTrace);
    }
  }

  Future<List<ScheduleTaskResponse>> getScheduledTaskList({
    required int page,
    String? search,
    int? type,
    int? status,
    int? isApproved,
    String? startDate,
    String? endDate,
  }) async {
    try {
      final request = ScheduleTaskRequest(
        page: page,
        search: search,
        type: type,
        status: status,
        isApproved: isApproved,
        startDate: startDate,
        endDate: endDate,
      );
      final response = await _apiClientService.getScheduledTaskList(request);
      return response;
    } catch (error, stackTrace) {
      throw transformError(error, stackTrace);
    }
  }


  Future<ScheduleTaskResponse?> getScheduledTaskById({required String scheduledTaskId}) async {
    try {
      return await _apiClientService.getScheduleTaskDetails(scheduledTaskId: scheduledTaskId);
    } catch (error, stackTrace) {
      throw transformError(error, stackTrace);
    }
  }

  Future<bool> updateScheduleTaskStatus({required String taskId, required int status}) async {
    try {
      await _apiClientService.updateScheduleTask(
        ScheduleTaskUpdateRequest(taskId: taskId, status: status, type: ScheduleTaskUpdateType.status.value),
      );
      return true;
    } catch (error, stackTrace) {
      throw transformError(error, stackTrace);
    }
  }

  Future<bool> approveScheduledTask({
    required String scheduledTaskId,
    required int isApproved,
    String? rescheduleReason,
  }) async {
    try {
      await _apiClientService.approveScheduledTask(
        scheduledTaskId: scheduledTaskId,
        isApproved: isApproved,
        rescheduleReason: rescheduleReason,
      );
      return true;
    } catch (error, stackTrace) {
      throw transformError(error, stackTrace);
    }
  }

  Future<bool> applyTaskPenalty({
    required String scheduledTaskId,
    required String guardId,
    required num amount,
    required String comments,
    required String penaltyOptionId,
    double? latitude,
    double? longitude,
  }) async {
    try {
      await _apiClientService.createPenalty(
        request: CreatePenaltyRequest(
          guardId: guardId,
          comments: comments,
          penaltyAmount: amount,
          penaltyOptionId: penaltyOptionId,
          latitude: latitude,
          longitude: longitude,
          scheduledTaskId: scheduledTaskId,
        ),
      );
      return true;
    } catch (error, stackTrace) {
      throw transformError(error, stackTrace);
    }
  }

  Future<bool> cancelSkippedScheduledTask({required String scheduledTaskId}) async {
    try {
      await _apiClientService.cancelSkippedScheduledTask(scheduledTaskId: scheduledTaskId);
      return true;
    } catch (error, stackTrace) {
      throw transformError(error, stackTrace);
    }
  }

  Future<bool> rescheduleScheduledTask({
    required String scheduledTaskId, 
    required String rescheduleReason,
    required String rescheduleDate,
  }) async {
    try {
      await _apiClientService.rescheduleScheduledTask(
        scheduledTaskId: scheduledTaskId,
        rescheduleReason: rescheduleReason,
        rescheduleDate: rescheduleDate,
      );
      return true;
    } catch (error, stackTrace) {
      throw transformError(error, stackTrace);
    }
  }

  Future<bool> attachNotesDocuments({
    required String taskId,
    String? notes,
    required int type,
    int? status,
    List<UploadFileResponse>? scheduleDocument,
    List<dynamic>? scheduleremoveDocument,
  }) async {
    try {
      await _apiClientService.updateScheduleTask(
        ScheduleTaskUpdateRequest(
          taskId: taskId,
          type: type,
          note: notes,
          status: status,
          scheduleDocument: scheduleDocument,
          scheduleremoveDocument: scheduleremoveDocument,
        ),
      );
      return true;
    } catch (error, stackTrace) {
      throw transformError(error, stackTrace);
    }
  }

  Future<List<ScheduleTaskResponse>> getLogsList({required int page}) async {
    try {
      final response = await _apiClientService.getScheduledTaskList(
        ScheduleTaskRequest(page: page, status: TasksStatus.completed.value),
      );
      return response;
    } catch (error, stackTrace) {
      throw transformError(error, stackTrace);
    }
  }

  Future<bool> deleteTask({required String taskId}) async {
    try {
      await _apiClientService.deleteTask(TaskRequest(taskId: taskId));
      return true;
    } catch (error, stackTrace) {
      throw transformError(error, stackTrace);
    }
  }

  Future<bool> deleteScheduleTask({required String taskId}) async {
    try {
      await _apiClientService.deleteScheduleTask(TaskRequest(taskId: taskId));
      return true;
    } catch (error, stackTrace) {
      throw transformError(error, stackTrace);
    }
  }

  Future<bool> addTask({
    required String title,
    required int userType,
    String? guardId,
    String? siteId,
    String? scheduleId,
    required int? type,
    required int? priority,
    required String startDate,
    String? endDate,
    List<int>? daysOfWeek,
    required String description,
    required List<UploadFileResponse> taskDocument,
    required List<String> removeTaskDocument,
  }) async {
    try {
      await _apiClientService.addUpdateTask(
        TaskRequest(
          title: title,
          userType: userType,
          guardId: guardId,
          siteId: siteId,
          scheduleId: scheduleId,
          type: type,
          priority: priority,
          startDate: startDate,
          endDate: type == 3 ? null : endDate,
          daysOfWeek: daysOfWeek,
          description: description,
          taskDocument: taskDocument,
          removeTaskDocument: removeTaskDocument,
        ),
      );
      return true;
    } catch (error, stackTrace) {
      throw transformError(error, stackTrace);
    }
  }

  Future<List<ActiveScheduleResponse>> getActiveSchedules({required String guardId}) async {
    try {
      return await _apiClientService.getActiveSchedules(guardId: guardId);
    } catch (error, stackTrace) {
      throw transformError(error, stackTrace);
    }
  }

  Future<bool> updateTask({
    required String taskId,
    required String title,
    required String guardId,
    required int type,
    required String startDate,
    String? endDate,
    required String description,
    required List<UploadFileResponse> taskDocument,
    required List<dynamic> removeTaskDocument,
  }) async {
    try {
      await _apiClientService.addUpdateTask(
        TaskRequest(
          taskId: taskId,
          title: title,
          guardId: guardId,
          type: type,
          startDate: startDate,
          endDate: type == 3 ? null : endDate,
          description: description,
          taskDocument: taskDocument,
          removeTaskDocument: removeTaskDocument,
        ),
      );
      return true;
    } catch (error, stackTrace) {
      throw transformError(error, stackTrace);
    }
  }

  Future<bool> updateComplaint({
    required int status,
    required String reply,
    required String complainId,
    required List<UploadFileResponse> replyDocument,
    required List<dynamic> removereplyDocument,
  }) async {
    try {
      await _apiClientService.updateComplaint(
        ComplaintRequest(
          status: status,
          reply: reply,
          complainId: complainId,
          replyDocument: replyDocument,
          removereplyDocument: removereplyDocument,
        ),
      );
      return true;
    } catch (error, stackTrace) {
      throw transformError(error, stackTrace);
    }
  }

  Future<List<SupportRoleModel>> getComplaintRolesList() async {
    try {
      return await _apiClientService.getSupportRolesList(module: 'complain');
    } catch (error, stackTrace) {
      throw transformError(error, stackTrace);
    }
  }

  Future<List<SupportRoleUserModel>> getComplaintRoleUsersList({required String roleId}) async {
    try {
      return await _apiClientService.getRoleUser(roleId: roleId, module: 'complain');
    } catch (error, stackTrace) {
      throw transformError(error, stackTrace);
    }
  }

  Future<List<SupportRoleModel>> getIncidentReportRolesList() async {
    try {
      return await _apiClientService.getSupportRolesList(module: 'incident-reports');
    } catch (error, stackTrace) {
      throw transformError(error, stackTrace);
    }
  }

  Future<List<SupportRoleUserModel>> getIncidentReportRoleUsersList({required String roleId}) async {
    try {
      return await _apiClientService.getRoleUser(roleId: roleId, module: 'incident-reports');
    } catch (error, stackTrace) {
      throw transformError(error, stackTrace);
    }
  }

  Future<bool> approveComplain({
    required String complainId,
    required int assignType,
    required String assignTo,
    required String assignmentNotes,
    List<String>? assignToUserIds,
  }) async {
    try {
      await _apiClientService.approveComplain(
        ApproveComplaintRequest(
          complainId: complainId,
          assignType: assignType,
          assignTo: assignTo,
          assignmentNotes: assignmentNotes,
          assignToUserIds: assignToUserIds,
        ),
      );
      return true;
    } catch (error, stackTrace) {
      throw transformError(error, stackTrace);
    }
  }

  Future<bool> reassignComplain({
    required String complainId,
    required int assignType,
    required String assignTo,
    required String assignmentNotes,
    List<String>? assignToUserIds,
  }) async {
    try {
      await _apiClientService.reassignComplain(
        ApproveComplaintRequest(
          complainId: complainId,
          assignType: assignType,
          assignTo: assignTo,
          assignmentNotes: assignmentNotes,
          assignToUserIds: assignToUserIds,
        ),
      );
      return true;
    } catch (error, stackTrace) {
      throw transformError(error, stackTrace);
    }
  }

  Future<GuardDefaultSiteModel?> getGuardDefaultSiteForComplain({required String complainId}) async {
    try {
      return await _apiClientService.getGuardDefaultSiteForComplain(complainId);
    } catch (error, stackTrace) {
      throw transformError(error, stackTrace);
    }
  }

  Future<bool> addComplaint({
    required String subject,
    required String description,
    required List<UploadFileResponse> documents,
    required String assignToRoleId,
    required int priority,
  }) async {
    try {
      await _apiClientService.addComplaint(
        ComplaintRequest(
          subject: subject,
          description: description,
          complainDocument: documents,
          assignToRoleId: assignToRoleId,
          priority: priority,
        ),
      );
      return true;
    } catch (error, stackTrace) {
      throw transformError(error, stackTrace);
    }
  }

  Future<bool> updateComplaintData({
    required String complainId,
    required String subject,
    required String description,
    required List<UploadFileResponse> documents,
    required List<dynamic> removecomplainDocument,
    required String assignToRoleId,
    required int priority,
  }) async {
    try {
      await _apiClientService.updateComplaintData(
        ComplaintRequest(
          complainId: complainId,
          subject: subject,
          description: description,
          complainDocument: documents,
          removecomplainDocument: removecomplainDocument,
          assignToRoleId: assignToRoleId,
          priority: priority,
        ),
      );
      return true;
    } catch (error, stackTrace) {
      throw transformError(error, stackTrace);
    }
  }

  Future<bool> deleteComplain({required String complainId}) async {
    try {
      await _apiClientService.deleteComplain(ComplaintRequest(complainId: complainId));
      return true;
    } catch (error, stackTrace) {
      throw transformError(error, stackTrace);
    }
  }

  Future<List<ComplaintResponseData>> getComplaintList({
    required int page,
    String? search = '',
    int? status,
    String? siteId,
    int? complainType,
    int? creatorUserType,
    String? listScope,
    String? fromDate,
    String? toDate,
  }) async {
    try {
      final response = await _apiClientService.getComplaintList(
        CommonQueryParams(
          page: page,
          search: search,
          status: status,
          siteId: siteId,
          complainType: complainType,
          creatorUserType: creatorUserType,
          listScope: listScope,
          fromDate: fromDate,
          toDate: toDate,
        ),
      );
      return response;
    } catch (error, stackTrace) {
      throw transformError(error, stackTrace);
    }
  }

  Future<ComplaintResponseData> getComplaintDetails({required String complainId}) async {
    try {
      final response = await _apiClientService.getComplaintDetails(complainId: complainId);
      return response;
    } catch (error, stackTrace) {
      throw transformError(error, stackTrace);
    }
  }

  Future<List<ScheduleTaskResponse>> getTaskDetailsList({
    required int page, 
    required String taskId,
    int? status,
    int? isApproved,
    String? startDate,
    String? endDate,
  }) async {
    try {
      final response = await _apiClientService.getTaskDetailsList(ScheduleTaskRequest(
        page: page, 
        taskId: taskId,
        status: status,
        isApproved: isApproved,
        startDate: startDate,
        endDate: endDate,
      ));
      return response;
    } catch (error, stackTrace) {
      throw transformError(error, stackTrace);
    }
  }

  Future<List<IncidentReportResponseData>> getIncidentReportList({
    required int page,
    int? reportType,
    String? search,
    String? status,
    String? siteId,
    String? guardId,
    String? fromDate,
    String? toDate,
  }) async {
    try {
      return await _apiClientService.getIncidentReportList(
        PaginationRequest(page: page),
        reportType: reportType,
        search: search,
        status: status,
        siteId: siteId,
        guardId: guardId,
        fromDate: fromDate,
        toDate: toDate,
      );
    } catch (error, stackTrace) {
      throw transformError(error, stackTrace);
    }
  }


  Future<IncidentReportResponseData?> getIncidentReportDetails({
    required String incidentReportId,
    int? reportType,
  }) async {
    try {
      var page = 1;
      const maxPages = 10;
      while (page <= maxPages) {
        final response = await _apiClientService.getIncidentReportList(
          PaginationRequest(page: page),
          reportType: reportType,
        );
        for (final item in response) {
          if (item.id == incidentReportId) {
            return item;
          }
        }
        if (response.length < AppConstants.pageSize) {
          break;
        }
        page++;
      }
      return null;
    } catch (error, stackTrace) {
      throw transformError(error, stackTrace);
    }
  }
  //TODO UPDATE THE API ONCE LIVE
 /* Future<IncidentReportResponseData?> getIncidentReportDetails({
    required String incidentReportId,
    int? reportType,
  }) async {
    try {
      return await _apiClientService.getIncidentReportDetails(incidentReportId);
    } catch (error, stackTrace) {
      throw transformError(error, stackTrace);
    }
  }*/

  Future<List<IncidentTypeModel>> getActiveIncidentTypes() async {
    try {
      return await _apiClientService.getActiveIncidentTypes();
    } catch (error, stackTrace) {
      throw transformError(error, stackTrace);
    }
  }

  Future<bool> addIncidentReport({
    required String subject,
    required String description,
    required String incidentTypeId,
    required DateTime incidentDate,
    required List<UploadFileResponse> documents,
    Address? address,
    String? latitude,
    String? longitude,
    String? siteId,
  }) async {
    try {
      await _apiClientService.addIncidentReport(
        IncidentReportRequest(
          subject: subject,
          description: description,
          incidentTypeId: incidentTypeId,
          incidentDate: incidentDate.toUtc().toIso8601String(),
          document: documents,
          address: address,
          latitude: latitude,
          longitude: longitude,
          siteId: siteId,
          siteResponse: const {},
          companyResponse: const {},
        ),
      );
      return true;
    } catch (error, stackTrace) {
      throw transformError(error, stackTrace);
    }
  }

  Future<bool> updateIncidentReport({
    required String incidentReportId,
    required String subject,
    required String description,
    required String incidentTypeId,
    required DateTime incidentDate,
    required List<UploadFileResponse> documents,
    required List<dynamic> removeDocument,
    Address? address,
    String? latitude,
    String? longitude,
    String? siteId,
  }) async {
    try {
      await _apiClientService.updateIncidentReport(
        IncidentReportRequest(
          incidentReportId: incidentReportId,
          subject: subject,
          description: description,
          incidentTypeId: incidentTypeId,
          incidentDate: incidentDate.toUtc().toIso8601String(),
          document: documents,
          removeDocument: removeDocument,
          address: address,
          latitude: latitude,
          longitude: longitude,
          siteId: siteId,
          siteResponse: const {},
          companyResponse: const {},
        ),
      );
      return true;
    } catch (error, stackTrace) {
      throw transformError(error, stackTrace);
    }
  }

  Future<bool> deleteIncidentReport({required String incidentReportId}) async {
    try {
      await _apiClientService.deleteIncidentReport(IncidentReportRequest(incidentReportId: incidentReportId));
      return true;
    } catch (error, stackTrace) {
      throw transformError(error, stackTrace);
    }
  }

  Future<bool> addCompanyIncidentResponse({
    required String incidentReportId,
    required String action,
    required String response,
    required List<UploadFileResponse> documents,
  }) async {
    try {
      await _apiClientService.addCompanyIncidentResponse(
        CompanyIncidentResponseRequest(
          incidentReportId: incidentReportId,
          action: action,
          response: response,
          document: documents,
        ),
      );
      return true;
    } catch (error, stackTrace) {
      throw transformError(error, stackTrace);
    }
  }

    Future<bool> addSiteIncidentResponse({
    required String incidentReportId,
    required String action,
    required String response,
    required List<UploadFileResponse> documents,
  }) async {
    try {
      await _apiClientService.addSiteIncidentResponse(
        CompanyIncidentResponseRequest(
          incidentReportId: incidentReportId,
          action: action,
          response: response,
          document: documents,
        ),
      );
      return true;
    } catch (error, stackTrace) {
      throw transformError(error, stackTrace);
    }
  }

  Future<bool> assignIncidentReport({
    required String incidentReportId,
    required int assignType,
    String? roleCode,
    String? assignToRoleId,
    List<String>? assignToUserIds,
    String? assignToSiteManagementId,
    String? assignmentNotes,
  }) async {
    try {
      await _apiClientService.assignIncidentReport(
        incidentReportId: incidentReportId,
        assignType: assignType,
        roleCode: roleCode,
        assignToRoleId: assignToRoleId,
        assignToUserIds: assignToUserIds,
        assignToSiteManagementId: assignToSiteManagementId,
        assignmentNotes: assignmentNotes,
      );
      return true;
    } catch (error, stackTrace) {
      throw transformError(error, stackTrace);
    }
  }

  Future<List<IncidentAssignmentHistory>> getIncidentAssignmentHistory({
    required String incidentReportId,
  }) async {
    try {
      return await _apiClientService.getIncidentAssignmentHistory(
        incidentReportId: incidentReportId,
      );
    } catch (error, stackTrace) {
      throw transformError(error, stackTrace);
    }
  }
}
