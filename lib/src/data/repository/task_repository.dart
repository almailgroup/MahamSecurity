import 'dart:async';

import 'package:security_saas/src/core/core.dart';
import 'package:security_saas/src/data/data.dart';
import 'package:security_saas/src/data/services/network/request/common.dart';
import 'package:security_saas/src/data/services/network/request/complaint_request.dart';
import 'package:security_saas/src/data/services/network/request/schedule_task_request.dart';
import 'package:security_saas/src/data/services/network/request/schedule_task_update_request.dart';
import 'package:security_saas/src/data/services/network/request/task_request.dart';
import 'package:security_saas/src/data/services/network/response/complaint_details_response.dart';
import 'package:security_saas/src/data/services/network/response/complaint_response_data.dart';
import 'package:security_saas/src/data/services/network/response/schedule_task_response.dart';
import 'package:security_saas/src/data/services/network/response/task_response_data.dart';
import 'package:security_saas/src/utils/enum.dart';

final class TaskRepository extends BaseRepository {
  TaskRepository({required ApiClientService apiClientService}) : _apiClientService = apiClientService;
  final ApiClientService _apiClientService;

  Future<List<TaskResponseData>> getTaskList({
    required int page,
    String? search,
    String? guardId,
    String? startDate,
    String? endDate,
    int? type,
  }) async {
    try {
      final response = await _apiClientService.getTaskList(
        CommonQueryParams(
          page: page,
          search: search,
          guardId: guardId,
          startDate: startDate,
          endDate: endDate,
          type: type,
        ),
      );
      return response;
    } catch (error, stackTrace) {
      throw transformError(error, stackTrace);
    }
  }

  Future<List<ScheduleTaskResponse>> getScheduledTaskList({required int page}) async {
    try {
      final response = await _apiClientService.getScheduledTaskList(ScheduleTaskRequest(page: page));
      return response;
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

  Future<bool> attachNotesDocuments({
    required String taskId,
    required String notes,
    List<UploadFileResponse>? scheduleDocument,
    List<dynamic>? scheduleremoveDocument,
  }) async {
    try {
      await _apiClientService.updateScheduleTask(
        ScheduleTaskUpdateRequest(
          taskId: taskId,
          type: ScheduleTaskUpdateType.notesDocuments.value,
          note: notes,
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
    required String guardId,
    required int? type,
    required String startDate,
    required String endDate,
    required String description,
    required List<UploadFileResponse> taskDocument,
    required List<String> removeTaskDocument,
  }) async {
    try {
      await _apiClientService.addUpdateTask(
        TaskRequest(
          title: title,
          guardId: guardId,
          type: type,
          startDate: startDate,
          endDate: endDate,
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

  Future<bool> updateTask({
    required String taskId,
    required String title,
    required String guardId,
    required int type,
    required String startDate,
    required String endDate,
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
          endDate: endDate,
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

  Future<bool> addComplaint({
    required String subject,
    required String description,
    required List<UploadFileResponse> documents,
  }) async {
    try {
      await _apiClientService.addComplaint(
        ComplaintRequest(subject: subject, description: description, complainDocument: documents),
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
  }) async {
    try {
      await _apiClientService.updateComplaintData(
        ComplaintRequest(
          complainId: complainId,
          subject: subject,
          description: description,
          complainDocument: documents,
          removecomplainDocument: removecomplainDocument,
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
  }) async {
    try {
      final response = await _apiClientService.getComplaintList(
        CommonQueryParams(page: page, search: search, status: status, siteId: siteId, complainType: complainType),
      );
      return response;
    } catch (error, stackTrace) {
      throw transformError(error, stackTrace);
    }
  }

  Future<ComplaintDetailsResponse> getComplaintDetails({required String complainId}) async {
    try {
      final response = await _apiClientService.getComplaintDetails(complainId: complainId);
      return response;
    } catch (error, stackTrace) {
      throw transformError(error, stackTrace);
    }
  }

  Future<List<ScheduleTaskResponse>> getTaskDetailsList({required int page, required String taskId}) async {
    try {
      final response = await _apiClientService.getTaskDetailsList(ScheduleTaskRequest(page: page, taskId: taskId));
      return response;
    } catch (error, stackTrace) {
      throw transformError(error, stackTrace);
    }
  }
}
